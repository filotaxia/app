/* ============================================
   Audio — MIDI input
   ============================================ */

// La entrada MIDI en vivo (el Biodata por cable), con la Web MIDI API. La
// tienen Chrome (Android y compu) y, en iPhone, apps como MIDIWeb Browser;
// Safari no.
//
// listenMidi escucha todas las entradas a la vez y se acuerda de qué nota
// está sonando, para apagarla cuando llega su "off", cuando se desenchufa el
// aparato o al cerrar.

import { parseLiveMessage } from "../utils/midi.js";

export const midiSupported = () => typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";

// Pide permiso para leer MIDI (sin SysEx, que no hace falta)
export const requestMidi = () => navigator.requestMIDIAccess();

// access: lo que devuelve requestMidi.
// onNote(midi, velocity) hace sonar la nota y devuelve cómo apagarla.
// onDevices(nombres) avisa qué hay conectado, al empezar y cada vez que cambia.
// Devuelve close().
export function listenMidi(access, { onNote, onDevices }) {
  const held = new Map();   // "entrada:canal:nota" → apagar

  function release(match) {
    held.forEach((stop, key) => {
      if (!match(key)) return;
      held.delete(key);
      stop();
    });
  }

  function receive(input, { data }) {
    const message = parseLiveMessage(data);
    if (!message) return;
    const channel = `${input.id}:${message.channel}:`;
    if (message.type === "alloff") return release((key) => key.startsWith(channel));
    const key = `${channel}${message.midi}`;
    release((other) => other === key);   // la misma nota otra vez: primero se apaga
    if (message.type === "on") held.set(key, onNote(message.midi, message.velocity));
  }

  function bind() {
    const inputs = [...access.inputs.values()].filter((input) => input.state !== "disconnected");
    inputs.forEach((input) => { input.onmidimessage = (event) => receive(input, event); });
    release((key) => !inputs.some((input) => key.startsWith(`${input.id}:`)));
    onDevices(inputs.map((input) => input.name || "Entrada MIDI"));
  }

  access.onstatechange = bind;
  bind();

  return function close() {
    access.onstatechange = null;
    access.inputs.forEach((input) => { input.onmidimessage = null; });
    release(() => true);
  };
}
