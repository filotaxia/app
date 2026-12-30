/* ============================================
   Tests — Sequencer
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { WAVES, ROWS, SCALES, DIRECTIONS, sharedValue, harmonicsOf, partialsOf, wavePoints, randomPattern, stepOrder, stepAt, lfoWave, lfoOctave, lfoLevel, cleanLayer, cleanAmbient, cleanGlobals, cleanVoices, chooseVoice, envTimes } from "../src/utils/sequencer.js";

const ORIGINAL = {
  pattern: Array.from({ length: 5 }, (_, r) => Array.from({ length: 16 }, (_, c) => r === 4 && c === 0)),
  stepVolume: new Array(16).fill(3),
  stepOn: new Array(16).fill(true),
  channelLevel: 4, muted: false, follow: false, resolution: "8n", length: 8, direction: "forward", scale: "pentatonic-major", swing: 0, octave: 0,
  fx: { reverb: 2, eco: 0, filtro: 0, paneo: 0, tremolo: 0, tono: 0 },
  plant: null, instrument: "synth", env: { attack: 1, decay: 1, sustain: 1, release: 2 }, wave: { base: "triangle", harmonics: null }, noise: { type: "white", amount: 0 },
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

test("stepOrder: una vuelta en cada dirección", () => {
  assert.deepEqual(stepOrder("forward", 4), [0, 1, 2, 3]);
  assert.deepEqual(stepOrder("backward", 4), [3, 2, 1, 0]);
  assert.deepEqual(stepOrder("pingpong", 4), [0, 1, 2, 3, 2, 1]);   // las puntas suenan una sola vez
  assert.deepEqual(stepOrder("pingpong", 2), [0, 1]);
  for (const direction of DIRECTIONS) assert.deepEqual(stepOrder(direction, 1), [0]);
});

test("stepAt: random sortea entre los steps en uso; las otras siguen su orden", () => {
  assert.equal(stepAt("backward", [3, 2, 1, 0], 1, () => 0.99), 2);
  assert.equal(stepAt("random", [0, 1, 2, 3], 1, () => 0), 0);
  assert.equal(stepAt("random", [0, 1, 2, 3], 1, () => 0.99), 3);
});

test("SCALES: 5 notas cada una, desde la raíz, de grave a aguda y dentro de la octava", () => {
  for (const [name, intervals] of Object.entries(SCALES)) {
    assert.equal(intervals.length, ROWS, name);
    assert.equal(intervals[0], 0, name);
    assert.ok(intervals.every((n, i) => Number.isInteger(n) && n < 12 && (i === 0 || n > intervals[i - 1])), name);
  }
});

test("sharedValue: el valor si las capas coinciden, vacío si no", () => {
  assert.equal(sharedValue(["random", "random", "random"]), "random");
  assert.equal(sharedValue(["random", "forward", "random"]), "");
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
  Object.assign(saved, { channelLevel: 0, muted: true, follow: true, resolution: "16n", length: 13, direction: "pingpong", scale: "hirajoshi", swing: 30, octave: -2 });
  saved.pattern[0][12] = true;
  saved.stepOn[3] = false;
  saved.lfo = { target: "eco", rate: 4, amount: 5 };
  saved.wave = { base: "square", harmonics: [100, 0, 58, 20, 0, 0, 0, 0] };
  assert.deepEqual(cleanLayer(saved, ORIGINAL), saved);
});

test("cleanLayer: lo que no sirve vuelve al original, campo por campo", () => {
  assert.deepEqual(cleanLayer(undefined, ORIGINAL), ORIGINAL);
  assert.deepEqual(cleanLayer("roto", ORIGINAL), ORIGINAL);
  const broken = {
    pattern: [[true]], stepVolume: [9], stepOn: null, channelLevel: 80, muted: "si", follow: 1, resolution: "3n", length: 32, direction: "diagonal", scale: "toString", swing: 7,
    octave: 1.5, fx: { reverb: -1, eco: 4 }, wave: { base: "ruido", harmonics: [1] }, noise: { type: "violeta", amount: 6 }, lfo: { target: "tempo", rate: 9, amount: null },
  };
  assert.deepEqual(cleanLayer(broken, ORIGINAL), { ...ORIGINAL, fx: { ...ORIGINAL.fx, eco: 4 } });
});

test("cleanLayer: el instrumento guardado se conserva, y lo de antes queda en Synth", () => {
  assert.equal(cleanLayer({ instrument: "piano" }, ORIGINAL).instrument, "piano");
  assert.equal(cleanLayer({}, ORIGINAL).instrument, "synth");
  assert.equal(cleanLayer({ instrument: "banjo" }, ORIGINAL).instrument, "synth");
});

test("cleanLayer: el ruido guardado se conserva, y lo de antes arranca sin ruido", () => {
  assert.deepEqual(cleanLayer({ noise: { type: "brown", amount: 3 } }, ORIGINAL).noise, { type: "brown", amount: 3 });
  assert.deepEqual(cleanLayer({ length: 4 }, ORIGINAL).noise, { type: "white", amount: 0 });
});

test("cleanLayer: armónicos rotos dejan la onda pura", () => {
  const wave = (harmonics) => cleanLayer({ wave: { base: "sine", harmonics } }, ORIGINAL).wave;
  for (const bad of [[100], new Array(8).fill(101), new Array(8).fill(0.5), "x"]) assert.deepEqual(wave(bad), { base: "sine", harmonics: null });
});

test("cleanLayer: la capa de la planta guarda la planta y su onda modulada", () => {
  const original = { ...ORIGINAL, plant: "Haworthia Attenuata" };
  const plants = ["Haworthia Attenuata", "Crassula Ovata"];
  const clean = (saved) => cleanLayer(saved, original, plants);
  assert.equal(clean({ plant: "Crassula Ovata" }).plant, "Crassula Ovata");
  assert.equal(clean({ plant: "Rosa" }).plant, "Haworthia Attenuata");
  const wave = { base: "sine", harmonics: [100, 0, 40, 0, 0, 0, 0, 0] };
  assert.deepEqual(clean({ plant: "Crassula Ovata", wave }).wave, wave);
  assert.deepEqual(clean({ plant: "Crassula Ovata", wave: null }).wave, ORIGINAL.wave);   // lo guardado antes de poder modularla
  assert.equal(cleanLayer({ plant: "Crassula Ovata" }, ORIGINAL, plants).plant, null);
});

test("harmonicsOf: las barras de cada onda básica dibujan casi la misma onda", () => {
  for (const base of WAVES) {
    const harmonics = harmonicsOf(base);
    assert.equal(harmonics.length, 8);
    assert.equal(harmonics[0], 100);
    const pure = wavePoints({ base, harmonics: null }, 64);
    const summed = wavePoints({ base, harmonics }, 64);
    const error = pure.reduce((sum, y, i) => sum + Math.abs(y - summed[i]), 0) / 64;
    assert.ok(error < 0.25, `${base}: ${error}`);
  }
  assert.ok(partialsOf({ base: "triangle", harmonics: harmonicsOf("triangle") })[2] < 0);
});

test("wavePoints: nunca pasa de -1 a 1, y sin armónicos queda plana", () => {
  const points = wavePoints({ base: "sine", harmonics: new Array(8).fill(100) }, 200);
  assert.ok(Math.max(...points.map(Math.abs)) <= 1);
  assert.ok(wavePoints({ base: "sine", harmonics: new Array(8).fill(0) }, 20).every((y) => y === 0));
});

test("cleanAmbient y cleanGlobals", () => {
  const texture = { speed: 3, pitch: 0, grain: 0 };
  assert.deepEqual(cleanAmbient(null), { level: 4, muted: false, recording_id: null, ...texture });
  assert.deepEqual(cleanAmbient({ level: 2, muted: true, recording_id: "abc", speed: 1, pitch: -7, grain: 5 }), { level: 2, muted: true, recording_id: "abc", speed: 1, pitch: -7, grain: 5 });
  assert.deepEqual(cleanAmbient({ speed: 9, pitch: 30, grain: -1 }), { level: 4, muted: false, recording_id: null, ...texture });
  assert.deepEqual(cleanGlobals({ tempo: 999, master: 0 }), { tempo: 150, master: 0 });
  assert.equal(cleanGlobals({ room: "enorme" }).room, "enorme");
  assert.equal("room" in cleanGlobals({ room: "catedral" }), false);
});

test("voces de los dos Biodata: distintas siempre, y al repetir se intercambian", () => {
  assert.deepEqual(cleanVoices(undefined), [0, 2]);
  assert.deepEqual(cleanVoices({ voice: 2 }), [2, 0]);
  assert.deepEqual(cleanVoices({ voice: 1, voice2: 1 }), [1, 2]);
  assert.deepEqual(cleanVoices({ voice: 1, voice2: 0 }), [1, 0]);
  assert.deepEqual(chooseVoice([0, 2], 0, 2), [2, 0]);
  assert.deepEqual(chooseVoice([0, 2], 1, 1), [0, 1]);
});

test("envolvente: se guarda, y lo de antes queda con la de siempre", () => {
  const env = { attack: 5, decay: 4, sustain: 3, release: 0 };
  assert.deepEqual(cleanLayer({ env }, ORIGINAL).env, env);
  // Lo guardado antes tenía solo attack y release
  assert.deepEqual(cleanLayer({ env: { attack: 5, release: 0 } }, ORIGINAL).env, { ...ORIGINAL.env, attack: 5, release: 0 });
  assert.deepEqual(cleanLayer({ env: { attack: 9 } }, ORIGINAL).env, ORIGINAL.env);
  assert.deepEqual(envTimes(ORIGINAL.env), { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.8 });
});
