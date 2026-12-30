/* ============================================
   Views — Secuenciador · Grabadora
   ============================================ */

// Bajar lo que suena como archivo de audio. Graba en el momento lo que sale
// por el volumen master (capas, Ambient y Biodata), así que dura lo que dura
// lo grabado. No sale del teléfono hasta que la persona lo baja o lo comparte.
//
//   const recorder = createRecorder({ Tone, source: () => master, start: prenderAudio })
//   contenedor.append(recorder.view({ name, label, onStart?, onStop? }))
//   recorder.start(name) · pause(name, sí/no) · finish(name) · cancel(name)
//
// Hay una sola grabación a la vez; `name` dice de quién es (la mezcla o la
// pieza) y cada vista muestra la suya.

import { formatTime } from "../../utils/format.js";

// El que sepa hacer el navegador: m4a se abre en más lados que webm
const TYPES = [["audio/mp4", "m4a"], ["audio/webm", "webm"]];

export function createRecorder({ Tone, source, start: startAudio }) {
  let current = null;           // { name, node, seconds, since }
  const results = new Map();    // name → { url, file }
  const views = [];
  let timer = 0;

  const type = () => TYPES.find(([mime]) => window.MediaRecorder?.isTypeSupported(mime));
  const seconds = () => current.seconds + (current.since ? (performance.now() - current.since) / 1000 : 0);
  const paint = () => views.forEach((draw) => draw());

  function drop(name) {
    const result = results.get(name);
    if (result) URL.revokeObjectURL(result.url);
    results.delete(name);
  }

  // Suelta el grabador y devuelve lo grabado
  async function close() {
    const { node } = current;
    current = null;
    clearInterval(timer);
    paint();
    const blob = await node.stop();
    try { source().disconnect(node); } catch { /* ya no está */ }
    node.dispose();
    return blob;
  }

  async function start(name) {
    if (!type() || current) return false;
    await startAudio();
    if (current) return false;
    const node = new Tone.Recorder({ mimeType: type()[0] });
    source().connect(node);
    node.start();
    drop(name);
    current = { name, node, seconds: 0, since: performance.now() };
    timer = setInterval(paint, 250);
    paint();
    return true;
  }

  function pause(name, paused) {
    if (current?.name !== name) return;
    if (paused && current.since) {
      current.seconds = seconds();
      current.since = 0;
      current.node.pause();
    } else if (!paused && !current.since) {
      current.since = performance.now();
      current.node.start();   // sigue donde estaba
    }
    paint();
  }

  async function finish(name) {
    if (current?.name !== name) return;
    const blob = await close();
    const [mime, extension] = type();
    const date = new Date().toLocaleDateString("sv");   // 2026-12-29
    const file = new File([blob], `filotaxia-${name}-${date}.${extension}`, { type: mime });
    results.set(name, { file, url: URL.createObjectURL(file) });
    paint();
  }

  async function cancel(name) {
    if (current?.name === name) await close();
  }

  // El botón, y cuando hay un archivo, bajarlo o compartirlo
  function view({ name, label, onStart, onStop }) {
    const el = document.createElement("div");
    el.className = "grabadora";
    el.innerHTML = `
      <button class="btn btn--ghost btn--block" type="button" data-record></button>
      <div class="grabadora__file" hidden>
        <a class="btn btn--primary" data-download>Bajar el audio</a>
        <button class="btn btn--ghost" type="button" data-share>Compartir</button>
      </div>`;
    const button = el.querySelector("[data-record]");
    const box = el.querySelector(".grabadora__file");
    const link = el.querySelector("[data-download]");
    const share = el.querySelector("[data-share]");

    button.addEventListener("click", () => {
      if (current?.name === name) { if (onStop) onStop(); else finish(name); return; }
      if (onStart) onStart(); else start(name);
    });
    share.addEventListener("click", () => {
      const result = results.get(name);
      if (result) navigator.share({ files: [result.file] }).catch(() => {});   // cerrar el menú no es un error
    });

    views.push(() => {
      const mine = current?.name === name;
      const result = results.get(name);
      if (!type()) { button.textContent = "Este navegador no puede grabar audio"; button.disabled = true; return; }
      button.textContent = mine
        ? `${onStop ? "Cancelar" : "Terminar"} · grabando ${formatTime(seconds())}`
        : label;
      button.disabled = Boolean(current) && !mine;
      box.hidden = !result || mine;
      if (!result) return;
      link.href = result.url;
      link.download = result.file.name;
      share.hidden = !navigator.canShare?.({ files: [result.file] });
    });
    views.at(-1)();
    return el;
  }

  return {
    view,
    start,
    pause,
    finish,
    cancel,
    dispose() {
      if (current) close();
      [...results.keys()].forEach(drop);
    },
  };
}
