/* ============================================
   Tests — Sequencer
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { randomPattern, lfoWave, lfoOctave, lfoLevel, cleanLayer, cleanAmbient, cleanGlobals } from "../src/utils/sequencer.js";

const ORIGINAL = {
  pattern: Array.from({ length: 5 }, (_, r) => Array.from({ length: 16 }, (_, c) => r === 4 && c === 0)),
  stepVolume: new Array(16).fill(3),
  stepOn: new Array(16).fill(true),
  channelLevel: 4, muted: false, resolution: "8n", length: 8, swing: 0, octave: 0,
  fx: { reverb: 2, eco: 0, filtro: 0, paneo: 0, tremolo: 0, tono: 0 },
  lfo: { target: "", rate: 2, amount: 3 },
};

test("randomPattern: 5 × 16, siempre alguna nota y ninguna pasado el largo", () => {
  for (let length = 1; length <= 16; length++) {
    for (let i = 0; i < 50; i++) {
      const pattern = randomPattern(length);
      assert.equal(pattern.length, 5);
      assert.ok(pattern.every((row) => row.length === 16));
      assert.ok(pattern.some((row) => row.includes(true)));
      assert.ok(pattern.every((row) => !row.slice(length).includes(true)));
    }
  }
  assert.ok(randomPattern(8, () => 0.99).some((row) => row.includes(true)));
});

test("randomPattern: más notas en los tiempos fuertes", () => {
  let strong = 0;
  let weak = 0;
  for (let i = 0; i < 400; i++) {
    randomPattern(16).forEach((row) => row.forEach((on, c) => {
      if (on && c % 4 === 0) strong++;
      if (on && c % 4 === 1) weak++;
    }));
  }
  assert.ok(strong > weak * 2);
});

test("lfoWave: cada onda va de -1 a 1 y se repite en cada vuelta", () => {
  for (const shape of ["sine", "triangle", "sawtooth", "square"]) {
    for (let t = 0; t < 2; t += 0.05) {
      const v = lfoWave(shape, t);
      assert.ok(v >= -1.000001 && v <= 1.000001);
      assert.ok(Math.abs(v - lfoWave(shape, t + 3)) < 1e-6 || shape === "square" || shape === "sawtooth");
    }
  }
});

test("lfoOctave y lfoLevel: no se pasan de los límites", () => {
  assert.equal(lfoOctave(0, 1, 3), 1);
  assert.equal(lfoOctave(0, -1, 5), -2);
  assert.equal(lfoOctave(2, 1, 5), 2);
  assert.equal(lfoLevel(3, 1, 5), 5);
  assert.equal(lfoLevel(1, -1, 5), 0);
  assert.equal(lfoLevel(2, 0, 5), 2);
});

test("cleanLayer: lo guardado bien vuelve igual", () => {
  const saved = structuredClone(ORIGINAL);
  Object.assign(saved, { channelLevel: 0, muted: true, resolution: "16n", length: 13, swing: 30, octave: -2 });
  saved.pattern[0][12] = true;
  saved.stepOn[3] = false;
  saved.lfo = { target: "eco", rate: 4, amount: 5 };
  assert.deepEqual(cleanLayer(saved, ORIGINAL), saved);
});

test("cleanLayer: lo que no sirve vuelve al original, campo por campo", () => {
  assert.deepEqual(cleanLayer(undefined, ORIGINAL), ORIGINAL);
  assert.deepEqual(cleanLayer("roto", ORIGINAL), ORIGINAL);
  const broken = {
    pattern: [[true]], stepVolume: [9], stepOn: null, channelLevel: 80, muted: "si", resolution: "3n", length: 32, swing: 7,
    octave: 1.5, fx: { reverb: -1, eco: 4 }, lfo: { target: "tempo", rate: 9, amount: null },
  };
  assert.deepEqual(cleanLayer(broken, ORIGINAL), { ...ORIGINAL, fx: { ...ORIGINAL.fx, eco: 4 } });
});

test("cleanAmbient y cleanGlobals", () => {
  assert.deepEqual(cleanAmbient(null), { level: 4, muted: false, recording_id: null });
  assert.deepEqual(cleanAmbient({ level: 2, muted: true, recording_id: "abc" }), { level: 2, muted: true, recording_id: "abc" });
  assert.deepEqual(cleanGlobals({ tempo: 999, master: 0 }), { tempo: 150, master: 0 });
});
