/* ============================================
   Views — Secuenciador · Controles
   ============================================ */

// Las piezas que se repiten en el Secuenciador: los íconos, el botón de
// ícono, la perilla y el desplegable. Solo pantalla, nada de sonido.

// --- Íconos (los mismos SVG de la web) ---
export const SHUFFLE_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="16 3 21 3 21 8"></polyline>
    <line x1="4" y1="20" x2="21" y2="3"></line>
    <polyline points="21 16 21 21 16 21"></polyline>
    <line x1="15" y1="15" x2="21" y2="21"></line>
    <line x1="4" y1="4" x2="9" y2="9"></line>
  </svg>`;

export const TRASH_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
    <path d="M10 11v6"></path>
    <path d="M14 11v6"></path>
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
  </svg>`;

export const PLAY_PAUSE_SVG = `
  <svg class="secuenciador__icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <polygon points="6 4 20 12 6 20"></polygon>
  </svg>
  <svg class="secuenciador__icon-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="5" y="4" width="4" height="16"></rect>
    <rect x="15" y="4" width="4" height="16"></rect>
  </svg>`;

// Follow: el cabezal del play (la línea con su punta arriba) que avanza
export const FOLLOW_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3.5 3h7L7 7.5z" fill="currentColor"></path>
    <line x1="7" y1="7.5" x2="7" y2="21"></line>
    <line x1="11.5" y1="14" x2="20.5" y2="14"></line>
    <polyline points="17 10.5 20.5 14 17 17.5"></polyline>
  </svg>`;

export const CHEVRON_LEFT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
export const CHEVRON_RIGHT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`;

// Lucide: sliders-horizontal
export const CONTROLS_SVG = `
  <svg class="secuenciador__fold-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"></path>
  </svg>`;

export const MUTE_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M11 5 6 9H3v6h3l5 4z"></path>
    <g class="secuenciador__mute-on"><path d="M15.5 9a4 4 0 0 1 0 6"></path><path d="M18.5 6.5a8 8 0 0 1 0 11"></path></g>
    <g class="secuenciador__mute-off"><path d="m16 9 5 6"></path><path d="m21 9-5 6"></path></g>
  </svg>`;

const PX_PER_LEVEL = 14;   // px de arrastre por cada nivel de la perilla

export function createIconButton(svgMarkup, label) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "secuenciador__icon-btn";
  btn.setAttribute("aria-label", label);
  btn.title = label;
  btn.innerHTML = svgMarkup;
  return btn;
}

// Perilla: un arco que se llena según el valor; se arrastra en vertical o
// con las flechas del teclado
export function createKnob({ min, max, defaultValue, ariaLabel, extraClass, formatTitle, formatValue = String, onChange }) {
  const knob = document.createElement("div");
  knob.className = "secuenciador__volume-knob" + (extraClass ? ` ${extraClass}` : "");
  knob.tabIndex = 0;
  knob.setAttribute("role", "slider");
  knob.setAttribute("aria-orientation", "vertical");
  knob.setAttribute("aria-valuemin", String(min));
  knob.setAttribute("aria-valuemax", String(max));
  knob.setAttribute("aria-label", ariaLabel);

  const dial = document.createElement("div");
  dial.className = "secuenciador__volume-knob-dial";
  const valueEl = document.createElement("span");
  valueEl.className = "secuenciador__volume-knob-value";
  knob.append(dial, valueEl);

  let value = defaultValue;
  function apply(next) {
    value = Math.min(max, Math.max(min, Math.round(next)));
    knob.style.setProperty("--volume-pct", (value - min) / (max - min));
    valueEl.textContent = formatValue(value);
    knob.setAttribute("aria-valuenow", String(value));
    if (formatTitle) knob.title = formatTitle(value);
    onChange(value);
  }
  // Arrastre relativo: al tocar no salta
  let startY = 0;
  let startValue = value;
  let dragging = false;
  knob.addEventListener("pointerdown", (e) => {
    dragging = true;
    knob.setPointerCapture(e.pointerId);
    startY = e.clientY;
    startValue = value;
  });
  knob.addEventListener("pointermove", (e) => {
    if (dragging) apply(startValue + (startY - e.clientY) / PX_PER_LEVEL);
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    try { knob.releasePointerCapture(e.pointerId); } catch { /* ya liberado */ }
  };
  knob.addEventListener("pointerup", endDrag);
  knob.addEventListener("pointercancel", endDrag);
  knob.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); apply(value + 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); apply(value - 1); }
  });

  apply(defaultValue);
  const paint = (v) => knob.style.setProperty("--volume-pct", (v - min) / (max - min));
  return {
    el: knob,
    setValue: apply,
    // Muestra un valor que ya cambió en otro lado (el fader), sin avisar. La
    // perilla dice el entero más cercano
    show(next) {
      value = next;
      paint(value);
      valueEl.textContent = formatValue(Math.round(value));
      knob.setAttribute("aria-valuenow", String(value));
      if (formatTitle) knob.title = formatTitle(value);
    },
    showMod(v) { knob.classList.add("is-mod"); paint(v); },
    clearMod() { knob.classList.remove("is-mod"); paint(value); },
  };
}

// Campo del panel: etiqueta + desplegable nativo
export function createPanelSelect({ label, ariaLabel, options, defaultValue, onChange }) {
  const field = document.createElement("div");
  field.className = "secuenciador__panel-field";
  const caption = document.createElement("span");
  caption.className = "secuenciador__panel-label";
  caption.textContent = label;
  const select = document.createElement("select");
  select.className = "secuenciador__panel-select";
  select.setAttribute("aria-label", ariaLabel);
  options.forEach(({ value, label: optionLabel }) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = optionLabel;
    select.appendChild(opt);
  });
  select.value = defaultValue;
  field.append(caption, select);
  select.addEventListener("change", () => onChange(select.value));
  return { el: field, select };
}

// Abrir y cerrar un bloque (planta, piedras, sustrato, Ambient, Biodata): con
// la flecha a la izquierda del título o tocando el título. Cerrado queda el
// encabezado, con silenciar, volumen y play (css: .is-collapsed). Arrancan
// abiertos
export function makeCollapsible(block, title, who) {
  const button = createIconButton(CHEVRON_RIGHT, `Abrir o cerrar — ${who}`);
  button.classList.add("secuenciador__collapse");
  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    block.classList.toggle("is-collapsed", !open);
  };
  setOpen(true);
  title.prepend(button);
  title.addEventListener("click", (event) => {
    // Las flechas de planta están en el título y hacen lo suyo
    if (event.target.closest(".secuenciador__plant-arrows")) return;
    setOpen(block.classList.contains("is-collapsed"));
  });
}
