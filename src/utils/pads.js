/* ============================================
   Utils — Pads
   ============================================ */

// Las cuentas de los pads del Secuenciador (cada uno graba un canal en
// escenas que se repiten en loop) y la revisión de lo guardado. El tiempo va en ticks del
// transporte. Funciones puras, con tests (tests/pads.test.js).

import { LEVEL_MAX, TEMPO_MIN, TEMPO_MAX } from "./sequencer.js";

// Uno por tira del mixer, en el mismo orden. "biodata2" solo se ve con dos aparatos
export const PAD_KEYS = ["planta", "piedras", "sustrato", "ambient", "biodata", "biodata2"];
export const MAX_BARS = 8;    // lo más que dura un loop
export const MAX_CLIPS = 8;   // las escenas que entran en cada canal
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

// Una escena: { id, bars, tempo, level, reverb, key, sampleRate }. Si le falta
// algo, null
function cleanClip(take) {
  if (!take?.id || !Number.isInteger(take.bars) || !inRange(take.bars, 1, MAX_BARS)) return null;
  if (!inRange(take.tempo, TEMPO_MIN, TEMPO_MAX) || !inRange(take.sampleRate, 8000, 192000)) return null;
  if (!inRange(take.level, 0.01, LEVEL_MAX) || typeof take.key !== "string") return null;
  return {
    id: take.id,
    bars: take.bars,
    tempo: take.tempo,
    level: take.level,
    reverb: inRange(take.reverb, 0, 1) ? take.reverb : 0,
    key: take.key,
    sampleRate: take.sampleRate,
  };
}

// { planta: [escena, …], … }. Antes cada pad guardaba un solo loop, sin lista
export function cleanPads(saved) {
  const pads = {};
  PAD_KEYS.forEach((pad) => {
    const clips = [saved?.[pad]].flat().map(cleanClip).filter(Boolean).slice(0, MAX_CLIPS);
    if (clips.length) pads[pad] = clips;
  });
  return pads;
}
