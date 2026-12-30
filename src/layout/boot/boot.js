/* ============================================
   Layout — Boot
   ============================================ */

// La pantalla de arranque: la misma entrada que el preloader de filotaxia.com.
// El isotipo (las hojas) baja desde arriba y "Filotaxia" sube desde abajo,
// con "Armonía en Plantas" (acá sí, en el sitio no está). La animación es
// CSS (boot.css); este archivo solo decide cuándo empieza y cuándo se va.
//
// Arranca solo (primer <script type="module"> del body: corre antes que
// main.js) y se saca solo: a los BOOT_MS, Y cuando el router ya pintó la
// primera pantalla ("filotaxia:ready", de main.js).

const BOOT_MS = 2800;    // en el sitio el fade de salida empieza acá
const STILL_MS = 1800;   // con "reducir movimiento": el logo quieto

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Las dos imágenes del logo son máscaras CSS (views/inicio.css): si la
// animación empieza antes de que carguen, se anima un hueco
function loadMasks(boot) {
  const urls = [...boot.querySelectorAll(".splash__isotipo, .splash__logotipo")].map((el) => {
    const style = getComputedStyle(el);
    return (style.maskImage || style.webkitMaskImage).match(/url\("?(.*?)"?\)/)?.[1];
  });
  return Promise.all(urls.map((url) => new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = url;
  })));
}

export async function bindBoot(root) {
  const boot = root.querySelector("[data-boot]");
  if (!boot) return;

  let ready = false;
  let shownUntil = Infinity;    // hasta cuándo se ve, como mínimo
  let done = false;
  let timer = 0;

  function finish() {
    if (done) return;
    done = true;
    boot.addEventListener("transitionend", () => boot.classList.add("boot--done"), { once: true });
    boot.classList.add("boot--out");
    window.dispatchEvent(new Event("filotaxia:boot-out"));   // main.js: los avisos que esperan
  }

  function maybeFinish() {
    if (!ready || shownUntil === Infinity) return;
    clearTimeout(timer);
    timer = setTimeout(finish, Math.max(0, shownUntil - performance.now()));
  }

  // Antes del primer await: main.js puede avisar mientras cargan las imágenes
  window.addEventListener("filotaxia:ready", () => { ready = true; maybeFinish(); }, { once: true });

  await loadMasks(boot);
  boot.classList.add("boot--in");
  shownUntil = performance.now() + (reducedMotion() ? STILL_MS : BOOT_MS);
  maybeFinish();
}
