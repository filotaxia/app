/* ============================================
   Views — Bienvenida (ilustraciones)
   ============================================ */

// Lo que muestra el teléfono de la pantalla 2 del onboarding (la 1 es el
// video de bienvenida.js; la 3 son capturas de la app, ver
// bienvenida-telefonos.js):
//
//   leafWaveHTML    2 · la relación hoja → onda de Formas (views/formas-ondas,
//                   el cuadro "antes / después"): la hoja a la izquierda de
//                   la línea y su onda a la derecha. Acá la línea va y viene
//                   sola (CSS) y bindLeafWave() pasa por las cuatro formas;
//                   abajo, un punto por forma marca en cuál está.
//
// Va en la pantalla del teléfono (illustrationPhone), a su escala: 232px de ancho.

import { LEAVES, WAVE_NAMES } from "../../content/plantas.js";

// ============================================
// 2 · Hoja → onda
// ============================================

const SHAPES = Object.keys(LEAVES);
const LEAF_DIR = "src/assets/images/hojas/";

const shapeText = (key) => {
  const { label, wave } = LEAVES[key];
  return { leaf: label, wave: WAVE_NAMES[wave], waveKey: wave };
};

export const leafWaveHTML = (() => {
  const first = shapeText(SHAPES[0]);
  return `
  <div class="onb-leafwave-wrap">
  <div class="onb-leafwave" data-leafwave>
    <div class="onb-leafwave__layer">
      <span class="onb-leafwave__wave leaf-wave__icon leaf-wave__icon--${first.waveKey}" data-wave></span>
      <span class="onb-leafwave__tag onb-leafwave__tag--wave"><span class="onb-leafwave__caption">onda</span> <span data-wave-name>${first.wave}</span></span>
    </div>
    <div class="onb-leafwave__layer onb-leafwave__layer--leaf">
      <img class="onb-leafwave__leaf" src="${LEAF_DIR}${SHAPES[0]}.webp" alt="" decoding="async" data-leaf>
      <span class="onb-leafwave__tag"><span class="onb-leafwave__caption">hoja</span> <span data-leaf-name>${first.leaf}</span></span>
    </div>
    <span class="onb-leafwave__grip">
      <span class="onb-leafwave__knob">
        <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
          <path d="M5 1 1 5l4 4M11 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
    </span>
  </div>
  <div class="onb-leafwave__dots" aria-hidden="true">
    ${SHAPES.map((_, i) => `<span class="onb-leafwave__dot ${i ? "" : "is-on"}"></span>`).join("")}
  </div>
  </div>`;
})();

// Cada vez que la línea vuelve al borde derecho (solo se ve la hoja), pasa
// a la forma siguiente: la onda cambia escondida y la hoja con un fundido.
// Devuelve la función que lo apaga.
export function bindLeafWave(root) {
  const box = root.querySelector("[data-leafwave]");
  if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const leaf = box.querySelector("[data-leaf]");
  const wave = box.querySelector("[data-wave]");
  const dots = [...root.querySelectorAll(".onb-leafwave__dot")];
  let index = 0;

  // Las cuatro hojas ya cargadas, así el cambio no parpadea
  SHAPES.forEach((key) => (new Image().src = `${LEAF_DIR}${key}.webp`));

  function step() {
    index = (index + 1) % SHAPES.length;
    const key = SHAPES[index];
    const text = shapeText(key);
    wave.className = `onb-leafwave__wave leaf-wave__icon leaf-wave__icon--${text.waveKey}`;
    box.querySelector("[data-wave-name]").textContent = text.wave;
    box.querySelector("[data-leaf-name]").textContent = text.leaf;
    leaf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" });
    leaf.src = `${LEAF_DIR}${key}.webp`;
    dots.forEach((dot, i) => dot.classList.toggle("is-on", i === index));
  }

  box.addEventListener("animationiteration", step);
  return () => box.removeEventListener("animationiteration", step);
}
