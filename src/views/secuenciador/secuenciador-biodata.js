/* ============================================
   Views — Secuenciador (Biodata)
   ============================================ */

// El teléfono como sintetizador del Biodata: las notas MIDI que llegan por el
// cable suenan con una voz propia (Planta, Piedras o Sustrato), que se
// configura con el mismo panel que las capas: instrumento, onda, ruido,
// escala, pulse, steps, direction, swing, octave, efectos, LFO, volumen y
// mute. Con dos Biodata conectados, cada uno tiene su voz y su panel. Leer el
// cable es audio/midi-input.js.
//
// Son dos tarjetas: `setup` (pestaña Biodata: conectar y "Suena como") y `el`
// (el bloque de Capas, con el panel de la voz; solo mientras está conectado).
//
// host: { names: ["planta", …], voices: [{ el, play(), pause(), note(midi, velocity) → apagar }],
//         chosen: la voz de cada Biodata al abrir, start(), resume(), onChange() }
// onChange(): se conectó, se desconectó o cambió una voz (lo mira el mixer)

import { listenMidi, midiSupported, requestMidi, SLOTS } from "../../audio/midi-input.js";
import { noteName } from "../../utils/midi.js";
import { chooseVoice } from "../../utils/sequencer.js";
import { createPanelSelect } from "./secuenciador-controles.js";

const TEXT = {
  unsupported: "Este navegador no puede leer MIDI. En iPhone, abrí esta página con la app MIDIWeb Browser; en Android o en la compu, con Chrome.",
  idle: "Por cable, el teléfono hace de sintetizador del Biodata.",
  empty: "No encuentro el Biodata. Revisá el cable y el adaptador.",
  denied: "No se pudo leer el MIDI. Aceptá el permiso y volvé a intentar.",
};

export function createBiodata(host) {
  const supported = midiSupported();
  // Una tarjeta con el título y la última nota que llegó
  function createCard(label) {
    const card = document.createElement("section");
    card.className = "biodata";
    card.setAttribute("aria-label", label);
    card.innerHTML = `
      <div class="biodata__head">
        <h2 class="biodata__title">Biodata</h2>
        <span class="biodata__note" aria-hidden="true" hidden></span>
      </div>
      <div class="biodata__controls"></div>`;
    return { card, note: card.querySelector(".biodata__note"), controls: card.querySelector(".biodata__controls") };
  }

  const block = createCard("Biodata");                 // en Capas
  const config = createCard("Conexión del Biodata");   // en su pestaña
  const headNotes = [block.note, config.note];

  const status = document.createElement("p");
  status.className = "biodata__status";
  status.setAttribute("role", "status");
  status.textContent = supported ? TEXT.idle : TEXT.unsupported;
  config.card.insertBefore(status, config.controls);

  let close = null;       // deja de escuchar; null = desconectado
  let connecting = false;
  let wakeLock = null;
  let chosen = [...host.chosen];                 // la voz de cada lugar
  let devices = new Array(SLOTS).fill(null);     // el aparato en cada lugar

  // Los lugares que se ven: los que tienen un aparato; sin ninguno, el primero
  const used = () => {
    const taken = devices.map((name, i) => (name ? i : null)).filter((i) => i !== null);
    return close && taken.length ? taken : [0];
  };

  // Por Biodata: con qué voz suena (en la pestaña) y el panel de esa voz (en Capas)
  const slots = devices.map((_, slot) => {
    const box = document.createElement("div");
    box.className = "biodata__slot";
    box.innerHTML = `
      <div class="biodata__slot-head">
        <h3 class="biodata__slot-title"></h3>
        <span class="biodata__note" aria-hidden="true" hidden></span>
      </div>`;
    const voice = createPanelSelect({
      label: "Suena como",
      ariaLabel: `Capa con la que suena el Biodata ${slot + 1}`,
      options: host.names.map((name, i) => ({ value: String(i), label: name[0].toUpperCase() + name.slice(1) })),
      defaultValue: String(chosen[slot]),
      onChange: (value) => {
        chosen = chooseVoice(chosen, slot, Number(value));
        update();
      },
    });
    voice.el.classList.add("biodata__voice");
    const panel = document.createElement("div");
    box.append(panel);
    return {
      box, panel, voice: voice.el, select: voice.select,
      caption: voice.el.querySelector(".secuenciador__panel-label"),
      head: box.querySelector(".biodata__slot-head"),
      title: box.querySelector(".biodata__slot-title"),
      note: box.querySelector(".biodata__note"),
    };
  });

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn--primary btn--block";
  button.addEventListener("click", () => (close ? stop() : start()));
  const where = document.createElement("p");
  where.className = "biodata__status";
  where.textContent = "Al conectarlo, su sonido se ajusta en el bloque Biodata de Capas.";
  if (supported) {
    block.controls.append(...slots.map(({ box }) => box));
    config.controls.append(...slots.map(({ voice }) => voice), button, where);
  }

  // Suenan las voces de los lugares que se ven; las demás, en pausa
  function update() {
    const shown = close ? used() : [];
    const playing = shown.map((slot) => chosen[slot]);
    host.voices.forEach((voice, i) => (playing.includes(i) ? voice.play() : voice.pause()));
    paint();
  }

  function paint() {
    const shown = close ? used() : [];
    const two = shown.length > 1;
    button.textContent = close ? "Desconectar" : "Conectar Biodata";
    button.className = `btn ${close ? "btn--ghost" : "btn--primary"} btn--block`;
    block.card.hidden = !close;   // en Capas aparece recién al activarlo
    host.voices.forEach(({ el: panel }, i) => { panel.hidden = !shown.some((slot) => chosen[slot] === i); });
    slots.forEach((slot, i) => {
      slot.voice.hidden = !used().includes(i);
      slot.caption.textContent = two ? `Biodata ${i + 1} suena como` : "Suena como";
      slot.select.value = String(chosen[i]);
      slot.box.hidden = !shown.includes(i);
      if (slot.box.hidden) return;
      slot.head.hidden = !two;
      slot.title.textContent = `Biodata ${i + 1} · ${devices[i]}`;
      const panel = host.voices[chosen[i]].el;
      if (panel.parentElement !== slot.panel) slot.panel.replaceChildren(panel);
    });
    if (!close) headNotes.forEach((note) => { note.hidden = true; });
    else if (two) block.note.hidden = true;   // cada uno muestra la suya
    host.onChange();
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
        onNote(midi, velocity, slot) {
          const notes = used().length > 1 ? [slots[slot].note, config.note] : headNotes;
          notes.forEach((noteEl) => {
            noteEl.textContent = noteName(midi);
            noteEl.hidden = false;
          });
          return host.voices[chosen[slot]].note(midi, velocity);
        },
        onDevices(names, bySlot) {
          status.textContent = names.length ? `Conectado: ${names.join(", ")}.` : TEXT.empty;
          devices = bySlot;
          if (close) update();   // la primera vez lo llama abajo
        },
      });
      update();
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
    devices = new Array(SLOTS).fill(null);
    slots.forEach(({ note }) => { note.hidden = true; });
    letSleep();
    status.textContent = TEXT.idle;
    update();
  }

  paint();

  return {
    el: block.card,
    setup: config.card,
    stop,
    chosen: () => [...chosen],
    used,
    connected: () => Boolean(close),
    dispose() {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
