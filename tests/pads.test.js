/* ============================================
   Tests — Pads
   ============================================ */

import test from "node:test";
import assert from "node:assert/strict";
import { barsFor, stepIn, barIn, loopPosition, cleanPads, MAX_BARS } from "../src/utils/pads.js";

const BAR = 768;

test("al frenar quedan compases enteros, de 1 a 8", () => {
  assert.equal(barsFor(10, BAR), 1);
  assert.equal(barsFor(BAR, BAR), 1);
  assert.equal(barsFor(BAR + 40, BAR), 1);      // apenas tarde: cuenta como a tiempo
  assert.equal(barsFor(BAR * 1.5, BAR), 2);
  assert.equal(barsFor(BAR * 30, BAR), MAX_BARS);
});

test("el paso y el compás en que va", () => {
  assert.equal(stepIn(0, BAR), 0);
  assert.equal(stepIn(BAR - 1, BAR), 7);
  assert.equal(stepIn(BAR + 96, BAR), 1);
  assert.equal(barIn(0, BAR), 1);
  assert.equal(barIn(BAR * 2 + 1, BAR), 3);
});

test("por dónde va el loop, contando desde donde empezó", () => {
  assert.equal(loopPosition(96, 96, BAR), 0);
  assert.equal(loopPosition(96 + BAR / 2, 96, BAR), 0.5);
  assert.equal(loopPosition(0, BAR / 4, BAR), 0.75);
});

test("lo guardado: una escena incompleta se descarta", () => {
  const take = { id: "abc", bars: 2, tempo: 150, level: 4, reverb: 0.3, key: "planta", sampleRate: 48000 };
  const saved = { planta: [take, { ...take, bars: 20 }], piedras: [{ ...take, level: 0 }], otro: [take] };
  assert.deepEqual(cleanPads(saved), { planta: [take] });
  assert.deepEqual(cleanPads(null), {});
});

test("lo guardado antes (un loop por pad) pasa a ser su primera escena", () => {
  const take = { id: "abc", bars: 2, tempo: 150, level: 4, reverb: 0.3, key: "planta", sampleRate: 48000 };
  assert.deepEqual(cleanPads({ planta: { ...take, anchor: 96 } }), { planta: [take] });
});
