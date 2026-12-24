/* ============================================
   Views — Secuenciador: elegir la planta
   ============================================ */

// La fila de plantas que se desliza de costado: la foto de cada una y, debajo,
// su onda. Van agrupadas por forma de hoja, así se ve que las que comparten
// hoja comparten onda (Puntiaguda → Triangular…). La onda no se elige: viene
// con la planta.

import { PLANTAS, LEAVES, WAVE_NAMES, getPlanta } from "../../content/plantas.js";
import { escapeHTML } from "../../utils/html.js";
import { waveIcon } from "./secuenciador-onda.js";

const LEAF_ORDER = Object.keys(LEAVES);
const CHOICES = [...PLANTAS]
  .sort((a, b) => LEAF_ORDER.indexOf(a.leaf) - LEAF_ORDER.indexOf(b.leaf))
  .map(({ name }) => getPlanta(name));

// La planta que está `delta` lugares más allá, en el mismo orden (da la vuelta):
// la usan las flechas ‹ › de la capa
export function plantBeside(name, delta) {
  const index = CHOICES.findIndex((planta) => planta.name === name);
  return CHOICES[(index + delta + CHOICES.length) % CHOICES.length].name;
}

// onPick(nombre): la persona tocó una planta
export function createPlantPicker({ onPick }) {
  const el = document.createElement("div");
  el.className = "secuenciador__plants";
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", "Elegí la planta");
  el.innerHTML = CHOICES.map(({ name, photo, leafLabel, wave }) => `
    <button class="secuenciador__plant" type="button" data-plant="${escapeHTML(name)}" title="${escapeHTML(name)}"
      aria-label="${escapeHTML(name)}: hoja ${leafLabel}, onda ${WAVE_NAMES[wave]}">
      <img src="${photo}" alt="" width="72" height="72" loading="lazy" draggable="false">
      ${waveIcon(wave)}
    </button>`).join("");
  const buttons = [...el.children];
  buttons.forEach((btn) => btn.addEventListener("click", () => onPick(btn.dataset.plant)));

  // Al aparecer en pantalla, que la elegida se vea (sin mover la página). El
  // router arma la vista antes de mostrarla: recién ahí la fila tiene medidas
  const observer = new ResizeObserver(() => {
    const chosen = el.querySelector('[aria-pressed="true"]');
    if (!el.clientWidth || !chosen) return;
    observer.disconnect();
    el.scrollLeft = chosen.offsetLeft - (el.clientWidth - chosen.offsetWidth) / 2;
  });
  observer.observe(el);

  return {
    el,
    select(name) { buttons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.plant === name))); },
  };
}
