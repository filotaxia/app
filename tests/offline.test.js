/* ============================================
   Tests — Sin señal
   ============================================ */

// La app (y el Secuenciador) tiene que abrir sin señal: todo .js y .css que
// se carga debe estar en la lista SHELL de sw.js.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const shell = [...read("sw.js").match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]);

function walk(path, seen = new Set()) {
  if (seen.has(path)) return seen;
  seen.add(path);
  const pattern = path.endsWith(".js")
    ? /^\s*(?:import|export)\s[^"';]*?["'](\.{1,2}\/[^"']+)["']/gm
    : /@import url\(["']([^"']+)["']\)/g;
  for (const [, ref] of read(path).matchAll(pattern)) walk(join(dirname(path), ref), seen);
  return seen;
}

test("sw.js precarga todo el código y los estilos de la app", () => {
  const needed = new Set();
  for (const entry of ["src/main.js", "src/layout/boot/boot.js", "src/styles.css"]) walk(entry, needed);
  assert.deepEqual([...needed].filter((path) => !shell.includes(path)), []);
});

test("cada archivo de la lista existe (si falta uno, no se instala nada)", () => {
  assert.deepEqual(shell.filter((path) => path && !existsSync(join(root, path))), []);
});

test("el Secuenciador no pide Tone.js a internet", () => {
  const url = read("src/views/secuenciador/secuenciador.js").match(/TONE_URL = "([^"]+)"/)[1];
  assert.ok(shell.includes(url), url);
});
