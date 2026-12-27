/* ============================================
   Tests — Vuelta de Google
   ============================================ */

import test from "node:test";
import assert from "node:assert/strict";
import { parseAuthReturn } from "../src/utils/auth-return.js";

test("una pantalla de la app no es una vuelta de Google", () => {
  assert.equal(parseAuthReturn(""), null);
  assert.equal(parseAuthReturn("#/terrario/01"), null);
});

test("con los tokens, salió bien", () => {
  assert.deepEqual(parseAuthReturn("#access_token=abc&expires_in=3600&refresh_token=x"), { ok: true, token: "abc" });
});

test("con un error, dice cuál", () => {
  assert.deepEqual(
    parseAuthReturn("#error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed"),
    { ok: false, code: "signup_disabled" }
  );
  assert.deepEqual(parseAuthReturn("#error=access_denied"), { ok: false, code: "access_denied" });
});
