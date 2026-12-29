/* ============================================
   Views — Secuenciador (Biodata)
   ============================================ */

// El teléfono como sintetizador del Biodata: las notas MIDI que llegan por el
// cable suenan con la voz de una capa (su onda, ruido, efectos, octava,
// volumen y mute). Leer el cable es audio/midi-input.js.
//
// host: { layers: ["planta", …], start(), resume(), play(capa, midi, velocity) → apagar }

import { listenMidi, midiSupported, requestMidi } from "../../audio/midi-input.js";
import { noteName } from "../../utils/midi.js";
import { createPanelSelect } from "./secuenciador-controles.js";

const TEXT = {
  unsupported: "Este navegador no puede leer MIDI. En iPhone, abrí esta página con la app MIDIWeb Browser; en Android o en la compu, con Chrome.",
  idle: "Conectalo por cable y el teléfono hace de sintetizador.",
  empty: "No encuentro el Biodata. Revisá el cable y el adaptador.",
  denied: "No se pudo leer el MIDI. Aceptá el permiso y volvé a intentar.",
};

export function createBiodata(host) {
  const supported = midiSupported();
  const el = document.createElement("section");
  el.className = "biodata";
  el.setAttribute("aria-label", "Biodata");
  el.innerHTML = `
    <div class="biodata__head">
      <h2 class="biodata__title">Biodata</h2>
      <span class="biodata__note" aria-hidden="true" hidden></span>
    </div>
    <p class="biodata__status" role="status">${supported ? TEXT.idle : TEXT.unsupported}</p>
    <div class="biodata__controls"></div>
  `;
  const status = el.querySelector(".biodata__status");
  const noteEl = el.querySelector(".biodata__note");
  const controls = el.querySelector(".biodata__controls");

  let close = null;       // deja de escuchar; null = desconectado
  let connecting = false;
  let wakeLock = null;
  let layer = 0;

  const voice = createPanelSelect({
    label: "Suena como",
    ariaLabel: "Capa con la que suena el Biodata",
    options: host.layers.map((name, i) => ({ value: String(i), label: name[0].toUpperCase() + name.slice(1) })),
    defaultValue: "0",
    onChange: (value) => { layer = Number(value); },
  });
  voice.el.classList.add("biodata__voice");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn--primary btn--block";
  button.addEventListener("click", () => (close ? stop() : start()));
  if (supported) controls.append(voice.el, button);

  function paint() {
    button.textContent = close ? "Desconectar" : "Conectar Biodata";
    button.className = `btn ${close ? "btn--ghost" : "btn--primary"} btn--block`;
    voice.el.hidden = !close;
    if (!close) noteEl.hidden = true;
  }

  // La pantalla prendida mientras está conectado: al bloquearse, el teléfono
  // deja de sonar. No todos los navegadores lo permiten
  async function keepAwake() {
    try { wakeLock = await navigator.wakeLock?.request("screen"); } catch { wakeLock = null; }
    if (!close) letSleep();
  }
  function letSleep() {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
  }
  // Al volver a la app: el audio queda dormido y se soltó la pantalla prendida
  const onVisible = () => {
    if (!close || document.visibilityState !== "visible") return;
    host.resume();
    keepAwake();
  };
  document.addEventListener("visibilitychange", onVisible);

  let disposed = false;
  async function start() {
    if (connecting) return;
    connecting = true;
    try {
      const audio = host.start();   // primero el audio: tiene que salir del toque
      const access = await requestMidi();
      await audio;
      if (disposed) return;
      close = listenMidi(access, {
        onNote(midi, velocity) {
          noteEl.textContent = noteName(midi);
          noteEl.hidden = false;
          return host.play(layer, midi, velocity);
        },
        onDevices(names) { status.textContent = names.length ? `Conectado: ${names.join(", ")}.` : TEXT.empty; },
      });
      paint();
      keepAwake();
    } catch (error) {
      console.warn("[biodata] no se pudo leer el MIDI", error);
      status.textContent = TEXT.denied;
    } finally {
      connecting = false;
    }
  }

  function stop() {
    if (!close) return;
    close();
    close = null;
    letSleep();
    status.textContent = TEXT.idle;
    paint();
  }

  paint();

  return {
    el,
    stop,
    dispose() {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
