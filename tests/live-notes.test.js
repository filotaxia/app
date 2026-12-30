/* ============================================
   Tests — Live notes
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createLiveNotes } from "../src/audio/live-notes.js";
import { SCALES, snapToScale, cleanLive, liveDefaults } from "../src/utils/sequencer.js";

// Un reloj de mentira (los pulsos se dan a mano) y un registro de lo que suena
function setup(settings) {
  const state = { resolution: "", length: 0, direction: "forward", swing: 0, ...settings };
  const log = [];
  let clock = null;
  class Clock {
    constructor(callback, hz) { this.callback = callback; this.frequency = { value: hz }; clock = this; }
    start() {}
    stop() {}
    dispose() { clock = null; }
  }
  const engine = createLiveNotes({
    Clock,
    now: () => 0,
    beatsAt: () => 0,
    tempo: () => 120,
    settings: () => state,
    modulate: () => ({ octaves: 0, gain: 1 }),
    attack: (midi) => { log.push(`on ${midi}`); return () => log.push(`off ${midi}`); },
    hit: (midi, duration, time) => log.push({ midi, duration, time }),
  });
  engine.start();
  const tick = (time = 0) => clock.callback(time);
  return { engine, state, log, tick, clock: () => clock };
}

const midis = (log) => log.map((entry) => entry.midi);

test("Pulse libre: suena al llegar y se apaga con su off", () => {
  const { engine, log, tick } = setup();
  const off = engine.note(60, 100);
  tick();
  off();
  assert.deepEqual(log, ["on 60", "off 60"]);
});

test("con Pulse, la nota espera al próximo pulso y dura uno", () => {
  const { engine, log, tick, clock } = setup({ resolution: "8n" });
  assert.equal(clock().frequency.value, 4);   // corcheas a 120 bpm
  engine.note(60, 100);
  assert.deepEqual(log, []);
  tick(1);
  tick(1.25);
  assert.deepEqual(log, [{ midi: 60, duration: 0.25, time: 1 }]);
});

test("con Steps, las últimas N notas dan vueltas en el orden de Direction", () => {
  const { engine, state, log, tick } = setup({ resolution: "8n", length: 3 });
  [60, 62, 64, 65].forEach((midi) => engine.note(midi, 100));   // la 60 sale: entran 3
  for (let i = 0; i < 4; i++) tick();
  assert.deepEqual(midis(log), [62, 64, 65, 62]);
  log.length = 0;
  state.direction = "backward";
  for (let i = 0; i < 3; i++) tick();
  assert.deepEqual(midis(log), [64, 62, 65]);
});

test("Swing atrasa un pulso de cada dos", () => {
  const { engine, log, tick } = setup({ resolution: "8n", length: 1, swing: 40 });
  engine.note(60, 100);
  tick(1);
  tick(2);
  assert.deepEqual(log.map((entry) => entry.time), [1, 2.05]);
});

test("stop olvida la vuelta", () => {
  const { engine, log, tick } = setup({ resolution: "8n", length: 4 });
  engine.note(60, 100);
  engine.stop();
  engine.start();
  tick();
  assert.deepEqual(log, []);
});

test("snapToScale: la más cercana de la escala, desde la raíz en cualquier octava", () => {
  const major = SCALES["pentatonic-major"];   // 0 2 4 7 9
  assert.equal(snapToScale(60, 72, major), 60);
  assert.equal(snapToScale(61, 72, major), 60);   // entre dos, la de abajo
  assert.equal(snapToScale(65, 72, major), 64);
  assert.equal(snapToScale(71, 72, major), 72);
  assert.equal(snapToScale(62, 67, major), 62);   // en Sol: Re está
});

test("cleanLive: acepta Pulse, Steps y Escala libres; lo roto vuelve al original", () => {
  const original = liveDefaults({
    pattern: [], stepVolume: [], stepOn: [], channelLevel: 4, muted: false, follow: false, resolution: "8n", length: 8,
    direction: "forward", scale: "major", swing: 0, octave: 0, fx: {}, plant: null,
    env: { attack: 1, decay: 1, sustain: 1, release: 2 }, wave: { base: "sine", harmonics: null }, noise: { type: "white", amount: 0 }, lfo: { target: "", rate: 2, amount: 3 },
  });
  const free = cleanLive({ resolution: "", length: 0, scale: "" }, original);
  assert.deepEqual([free.resolution, free.length, free.scale], ["", 0, ""]);
  const set = cleanLive({ resolution: "16n", length: 5, scale: "insen" }, original);
  assert.deepEqual([set.resolution, set.length, set.scale], ["16n", 5, "insen"]);
  const broken = cleanLive({ resolution: "3n", length: 40, scale: "x" }, original);
  assert.deepEqual([broken.resolution, broken.length, broken.scale], ["", 0, ""]);
});
