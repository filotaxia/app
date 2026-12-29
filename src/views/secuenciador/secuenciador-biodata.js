/* ============================================
   Views — Secuenciador (Biodata)
   ============================================ */

// El teléfono como sintetizador del Biodata: las notas MIDI que llegan por el
// cable suenan con una voz propia (Planta, Piedras o Sustrato), que se
// configura con el mismo panel que las capas: onda, ruido, escala, pulse,
// steps, direction, swing, octave, efectos, LFO, volumen y mute. Leer el cable
// es audio/midi-input.js.
//
// host: { names: ["planta", …], voices: [{ el, play(), pause(), note(midi, velocity) → apagar }],
//         voice: la elegida al abrir, start(), resume() }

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
  let selected = host.voice;

  const voice = createPanelSelect({
    label: "Suena como",
    ariaLabel: "Capa con la que suena el Biodata",
    options: host.names.map((name, i) => ({ value: String(i), label: name[0].toUpperCase() + name.slice(1) })),
    defaultValue: String(selected),
    onChange: (value) => {
      host.voices[selected].pause();
      selected = Number(value);
      if (close) host.voices[selected].play();
      paint();
    },
  });
  voice.el.classList.add("biodata__voice");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn--primary btn--block";
  button.addEventListener("click", () => (close ? stop() : start()));
  if (supported) controls.append(voice.el, ...host.voices.map(({ el: panel }) => panel), button);

  function paint() {
    button.textContent = close ? "Desconectar" : "Conectar Biodata";
    button.className = `btn ${close ? "btn--ghost" : "btn--primary"} btn--block`;
    voice.el.hidden = !close;
    host.voices.forEach(({ el: panel }, i) => { panel.hidden = !close || i !== selected; });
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
          return host.voices[selected].note(midi, velocity);
        },
        onDevices(names) { status.textContent = names.length ? `Conectado: ${names.join(", ")}.` : TEXT.empty; },
      });
      host.voices[selected].play();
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
    host.voices[selected].pause();
    letSleep();
    status.textContent = TEXT.idle;
    paint();
  }

  paint();

  return {
    el,
    stop,
    voice: () => selected,
    dispose() {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
