/* ============================================
   Store — Favorites
   ============================================ */

// Los terrarios agregados con el + en Colección. Viven en este teléfono.
//
//   await favoriteIds()          → ["04", "01"]
//   await toggleFavorite("04")   → true si quedó marcado, false si se sacó
//
// Cada fila guarda cuándo se marcó, como los escaneos (store/collection.js).

import { get, set } from "./store.js";

export async function favoriteIds() {
  return (await get("favorites")).map((row) => row.terrario_id);
}

// Los toques se guardan de a uno: si dos botones se tocan casi a la vez, el
// segundo espera al primero (si no, leería la lista vieja y lo pisaría)
let last = Promise.resolve();

export function toggleFavorite(terrarioId) {
  const result = last.then(() => toggle(terrarioId));
  last = result.catch(() => {});
  return result;
}

async function toggle(terrarioId) {
  const rows = await get("favorites");
  const others = rows.filter((row) => row.terrario_id !== terrarioId);
  const added = others.length === rows.length;
  if (added) others.push({ terrario_id: terrarioId, created_at: new Date().toISOString() });
  await set("favorites", others);
  return added;
}
