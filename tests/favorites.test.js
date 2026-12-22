/* ============================================
   Tests — Favorites
   ============================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { favoriteIds, toggleFavorite } from "../src/store/favorites.js";

test("el + agrega y saca, sin tocar los demás", async () => {
  assert.deepEqual(await favoriteIds(), []);
  assert.equal(await toggleFavorite("01"), true);
  assert.equal(await toggleFavorite("04"), true);
  assert.deepEqual(await favoriteIds(), ["01", "04"]);
  assert.equal(await toggleFavorite("01"), false);
  assert.deepEqual(await favoriteIds(), ["04"]);
});

test("dos botones tocados a la vez se guardan los dos", async () => {
  await Promise.all([toggleFavorite("02"), toggleFavorite("03")]);
  assert.deepEqual(await favoriteIds(), ["04", "02", "03"]);
});
