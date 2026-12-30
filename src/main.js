/* ============================================
   App — Main
   ============================================ */

// Punto de entrada de la app. Arranca en este orden:
//   1. apariencia (claro / oscuro / la del teléfono), antes de pintar
//   2. catálogo de terrarios (Supabase, o la copia guardada; ver store/catalog.js)
//   3. el reproductor chico de todo el sitio (layout/player-dock: necesita el
//      catálogo, y escucha al router desde la primera pantalla)
//   4. router (pinta la pantalla del hash actual)
//   5. service worker (app instalable y offline, ver sw.js)
//
// El loader de arranque (index.html, layout/boot/) ya está pintado y
// animándose de entrada (nada de esto lo espera): tapa la pantalla en
// blanco mientras carga el catálogo, que puede pedirle a Supabase. Él
// mismo decide cuándo sacarse (BOOT_MS como mínimo); acá solo se le avisa
// que ya se puede navegar.

import { get, subscribe } from "./store/store.js";
import { applyTheme } from "./utils/theme.js";
import { loadCatalog } from "./store/catalog.js";
import { finishGoogleSignIn } from "./store/auth.js";
import { toast } from "./components/toast/toast.js";
import { mountPlayerDock } from "./layout/player-dock/player-dock.js";
import { mountBottomNavTips } from "./layout/bottom-nav/bottom-nav.js";
import { mountMediaLoader } from "./components/loader/media-loader.js";
import { startRouter } from "./router.js";

applyTheme((await get("prefs")).theme);
subscribe("prefs", (prefs) => applyTheme(prefs.theme));

mountBottomNavTips();
mountMediaLoader();   // antes que las vistas: así ve cada foto y video que aparece

// Si se vuelve de elegir la cuenta de Google: antes del router, porque el
// hash trae los tokens y no una pantalla. El aviso espera a que se vaya el loader
const google = await finishGoogleSignIn();
if (google) {
  window.addEventListener("filotaxia:boot-out", () => toast(
    google.ok ? "Cuenta de Google confirmada."
      : google.code === "signup_disabled" ? "Esa cuenta de Google todavía no está habilitada."
        : "No se pudo entrar con Google. Probá de nuevo."
  ), { once: true });
}

await loadCatalog();
await mountPlayerDock();
await startRouter(document.querySelector("#view"));

window.dispatchEvent(new Event("filotaxia:ready"));

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("[sw]", error));
}
