/* ============================================
   Utils — Pieza
   ============================================ */

// Las cuentas de la pieza que se arma en el Secuenciador, sin pantalla ni
// sonido (tests/pieza.test.js).
//
//   Escena  { id, layers: [planta, piedras, sustrato], on: [4 canales] }
//           cómo suenan las tres capas en un momento, y qué canales suenan
//           (el cuarto es Ambient). id: de 1 a 8, el número que se ve.
//   Pieza   [{ scene, bars }, …]: qué escena (su id) y cuántos compases.
//
// Un compás son 4 tiempos.

import { cleanLayer } from "./sequencer.js";

export const MAX_SCENES = 8;
export const MAX_SECONDS = 600;     // la pieza dura hasta 10 minutos
const MAX_BLOCK_BARS = 450;         // 10 minutos a 180 bpm
const CHANNEL_KEYS = ["channelLevel", "muted", "follow"];   // son del mixer y la pantalla, no de la escena

/* ---------------------------------------- */
/* Tiempo */
/* ---------------------------------------- */

export const barSeconds = (tempo) => 240 / tempo;
export const barsIn = (seconds, tempo) => Math.round(seconds / barSeconds(tempo));
export const totalBars = (piece) => piece.reduce((sum, { bars }) => sum + bars, 0);
// El compás en el que empieza un bloque
export const placeAt = (piece, index) => totalBars(piece.slice(0, index));

// Estira o achica todos los bloques en proporción para que sumen `bars`.
// Ninguno baja de 1: si son más bloques que compases, queda más larga
export function fitPiece(piece, bars) {
  const total = totalBars(piece);
  if (!total) return [];
  const ideal = piece.map((block) => (block.bars / total) * bars);
  const next = ideal.map((n) => Math.max(1, Math.floor(n)));
  let missing = bars - next.reduce((sum, n) => sum + n, 0);
  // Los compases que faltan (o sobran) van a los más lejos de su ideal
  while (missing !== 0) {
    const step = Math.sign(missing);
    let pick = -1;
    next.forEach((n, i) => {
      if (step < 0 && n === 1) return;
      if (pick < 0 || (ideal[i] - n) * step > (ideal[pick] - next[pick]) * step) pick = i;
    });
    if (pick < 0) break;
    next[pick] += step;
    missing -= step;
  }
  return piece.map((block, i) => ({ ...block, bars: next[i] }));
}

// Lo tocado en vivo, [{ scene, bar }] (en qué compás entró cada escena), a bloques
export function takeToPiece(take, endBar) {
  const piece = [];
  take.forEach(({ scene, bar }, i) => {
    const last = i === take.length - 1;
    const bars = last ? Math.max(1, endBar - bar) : take[i + 1].bar - bar;
    if (bars <= 0) return;
    if (piece.at(-1)?.scene === scene) piece.at(-1).bars += bars;
    else piece.push({ scene, bars });
  });
  return piece;
}

/* ---------------------------------------- */
/* Escenas */
/* ---------------------------------------- */

// De todo el estado de una capa, solo lo que guarda una escena
export function sceneLayer(state) {
  const copy = structuredClone(state);
  CHANNEL_KEYS.forEach((key) => delete copy[key]);
  return copy;
}

// Ordena las claves: lo guardado puede venir en otro orden
const sorted = (value) => (value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]))
  : value);
const fingerprint = (layers) => JSON.stringify(layers.map((layer) => sorted(sceneLayer(layer))));
export const sameLayers = (a, b) => fingerprint(a) === fingerprint(b);

export function freeId(scenes) {
  for (let id = 1; id <= MAX_SCENES; id++) if (!scenes.some((scene) => scene.id === id)) return id;
  return null;
}

/* ---------------------------------------- */
/* Lo guardado */
/* ---------------------------------------- */

// originals: las capas como arrancan; plants: los nombres que se pueden elegir
export function cleanScenes(saved, originals, plants = []) {
  if (!Array.isArray(saved)) return [];
  const seen = new Set();
  return saved.filter((scene) => {
    const good = Number.isInteger(scene?.id) && scene.id >= 1 && scene.id <= MAX_SCENES && !seen.has(scene.id)
      && Array.isArray(scene.layers) && scene.layers.length === originals.length;
    if (good) seen.add(scene.id);
    return good;
  }).map((scene) => ({
    id: scene.id,
    layers: originals.map((original, i) => sceneLayer(cleanLayer(scene.layers[i], original, plants))),
    on: Array.from({ length: originals.length + 1 }, (_, i) => scene.on?.[i] === true),
  }));
}

export function cleanPiece(saved, scenes) {
  if (!Array.isArray(saved)) return [];
  return saved.filter((block) => scenes.some(({ id }) => id === block?.scene)
    && Number.isInteger(block.bars) && block.bars >= 1 && block.bars <= MAX_BLOCK_BARS)
    .map(({ scene, bars }) => ({ scene, bars }));
}
