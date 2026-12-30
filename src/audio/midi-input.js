/* ============================================
   Audio — MIDI input
   ============================================ */

// La entrada MIDI en vivo (el Biodata por cable), con la Web MIDI API. La
// tienen Chrome (Android y compu) y, en iPhone, apps como MIDIWeb Browser;
// Safari no.
//
// listenMidi escucha todas las entradas a la vez y se acuerda de qué nota
// está sonando, para apagarla cuando llega su "off", cuando se desenchufa el
// aparato o al cerrar. Además dice de qué Biodata viene cada nota: hay dos
// lugares, y cada aparato se queda en el suyo mientras está enchufado.

import { parseLiveMessage } from "../utils/midi.js";

export const midiSupported = () => typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";

// Pide permiso para leer MIDI (sin SysEx, que no hace falta)
export const requestMidi = () => navigator.requestMIDIAccess();

export const SLOTS = 2;   // hasta dos Biodata (plantas y sustrato)

// access: lo que devuelve requestMidi.
// onNote(midi, velocity, lugar) hace sonar la nota y devuelve cómo apagarla.
// onDevices(nombres, lugares) avisa qué hay conectado, al empezar y cada vez
// que cambia; lugares: el nombre del aparato en cada uno, o null.
// Devuelve close().
export function listenMidi(access, { onNote, onDevices }) {
  const held = new Map();   // "entrada:canal:nota" → apagar
  let slots = new Array(SLOTS).fill(null);   // el id de la entrada en cada lugar

  // De más aparatos que lugares, los que sobran suenan con el último
  const slotOf = (id) => (slots.includes(id) ? slots.indexOf(id) : SLOTS - 1);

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
    if (message.type === "on") held.set(key, onNote(message.midi, message.velocity, slotOf(input.id)));
  }

  function bind() {
    const inputs = [...access.inputs.values()].filter((input) => input.state !== "disconnected");
    inputs.forEach((input) => { input.onmidimessage = (event) => receive(input, event); });
    release((key) => !inputs.some((input) => key.startsWith(`${input.id}:`)));
    // El que ya estaba no se mueve; el que llega toma el primer lugar libre
    slots = slots.map((id) => (inputs.some((input) => input.id === id) ? id : null));
    inputs.forEach(({ id }) => {
      const free = slots.indexOf(null);
      if (free >= 0 && !slots.includes(id)) slots[free] = id;
    });
    const nameOf = (input) => input.name || "Entrada MIDI";
    onDevices(inputs.map(nameOf), slots.map((id) => {
      const found = inputs.find((input) => input.id === id);
      return found ? nameOf(found) : null;
    }));
  }

  access.onstatechange = bind;
  bind();

  return function close() {
    access.onstatechange = null;
    access.inputs.forEach((input) => { input.onmidimessage = null; });
    release(() => true);
  };
}
