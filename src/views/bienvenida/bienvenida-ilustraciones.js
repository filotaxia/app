/* ============================================
   Views — Bienvenida (ilustraciones)
   ============================================ */

// Lo que muestran los teléfonos de las pantallas 1 y 2 del onboarding (el
// de la 3 son capturas de la app, ver bienvenida-telefonos.js):
//
//   cactusHTML      1 · un cactus en su maceta con dos electrodos y sus
//                   cables hasta un osciloscopio que dibuja su señal (un
//                   dibujo propio, de línea, que evoca el experimento de
//                   Ken y Noriko Hashimoto en los años 70). Por los cables
//                   pasa corriente y la señal corre en la pantalla: solo CSS.
//   leafWaveHTML    2 · la relación hoja → onda de Formas (views/formas-ondas,
//                   el cuadro "antes / después"): la hoja a la izquierda de
//                   la línea y su onda a la derecha. Acá la línea va y viene
//                   sola (CSS) y bindLeafWave() pasa por las cuatro formas;
//                   abajo, un punto por forma marca en cuál está.
//
// Las dos van en la pantalla del teléfono (illustrationPhone), a su escala:
// 232px de ancho.

import { LEAVES, WAVE_NAMES } from "../../content/plantas.js";

// ============================================
// 1 · El cactus conectado
// ============================================

// La señal de la planta: una ondulación lenta con un pico, en un tramo de
// 90px (el ancho de la pantalla del osciloscopio). Se dibuja dos veces
// seguidas y el grupo corre 90px a la izquierda en bucle, así no se ve el corte.
function signalPath(x0, width = 90, y = 168) {
  const points = [];
  for (let x = 0; x <= width; x += 3) {
    let dy = Math.sin((x / width) * Math.PI * 4) * 5;
    if (x === 51) dy = -20;                // el pico: sube de golpe…
    if (x === 57) dy = 9;                  // …y cae un poco por debajo
    points.push(`${x0 + x} ${(y + dy).toFixed(1)}`);
  }
  return `M${points.join(" L")}`;
}

export const cactusHTML = `
  <figure class="onb-cactus">
    <svg class="onb-cactus__art" viewBox="0 0 320 260" aria-hidden="true">
      <defs>
        <clipPath id="onb-cactus-screen"><rect x="200" y="138" width="90" height="60" /></clipPath>
      </defs>

      <!-- La mesa -->
      <path class="onb-cactus__faint" d="M16 248.5 H304" />

      <!-- La maceta -->
      <path d="M42 196 H118 V206 H42 Z M46 206 L54 248 H106 L114 206" />

      <!-- El cactus: el tronco, un brazo a cada lado y sus costillas -->
      <path d="M63 196 V88 a17 17 0 0 1 34 0 V142 H108 V116 a8 8 0 0 1 16 0 V146 q0 14 -14 14 H97 V196" />
      <path d="M63 174 H54 q-10 0 -10 -10 V142 a7 7 0 0 1 14 0 V160 H63" />
      <path class="onb-cactus__faint" d="M73 84 V194 M87 84 V194" />
      <path class="onb-cactus__faint" d="M63 104 h-5 M63 128 h-5 M63 186 h-5 M97 98 h5 M97 120 h5 M97 176 h5 M80 72 v-5" />

      <!-- Los dos electrodos sobre el tronco -->
      <rect x="95" y="97" width="9" height="6" />
      <rect x="95" y="179" width="9" height="6" />

      <!-- Los cables hasta el osciloscopio, y la corriente que pasa -->
      <path class="onb-cactus__wire" d="M104 100 C150 100 150 160 190 160" />
      <path class="onb-cactus__wire" d="M104 182 C140 182 150 210 190 210" />
      <path class="onb-cactus__current" d="M104 100 C150 100 150 160 190 160" />
      <path class="onb-cactus__current" d="M104 182 C140 182 150 210 190 210" />

      <!-- El osciloscopio: la pantalla con su grilla, la señal y dos perillas -->
      <rect x="190" y="128" width="110" height="120" />
      <rect x="200" y="138" width="90" height="60" />
      <path class="onb-cactus__grid" d="M215 138 V198 M230 138 V198 M245 138 V198 M260 138 V198 M275 138 V198 M200 153 H290 M200 168 H290 M200 183 H290" />
      <g clip-path="url(#onb-cactus-screen)">
        <path class="onb-cactus__signal" d="${signalPath(200)} ${signalPath(290).replace("M", "L")}" />
      </g>
      <circle cx="214" cy="224" r="7" />
      <circle cx="240" cy="224" r="7" />
      <path class="onb-cactus__faint" d="M214 224 l3 -4 M240 224 l-4 -2 M262 220 H288 M262 228 H280" />
    </svg>
    <figcaption class="onb-media__caption">Ken y Noriko Hashimoto, años 70</figcaption>
  </figure>`;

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
