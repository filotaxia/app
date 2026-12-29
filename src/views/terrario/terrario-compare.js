/* ============================================
   Views — Terrario compare
   ============================================ */

// La portada de la ficha cuando el terrario tiene modelo 3D (model_photo):
// un "antes / después", copia del de Formas (views/formas-ondas, compare /
// bindCompare). A la izquierda de la línea, el modelo 3D; a la derecha, la
// foto (la misma que se ve en Escuchar). Las dos imágenes tienen el mismo
// encuadre, así que arrastrar la línea "revela" el terrario real.
//
//   photoCompare(terrario)  → el HTML
//   bindPhotoCompare(root)  → lo arranca; devuelve la función que lo apaga
//
// Como en Formas, solo se arrastra agarrando la perilla del centro: en el
// resto de la foto el dedo sigue haciendo scroll de la página.
// La línea es siempre recta: la perilla sigue al dedo y la capa del modelo se
// corta en ese x. La línea es el propio grip (un div, no un SVG), así puede
// ser de vidrio.

import { codeOf } from "../../content/terrarios.js";
import { escapeHTML } from "../../utils/html.js";

export function photoCompare(terrario) {
  return `
    <div class="photo-cmp" data-photo-cmp role="slider" tabindex="0"
      aria-label="${escapeHTML(`${codeOf(terrario)}: modelo 3D o foto`)}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
      <div class="photo-cmp__layer">
        <img class="photo-cmp__img" src="${escapeHTML(terrario.photo)}" alt="" draggable="false" decoding="async">
      </div>
      <div class="photo-cmp__layer" data-photo-cmp-before>
        <img class="photo-cmp__img" src="${escapeHTML(terrario.model_photo)}" alt="" draggable="false" decoding="async">
      </div>
      <span class="photo-cmp__grip" data-photo-cmp-grip>
        <span class="photo-cmp__knob" data-photo-cmp-knob>
          <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
            <path d="M5 1 1 5l4 4M11 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </span>
    </div>
  `;
}

export function bindPhotoCompare(root) {
  const box = root.querySelector("[data-photo-cmp]");
  if (!box) return () => {};
  const before = box.querySelector("[data-photo-cmp-before]");
  const grip = box.querySelector("[data-photo-cmp-grip]");
  const knob = box.querySelector("[data-photo-cmp-knob]");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Dónde está la línea (0 = izquierda, 1 = derecha). Arranca en el extremo
  // izquierdo (en vez del centro) para que el slide de muestra no tenga que
  // "saltar" hasta allá antes de poder deslizarse de izquierda a derecha;
  // con "reducir movimiento" no hay slide, así que arranca ya en el centro.
  let cur = still ? 0.5 : 0;
  let target = null;        // adónde se desliza sola (null = a ningún lado)
  let raf = 0;
  let drag = null;
  let onArrive = null;      // qué hacer al llegar a target (la encadena con otro glide)
  let touched = false;      // la persona ya tocó la línea: no hace falta mostrarle más
  let introTimer = 0;

  function draw() {
    const W = box.clientWidth;
    const x = (cur * W).toFixed(2);
    before.style.clipPath = `inset(0 ${W - x}px 0 0)`;
    grip.style.left = `${x}px`;
    // En los bordes la perilla no se sale de la foto: es lo único que se agarra
    const r = knob.offsetWidth / 2;
    knob.style.marginLeft = `${(clamp(cur * W, r, W - r) - cur * W).toFixed(2)}px`;
    box.setAttribute("aria-valuenow", String(Math.round(cur * 100)));
  }

  // Desliza la línea hasta target (con las flechas o con un tirón)
  function loop() {
    if (raf) return;
    let prev = performance.now();
    const step = (t) => {
      const dt = Math.min(0.033, (t - prev) / 1000);
      prev = t;
      cur += (target - cur) * (1 - Math.pow(0.0004, dt));
      const done = still || Math.abs(target - cur) < 0.0005;
      if (done) {
        cur = target;
        target = null;
      }
      draw();
      if (!done) {
        raf = requestAnimationFrame(step);
        return;
      }
      raf = 0;
      const next = onArrive;
      onArrive = null;
      next?.();
    };
    raf = requestAnimationFrame(step);
  }

  const glide = (to, after) => { onArrive = after ?? null; target = to; loop(); };

  // El recorrido de muestra, en un solo tramo continuo (sin saltos):
  // izquierda (0) → derecha del todo (1) → centro (0.5). INTRO_TURN marca
  // en qué punto del recorrido (0–1) se llega al borde derecho; el resto
  // del tiempo es la vuelta al centro.
  const easeInOutQuad = (p) => (p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2);
  const INTRO_TURN = 0.68;
  function introValueAt(p) {
    if (p < INTRO_TURN) return easeInOutQuad(p / INTRO_TURN);
    return 1 - 0.5 * easeInOutQuad((p - INTRO_TURN) / (1 - INTRO_TURN));
  }

  // Nadie tocó la línea todavía: al segundo de entrar, se desliza sola y
  // lenta de punta a punta (izquierda → derecha) y vuelve al centro, para
  // que se note que se puede arrastrar. Agarrar la perilla o usar las flechas
  // la cancela (o la interrumpe si ya está en curso).
  function playIntro() {
    if (still || touched) return;
    introTimer = setTimeout(() => {
      if (touched) return;
      const ms = 2600;
      const t0 = performance.now();
      const step = (t) => {
        if (touched) { raf = 0; return; }
        const p = still ? 1 : Math.min(1, (t - t0) / ms);
        cur = introValueAt(p);
        draw();
        if (p < 1) {
          raf = requestAnimationFrame(step);
          return;
        }
        raf = 0;
      };
      raf = requestAnimationFrame(step);
    }, 1000);
  }
  function cancelIntro() {
    touched = true;
    clearTimeout(introTimer);
    cancelAnimationFrame(raf);
    raf = 0;
  }
  // Mientras se arrastra, sin animación
  const place = (v) => {
    target = null;
    cancelAnimationFrame(raf);
    raf = 0;
    cur = v;
    draw();
  };
  const at = (clientX) => {
    const r = box.getBoundingClientRect();
    return clamp((clientX - r.left) / r.width, 0, 1);
  };

  box.addEventListener("pointerdown", (event) => {
    if (!knob.contains(event.target)) return;
    cancelIntro();
    box.setPointerCapture?.(event.pointerId);
    const v = at(event.clientX);
    place(cur);   // frena un deslizamiento en curso
    // offset: la distancia entre el dedo y la línea, para que no salte al agarrarla
    drag = { v: 0, t: performance.now(), last: v, offset: cur - v };
    box.toggleAttribute("data-held", true);
  });
  box.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const v = at(event.clientX);
    const now = performance.now();
    drag.v = (v - drag.last) / Math.max(1, now - drag.t);
    drag.t = now;
    drag.last = v;
    place(clamp(v + drag.offset, 0, 1));
  });
  const onUp = (event) => {
    const d = drag;
    drag = null;
    box.toggleAttribute("data-held", false);
    if (box.hasPointerCapture?.(event.pointerId)) box.releasePointerCapture(event.pointerId);
    // un tirón con envión la lleva hasta el borde hacia el que se tiró
    if (event.type === "pointerup" && d && Math.abs(d.v) > 0.0025) glide(d.v > 0 ? 1 : 0);
  };
  box.addEventListener("pointerup", onUp);
  box.addEventListener("pointercancel", onUp);
  box.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -0.1, ArrowRight: 0.1 }[event.key];
    if (!step) return;
    cancelIntro();
    event.preventDefault();
    glide(clamp((target ?? cur) + step, 0, 1));
  });

  // Se dibuja cuando la caja ya tiene tamaño (las vistas se arman fuera de la
  // página); apenas la tiene por primera vez, dispara el slide de muestra.
  let sized = false;
  const resize = new ResizeObserver(() => {
    draw();
    if (!sized && box.clientWidth > 0) {
      sized = true;
      playIntro();
    }
  });
  resize.observe(box);

  return () => {
    clearTimeout(introTimer);
    cancelAnimationFrame(raf);
    resize.disconnect();
  };
}
