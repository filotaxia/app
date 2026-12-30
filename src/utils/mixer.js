/* ============================================
   Utils — Mixer
   ============================================ */

// La parte del mixer que no es ni pantalla ni sonido: la escala en dB del
// fader, los envíos (A a D) con su efecto, y la revisión de lo guardado.
// Funciones puras, con tests (tests/mixer.test.js).

import { LEVEL_MAX, LEVEL_DEFAULT, roundLevel } from "./sequencer.js";

export const SENDS_MAX = 4;
export const SEND_LETTERS = ["A", "B", "C", "D"];
export const PARAM_MAX = 5;   // las perillas de los efectos: 0 a 5

/* ---------------------------------------- */
/* Decibeles */
/* ---------------------------------------- */

export const DB_FLOOR = -60;                                  // abajo del fader y del medidor
export const DB_MARKS = [0, -6, -12, -18, -24, -30, -36, -42, -48, -54, -60];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const gainToDb = (gain) => (gain > 0 ? 20 * Math.log10(gain) : -Infinity);
// El volumen de un canal (0 a 5) en dB: 5 es 0 dB
export const levelDb = (level) => gainToDb(level / LEVEL_MAX);
// Altura en el fader o el medidor: 0 abajo (-60 dB o menos), 1 arriba (0 dB)
export const dbPosition = (db) => clamp(1 - db / DB_FLOOR, 0, 1);
// Y al revés: la altura a la que se arrastró el fader → volumen
export const positionLevel = (position) => (position <= 0 ? 0 : roundLevel(LEVEL_MAX * 10 ** (((1 - Math.min(1, position)) * DB_FLOOR) / 20)));

// "-6,0" · "0,0" · "-inf"
export const formatDb = (db) => (db <= DB_FLOOR || !Number.isFinite(db) ? "-inf"
  : (Math.round(db * 10) / 10 || 0).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

// Pico y promedio (RMS) de un pedazo de onda, en dB
export function measure(samples) {
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
    sum += value * value;
  }
  return { peak: gainToDb(peak), rms: gainToDb(Math.sqrt(sum / (samples.length || 1))) };
}

/* ---------------------------------------- */
/* Efectos de los envíos */
/* ---------------------------------------- */

// Cada efecto y sus perillas (con el valor con el que arranca)
export const EFFECTS = {
  reverb: { label: "Reverb", params: [{ label: "tamaño", initial: 3 }, { label: "pre-delay", initial: 1 }] },
  delay: { label: "Delay", params: [{ label: "tiempo", initial: 2 }, { label: "repetición", initial: 2 }] },
  chorus: { label: "Chorus", params: [{ label: "velocidad", initial: 2 }, { label: "profundidad", initial: 4 }] },
  phaser: { label: "Phaser", params: [{ label: "velocidad", initial: 1 }, { label: "rango", initial: 2 }] },
  filter: { label: "Auto filtro", params: [{ label: "velocidad", initial: 1 }, { label: "rango", initial: 3 }] },
  distortion: { label: "Distorsión", params: [{ label: "cantidad", initial: 2 }] },
};
export const DELAY_BEATS = [0.25, 0.5, 0.75, 1, 1.5, 2];                       // en negras
export const DELAY_NAMES = ["1/16", "1/8", "1/8.", "1/4", "1/4.", "1/2"];

export const newReturn = (type) => ({ type, params: EFFECTS[type].params.map(({ initial }) => initial), level: LEVEL_DEFAULT, muted: false });
// Como un set nuevo de Ableton: A Reverb y B Delay, con los envíos en 0
const defaultReturns = () => [newReturn("reverb"), newReturn("delay")];

/* ---------------------------------------- */
/* Lo guardado */
/* ---------------------------------------- */

const level = (value, fallback) => (Number.isFinite(value) && value >= 0 && value <= LEVEL_MAX ? roundLevel(value) : fallback);
const amount = (value) => (Number.isFinite(value) ? Math.round(clamp(value, 0, 1) * 100) / 100 : 0);
export const cleanPan = (value) => (Number.isFinite(value) ? Math.round(clamp(value, -1, 1) * 100) / 100 : 0);

export const newChannel = () => ({ pan: 0, sends: new Array(SENDS_MAX).fill(0) });
const cleanChannel = (saved) => ({
  pan: cleanPan(saved?.pan),
  sends: Array.from({ length: SENDS_MAX }, (_, i) => amount(saved?.sends?.[i])),
});

function cleanReturn(saved) {
  if (!Object.hasOwn(EFFECTS, saved?.type)) return null;
  const fresh = newReturn(saved.type);
  return {
    type: saved.type,
    params: fresh.params.map((initial, i) => {
      const value = saved.params?.[i];
      return Number.isInteger(value) && value >= 0 && value <= PARAM_MAX ? value : initial;
    }),
    level: level(saved.level, fresh.level),
    muted: saved.muted === true,
    pan: cleanPan(saved.pan),
  };
}

// { channels: { planta: { pan, sends }, … }, returns: [ { type, params, level, muted, pan } ] }
// Los canales sin tocar no se guardan
export function cleanMix(saved) {
  const channels = {};
  Object.entries(saved?.channels ?? {}).forEach(([key, value]) => {
    const channel = cleanChannel(value);
    if (JSON.stringify(channel) !== JSON.stringify(newChannel())) channels[key] = channel;
  });
  const returns = Array.isArray(saved?.returns) ? saved.returns : defaultReturns();
  return { channels, returns: returns.map(cleanReturn).filter(Boolean).slice(0, SENDS_MAX) };
}

// Los ajustes de un canal, para cambiarlos (si no estaban, se crean)
export const channelOf = (mix, key) => (mix.channels[key] ??= newChannel());

// Se quita un envío: los de atrás corren una letra, también en cada canal
export function removeReturn(mix, index) {
  mix.returns.splice(index, 1);
  Object.values(mix.channels).forEach(({ sends }) => {
    sends.splice(index, 1);
    sends.push(0);
  });
}
