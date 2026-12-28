/* ============================================
   Tests — Historia
   ============================================ */

import test from "node:test";
import assert from "node:assert/strict";
import { storyWithAges } from "../src/utils/story.js";

const story = "TR02 es un sistema vivo. Tiene 140 días de vida.";

test("con la fecha de creación, cuenta los días", () => {
  assert.equal(
    storyWithAges(story, "2026-06-03", "2026-07-22", "2026-10-21"),
    "TR02 es un sistema vivo. Fue creado hace 140 días y grabado hace 91 días."
  );
});

test("sin fecha de creación (o con una futura), queda como está", () => {
  assert.equal(storyWithAges(story, undefined, "2026-07-22", "2026-10-21"), story);
  assert.equal(storyWithAges(story, "2027-01-01", "2026-07-22", "2026-10-21"), story);
});
