/* ============================================
   Views — Escuchar (hoja)
   ============================================ */

// El reproductor como una hoja sobre Mi terrario (#/mi-terrario), igual que
// la pantalla "reproduciendo" de Spotify:
//
//   Al abrir    la hoja sube desde abajo (90 ms, rápida en el medio y
//               suave al llegar) sobre la pantalla de la que se venía: una
//               copia quieta de esa pantalla, que se borra al terminar
//   Debajo      Mi terrario (views/mi-terrario), ya pintada y quieta
//   Al bajarla  arriba de todo, arrastrar hacia abajo la mueve con el dedo
//               (las esquinas de arriba se redondean, hasta 16px) y deja ver
//               Mi terrario con la barra de abajo. Al soltar: si bajó más de un
//               cuarto de pantalla o iba con envión, termina de caer (frena
//               al final, como Spotify), se desvanece entre el 76 % y el
//               81 % del recorrido y la app pasa a #/mi-terrario; si no,
//               vuelve a su lugar
//   También     el link de arriba a la izquierda y Escape la cierran igual
//
// La pantalla que pinta el router después es la misma que estaba debajo, así
// que llega sin animación de entrada (utils/reveal.js): no se nota el cambio.
// Con "reducir movimiento" no sube al abrir y al cerrar cambia de una.

import { render as renderUnder } from "../mi-terrario/mi-terrario.js";
import { quietNextReveal, stripReveal } from "../../utils/reveal.js";

const OPEN_MS = 90;
const OPEN_EASE = "cubic-bezier(0.87, 0, 0.13, 1)";   // easeInOutExpo
const RADIUS = 16;           // esquinas de arriba mientras se mueve
const FADE_FROM = 0.76;      // se desvanece entre estas dos fracciones del alto
const FADE_TO = 0.81;
const DISMISS_AT = 0.25;     // soltar más abajo que esto la cierra…
const FLING = 0.5;           // …o soltarla a más de 0,5 px/ms hacia abajo
const SNAP_MS = 300;         // volver a su lugar
const FALL_MS = [250, 450];  // caída: entre estos tiempos según el envión
const SLOP = 6;              // px antes de decidir si es un arrastre
const UNDER_ROUTE = "mi-terrario";   // la pantalla de debajo, y adonde se llega al cerrar

const easeOutQuad = (p) => 1 - (1 - p) * (1 - p);
const easeOutCubic = (p) => 1 - (1 - p) ** 3;

// root: la pantalla de Escuchar (ya con [data-sheet] adentro).
// from: la ruta de la que se venía (ctx.from). Devuelve la función que la apaga.
export function mountSheet(root, { terrario, from }) {
  const sheet = root.querySelector("[data-sheet]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let drag = null;     // el arrastre en curso
  let frame = 0;       // requestAnimationFrame de la caída / la vuelta
  let closing = false;
  let left = false;
  let stopUnder = null;
  let unmounted = false;

  // Lo que queda debajo de la hoja: solo se ve mientras se mueve
  const under = document.createElement("div");
  under.className = "player-under";
  under.inert = true;
  under.setAttribute("aria-hidden", "true");
  root.append(under);

  // Mi terrario, pintada como la va a pintar el router al llegar
  const page = document.createElement("div");
  page.className = "view container";
  renderUnder(page, { params: {}, from: `escuchar/${terrario.id}` }).then((cleanup) => {
    if (unmounted) {
      if (typeof cleanup === "function") cleanup();
      return;
    }
    stopUnder = typeof cleanup === "function" ? cleanup : null;
    stripReveal(page);
    under.prepend(page);
  });

  openFrom(from);

  // ——— Abrir ———
  // Mientras se pinta Escuchar, la pantalla anterior sigue en #view: se copia
  // quieta (en la misma posición de scroll) y la hoja sube por encima.
  // Sin "from" es la primera pantalla de la app (un link directo): ya está.
  // Si la anterior ya era una hoja, es la misma pantalla que se vuelve a pintar.
  function openFrom(fromRoute) {
    const previous = fromRoute ? document.querySelector("#view > .view") : null;
    if (!previous || previous.querySelector("[data-sheet]") || reduced) return;

    const copy = previous.cloneNode(true);
    stripReveal(copy);
    copy.querySelectorAll("video").forEach((video) => video.removeAttribute("autoplay"));
    copy.style.top = `${-window.scrollY}px`;
    // En una capa con fondo propio: tapa Mi terrario, que ya está debajo
    const layer = document.createElement("div");
    layer.className = "player-under__copy";
    layer.append(copy);
    under.append(layer);
    stripReveal(sheet);   // el contenido de la hoja llega quieto, sube entera

    setState("opening");
    const rise = sheet.animate(
      [{ transform: `translateY(${window.innerHeight}px)` }, { transform: "none" }],
      { duration: OPEN_MS, easing: OPEN_EASE },
    );
    rise.finished
      .catch(() => {})
      .then(() => {
        layer.remove();
        if (root.dataset.sheetState === "opening") setState(null);
      });
  }

  // ——— Pintar una posición ———
  function paint(y) {
    const h = window.innerHeight;
    const r = Math.min(RADIUS, y);
    sheet.style.transform = y > 0 ? `translateY(${y}px)` : "";
    sheet.style.borderRadius = r > 0 ? `${r}px ${r}px 0 0` : "";
    const fade = (y / h - FADE_FROM) / (FADE_TO - FADE_FROM);
    sheet.style.opacity = fade > 0 ? String(Math.max(0, 1 - fade)) : "";
  }

  function setState(state) {
    if (state) root.dataset.sheetState = state;
    else delete root.dataset.sheetState;
  }

  // La barra de abajo y el reproductor chico aparecen debajo de la hoja
  // apenas se la arrastra, como en Mi terrario, adonde se llega
  function showChrome(show) {
    document.querySelector("nav.bottom-nav")?.toggleAttribute("hidden", !show);
    window.dispatchEvent(new CustomEvent("filotaxia:chrome", {
      detail: { nav: show, section: show ? UNDER_ROUTE : "escuchar" },
    }));
  }

  function tween(fromY, toY, ms, ease, onDone) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const step = (now) => {
      // el primer cuadro puede traer una hora apenas anterior a start
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      const y = fromY + (toY - fromY) * ease(p);
      paint(y);
      if (closing && y >= window.innerHeight * FADE_TO) leave();
      if (p < 1) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        onDone?.();
      }
    };
    frame = requestAnimationFrame(step);
  }

  // ——— Cerrar ———
  // La caída frena al final (easeOutQuad) y arranca a la velocidad con la
  // que se soltó: su duración sale de esa velocidad
  function dismiss(fromY = 0, speed = 0) {
    if (closing) return;
    closing = true;
    drag = null;
    showChrome(true);
    setState("closing");
    if (reduced) {
      leave();
      return;
    }
    const h = window.innerHeight;
    const ms = speed > 0
      ? Math.min(FALL_MS[1], Math.max(FALL_MS[0], (2 * (h - fromY)) / speed))
      : 380;
    tween(fromY, h, ms, easeOutQuad);
  }

  function snapBack(fromY) {
    tween(fromY, 0, SNAP_MS, easeOutCubic, () => {
      paint(0);
      setState(null);
      showChrome(false);
    });
  }

  // A Mi terrario: atrás en el historial si se venía de ahí, si no, adelante
  function leave() {
    if (left) return;
    left = true;
    quietNextReveal();
    if (from === UNDER_ROUTE) history.back();
    else location.hash = `#/${UNDER_ROUTE}`;
  }

  // ——— Arrastrar ———
  function start(x, y, target) {
    if (closing || frame || window.scrollY > 0) return false;
    if (target.closest("input, textarea, select, dialog, [data-mini]")) return false;
    drag = { x0: x, y0: y, y: 0, active: false, samples: [] };
    return true;
  }

  // Devuelve true mientras la hoja sigue al dedo
  function move(x, y) {
    if (!drag) return false;
    const dx = x - drag.x0;
    const dy = y - drag.y0;
    if (!drag.active) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return false;
      // Solo hacia abajo, más vertical que horizontal y arriba de todo
      if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) {
        drag = null;
        return false;
      }
      drag.active = true;
      window.getSelection()?.removeAllRanges();
      setState("dragging");
      showChrome(true);
    }
    drag.y = Math.max(0, dy);
    const now = performance.now();
    drag.samples.push({ t: now, y: drag.y });
    drag.samples = drag.samples.filter((sample) => now - sample.t < 100);
    paint(drag.y);
    return true;
  }

  // Velocidad de los últimos 100 ms antes de soltar, en px/ms (positiva =
  // hacia abajo). Si el dedo se quedó quieto antes de soltar, es 0: no hay envión.
  function speedOf(samples) {
    const now = performance.now();
    const recent = samples.filter((sample) => now - sample.t < 100);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dt = last.t - first.t;
    return dt >= 8 ? (last.y - first.y) / dt : 0;
  }

  function end() {
    const current = drag;
    drag = null;
    if (!current?.active) return false;
    const speed = speedOf(current.samples);
    if (current.y > window.innerHeight * DISMISS_AT || speed > FLING) dismiss(current.y, speed);
    else snapBack(current.y);
    return true;
  }

  // Dedo: touch events, para poder frenar el scroll (y el "tirar para
  // recargar") con preventDefault mientras la hoja sigue al dedo
  function onTouchStart(event) {
    if (event.touches.length !== 1) {
      drag = null;
      return;
    }
    const touch = event.touches[0];
    start(touch.clientX, touch.clientY, event.target);
  }
  function onTouchMove(event) {
    const touch = event.touches[0];
    if (touch && move(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault();
  }

  // Mouse (compu): lo mismo arrastrando con el botón apretado
  function onPointerDown(event) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (!start(event.clientX, event.clientY, event.target)) return;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  }
  function onPointerMove(event) {
    move(event.clientX, event.clientY);
  }
  function onPointerUp() {
    window.removeEventListener("pointermove", onPointerMove);
    if (!end()) return;
    // El click que sigue a soltar el mouse no tiene que apretar nada
    const swallow = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
  }

  function onKey(event) {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    dismiss();
  }

  function onClose(event) {
    event.preventDefault();
    dismiss();
  }

  sheet.addEventListener("touchstart", onTouchStart, { passive: true });
  sheet.addEventListener("touchmove", onTouchMove, { passive: false });
  sheet.addEventListener("touchend", end);
  sheet.addEventListener("touchcancel", end);
  sheet.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", onKey);
  root.querySelector("[data-sheet-close]")?.addEventListener("click", onClose);

  return () => {
    unmounted = true;
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("keydown", onKey);
    stopUnder?.();
  };
}
