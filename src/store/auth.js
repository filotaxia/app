/* ============================================
   Store — Auth
   ============================================ */

// Entrar con Google (la pantalla de bienvenida del onboarding,
// views/bienvenida). Supabase Auth hace todo el ida y vuelta con Google:
// la app solo manda al teléfono a /auth/v1/authorize?provider=google, que
// redirige a la pantalla de Google para elegir la cuenta (accounts.google.com).
// Después Google vuelve a Supabase y Supabase vuelve a la app. Para eso, la
// dirección de la app tiene que estar en el panel de Supabase, en
// Authentication → URL Configuration (Site URL y Redirect URLs); si no está,
// Supabase manda al Site URL, que de fábrica es http://localhost:3000.
//
// Supabase usa el hash de la dirección de vuelta para dejar los tokens, así
// que no se le puede pedir "volvé a #/terrario/01": la pantalla se anota en
// el store antes de salir y main.js la recupera al volver.
//
//   await startGoogleSignIn("#/terrario/01")  → anota adónde volver y va a Google
//   await finishGoogleSignIn()                → al arrancar: null si no se viene
//                                               de Google; si no, { ok, code }
//   await signOut()                           → olvida el perfil de este teléfono
//
// De la sesión solo se guarda el perfil (nombre, mail y foto, clave
// `profile`) para mostrarlo en #/perfil; el token se usa una vez para pedirlo
// y se descarta: la app no puede escribir nada en Supabase. En el proyecto
// están cerradas las altas nuevas ("disable_signup", lo pide el panel
// /admin/), así que una cuenta de Google que no exista en Authentication →
// Users vuelve con un error.

import { get, set } from "./store.js";
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";
import { parseAuthReturn } from "../utils/auth-return.js";

export async function startGoogleSignIn(returnHash) {
  await set("auth_return", returnHash);
  const params = new URLSearchParams({
    provider: "google",
    redirect_to: location.origin + location.pathname,   // la app, sin el hash
  });
  location.href = `${SUPABASE_URL}/auth/v1/authorize?${params}`;
}

export async function finishGoogleSignIn() {
  const result = parseAuthReturn(location.hash);
  if (!result) return null;
  // Saca los tokens de la dirección y pone la pantalla anotada
  let returnHash = (await get("auth_return")) ?? "#/inicio";
  history.replaceState(null, "", location.pathname + returnHash);   // ya, sin esperar
  await set("auth_return", null);

  if (result.ok) {
    const profile = await fetchProfile(result.token);
    if (profile) {
      await set("profile", profile);
      returnHash = "#/perfil";   // entró: se muestra su perfil
      history.replaceState(null, "", location.pathname + returnHash);
    }
  }
  return { ok: result.ok, code: result.code };
}

export const signOut = () => set("profile", null);

async function fetchProfile(token) {
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const user = await response.json();
    const data = user.user_metadata ?? {};
    return { name: data.full_name ?? data.name ?? "", email: user.email ?? "", photo: data.avatar_url ?? data.picture ?? "" };
  } catch {
    return null;
  }
}
