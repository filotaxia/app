/* ============================================
   Views — Bienvenida (teléfonos)
   ============================================ */

// Los teléfonos del onboarding, las cuatro con el mismo layout, como una
// historia de Instagram: el video ocupa la pantalla del teléfono debajo de
// la barra de estado (que queda negra), con lo de arriba de una historia
// (la línea que se llena mientras corre, la cuenta y el botón de sonido,
// que empieza apagado y se prende al tocarlo): storyPhone(video) (export,
// la usa también bienvenida.js para la 4) y bindStory(), más abajo. Cada
// una con su propio video (src/assets/videos/onboarding/).
//
// El teléfono tiene:
//   html        las capas de la pantalla (232px de ancho, la del teléfono)
//   loop        cuánto dura su video, en segundos (después vuelve a empezar)
//   moves       la coreografía: [selector, propiedad, puntos] (ninguno de
//               los tres la usa: el video hace todo el trabajo)
//
// playPhone(root, phone) arma una animación de Web Animations por cada fila
// de `moves` (todas con la misma duración, así quedan sincronizadas) y las
// devuelve para poder frenarlas al salir.
//
// Medidas: la pantalla del teléfono mide 232px de ancho, con 29px de barra
// de estado arriba (los 47px del iPhone).

// Barra de estado del teléfono, como la del iPhone: hora, señal, wifi y
// batería al 100%. La isla la pone el marco. Los íconos usan currentColor.
const SIGNAL = `<svg viewBox="0 0 17 11" width="12" height="8"><rect x="0" y="7" width="3" height="4" rx="0.8"/><rect x="4.5" y="5" width="3" height="6" rx="0.8"/><rect x="9" y="2.5" width="3" height="8.5" rx="0.8"/><rect x="13.5" y="0" width="3" height="11" rx="0.8"/></svg>`;
const WIFI = `<svg viewBox="0 0 15 11" width="11" height="8"><path d="M7.5 2.2c2.2 0 4.2.8 5.7 2.2l1.1-1.1A9.6 9.6 0 0 0 7.5.6 9.6 9.6 0 0 0 .7 3.3l1.1 1.1a8 8 0 0 1 5.7-2.2Z"/><path d="M7.5 5.4c1.3 0 2.5.5 3.4 1.3l1.1-1.1a6.4 6.4 0 0 0-9 0l1.1 1.1c.9-.8 2.1-1.3 3.4-1.3Z"/><path d="M7.5 8.5c.5 0 .9.2 1.2.5L7.5 10.3 6.3 9c.3-.3.7-.5 1.2-.5Z"/></svg>`;
const BATTERY = `<svg viewBox="0 0 27 13" width="19" height="9"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="20" height="9" rx="2"/><path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" opacity="0.4"/></svg>`;

const status = `
  <div class="onb-status">
    <span>9:41</span>
    <span class="onb-status__icons" aria-hidden="true">${SIGNAL}${WIFI}${BATTERY}</span>
  </div>`;

// ============================================
// Pantallas 1, 2 y 3 · Una historia de Instagram
// (la 4 arma la suya en bienvenida.js, con storyPhone() y su propio video)
// ============================================

const STORY_VIDEO = "src/assets/videos/onboarding/capa-1.mp4";
const LAYER_VIDEO = "src/assets/videos/onboarding/capa-2-edit.mp4";
const MASAOKA_VIDEO = "src/assets/videos/onboarding/capa-3.1-edit.mp4";

// Lucide: volume-x (sin sonido) y volume-2 (con sonido)
const MUTED = `<svg class="onb-story__muted" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`;
const SOUND = `<svg class="onb-story__sound-on" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5Z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/></svg>`;
const MORE = `<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;

// El borde animado que muestra, al empezar, que el sonido se puede activar
// (el movimiento está en bienvenida.css, .onb-hint)
const HINT = `<span class="onb-hint" aria-hidden="true"></span>`;

// interactive: el teléfono tiene algo que se toca (el botón de sonido), así
// que no se oculta entero a los lectores de pantalla: solo sus partes de adorno
// vertical: el video es 9:16 (el de la pantalla 4) y se ve desde arriba, sin
// correrlo como a los cuadrados
// hint: con el borde animado que señala el botón de sonido (solo la primera
// historia con sonido)
// sound: false para un video sin audio (no lleva el botón)
export const storyPhone = (video, { vertical = false, hint = false, sound = true } = {}) => ({
  loop: 1,
  moves: [],
  interactive: true,
  html: `
    <div class="onb-screen onb-story">
      <div class="onb-story__view" aria-hidden="true">
        <video class="onb-story__video${vertical ? " onb-story__video--vertical" : ""}" src="${video}" muted loop playsinline autoplay></video>
      </div>
      <div class="onb-story__top">
        <span class="onb-story__bar" aria-hidden="true"><span class="onb-story__fill"></span></span>
        <div class="onb-story__head">
          <span class="onb-story__avatar" aria-hidden="true"><span class="onb-story__logo"></span></span>
          <span class="onb-story__name" aria-hidden="true">filotaxia</span>
          ${sound ? `<button class="onb-story__sound" type="button" aria-label="Activar el sonido del video" aria-pressed="false">${MUTED}${SOUND}${hint ? HINT : ""}</button>` : `<span class="onb-story__sound" aria-hidden="true"></span>`}
          <span class="onb-story__more" aria-hidden="true">${MORE}</span>
        </div>
      </div>
      <div aria-hidden="true">${status.replace("onb-status", "onb-status onb-status--light")}</div>
    </div>`,
});

export const STORY_PHONE = storyPhone(STORY_VIDEO, { hint: true });
export const LAYER_PHONE = storyPhone(LAYER_VIDEO);
export const MASAOKA_PHONE = storyPhone(MASAOKA_VIDEO);

// La historia: la línea de arriba se llena con el video (cuánto va de lo que
// dura) y vuelve a empezar con él; el botón del parlante le prende y apaga el
// sonido. Una por cada historia de la página (acá, las pantallas 1 y 2).
// Prender el sonido queda prendido para las pantallas siguientes. Devuelve
// { show, mute, stop }: show(pantalla) calla las demás y deja sonando la de
// esa pantalla (si la persona prendió el sonido), mute() las calla todas y
// stop() las apaga del todo (al salir).
export function bindStory(root) {
  let soundOn = false;   // lo que eligió la persona, para todas las historias
  const stories = [...root.querySelectorAll(".onb-story")].map((story) => {
    const video = story.querySelector(".onb-story__video");
    const fill = story.querySelector(".onb-story__fill");
    const sound = story.querySelector("button.onb-story__sound");   // no está en un video sin audio
    if (!video || !fill) return null;

    function setMuted(muted) {
      video.muted = muted;
      if (!sound) return;
      sound.classList.toggle("is-on", !muted);
      sound.setAttribute("aria-pressed", String(!muted));
      sound.setAttribute("aria-label", muted ? "Activar el sonido del video" : "Silenciar el video");
    }
    // El borde se va apenas se toca el botón o se cambia de pantalla
    const removeHint = () => sound?.querySelector(".onb-hint")?.remove();

    sound?.addEventListener("click", () => {
      removeHint();
      soundOn = video.muted;
      setMuted(!soundOn);
      // play() de todas dentro del toque: así el iPhone después deja prender
      // el sonido de las otras sin un toque nuevo
      stories.forEach((story) => story.play());
    });

    let frame;
    const tick = () => {
      if (video.duration) fill.style.transform = `scaleX(${video.currentTime / video.duration})`;
      frame = requestAnimationFrame(tick);
    };
    tick();

    function play() {
      video.play().catch(() => {
        // El teléfono no dejó sonar: que al menos el video siga, sin sonido
        setMuted(true);
        video.play().catch(() => {});
      });
    }

    return {
      play,
      has: (slide) => slide.contains(story),
      unmute() {
        if (!sound) return;
        removeHint();
        setMuted(false);
        play();
      },
      mute() {
        removeHint();
        setMuted(true);
      },
      stop() {
        cancelAnimationFrame(frame);
        setMuted(true);
      },
    };
  }).filter(Boolean);

  return {
    show(slide) {
      // La que entra no se calla (así conserva el borde que señala el botón)
      stories.forEach((story) => {
        if (!story.has(slide)) story.mute();
        else if (soundOn) story.unmute();
      });
    },
    mute: () => stories.forEach((story) => story.mute()),
    stop: () => stories.forEach((story) => story.stop()),
  };
}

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
