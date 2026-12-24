/* ============================================
   Views — Secuenciador: la onda
   ============================================ */

// El sonido de cada capa. Se modula moviendo sus 8 primeros armónicos (las
// barras), que son los que le dan el timbre, como en el ejemplo "Oscillator"
// de Tone.js. La onda básica de la planta no se elige: es siempre la de su
// hoja (Puntiaguda → Triangular…), y "Restablecer" la vuelve a dejar pura.
// Las piedras y el sustrato no tienen hoja: eligen entre las 4 básicas, y
// tocar una también la deja pura.
//
// Un valor es { base, harmonics }: `harmonics` es null con la onda pura, o
// los 8 niveles de 0 a 100. Las cuentas están en utils/sequencer.js.

import { WAVES, harmonicsOf, wavePoints } from "../../utils/sequencer.js";
import { WAVE_NAMES } from "../../content/plantas.js";

const KEY_STEP = 10;   // cuánto mueve una flecha del teclado

const ICONS = {
  triangle: "M3 12L7.5 5L16.5 19L21 12",
  sine: "M3 12C6 2 9 2 12 12S18 22 21 12",
  sawtooth: "M3 19V5L12 19V5L21 19",
  square: "M3 12V5H12V19H21V12",
};

export const waveIcon = (wave) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[wave]}"></path></svg>`;

// La pantalla con el dibujo de la onda y su nombre
function createScreen() {
  const el = document.createElement("div");
  el.className = "secuenciador__lfo-screen";
  el.innerHTML = `
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>
    <span class="secuenciador__wave-name" role="status"></span>`;
  return {
    el,
    paint(value, name) {
      // Dos vueltas de la onda, como en el LFO
      const cycle = wavePoints(value, 100);
      const points = [...cycle, ...cycle, cycle[0]].map((y, x) => `${x} ${(30 - y * 25).toFixed(1)}`);
      el.querySelector("path").setAttribute("d", `M${points.join("L")}`);
      el.querySelector(".secuenciador__wave-name").textContent = name;
    },
  };
}

// caption: qué capa es · original: su onda de arranque
// fixed: true → la onda básica no se elige (la planta)
// onChange(valor): cambió (también mientras se arrastra)
// onTry(): la persona terminó de cambiarla, para que la escuche
export function createWaveEditor({ caption, original, fixed = false, onChange, onTry }) {
  let value = { base: original, harmonics: null };
  let leaf = null;   // la forma de la hoja, si es una planta

  const el = document.createElement("div");
  el.className = "secuenciador__wave";
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", `Onda — ${caption}`);
  el.innerHTML = `
    ${fixed ? "" : `<div class="secuenciador__wave-shapes">
      ${WAVES.map((wave) => `
        <button class="secuenciador__icon-btn" type="button" data-wave="${wave}" title="${WAVE_NAMES[wave]}" aria-label="Onda ${WAVE_NAMES[wave]} — ${caption}">${waveIcon(wave)}</button>`).join("")}
    </div>`}
    <div class="secuenciador__wave-head">
      <span class="secuenciador__panel-label">armónicos: arrastrá las barras</span>
      ${fixed ? `<button class="secuenciador__wave-reset" type="button" aria-label="Restablecer la onda — ${caption}">Restablecer</button>` : ""}
    </div>
    <div class="secuenciador__wave-bars">
      ${harmonicsOf(original).map((_, i) => `
        <div class="secuenciador__wave-bar" tabindex="0" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-label="Armónico ${i + 1} — ${caption}"></div>`).join("")}
    </div>`;

  const screen = createScreen();
  el.prepend(screen.el);
  const shapeBtns = [...el.querySelectorAll("[data-wave]")];
  const resetBtn = el.querySelector(".secuenciador__wave-reset");   // null si no es fija
  const barsEl = el.querySelector(".secuenciador__wave-bars");
  const bars = [...barsEl.children];

  const levels = () => value.harmonics ?? harmonicsOf(value.base);

  function paint() {
    shapeBtns.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.wave === value.base)));
    bars.forEach((bar, i) => {
      bar.style.setProperty("--level", `${levels()[i]}%`);
      bar.setAttribute("aria-valuenow", String(levels()[i]));
    });
    const wave = WAVE_NAMES[value.base];
    if (!levels().some(Boolean)) screen.paint(value, "Sin armónicos, no suena");
    else if (value.harmonics) screen.paint(value, `${wave}, modificada`);
    else screen.paint(value, leaf ? `${wave}, por su hoja ${leaf.toLowerCase()}` : wave);
    resetBtn?.setAttribute("aria-disabled", String(!value.harmonics));
  }

  function setValue(next) {
    value = { base: next.base, harmonics: next.harmonics ? [...next.harmonics] : null };
    paint();
    onChange(value);
  }

  function setLevel(i, level) {
    const next = [...levels()];
    next[i] = Math.min(100, Math.max(0, Math.round(level)));
    if (next[i] !== levels()[i]) setValue({ base: value.base, harmonics: next });
  }

  shapeBtns.forEach((btn) => btn.addEventListener("click", () => {
    setValue({ base: btn.dataset.wave, harmonics: null });
    onTry();
  }));

  resetBtn?.addEventListener("click", () => {
    if (!value.harmonics) return;
    setValue({ base: value.base, harmonics: null });
    onTry();
  });

  // Se arrastra sobre las barras: la altura del dedo es el nivel, y de
  // costado se pasa de una a otra, como dibujando. Si el dedo va rápido, las
  // barras salteadas se completan en línea recta
  let last = null;   // { i, level }: el punto anterior; null = no se arrastra
  const pointAt = (e) => {
    const rect = barsEl.getBoundingClientRect();
    const i = Math.floor(((e.clientX - rect.left) / rect.width) * bars.length);
    return { i: Math.min(bars.length - 1, Math.max(0, i)), level: (1 - (e.clientY - rect.top) / rect.height) * 100 };
  };
  barsEl.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    barsEl.setPointerCapture(e.pointerId);
    last = pointAt(e);
    setLevel(last.i, last.level);
  });
  barsEl.addEventListener("pointermove", (e) => {
    if (!last) return;
    const point = pointAt(e);
    const steps = Math.abs(point.i - last.i);
    for (let k = 1; k < steps; k++) {
      setLevel(last.i + k * Math.sign(point.i - last.i), last.level + ((point.level - last.level) * k) / steps);
    }
    setLevel(point.i, point.level);
    last = point;
  });
  barsEl.addEventListener("pointerup", () => {
    if (last) onTry();
    last = null;
  });
  barsEl.addEventListener("pointercancel", () => { last = null; });
  bars.forEach((bar, i) => bar.addEventListener("keydown", (e) => {
    const step = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP }[e.key];
    if (!step) return;
    e.preventDefault();
    setLevel(i, levels()[i] + step);
    onTry();
  }));

  paint();
  return {
    el,
    setValue,
    // Otra planta: su onda (y los armónicos guardados, si los había)
    setPlant({ wave, leafLabel }, harmonics = null) {
      leaf = leafLabel;
      setValue({ base: wave, harmonics });
    },
  };
}
