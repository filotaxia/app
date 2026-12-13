/* ============================================
   Views — Bienvenida (teléfonos)
   ============================================ */

// Los teléfonos del onboarding, uno por pantalla:
//   1       STORY_PHONE: un video a pantalla completa, como una historia de
//           Instagram (src/assets/videos/onboarding/).
//   2       illustrationPhone(html): una pantalla clara (como la app) con
//           una ilustración en el centro (hoja → onda; ver
//           bienvenida-ilustraciones.js), que se mueve sola con CSS.
//   3       ESCUCHAR_PHONE: pantallas reales de Filotaxia (capturas de la
//           app, src/assets/images/bienvenida/) que se mueven solas, como un
//           video de la app en uso. El movimiento copia la grabación de
//           referencia (.reanimate/onboarding/spec.md), cuadro a cuadro.
//
// Las capturas se sacan con .reanimate/onboarding/scripts/pantallas.ts (la
// app a 375px de ancho, con un terrario propio y notas de ejemplo) y se
// pegan y achican con scripts/armar.py, al doble del ancho de la pantalla
// del teléfono (232px → 464px). Si la app cambia, se vuelven a sacar.
//
// El teléfono tiene:
//   html        las capas de la pantalla (232px de ancho, la del teléfono)
//   loop        cuánto dura su video, en segundos (después vuelve a empezar)
//   moves       la coreografía: [selector, propiedad, puntos]
//               puntos = [[segundo, valor, easing del tramo que empieza ahí], ...]
//
// playPhone(root, phone) arma una animación de Web Animations por cada fila
// (todas con la misma duración, así quedan sincronizadas) y las devuelve para
// poder frenarlas al salir.
//
// Medidas: 1px de la app = 232/375 px del teléfono (0,62). Arriba van 29px
// de barra de estado (los 47px del iPhone) y la captura debajo.

const SHOTS = "src/assets/images/bienvenida/";

// Barra de estado del teléfono, como la del iPhone: hora, señal, wifi y
// batería al 100%. La isla la pone el marco. Los íconos usan currentColor,
// así cambian de color con la hora (en la Partitura, que es negra).
const SIGNAL = `<svg viewBox="0 0 17 11" width="12" height="8"><rect x="0" y="7" width="3" height="4" rx="0.8"/><rect x="4.5" y="5" width="3" height="6" rx="0.8"/><rect x="9" y="2.5" width="3" height="8.5" rx="0.8"/><rect x="13.5" y="0" width="3" height="11" rx="0.8"/></svg>`;
const WIFI = `<svg viewBox="0 0 15 11" width="11" height="8"><path d="M7.5 2.2c2.2 0 4.2.8 5.7 2.2l1.1-1.1A9.6 9.6 0 0 0 7.5.6 9.6 9.6 0 0 0 .7 3.3l1.1 1.1a8 8 0 0 1 5.7-2.2Z"/><path d="M7.5 5.4c1.3 0 2.5.5 3.4 1.3l1.1-1.1a6.4 6.4 0 0 0-9 0l1.1 1.1c.9-.8 2.1-1.3 3.4-1.3Z"/><path d="M7.5 8.5c.5 0 .9.2 1.2.5L7.5 10.3 6.3 9c.3-.3.7-.5 1.2-.5Z"/></svg>`;
const BATTERY = `<svg viewBox="0 0 27 13" width="19" height="9"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="20" height="9" rx="2"/><path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" opacity="0.4"/></svg>`;

const status = `
  <div class="onb-status">
    <span>9:41</span>
    <span class="onb-status__icons" aria-hidden="true">${SIGNAL}${WIFI}${BATTERY}</span>
  </div>`;

// Una captura: `name` es el archivo; `h`, su alto en px del teléfono
const shot = (name, h, extra = "") =>
  `<img class="onb-shot ${extra}" src="${SHOTS}${name}.webp" width="232" height="${h}" alt="" decoding="async">`;

// Una capa de pantalla completa; la captura va en una ventana que arranca
// debajo de la barra de estado (así, al bajar, no pasa por detrás de la hora)
const layer = (cls, inner, dark = false) =>
  `<div class="onb-layer ${cls} ${dark ? "onb-layer--dark" : ""}"><div class="onb-layer__view">${inner}</div></div>`;

// ============================================
// Pantallas 1 y 2 · una ilustración en la pantalla del teléfono
// Clara, como la app; la ilustración centrada en la parte que se ve (la de
// abajo se funde con el fondo). Sin coreografía: se anima sola.
// ============================================

export const illustrationPhone = (inner) => ({
  loop: 1,
  moves: [],
  html: `
    <div class="onb-screen">
      ${layer("", `<div class="onb-screen__center">${inner}</div>`)}
      ${status}
    </div>`,
});

// ============================================
// Pantalla 1 · Una historia de Instagram
// El video ocupa la pantalla del teléfono debajo de la barra de estado
// (que queda negra), con lo de arriba de una historia: la línea que se
// llena mientras corre, la cuenta (el isotipo, claro) y el botón de
// sonido, que empieza apagado (como toda historia) y se prende al
// tocarlo. La línea sigue al video, y el botón su sonido: bindStory, abajo.
// ============================================

const STORY_VIDEO = "src/assets/videos/onboarding/capa-1.mp4";

// Lucide: volume-x (sin sonido) y volume-2 (con sonido)
const MUTED = `<svg class="onb-story__muted" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`;
const SOUND = `<svg class="onb-story__sound-on" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5Z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/></svg>`;
const MORE = `<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;

// interactive: el teléfono tiene algo que se toca (el botón de sonido), así
// que no se oculta entero a los lectores de pantalla: solo sus partes de adorno
export const STORY_PHONE = {
  loop: 1,
  moves: [],
  interactive: true,
  html: `
    <div class="onb-screen onb-story">
      <div class="onb-story__view" aria-hidden="true">
        <video class="onb-story__video" src="${STORY_VIDEO}" muted loop playsinline autoplay></video>
      </div>
      <div class="onb-story__top">
        <span class="onb-story__bar" aria-hidden="true"><span class="onb-story__fill"></span></span>
        <div class="onb-story__head">
          <span class="onb-story__avatar" aria-hidden="true"><span class="onb-story__logo"></span></span>
          <span class="onb-story__name" aria-hidden="true">filotaxia</span>
          <button class="onb-story__sound" type="button" aria-label="Activar el sonido del video" aria-pressed="false">${MUTED}${SOUND}</button>
          <span class="onb-story__more" aria-hidden="true">${MORE}</span>
        </div>
      </div>
      <div aria-hidden="true">${status.replace("onb-status", "onb-status onb-status--light")}</div>
    </div>`,
};

// La historia: la línea de arriba se llena con el video (cuánto va de lo que
// dura) y vuelve a empezar con él; el botón del parlante le prende y apaga el
// sonido. Devuelve { mute, stop }: mute() lo silencia (al cambiar de
// pantalla), stop() apaga todo (al salir).
export function bindStory(root) {
  const video = root.querySelector(".onb-story__video");
  const fill = root.querySelector(".onb-story__fill");
  const sound = root.querySelector(".onb-story__sound");
  if (!video || !fill || !sound) return { mute() {}, stop() {} };

  function setMuted(muted) {
    video.muted = muted;
    sound.classList.toggle("is-on", !muted);
    sound.setAttribute("aria-pressed", String(!muted));
    sound.setAttribute("aria-label", muted ? "Activar el sonido del video" : "Silenciar el video");
  }
  sound.addEventListener("click", () => {
    setMuted(!video.muted);
    if (video.paused) video.play().catch(() => {});
  });

  let frame;
  const tick = () => {
    if (video.duration) fill.style.transform = `scaleX(${video.currentTime / video.duration})`;
    frame = requestAnimationFrame(tick);
  };
  tick();

  return {
    mute: () => setMuted(true),
    stop() {
      cancelAnimationFrame(frame);
      setMuted(true);
    },
  };
}

// La curva de entrar y salir de una pantalla (empujar / volver)
const PUSH = "cubic-bezier(0.2, 0.8, 0.2, 1)";

// ============================================
// Pantalla 3 · Escuchar
// Escuchar baja hasta la Partitura y vuelve, se amplía la partitura (entra
// desde la derecha, sonando) y se vuelve atrás.
// ============================================

export const ESCUCHAR_PHONE = {
  loop: 11,
  html: `
    <div class="onb-screen">
      ${layer("p3-escuchar", shot("escuchar", 866, "p3-escuchar__shot"))}
      ${layer("p3-partitura", shot("partitura", 502), true)}
      ${status}
    </div>`,
  moves: [
    // Escuchar baja, vuelve y se mueve un poco al tocar ampliar
    [".p3-escuchar__shot", "transform", [
      [0, "translateY(0)"],
      [2.77, "translateY(0)", "cubic-bezier(0.25, 0.6, 0.2, 1)"],
      [3.72, "translateY(-300px)"],
      [4.07, "translateY(-300px)", "cubic-bezier(0.4, 0, 0.2, 1)"],
      [4.57, "translateY(0)"],
      [4.72, "translateY(0)", "cubic-bezier(0.4, 0, 0.2, 1)"],
      [5.02, "translateY(-20px)"],
    ]],
    // Escuchar se corre a la izquierda mientras entra la Partitura, y vuelve
    [".p3-escuchar", "transform", [
      [0, "translateX(0)"],
      [5.37, "translateX(0)", PUSH],
      [5.87, "translateX(-30%)"],
      [9.04, "translateX(-30%)", PUSH],
      [9.44, "translateX(0)"],
    ]],
    [".p3-partitura", "transform", [
      [0, "translateX(100%)"],
      [5.37, "translateX(100%)", PUSH],
      [5.87, "translateX(0)"],
      [9.04, "translateX(0)", PUSH],
      [9.44, "translateX(100%)"],
    ]],
    // La barra de estado pasa a blanco sobre la partitura oscura
    [".onb-status", "color", [
      [0, "var(--color-wf-text)"],
      [5.6, "var(--color-wf-text)"],
      [5.61, "var(--color-wf-dark-text)"],
      [9.2, "var(--color-wf-dark-text)"],
      [9.21, "var(--color-wf-text)"],
    ]],
  ],
};

// Arma las animaciones de un teléfono. Todas duran `loop` y se repiten,
// así que el teléfono se ve como un video en bucle.
export function playPhone(root, phone) {
  const duration = phone.loop * 1000;
  const animations = [];
  // Web Animations no entiende var(): los colores se leen del CSS antes
  const styles = getComputedStyle(root);
  const resolve = (value) =>
    typeof value === "string" ? value.replace(/var\((--[\w-]+)\)/g, (_, name) => styles.getPropertyValue(name).trim()) : value;

  for (const [selector, prop, points] of phone.moves) {
    const el = root.querySelector(selector);
    if (!el) continue;

    // Cada punto es un keyframe; su easing vale para el tramo que empieza ahí
    const keyframes = points.map(([t, value, easing = "linear"]) => ({
      offset: Math.min(t / phone.loop, 1),
      [prop]: resolve(value),
      easing,
    }));
    // Que termine como quedó el último punto (el bucle corta de vuelta al 0)
    const last = keyframes[keyframes.length - 1];
    if (last.offset < 1) keyframes.push({ ...last, offset: 1, easing: "linear" });

    animations.push(el.animate(keyframes, { duration, iterations: Infinity }));
  }
  return animations;
}
