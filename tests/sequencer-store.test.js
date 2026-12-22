/* ============================================
   Tests — Sequencer store
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSequencer, saveSequencer } from "../src/store/secuenciador.js";
import { set } from "../src/store/store.js";

test("sin nada guardado: los valores de siempre", async () => {
  assert.deepEqual(await loadSequencer(), { tempo: 150, master: 4, terrarios: {} });
});

test("guarda y vuelve a leer", async () => {
  const data = { tempo: 97, master: 2, terrarios: { "04": { layers: [], ambient: {} } } };
  await saveSequencer(data);
  assert.deepEqual(await loadSequencer(), data);
});

test("datos rotos: no rompen la pantalla", async () => {
  await set("sequencer", { tempo: "x", terrarios: [1] });
  assert.deepEqual(await loadSequencer(), { tempo: 150, master: 4, terrarios: {} });
  await set("sequencer", "roto");
  assert.deepEqual(await loadSequencer(), { tempo: 150, master: 4, terrarios: {} });
});
