/* ============================================
   Utils — Vuelta de Google
   ============================================ */

// Al volver de elegir la cuenta de Google, Supabase deja el resultado en el
// hash de la URL, donde la app espera una pantalla:
//   #access_token=…            salió bien
//   #error=…&error_code=…      no se pudo (y por qué)
// Devuelve null si el hash no es una vuelta de Google (lo normal).
export function parseAuthReturn(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.has("access_token")) return { ok: true };
  if (params.has("error")) return { ok: false, code: params.get("error_code") ?? params.get("error") };
  return null;
}
