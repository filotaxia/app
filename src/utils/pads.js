/* ============================================
   Utils — Pads
   ============================================ */

// Las cuentas de los pads del Secuenciador (cada uno graba un canal y lo
// repite en loop) y la revisión de lo guardado. El tiempo va en ticks del
// transporte. Funciones puras, con tests (tests/pads.test.js).

import { LEVEL_MAX, TEMPO_MIN, TEMPO_MAX } from "./sequencer.js";

// Uno por tira del mixer, en el mismo orden. "biodata2" solo se ve con dos aparatos
export const PAD_KEYS = ["planta", "piedras", "sustrato", "ambient", "biodata", "biodata2"];
export const MAX_BARS = 8;    // lo más que dura un loop
export const PAD_STEPS = 8;   // los pasos que se marcan en cada compás
const LATE = 0.1;             // frenar hasta 1/10 de compás tarde cuenta como a tiempo

const mod = (value, length) => ((value % length) + length) % length;

// Los compases que quedan al frenar: enteros, para que el loop caiga a tiempo
export const barsFor = (ticks, bar) => Math.min(MAX_BARS, Math.max(1, Math.ceil(ticks / bar - LATE)));
// En qué paso del compás (0 a 7) y en qué compás (desde 1) va
export const stepIn = (ticks, bar) => Math.floor(mod(ticks, bar) / (bar / PAD_STEPS));
export const barIn = (ticks, bar) => Math.floor(Math.max(0, ticks) / bar) + 1;
// Por dónde va el loop (0 a 1). anchor: dónde empezó, contado dentro del loop
export const loopPosition = (ticks, anchor, length) => mod(ticks - anchor, length) / length;

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

// { planta: { id, bars, tempo, anchor, level, reverb, key, sampleRate }, … }
// Un loop al que le falta algo se descarta
export function cleanPads(saved) {
  const pads = {};
  PAD_KEYS.forEach((pad) => {
    const take = saved?.[pad];
    if (!take?.id || !Number.isInteger(take.bars) || !inRange(take.bars, 1, MAX_BARS)) return;
    if (!inRange(take.tempo, TEMPO_MIN, TEMPO_MAX) || !inRange(take.sampleRate, 8000, 192000)) return;
    if (!inRange(take.level, 0.01, LEVEL_MAX) || typeof take.key !== "string") return;
    pads[pad] = {
      id: take.id,
      bars: take.bars,
      tempo: take.tempo,
      anchor: inRange(take.anchor, 0, Infinity) ? take.anchor : 0,
      level: take.level,
      reverb: inRange(take.reverb, 0, 1) ? take.reverb : 0,
      key: take.key,
      sampleRate: take.sampleRate,
    };
  });
  return pads;
}
