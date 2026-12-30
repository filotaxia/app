/* ============================================
   Views — Bienvenida
   ============================================ */

// Onboarding (#/bienvenida/:id): cuatro pantallas, en voz impersonal, cada
// una con su propio video a pantalla completa, como una historia de
// Instagram (bienvenida-telefonos.js): (1) toda planta tiene actividad
// eléctrica, (2) convertir una planta en instrumento no es nuevo (el
// precedente de John Cage), (3) las plantas responden a estímulos de forma
// medible (el de Miya Masaoka) y (4) el video propio de Filotaxia
// ("Horizonte", hecho con código: ver video/). Las cuatro van dentro de
// un teléfono. Debajo, el título, la bajada en gris y un botón de texto
// abajo ("Siguiente", y "Empezar" en la última). Al final, la pantalla de
// bienvenida: un terrario grande arriba a la derecha, "Continuar con Google"
// (Supabase Auth → la pantalla de Google, ver store/auth.js) y "Seguir sin
// cuenta". La X de arriba a la derecha (o Escape) la cierra en cualquier momento.
// Arriba, como en el Manifiesto, una línea por pantalla (llenas hasta la
// actual): tocar una va a esa pantalla, así se puede volver a la anterior.
//
// Sale UNA sola vez (store/onboarding.js): en el primer escaneo, donde el QR
// (views/qr) conecta el terrario y abre #/bienvenida/<id>, o al abrir el sitio
// sin escanear (views/inicio), sin id. Al cerrarla o seguir sin cuenta se va a
// Mi terrario (a la vuelta de Google, también) o, si todavía no tiene, a
// Conectar. Abierta desde Ajustes, vuelve a Ajustes. Con el id de un terrario
// que no es el propio (escrito a mano) se va a su ficha, sin conectarlo.
//
// Copia el movimiento de una grabación de referencia, medido cuadro a cuadro
// (.reanimate/onboarding/spec.md, ignorado por git):
//   - Apretar el botón lo apaga al 40% mientras el dedo está abajo; al soltar
//     vuelve en 250 ms.
//   - Cambio de pantalla: la que sale se corre 130px a la izquierda y se
//     apaga en 95 ms; 125 ms después del toque entra la otra, desde 160px a
//     la derecha, frenando en 575 ms (curva exponencial) y apareciendo en 340 ms.
//   - La imagen se mueve el doble y algo más que el texto (el texto, el 27%):
//     así se siente profundidad. Es una sola variable, --onb-s, por pantalla.
//   - Se puede arrastrar a los costados: la imagen sigue al dedo, el texto
//     el 27% y todo se apaga un poco; si no llega a 110px (ni es un tirón),
//     vuelve a su lugar (700 ms, la misma curva exponencial).
//   - Pasar a la bienvenida es un corte seco, sin animación.
// Con "reducir movimiento": las imágenes quietas y los cambios solo con fade.

import { STORY_PHONE, LAYER_PHONE, MASAOKA_PHONE, storyPhone, bindStory, playPhone } from "./bienvenida-telefonos.js";
import { get, set } from "../../store/store.js";
import { startGoogleSignIn } from "../../store/auth.js";
import { myTerrarioId } from "../../store/my-terrario.js";
import { markOnboardingSeen } from "../../store/onboarding.js";
import { toast } from "../../components/toast/toast.js";
import { getTerrario, welcomeArtOf, codeOf } from "../../content/terrarios.js";

export const title = "Bienvenida";
export const nav = false;

// Última pantalla: "Horizonte", el video propio. Lo genera video/render.mjs
const FILOTAXIA_VIDEO = "src/assets/videos/onboarding/capa-4.mp4";

// Pantalla 1: la bienvenida, con el video (sin audio) del TR01
const WELCOME_VIDEO = "src/assets/videos/terrarios/tr01.mp4";

// phone: el teléfono de arriba (su pantalla y, si tiene, su coreografía)
const SLIDES = [
  {
    title: "Bienvenido a Filotaxia.",
    sub: "Desde los años 70 se estudia cómo traducir la actividad eléctrica de las plantas en sonido: eso es biosonificación.",
    phone: storyPhone(WELCOME_VIDEO, { vertical: true, sound: false }),
  },
  {
    title: "Toda planta tiene actividad eléctrica propia.",
    sub: "El Dr. Ken Hashimoto conectó un cactus a electrodos para conversar con él.",
    phone: STORY_PHONE,
  },
  {
    title: "En 1984, John Cage convirtió una planta en instrumento.",
    // Un poco más larga que las otras: con el tamaño normal entra en 3
    // líneas (medido a 375px); --snug la achica 1px, lo justo para 2
    titleClass: "onb-slide__title--snug",
    sub: "“Good Morning, Mr. Orwell”, especial satelital de Nam June Paik.",
    phone: LAYER_PHONE,
  },
  {
    title: "A su vez, responden a estímulos de forma medible.",
    sub: "Miya Masaoka tradujo esa respuesta en sonido, en tiempo real, con “Pieces for Plants”.",
    phone: MASAOKA_PHONE,
  },
  {
    title: "Cada terrario de Filotaxia tiene un registro propio.",
    sub: "La electricidad de la planta y el sustrato se registra y se convierte en sonido.",
    phone: storyPhone(FILOTAXIA_VIDEO, { vertical: true }),
  },
];

// Tiempos y distancias (ms y px), medidos en la referencia
const OUT_MS = 95;            // la pantalla que sale
const OUT_SHIFT = 130;
const IN_DELAY = 125;         // la que entra, después del toque
const IN_MS = 575;            //                corrimiento
const IN_FADE_MS = 340;       //                aparición
const IN_SHIFT = 160;
const SNAP_MS = 700;          // volver a su lugar después de arrastrar
const DRAG_FADE = 140;        // px de arrastre que la apagarían del todo
const SWIPE_MIN = 110;        // px para cambiar de pantalla al soltar
const FLICK = 0.5;            // o un tirón de más de 0.5 px/ms
const EASE_OUT_EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_OUT_QUAD = "cubic-bezier(0.5, 1, 0.89, 1)";

// La "G" de Google con sus cuatro colores: es la marca de Google (sus normas
// piden el logo en sus colores), la única excepción a "sin color" de la app
const G_ICON = `<svg class="onb-btn__icon" viewBox="0 0 48 48" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;
// Lucide: x
// Claro / oscuro, arriba a la izquierda (enfrente de la X): el mismo punto
// de 15px que el acceso a Ajustes (components/settings-link), del color del
// texto, así que cambia de negro a blanco con el tema
const THEME_DOT = `<span class="onb__theme-dot" aria-hidden="true"></span>`;

// El tema que se ve ahora: el elegido en Ajustes o, en "Auto", el del teléfono
const currentTheme = () =>
  document.documentElement.dataset.theme
  ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const CLOSE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>`;

const slideHTML = (slide, i) => `
  <article class="onb-slide" data-slide="${i}" ${i ? "hidden" : ""} aria-roledescription="pantalla" aria-label="${i + 1} de ${SLIDES.length}">
    <div class="onb-slide__media" ${slide.phone.interactive ? "" : 'aria-hidden="true"'}>
      <div class="onb-phone" ${slide.phone.interactive ? "" : 'aria-hidden="true"'}>
        <span class="onb-phone__island" aria-hidden="true"></span>
        ${slide.phone.html}
      </div>
    </div>
    <div class="onb-slide__text">
      <h1 class="onb-slide__title ${slide.titleClass ?? ""}" tabindex="-1">${slide.title}</h1>
      <p class="onb-slide__sub">${slide.sub}</p>
    </div>
  </article>`;

// El terrario de la bienvenida, en el lugar del disco de la referencia:
// grande y cortado por los bordes. Es el que se escaneó (welcomeArtOf, en
// content/terrarios.js): su vaso con las plantas y piedras en malla, uno
// para cada tema (claro sobre blanco, oscuro sobre negro): el CSS muestra el
// que corresponde y lo funde con el fondo (bienvenida.css, .onb-terrario)
function terrarioArt(terrario) {
  const art = welcomeArtOf(terrario);
  return ["claro", "oscuro"].map((tema) =>
    `<img class="onb-terrario onb-terrario--${tema}" data-art="${art.id}" src="${art[tema]}" width="800" height="710" alt="" aria-hidden="true" decoding="async">`
  ).join("");
}

export async function render(root, { params, from }) {
  // Adónde se va al salir: escaneando, Mi terrario (views/qr ya lo conectó);
  // abierta desde Ajustes, Ajustes; si no, Mi terrario (si ya tiene uno) o
  // Conectar
  const terrario = params.id ? getTerrario(params.id) : null;
  const ownId = await myTerrarioId();
  const scanned = Boolean(terrario) && terrario.id === ownId;
  const exitHref = terrario
    ? scanned ? "#/mi-terrario" : `#/terrario/${terrario.id}`
    : from === "ajustes"
      ? "#/ajustes"
      : ownId ? "#/mi-terrario" : "#/escanear";

  root.innerHTML = `
    <div class="onb">
      <button class="onb__theme" type="button" aria-label="Cambiar entre claro y oscuro" data-theme-toggle>${THEME_DOT}</button>
      <a class="onb__close" href="${exitHref}" aria-label="Cerrar" data-leave>${CLOSE_ICON}</a>
      <section class="onb__intro" aria-label="Qué es Filotaxia">
        <ol class="onb__progress" aria-label="Pantallas">
          ${SLIDES.map((_, i) => `
            <li>
              <button class="onb__bar" type="button" data-go="${i}" aria-label="Ir a la pantalla ${i + 1}" ${i ? "" : 'aria-current="true"'}>
                <span class="onb__line"><span class="onb__fill ${i ? "" : "is-full"}"></span></span>
              </button>
            </li>`).join("")}
        </ol>
        <div class="onb__slides">${SLIDES.map(slideHTML).join("")}</div>
        <button class="onb__next" type="button">
          <span class="onb__next-label">Siguiente</span>
          <span class="onb__next-label onb__next-label--last" aria-hidden="true">Empezar</span>
        </button>
      </section>

      <section class="onb-welcome" hidden aria-labelledby="onb-welcome-title">
        <div class="onb-welcome__art">${terrarioArt(terrario ?? getTerrario(ownId))}</div>
        <div class="onb-welcome__body">
          <span class="onb-welcome__logo" aria-hidden="true"></span>
          <h1 class="onb-welcome__title" id="onb-welcome-title" tabindex="-1">Esto es Filotaxia</h1>
          <p class="onb-welcome__sub">Armonía en plantas</p>
          <div class="onb-welcome__actions">
            <button class="onb-btn" type="button" data-google>${G_ICON}Continuar con Google</button>
            <a class="onb-btn onb-btn--ghost" href="${exitHref}" data-leave>Seguir sin cuenta</a>
          </div>
          <p class="onb-welcome__legal">Al continuar, aceptás los Términos del servicio y la Política de privacidad.</p>
        </div>
      </section>
    </div>
  `;

  const intro = root.querySelector(".onb__intro");
  const stage = root.querySelector(".onb__slides");
  const slides = [...root.querySelectorAll(".onb-slide")];
  const next = root.querySelector(".onb__next");
  const bars = [...root.querySelectorAll(".onb__bar")];
  const welcome = root.querySelector(".onb-welcome");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let index = 0;
  let busy = false;                 // mientras cambia de pantalla
  const phoneAnims = SLIDES.map(() => []);   // las animaciones de cada teléfono
  const moving = new Map();         // las animaciones de --onb-s / opacity de cada pantalla

  // --- Teléfonos ---

  function startPhone(i, delay = 0) {
    if (reduce || !SLIDES[i].phone.moves.length) return;
    stopPhone(i);
    phoneAnims[i] = playPhone(slides[i], SLIDES[i].phone);
    // La entrada arranca un poco después del toque: el video del teléfono también
    phoneAnims[i].forEach((animation) => (animation.currentTime = -delay));
  }

  function stopPhone(i) {
    phoneAnims[i].forEach((animation) => animation.cancel());
    phoneAnims[i] = [];
  }
  // --- Corrimiento de una pantalla: --onb-s (teléfono; el texto se mueve el 27%) ---

  function offsetOf(slide) {
    return parseFloat(getComputedStyle(slide).getPropertyValue("--onb-s")) || 0;
  }

  function place(slide, s, opacity) {
    slide.style.setProperty("--onb-s", `${s}px`);
    slide.style.opacity = opacity;
  }

  // Anima --onb-s y la opacidad, y al terminar deja los valores puestos
  function move(slide, { from, to, opacityFrom, opacityTo, duration, easing, delay = 0, fadeDuration = duration, fadeEasing = easing }) {
    stopMoving(slide);
    const shift = slide.animate([{ "--onb-s": `${from}px` }, { "--onb-s": `${to}px` }], { duration, easing, delay, fill: "backwards" });
    const fade = slide.animate([{ opacity: opacityFrom }, { opacity: opacityTo }], { duration: fadeDuration, easing: fadeEasing, delay, fill: "backwards" });
    moving.set(slide, [shift, fade]);
    place(slide, to, opacityTo);
    return Promise.all([shift.finished, fade.finished]).catch(() => {});
  }

  function stopMoving(slide) {
    const current = moving.get(slide);
    if (!current) return;
    // Congela el valor en el que va, así se puede seguir desde ahí
    const s = offsetOf(slide);
    const opacity = parseFloat(getComputedStyle(slide).opacity);
    current.forEach((animation) => animation.cancel());
    moving.delete(slide);
    place(slide, s, opacity);
  }

  // --- Cambiar de pantalla ---

  function go(to) {
    if (busy || to === index || to < 0 || to >= slides.length) return;
    busy = true;
    const from = index;
    const dir = to > from ? 1 : -1;
    const out = slides[from];
    const incoming = slides[to];
    index = to;
    story.show(incoming);   // el sonido sigue en la que entra, si estaba prendido

    // La que sale: desde donde esté (quizás arrastrada)
    const s0 = offsetOf(out);
    const o0 = parseFloat(getComputedStyle(out).opacity);
    stopMoving(out);
    move(out, {
      from: s0, to: reduce ? 0 : s0 - dir * OUT_SHIFT,
      opacityFrom: o0, opacityTo: 0,
      duration: OUT_MS, easing: "linear",
    }).then(() => {
      out.hidden = true;
      stopPhone(from);
    });

    // La que entra, un poco después
    incoming.hidden = false;
    startPhone(to, IN_DELAY);
    move(incoming, {
      from: reduce ? 0 : dir * IN_SHIFT, to: 0,
      opacityFrom: 0, opacityTo: 1,
      duration: IN_MS, easing: EASE_OUT_EXPO, delay: IN_DELAY,
      fadeDuration: IN_FADE_MS, fadeEasing: EASE_OUT_QUAD,
    });
    setTimeout(() => (busy = false), IN_DELAY + IN_FADE_MS);

    // Las líneas de arriba: llenas hasta la actual
    bars.forEach((bar, i) => {
      bar.querySelector(".onb__fill").classList.toggle("is-full", i <= to);
      bar.toggleAttribute("aria-current", i === to);
    });

    // "Siguiente" ↔ "Empezar"
    next.classList.toggle("is-last", to === slides.length - 1);
    next.setAttribute("aria-label", to === slides.length - 1 ? "Empezar" : "Siguiente");
    incoming.querySelector(".onb-slide__title").focus({ preventScroll: true });
  }

  // Corte seco a la bienvenida, como en la referencia
  function showWelcome() {
    phoneAnims.forEach((_, i) => stopPhone(i));
    story.mute();
    intro.hidden = true;
    welcome.hidden = false;
    // En la bienvenida no va la X: para salir está "Seguir sin cuenta"
    root.querySelector(".onb__close").hidden = true;
    welcome.querySelector(".onb-welcome__title").focus({ preventScroll: true });
  }

  // --- Claro / oscuro: lo guarda como en Ajustes → Apariencia (main.js lo
  // aplica apenas cambia "prefs") ---
  root.querySelector("[data-theme-toggle]").addEventListener("click", async () => {
    const theme = currentTheme() === "dark" ? "light" : "dark";
    await set("prefs", { ...(await get("prefs")), theme });
  });

  // --- Salir: X, "Seguir sin cuenta" o Escape ---
  // replace(): así "volver" desde la ficha no reabre el onboarding

  function leave(event) {
    event?.preventDefault();
    markOnboardingSeen();
    location.replace(exitHref);
    if (scanned) toast(`${codeOf(terrario)} es tu terrario`);
  }
  root.querySelectorAll("[data-leave]").forEach((link) => link.addEventListener("click", leave));

  root.querySelector("[data-google]").addEventListener("click", async () => {
    await markOnboardingSeen();   // Google recarga la página
    await startGoogleSignIn(exitHref);
  });

  // --- El botón: apagado mientras se aprieta, como en la referencia ---

  const release = () => next.classList.remove("is-pressed");
  next.addEventListener("pointerdown", () => next.classList.add("is-pressed"));
  next.addEventListener("pointerup", release);
  next.addEventListener("pointercancel", release);
  next.addEventListener("pointerleave", release);
  next.addEventListener("click", () => {
    if (index < slides.length - 1) go(index + 1);
    // Abierto desde Ajustes (para verlo de nuevo) no va la pantalla de
    // Google: termina y vuelve
    else if (!terrario && from === "ajustes") leave();
    else showWelcome();
  });

  // --- Las líneas de arriba: cada una lleva a su pantalla ---

  bars.forEach((bar, i) => bar.addEventListener("click", () => go(i)));

  // --- Arrastrar a los costados ---

  let drag = null;   // { id, x, y, dx, active, lastX, lastT, v }

  stage.addEventListener("pointerdown", (event) => {
    if (busy || event.button > 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false, lastX: event.clientX, lastT: event.timeStamp, v: 0 };
  });

  stage.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      // Recién cuando el gesto es claramente horizontal
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      drag.active = true;
      stage.setPointerCapture?.(event.pointerId);
      stopMoving(slides[index]);
    }
    const dt = event.timeStamp - drag.lastT;
    if (dt > 0) drag.v = (event.clientX - drag.lastX) / dt;
    drag.lastX = event.clientX;
    drag.lastT = event.timeStamp;

    // En los bordes (antes de la primera, después de la última) cuesta más
    const edge = (dx > 0 && index === 0) || (dx < 0 && index === slides.length - 1);
    drag.dx = edge ? dx * 0.35 : dx;
    const s = reduce ? 0 : drag.dx;
    place(slides[index], s, Math.max(0, 1 - Math.abs(drag.dx) / DRAG_FADE));
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { active, dx, v } = drag;
    drag = null;
    if (!active) return;
    if ((dx < -SWIPE_MIN || v < -FLICK) && index < slides.length - 1) return go(index + 1);
    if ((dx > SWIPE_MIN || v > FLICK) && index > 0) return go(index - 1);
    const slide = slides[index];
    move(slide, {
      from: offsetOf(slide), to: 0,
      opacityFrom: parseFloat(getComputedStyle(slide).opacity), opacityTo: 1,
      duration: SNAP_MS, easing: EASE_OUT_EXPO,
    });
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  // --- Teclado: ← → (y Escape cierra) ---

  function onKey(event) {
    if (event.key === "Escape") return leave();
    if (!welcome.hidden) return;
    if (event.key === "ArrowRight") go(index + 1);
    if (event.key === "ArrowLeft") go(index - 1);
  }
  document.addEventListener("keydown", onKey);

  // --- Bienvenida ---


  startPhone(0);
  const story = bindStory(root);

  return () => {
    document.removeEventListener("keydown", onKey);
    story.stop();
    phoneAnims.forEach((_, i) => stopPhone(i));
  };
}
