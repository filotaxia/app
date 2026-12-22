/* ============================================
   Tests — Loop
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { makeLoop } from "../src/utils/loop.js";

const RATE = 1000;
const ramp = (n) => Float32Array.from({ length: n }, (_, i) => i / n);

test("makeLoop: el principio sigue justo donde termina el final", () => {
  const { channels: [out] } = makeLoop([ramp(4000)], RATE);
  assert.equal(out.length, 3500);   // medio segundo se funde
  assert.ok(Math.abs(out[0] - out[out.length - 1]) < 0.01);
});

test("makeLoop: nivela lo bajo y nunca satura", () => {
  const quiet = Float32Array.from({ length: 4000 }, (_, i) => 0.2 * Math.sin(i / 5));
  const loud = Float32Array.from({ length: 4000 }, () => 1);
  const max = (data) => data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(Math.abs(max(makeLoop([quiet], RATE).channels[0]) - 0.8) < 0.01);
  assert.ok(max(makeLoop([loud], RATE).channels[0]) <= 0.8001);
});

test("makeLoop: el silencio queda en silencio, sin amplificar el ruido de más", () => {
  const { channels: [silent], peaks } = makeLoop([new Float32Array(2000)], RATE);
  assert.ok(silent.every((v) => v === 0));
  assert.equal(peaks.length, 60);
  const { channels: [noise] } = makeLoop([new Float32Array(2000).fill(0.001)], RATE);
  assert.ok(Math.max(...noise) < 0.02);
});

test("makeLoop: estéreo", () => {
  assert.equal(makeLoop([ramp(2000), ramp(2000)], RATE).channels.length, 2);
});
