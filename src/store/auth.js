/* ============================================
   Store — Auth
   ============================================ */

// Entrar con Google (la pantalla de bienvenida del onboarding,
// views/bienvenida). Supabase Auth hace todo el ida y vuelta con Google:
// la app solo manda al teléfono a /auth/v1/authorize?provider=google, que
// redirige a la pantalla de Google para elegir la cuenta (accounts.google.com).
// Después Google vuelve a Supabase y Supabase vuelve a `redirect_to` (tiene
// que estar en Authentication → URL Configuration → Redirect URLs; si no, usa
// el Site URL del proyecto).
//
// Por ahora llega hasta ahí: la app no guarda la sesión de vuelta (no hay
// cuentas todavía) y en el proyecto están cerradas las altas nuevas
// ("disable_signup", lo pide el panel /admin/), así que una cuenta de Google
// que no exista en Authentication → Users vuelve con un error.

import { SUPABASE_URL } from "./supabase-config.js";

// Adónde vuelve después de Google: la app misma (sin el hash)
function appURL() {
  return location.origin + location.pathname;
}

export function googleSignInURL(redirectTo = appURL()) {
  const params = new URLSearchParams({ provider: "google", redirect_to: redirectTo });
  return `${SUPABASE_URL}/auth/v1/authorize?${params}`;
}
