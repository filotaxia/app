/* ============================================
   Tests — Pieza
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SCENES, barSeconds, barsIn, totalBars, placeAt, fitPiece, takeToPiece, sceneLayer, sameLayers, freeId, cleanScenes, cleanPiece,
} from "../src/utils/pieza.js";
import { cleanLayer, cleanAmbient } from "../src/utils/sequencer.js";

const LAYER = {
  pattern: Array.from({ length: 5 }, () => new Array(16).fill(false)),
  stepVolume: new Array(16).fill(3), stepOn: new Array(16).fill(true),
  channelLevel: 4, muted: false, follow: false, resolution: "8n", length: 8, direction: "forward", scale: "pentatonic-major", swing: 0, octave: 0,
  fx: { reverb: 2, eco: 0, filtro: 0, paneo: 0, tremolo: 0, tono: 0 },
  plant: null, instrument: "synth", env: { attack: 1, decay: 1, sustain: 1, release: 2 }, wave: { base: "triangle", harmonics: null }, noise: { type: "white", amount: 0 },
  lfo: { target: "", rate: 2, amount: 3 },
};
const ORIGINALS = [LAYER, LAYER, LAYER];
const scene = (id) => ({ id, layers: ORIGINALS.map(sceneLayer), on: [true, true, false, true] });
const bars = (piece) => piece.map((b) => b.bars);

test("compases y segundos: a 150 bpm, 3 minutos son 112 o 113 compases", () => {
  assert.equal(barSeconds(150), 1.6);
  assert.equal(barsIn(180, 150), 113);
  assert.equal(barsIn(600, 60), 150);
});

test("totalBars y placeAt", () => {
  const piece = [{ scene: 1, bars: 16 }, { scene: 2, bars: 8 }, { scene: 1, bars: 4 }];
  assert.equal(totalBars(piece), 28);
  assert.deepEqual([0, 1, 2].map((i) => placeAt(piece, i)), [0, 16, 24]);
  assert.equal(totalBars([]), 0);
});

test("fitPiece: suma justo lo pedido, en proporción y sin tocar la original", () => {
  const piece = [{ scene: 1, bars: 10 }, { scene: 2, bars: 20 }, { scene: 3, bars: 10 }];
  assert.deepEqual(bars(fitPiece(piece, 80)), [20, 40, 20]);
  assert.deepEqual(bars(piece), [10, 20, 10]);
  for (const target of [3, 7, 38, 113, 375]) assert.equal(totalBars(fitPiece(piece, target)), target);
});

test("fitPiece: ningún bloque baja de 1 compás, aunque se pase del tiempo", () => {
  const piece = [{ scene: 1, bars: 1 }, { scene: 2, bars: 200 }, { scene: 3, bars: 1 }];
  assert.deepEqual(bars(fitPiece(piece, 10)), [1, 8, 1]);
  assert.deepEqual(bars(fitPiece(piece, 2)), [1, 1, 1]);
  assert.deepEqual(fitPiece([], 100), []);
});

test("takeToPiece: cada lanzamiento dura hasta el siguiente", () => {
  assert.deepEqual(takeToPiece([{ scene: 1, bar: 0 }, { scene: 2, bar: 4 }, { scene: 1, bar: 12 }], 20), [
    { scene: 1, bars: 4 }, { scene: 2, bars: 8 }, { scene: 1, bars: 8 },
  ]);
});

test("takeToPiece: une la misma escena repetida, saca las de 0 y la última dura al menos 1", () => {
  assert.deepEqual(takeToPiece([{ scene: 1, bar: 0 }, { scene: 1, bar: 4 }, { scene: 2, bar: 8 }, { scene: 3, bar: 8 }], 8), [
    { scene: 1, bars: 8 }, { scene: 3, bars: 1 },
  ]);
  assert.deepEqual(takeToPiece([], 8), []);
});

test("sceneLayer: guarda el sonido, no el volumen del canal, el mute ni Follow", () => {
  const saved = sceneLayer(LAYER);
  for (const key of ["channelLevel", "muted", "follow"]) assert.ok(!(key in saved));
  assert.deepEqual({ ...saved, channelLevel: 4, muted: false, follow: false }, LAYER);
  saved.pattern[0][0] = true;
  assert.equal(LAYER.pattern[0][0], false);   // es una copia
});

test("sameLayers: compara solo el sonido", () => {
  assert.ok(sameLayers(ORIGINALS, ORIGINALS.map((l) => ({ ...l, channelLevel: 1, muted: true }))));
  assert.ok(!sameLayers(ORIGINALS, ORIGINALS.map((l) => ({ ...l, octave: 1 }))));
  assert.ok(sameLayers(ORIGINALS.map(sceneLayer), ORIGINALS.map((l) => cleanLayer(sceneLayer(l), l))));   // ida y vuelta por lo guardado
});

test("freeId: el número libre más bajo, o null si no hay lugar", () => {
  assert.equal(freeId([]), 1);
  assert.equal(freeId([{ id: 1 }, { id: 3 }]), 2);
  assert.equal(freeId(Array.from({ length: MAX_SCENES }, (_, i) => ({ id: i + 1 }))), null);
});

test("cleanScenes: lo bueno vuelve igual, lo roto se arregla o se saca", () => {
  assert.deepEqual(cleanScenes([scene(1), scene(2)], ORIGINALS), [scene(1), scene(2)]);
  for (const bad of [undefined, null, "x", {}]) assert.deepEqual(cleanScenes(bad, ORIGINALS), []);
  assert.deepEqual(cleanScenes([null, scene(0), scene(9), scene(1.5), scene(3), scene(3), { id: 4 }], ORIGINALS).map((s) => s.id), [3]);
  const [fixed] = cleanScenes([{ ...scene(1), on: "si" }], ORIGINALS);
  assert.deepEqual(fixed.on, [false, false, false, false]);
  const broken = scene(1);
  broken.layers[1] = { octave: 99 };
  assert.deepEqual(cleanScenes([broken], ORIGINALS)[0].layers[1], sceneLayer(LAYER));
});

test("cleanPiece: solo bloques de escenas que existen y con compases válidos", () => {
  const saved = [{ scene: 1, bars: 16 }, { scene: 7, bars: 8 }, { scene: 1, bars: 0 }, { scene: 1, bars: 2.5 }, null, { scene: 1, bars: 9999 }];
  assert.deepEqual(cleanPiece(saved, [scene(1)]), [{ scene: 1, bars: 16 }]);
  assert.deepEqual(cleanPiece("x", [scene(1)]), []);
});

test("los faders guardan de a 0,1", () => {
  assert.equal(cleanLayer({ channelLevel: 3.4 }, LAYER).channelLevel, 3.4);
  assert.equal(cleanLayer({ channelLevel: 3.14159 }, LAYER).channelLevel, 3.14);
  for (const bad of [-1, 5.1, NaN, "3"]) assert.equal(cleanLayer({ channelLevel: bad }, LAYER).channelLevel, 4);
  assert.equal(cleanAmbient({ level: 2.5 }).level, 2.5);
});
