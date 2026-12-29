/* ============================================
   Store — Onboarding
   ============================================ */

// La Bienvenida (views/bienvenida) sale una sola vez: la primera que este
// teléfono escanea un terrario (o abre el sitio). Desde Ajustes se puede
// volver a ver cuando se quiera.
//
//   await onboardingSeen()      → true si ya la vio
//   await markOnboardingSeen()  → al salir de ella
//
// También cuenta como vista si este teléfono ya tiene un terrario conectado
// (antes salía en cada escaneo) o una cuenta de Google (solo se entra desde
// la Bienvenida).

import { get, set } from "./store.js";

export async function onboardingSeen() {
  if (await get("onboarding_seen")) return true;
  return (await get("links")).length > 0 || Boolean(await get("profile"));
}

export async function markOnboardingSeen() {
  await set("onboarding_seen", true);
}
