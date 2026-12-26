/* ============================================
   Tests — Sequencer store
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSequencer, saveSequencer } from "../src/store/secuenciador.js";
import { set } from "../src/store/store.js";

const EMPTY = { tempo: 150, master: 4, layers: null, ambient: null };

test("sin nada guardado: los valores de siempre", async () => {
  assert.deepEqual(await loadSequencer(), EMPTY);
});

test("guarda y vuelve a leer", async () => {
  const data = { tempo: 97, master: 2, layers: [{ plant: "Aloe Aristata" }], ambient: { level: 3 } };
  await saveSequencer(data);
  assert.deepEqual(await loadSequencer(), data);
});

test("las escenas y la pieza vuelven; si están rotas, no", async () => {
  const data = { ...EMPTY, scenes: [{ id: 1 }], piece: [{ scene: 1, bars: 4 }] };
  await saveSequencer(data);
  assert.deepEqual(await loadSequencer(), data);
  await saveSequencer({ ...EMPTY, scenes: "x", piece: 3 });
  assert.deepEqual(await loadSequencer(), EMPTY);
});

test("lo de antes (uno por terrario): sigue con el primero y no borra el resto", async () => {
  const terrarios = { "04": { layers: [{ length: 4 }], ambient: { level: 1 } }, "02": { layers: [{ length: 9 }], ambient: { level: 2 } } };
  await set("sequencer", { tempo: 97, master: 2, terrarios });
  const data = await loadSequencer();
  assert.deepEqual(data, { tempo: 97, master: 2, layers: [{ length: 9 }], ambient: { level: 2 }, terrarios });
  // Ya guardado con la forma nueva, aunque sea sin cambios, manda lo nuevo
  await saveSequencer({ ...data, layers: null, ambient: null });
  assert.deepEqual(await loadSequencer(), { ...EMPTY, tempo: 97, master: 2, terrarios });
});

test("datos rotos: no rompen la pantalla", async () => {
  await set("sequencer", { tempo: "x", terrarios: [1], layers: "x", ambient: 3 });
  assert.deepEqual(await loadSequencer(), EMPTY);
  await set("sequencer", "roto");
  assert.deepEqual(await loadSequencer(), EMPTY);
});
