/* ============================================
   Tests — MIDI input
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLiveMessage } from "../src/utils/midi.js";
import { listenMidi } from "../src/audio/midi-input.js";

test("parseLiveMessage: on, off, velocity 0, all notes off y lo que no interesa", () => {
  assert.deepEqual(parseLiveMessage([0x91, 60, 100]), { type: "on", channel: 1, midi: 60, velocity: 100 });
  assert.deepEqual(parseLiveMessage([0x80, 60, 40]), { type: "off", channel: 0, midi: 60 });
  assert.deepEqual(parseLiveMessage([0x90, 60, 0]), { type: "off", channel: 0, midi: 60 });
  assert.deepEqual(parseLiveMessage([0xb2, 123, 0]), { type: "alloff", channel: 2 });
  assert.equal(parseLiveMessage([0xb0, 1, 64]), null);
  assert.equal(parseLiveMessage([0xf8]), null);
});

// Un MIDIAccess de mentira: lo justo que usa listenMidi
function fakeAccess() {
  const input = { id: "a", name: "Biodata", state: "connected", onmidimessage: null };
  return { access: { inputs: new Map([["a", input]]), onstatechange: null }, input, send: (...data) => input.onmidimessage?.({ data }) };
}

function listen() {
  const fake = fakeAccess();
  const log = [];
  let devices = [];
  const close = listenMidi(fake.access, {
    onNote: (midi) => { log.push(`on ${midi}`); return () => log.push(`off ${midi}`); },
    onDevices: (names) => { devices = names; },
  });
  return { ...fake, log, close, devices: () => devices };
}

test("listenMidi: cada nota se apaga con su off, y repetida no queda colgada", () => {
  const { send, log, devices } = listen();
  assert.deepEqual(devices(), ["Biodata"]);
  send(0x90, 60, 90);
  send(0x90, 60, 90);
  send(0x80, 60, 0);
  send(0x80, 60, 0);
  assert.deepEqual(log, ["on 60", "off 60", "on 60", "off 60"]);
});

test("listenMidi: al desenchufar se apaga lo que sonaba", () => {
  const { access, input, send, log, devices } = listen();
  send(0x90, 64, 90);
  input.state = "disconnected";
  access.onstatechange();
  assert.deepEqual(log, ["on 64", "off 64"]);
  assert.deepEqual(devices(), []);
});

test("listenMidi: close apaga todo y deja de escuchar", () => {
  const { send, log, close } = listen();
  send(0x90, 67, 90);
  close();
  send(0x90, 69, 90);
  assert.deepEqual(log, ["on 67", "off 67"]);
});

test("listenMidi: cada aparato tiene su lugar y no se mueve mientras sigue enchufado", () => {
  const input = (id) => ({ id, name: `Biodata ${id}`, state: "connected", onmidimessage: null });
  const [a, b, c] = ["a", "b", "c"].map(input);
  const access = { inputs: new Map([["a", a]]), onstatechange: null };
  const notes = [];
  let places = [];
  listenMidi(access, {
    onNote: (midi, velocity, slot) => { notes.push(`${midi}→${slot}`); return () => {}; },
    onDevices: (names, slots) => { places = slots; },
  });
  const send = (from, midi) => from.onmidimessage({ data: [0x90, midi, 90] });
  assert.deepEqual(places, ["Biodata a", null]);
  access.inputs.set("b", b);
  access.onstatechange();
  assert.deepEqual(places, ["Biodata a", "Biodata b"]);
  send(a, 60);
  send(b, 62);
  a.state = "disconnected";
  access.onstatechange();
  assert.deepEqual(places, [null, "Biodata b"]);
  send(b, 64);
  access.inputs.set("c", c);
  access.onstatechange();
  assert.deepEqual(places, ["Biodata c", "Biodata b"]);
  assert.deepEqual(notes, ["60→0", "62→1", "64→1"]);
});
