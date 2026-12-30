/* ============================================
   Tests — Mixer
   ============================================ */

import test from "node:test";
import assert from "node:assert/strict";
import {
  levelDb, dbPosition, positionLevel, formatDb, measure, cleanMix, channelOf, removeReturn, newReturn, DB_FLOOR,
} from "../src/utils/mixer.js";

test("el fader: 5 es 0 dB arriba de todo, y 0 es silencio abajo", () => {
  assert.equal(levelDb(5), 0);
  assert.equal(levelDb(0), -Infinity);
  assert.equal(dbPosition(0), 1);
  assert.equal(dbPosition(-30), 0.5);
  assert.equal(dbPosition(-Infinity), 0);
  assert.equal(positionLevel(1), 5);
  assert.equal(positionLevel(0), 0);
  // Ida y vuelta: a media altura, -30 dB
  assert.ok(Math.abs(levelDb(positionLevel(0.5)) + 30) < 0.5);
});

test("los dB se muestran con coma y -inf abajo de todo", () => {
  assert.equal(formatDb(0), "0,0");
  assert.equal(formatDb(-6.02), "-6,0");
  assert.equal(formatDb(-Infinity), "-inf");
  assert.equal(formatDb(DB_FLOOR), "-inf");
});

test("pico y promedio de una onda", () => {
  const { peak, rms } = measure([0.5, -0.5, 0.5, -0.5]);
  assert.ok(Math.abs(peak + 6.02) < 0.01);
  assert.ok(Math.abs(rms + 6.02) < 0.01);
  assert.equal(measure([0, 0]).peak, -Infinity);
});

test("sin nada guardado: un Reverb y un Delay, y ningún canal tocado", () => {
  const mix = cleanMix(undefined);
  assert.deepEqual(mix.returns.map(({ type }) => type), ["reverb", "delay"]);
  assert.deepEqual(mix.channels, {});
});

test("lo guardado se revisa: efectos que no existen, valores fuera de rango", () => {
  const mix = cleanMix({
    channels: { planta: { pan: 4, sends: [2, -1, 0.5] }, piedras: { pan: 0, sends: [] } },
    returns: [{ type: "toString" }, { type: "chorus", params: [9, 1], level: 2, muted: true, pan: -0.5 }],
  });
  assert.deepEqual(mix.channels, { planta: { pan: 1, sends: [1, 0, 0.5, 0] } });
  assert.deepEqual(mix.returns, [{ type: "chorus", params: [2, 1], level: 2, muted: true, pan: -0.5 }]);
  assert.deepEqual(cleanMix({ returns: [] }).returns, []);
  assert.equal(cleanMix({ returns: Array.from({ length: 7 }, () => newReturn("delay")) }).returns.length, 4);
});

test("al quitar un envío, los de atrás corren una letra en cada canal", () => {
  const mix = cleanMix(null);
  channelOf(mix, "planta").sends = [0.1, 0.7, 0, 0];
  removeReturn(mix, 0);
  assert.deepEqual(mix.returns.map(({ type }) => type), ["delay"]);
  assert.deepEqual(mix.channels.planta.sends, [0.7, 0, 0, 0]);
});
