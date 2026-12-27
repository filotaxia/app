/* ============================================
   Views — Manifiesto
   ============================================ */

// Introducción a la biosonificación en seis pantallas, para que la pieza
// se escuche como lo que es (y no como ruido al azar):
//
//   1. Gancho      una cita de filotaxia.com, distinta cada vez que se abre
//                  (content/citas.js; la última mostrada queda en el store)
//   2. Por dentro  la foto del TR01 con puntos sobre sus capas y sus
//                  plantas: se encienden solos uno por vez (como las capas
//                  de la 3) y tocar uno lo explica y frena el autoplay; el ▶
//                  hace sonar la capa elegida
//   3. Capas       el terrario por dentro: cuatro franjas horizontales, una por
//                  capa (con su imagen en movimiento), y debajo "(Capa01)" y
//                  el texto de la capa encendida; pasan solas
//   4. Idioma      cada forma de hoja → su onda (components/leaf-waves)
//   5. Mecanismo   01 / 02 / 03, de la planta a la nota, con un gráfico por paso
//                  que entra uno después del otro (señal → Biodata → notas)
//   6. Producción  los dos Biodata del terrario, en un dibujo que se mueve
//                  (components/production-loop): el de las plantas va al
//                  Microfreak (ahí le damos una voz a cada planta) y el del
//                  sustrato, a la compu (Ableton); tocar una parte la explica.
//                  Es la última: llegar acá guarda `manifiesto_seen` (ya lo
//                  vio todo).
// (Hubo dos pantallas más después de la Producción —la huella de la pieza
// en dos piano rolls y la animación de conectar con "Escuchar la pieza"—;
// se sacaron.)
//
// Con id (#/manifiesto/04) era la introducción del primer escaneo; hoy el
// QR lleva a la ficha y nada manda acá con id, pero la ruta sigue andando
// por si se vuelve a usar (con id, sin la barra de abajo). No tiene
// "Saltar"/"Cerrar" ni contador de pantallas: se sale por la barra de abajo.
//
// La pantalla 1 apoya la cita abajo a la izquierda (como las cards de citas
// de filotaxia.com); la 2, la 3 y la 4 llenan el alto (título arriba,
// terrario o tarjetas abajo / gráfico arriba, texto abajo); las demás van centradas.
//
// Pasa sola, como las historias de Instagram: cada pantalla dura lo que
// tarda su animación de adentro en terminar, más 6 s (AFTER_MS) para mirarla
// quieta, y su línea de arriba se llena en ese tiempo; al llenarse, sigue la
// próxima (en la última se queda). Ver slideDuration(). Mantener apretado la pausa; tocar algo de
// adentro de una pantalla (un punto, una capa, las hojas) frena el autoplay
// del todo, porque la persona está explorando. Con "reducir movimiento" en el
// teléfono no pasa sola.
// A mano: tocando una franja angosta a los costados, de todo el alto
// (derecha pasa a la próxima, izquierda vuelve a la anterior; son dos
// botones de verdad, .manifiesto__nav, más abajo — no una zona calculada
// por coordenadas, que algo cerca del borde podía tapar): el centro queda
// libre para los puntos, las capas, las hojas o las partes de la
// Producción. También tocando una de las líneas de arriba (va directo a
// esa pantalla) o con las flechas del teclado. Deslizar o hacer scroll no
// la pasa (overflow hidden en el CSS; el JS la corre con scrollTo).

import { get, set } from "../../store/store.js";
import { QUOTES, nextQuoteIndex } from "../../content/citas.js";
import { LAYERS, INSIDE_TERRARIUM } from "../../content/ayuda.js";
import { getPlanta, WAVE_NAMES } from "../../content/plantas.js";
import { leafWaves, leafWaveDots, bindLeafWaves } from "../../components/leaf-waves/leaf-waves.js";
import { productionLoop, bindProductionLoop } from "../../components/production-loop/production-loop.js";
import { waveButton, bindWaveButton } from "../../components/wave-button/wave-button.js";
import { escapeHTML } from "../../utils/html.js";

export const title = "Manifiesto";

// Autoplay: cada pantalla se queda esto después de que termina su animación
const AFTER_MS = 6000;
// Pantalla 2: cada cuánto se enciende el punto siguiente
const ANATOMY_MS = 4000;
// Pantalla 3: cada cuánto se abre la capa siguiente, y lo que tarda en abrirse
// (manifiesto.css: flex-grow 0.6s)
const LAYER_MS = 5000;
const LAYER_OPEN_MS = 600;
// Pantalla 4: a los cuánto giran las hojas a sus ondas, y lo que tarda el giro
// de las cuatro tarjetas (leaf-waves.css: 0.8s + 0.1s por tarjeta)
const FLIP_AT_MS = 3000;
const FLIP_MS = 1100;
// Pantalla 6: una vuelta entera del dibujo de la Producción (la perilla
// pasa por sus tres ondas; connect-loop.css: --loop 12s)
const PRODUCTION_LOOP_MS = 12000;
// Sin barra en el primer escaneo (con id: es parte del onboarding);
// abierto desde la barra (sin id), la barra sigue ahí
export const nav = ({ params }) => !params.id;

const SLIDES = [
  // 1. Gancho: título como el header de las demás pantallas, arriba a la
  //    izquierda, y la cita del Manifiesto de filotaxia.com abajo (libro + autor)
  ({ quote }) => `
    <header class="manifiesto__intro">
      <h1 class="manifiesto__intro-title" tabindex="-1">Manifiesto</h1>
    </header>
    <figure class="manifiesto__quote">
      <blockquote class="manifiesto__big">“${quote.text}”</blockquote>
      <figcaption class="manifiesto__byline">
        <cite class="manifiesto__cite">${quote.book}</cite>
        <span class="manifiesto__author">⎯ ${quote.author}</span>
      </figcaption>
    </figure>
  `,
  // 2. Por dentro: la foto del terrario con sus puntos
  //    (ver anatomy() más abajo)
  `
    <p class="manifiesto__title">Ecosistemas<br /><span class="manifiesto__title-muted">que hablan.</span></p>
    ${anatomy()}
  `,
  // 3. Capas: el terrario por dentro (ver layers() más abajo)
  `
    <p class="manifiesto__title">Un terrario.<br /><span class="manifiesto__title-muted">Cuatro capas.</span></p>
    ${layers()}
  `,
  // 4. Idioma: el título arriba; las cuatro tarjetas grandes, en igualdad
  //    (todavía no es tu terrario): primero las hojas y, a los 3 s, giran a
  //    sus ondas. Los dos puntos que cambian la vista (leafWaveDots()) van
  //    abajo del todo, centrados — pegados al título (como antes) quedaban
  //    en el borde derecho, donde los tapaba la franja de "pasar de
  //    pantalla" (manifiesto__nav).
  `
    <p class="manifiesto__title">Cada planta.<br /><span class="manifiesto__title-muted">Su propia forma.</span></p>
    ${leafWaves({ flip: true })}
    <div class="manifiesto__dots-center">${leafWaveDots()}</div>
  `,
  // 5. Mecanismo: paso a paso, cada uno con su gráfico (ver mechanism() más abajo)
  `
    <p class="manifiesto__title">Biosonificación.</p>
    ${mechanism()}
  `,
  // 6. Producción: título arriba y, abajo, el dibujo de los dos Biodata
  //    (plantas → Microfreak, sustrato → compu); tocar una parte la explica
  //    (components/production-loop)
  `
    <p class="manifiesto__title">Señales bioeléctricas.<br /><span class="manifiesto__title-muted">Notas MIDI.</span></p>
    ${productionLoop()}
  `,
];

// Ubicación del contenido: centrado salvo estas
const SLIDE_LAYOUT = {
  0: "manifiesto__slide--bottom",   // la cita, abajo a la izquierda
  1: "manifiesto__slide--anatomy",  // título arriba, terrario y su explicación abajo
  2: "manifiesto__slide--layers",   // barras arriba, número y texto abajo
  3: "manifiesto__slide--split",    // título arriba, tarjetas abajo
  4: "manifiesto__slide--mechanism", // título arriba, los pasos abajo
  5: "manifiesto__slide--production", // título arriba, la animación abajo
};

export async function render(root) {
  // Una cita distinta cada vez: la que sigue a la última que se mostró
  const quoteIndex = nextQuoteIndex(await get("manifiesto_quote"));
  await set("manifiesto_quote", quoteIndex);
  const quote = QUOTES[quoteIndex];

  const last = SLIDES.length - 1;

  root.innerHTML = `
    <section class="screen manifiesto">
      <div class="manifiesto__top">
        <ol class="manifiesto__progress" aria-label="Pantallas">
          ${SLIDES.map((_, i) => `
            <li>
              <button class="manifiesto__bar" type="button" data-go="${i}" aria-label="Ir a la pantalla ${i + 1}">
                <span class="manifiesto__line"><span class="manifiesto__fill" data-fill></span></span>
              </button>
            </li>`).join("")}
        </ol>
      </div>

      <div class="manifiesto__track" data-track aria-roledescription="carrusel" aria-label="Manifiesto">
        ${SLIDES.map((slide, i) => `
          <section class="manifiesto__slide ${SLIDE_LAYOUT[i] ?? ""}" data-slide="${i}" aria-roledescription="pantalla"
            aria-label="${i + 1} de ${SLIDES.length}" ${i ? 'aria-hidden="true"' : ""}>
            ${typeof slide === "function" ? slide({ quote }) : slide}
          </section>`).join("")}
      </div>

      <button class="manifiesto__nav manifiesto__nav--prev" type="button" data-nav="prev" aria-label="Pantalla anterior"></button>
      <button class="manifiesto__nav manifiesto__nav--next" type="button" data-nav="next" aria-label="Pantalla siguiente"></button>
    </section>
  `;

  const track = root.querySelector("[data-track]");
  const slides = [...root.querySelectorAll("[data-slide]")];
  const screen = root.querySelector(".manifiesto");
  const bars = [...root.querySelectorAll(".manifiesto__bar")];
  const fills = [...root.querySelectorAll("[data-fill]")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = 0;   // la pantalla a la que vamos (solo la cambia goTo)
  let shown = 0;     // la que se ve (la cambia show)
  let autoplay = !reduceMotion;
  const waves = bindLeafWaves(root);   // los dos puntos de la pantalla 4
  const layerCycle = bindLayers(root);  // las barras de la pantalla 3
  const anatomyCycle = bindAnatomy(root); // los puntos de la pantalla 2
  bindProductionLoop(root);             // las partes de la pantalla 6

  // Última pantalla: llegar hasta acá cuenta como haberlo visto todo
  async function finish() {
    await set("manifiesto_seen", true);
  }

  function goTo(index) {
    const target = Math.max(0, Math.min(last, index));
    current = target;   // ya, sin esperar al deslizado: así dos toques rápidos pasan dos pantallas
    track.scrollTo({ left: target * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }

  // Las líneas de arriba: las anteriores llenas, las siguientes vacías y la
  // actual llenándose (con autoplay) o llena (sin autoplay, o en la última)
  function paintBars(index) {
    const playing = autoplay && index < last;
    fills.forEach((fill, i) => {
      fill.classList.remove("is-playing");
      fill.classList.toggle("is-full", i < index || (i === index && !playing));
      bars[i].toggleAttribute("aria-current", i === index);
    });
    if (playing) {
      fills[index].style.setProperty("--duration", `${slideDuration(slides[index])}ms`);
      void fills[index].offsetWidth;   // así la animación arranca de cero
      fills[index].classList.add("is-playing");
    }
  }

  function stopAutoplay() {
    if (!autoplay) return;
    autoplay = false;
    paintBars(shown);
  }

  // Pinta la pantalla actual: líneas de progreso y flechas
  // (no toca `current`: mientras desliza de la 1 a la 3 pasa por la 2, y eso
  // no tiene que cambiar a dónde vamos)
  function show(index) {
    shown = index;
    slides[index].dataset.seen = "";   // arranca su animación de entrada (una vez)
    paintBars(index);
    slides.forEach((slide, i) => slide.toggleAttribute("aria-hidden", i !== index));
    // Pantalla 4: a los 3 s de verla, las hojas giran a sus ondas
    if (slides[index].querySelector("[data-leaf-waves]")) waves.play(FLIP_AT_MS);
    // Pantalla 2: los puntos se encienden solos uno por vez, solo mientras se ve
    // (y al irse, se calla la capa que estuviera sonando)
    if (slides[index].querySelector("[data-anatomy]")) anatomyCycle.play();
    else anatomyCycle.leave();
    // Pantalla 3: las capas pasan solas solo mientras se ve
    if (slides[index].querySelector("[data-layers]")) layerCycle.play();
    else layerCycle.stop();
    if (index === last) finish();
  }

  // La pantalla que más se ve es la actual (sirve igual para tap, click o teclado)
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((entry) => entry.isIntersecting && show(Number(entry.target.dataset.slide))),
    { root: track, threshold: 0.6 },
  );
  slides.forEach((slide) => observer.observe(slide));

  // Autoplay: cuando la línea de la pantalla actual se llena, sigue la próxima
  fills.forEach((fill, i) => {
    fill.addEventListener("animationend", () => {
      if (autoplay && i === shown) goTo(i + 1);
    });
  });

  // Mantener apretado pausa (la línea se frena); al soltar, sigue. En
  // `screen` (no en `track`): así también pausa al apretar las franjas de
  // navegación de abajo, que son hermanas del track, no están adentro.
  screen.addEventListener("pointerdown", () => screen.classList.add("is-paused"));
  ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
    screen.addEventListener(type, () => screen.classList.remove("is-paused")));

  // Con la app en segundo plano tampoco avanza
  function onVisibility() {
    screen.classList.toggle("is-away", document.hidden);
  }
  document.addEventListener("visibilitychange", onVisibility);

  // Como las historias de Instagram, pero solo en los bordes: una franja
  // angosta a la derecha (todo el alto) pasa a la próxima, la de la
  // izquierda vuelve a la anterior (.manifiesto__nav, dos botones de
  // verdad, por encima de todo con z-index — no una franja calculada al
  // toque por coordenadas, que un control cerca del borde podía tapar: así
  // pasaba con "ableton", en la Producción (pantalla 6), pegado al borde
  // derecho del dibujo — ni ahora ni después, por más que algo de adentro
  // crezca hasta el borde, el botón de navegación gana siempre, porque
  // está encima). El centro queda libre para lo que haya adentro (los
  // puntos de la 2, las capas de la 3, las hojas de la 4, las partes de la
  // Producción en la 6): tocar un control de esos nunca cambia de
  // pantalla, solo frena el autoplay (la persona está explorando). Va en
  // la fase de captura porque esos controles frenan su propio click.
  root.querySelector('[data-nav="prev"]').addEventListener("click", () => goTo(current - 1));
  root.querySelector('[data-nav="next"]').addEventListener("click", () => goTo(current + 1));

  track.addEventListener("click", (event) => {
    if (event.target.closest("button, [role='button']")) stopAutoplay();
  }, true);

  // Las líneas de arriba llevan directo a su pantalla
  bars.forEach((bar) => bar.addEventListener("click", () => goTo(Number(bar.dataset.go))));

  function onKey(event) {
    if (event.key === "ArrowRight") goTo(current + 1);
    if (event.key === "ArrowLeft") goTo(current - 1);
  }
  document.addEventListener("keydown", onKey);

  return () => {
    observer.disconnect();
    waves.stop();
    anatomyCycle.dispose();
    layerCycle.stop();
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

// Cuánto se queda una pantalla con autoplay: hasta que termina su animación
// de adentro, más AFTER_MS. Las animaciones CSS (la entrada de cada cosa, los
// gráficos de la 5) se miden en el momento con getAnimations(), salvo las que
// no terminan nunca (los puntos que respiran); las que mueve el JS se suman
// aparte: la 3 recorre sus cuatro capas, la 4 gira las hojas a sus ondas.
// La 6 se repite sin fin, así que se cuenta una vuelta entera.
function slideDuration(slide) {
  const css = slide.getAnimations({ subtree: true }).map((animation) => {
    const { endTime } = animation.effect.getComputedTiming();
    return Number.isFinite(endTime) ? endTime - (animation.currentTime ?? 0) : 0;
  });
  let js = 0;
  if (slide.querySelector("[data-anatomy]")) js = ANATOMY_MS * (INSIDE_TERRARIUM.spots.length - 1);
  if (slide.querySelector("[data-layers]")) js = LAYER_MS * (LAYERS.length - 1) + LAYER_OPEN_MS;
  if (slide.querySelector("[data-leaf-waves]")) js = FLIP_AT_MS + FLIP_MS;
  if (slide.querySelector("[data-production]")) js = PRODUCTION_LOOP_MS;
  return Math.round(Math.max(0, js, ...css) + AFTER_MS);
}

/* ---------------------------------------- */
/* Pantalla 2: el terrario por dentro */

// La foto del TR01 y, encima, un punto de vidrio por capa y uno por planta,
// en el lugar que dice INSIDE_TERRARIUM (content/ayuda.js). Debajo, qué es el
// punto elegido: su nombre ("Sustrato", "Haworthia Attenuata") y su texto.
function anatomy() {
  const { image, alt, spots } = INSIDE_TERRARIUM;
  return `
    <div class="anatomy" data-anatomy>
      <div class="anatomy__stage">
        <div class="anatomy__figure">
          <img class="anatomy__image" src="${image}" alt="${alt}" decoding="async" />
          ${spots.map((spot, i) => `
            <button class="anatomy__dot" type="button" data-spot="${i}"
              style="--x: ${spot.x}; --y: ${spot.y}" aria-pressed="${i === 0}" aria-label="${spotName(spot)}"></button>`).join("")}
        </div>
      </div>
      <div class="anatomy__info">
        <div class="anatomy__copy" data-spot-info aria-live="polite">${spotInfo(spots[0])}</div>
        ${waveButton()}
      </div>
    </div>
  `;
}

// "Capa 02: Sustrato" / "Gravas" / "Planta: Haworthia Attenuata" (para el lector de pantalla)
function spotName(spot) {
  if (spot.kind === "capa") return `Capa ${pad(spot.layer + 1)}: ${LAYERS[spot.layer][0]}`;
  if (spot.kind === "elemento") return spot.name;
  return `Planta: ${spot.name}`;
}

function spotInfo(spot) {
  if (spot.kind === "elemento") {
    return `
      <p class="anatomy__name">(${escapeHTML(spot.name)})</p>
      <p class="anatomy__text">${escapeHTML(spot.text)}</p>
    `;
  }
  if (spot.kind === "capa") {
    const [name, , text] = LAYERS[spot.layer];
    return `
      <p class="anatomy__name">(${name})</p>
      <p class="anatomy__text">${text}</p>
    `;
  }
  const planta = getPlanta(spot.name);
  return `
    <p class="anatomy__name">(${escapeHTML(planta.name)})</p>
    <p class="anatomy__text">${planta.wave
      ? `Hoja ${planta.leafLabel.toLowerCase()}: suena con una onda ${WAVE_NAMES[planta.wave].toLowerCase()}.`
      : "Una de las plantas del terrario."}</p>
  `;
}

// Tocar un punto lo elige y cuenta qué es. Como las capas de la pantalla 3:
// play() los va encendiendo solo uno por vez (cada ANATOMY_MS) mientras
// nadie tocó ninguno ni escuchó nada; el ▶ hace sonar el punto elegido.
// leave() frena todo (al salir de la pantalla); dispose(), al salir del todo.
function bindAnatomy(root) {
  const box = root.querySelector("[data-anatomy]");
  if (!box) return { play() {}, leave() {}, dispose() {} };
  const dots = [...box.querySelectorAll("[data-spot]")];
  const info = box.querySelector("[data-spot-info]");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = 0;
  let touched = false;
  let timer = 0;

  const sound = bindWaveButton(box, () => spotSound(INSIDE_TERRARIUM.spots[current]));

  function stop() {
    clearInterval(timer);
    timer = 0;
  }

  function open(index) {
    current = index;
    dots.forEach((d, i) => d.setAttribute("aria-pressed", String(i === index)));
    info.innerHTML = spotInfo(INSIDE_TERRARIUM.spots[index]);
    sound.refresh();
  }

  // Con el ▶ tocado, la persona está escuchando ese punto: no se cambia solo
  box.querySelector("[data-wave-play]").addEventListener("click", () => {
    touched = true;
    stop();
  });

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      touched = true;
      stop();
      open(Number(dot.dataset.spot));
    });
  });

  return {
    play() {
      if (touched || timer || reduceMotion) return;
      timer = setInterval(() => open((current + 1) % dots.length), ANATOMY_MS);
    },
    leave() {
      stop();
      sound.stop();
    },
    dispose() {
      stop();
      sound.dispose();
    },
  };
}

// Lo que suena con el ▶: onda y notas del punto, y su nombre para el botón
function spotSound(spot) {
  return {
    name: spotName(spot),
    wave: spot.kind === "planta" ? getPlanta(spot.name).wave : spot.sound.wave,
    notes: spot.sound.notes,
  };
}

/* ---------------------------------------- */
/* Pantalla 3: las cuatro capas */

// Arriba, una franja horizontal por capa, apiladas como en el terrario
// (plantas arriba, piedras abajo), con su imagen en movimiento: la capa
// encendida se abre (más alta y a color) y muestra su nombre centrado.
// Debajo de las franjas, su número ("(Capa01)") y el texto que la
// explica. Tocar una franja la abre.
//
// Cada franja es una caja con un botón que la cubre entera (para tocarla)
// y, encima, el nombre.

function layers() {
  const [, , text] = LAYERS[0];
  return `
    <div class="layers" data-layers>
      <div class="layers__bars" role="group" aria-label="Las cuatro capas">
        ${LAYERS.map(([layerName, , , media], i) => `
          <div class="layers__bar${i === 0 ? " is-open" : ""}" data-layer-bar>
            <video class="layers__media" src="${media}" muted loop playsinline autoplay aria-hidden="true"></video>
            <button class="layers__hit" type="button" data-layer="${i}" aria-pressed="${i === 0}"
              aria-label="Capa ${pad(i + 1)}: ${layerName}"></button>
            <div class="layers__details" aria-hidden="true">
              <span class="layers__title">${layerName}</span>
            </div>
          </div>`).join("")}
      </div>
      <div class="layers__info">
        <p class="layers__number" data-layer-number aria-hidden="true">(Capa01)</p>
        <p class="layers__text" data-layer-text>${text}</p>
      </div>
    </div>
  `;
}

// Abre una capa por vez. Devuelve:
//   play()  empieza a pasar solas (cada LAYER_MS, 5 s), si la persona no tocó una franja
//   stop()  las frena (al salir de la pantalla)
function bindLayers(root) {
  const box = root.querySelector("[data-layers]");
  if (!box) return { play() {}, stop() {} };
  const bars = [...box.querySelectorAll("[data-layer-bar]")];
  const hits = [...box.querySelectorAll("[data-layer]")];
  const number = box.querySelector("[data-layer-number]");
  const copy = box.querySelector("[data-layer-text]");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = 0;
  let touched = false;
  let timer = 0;

  function open(index) {
    current = index;
    const [, , text] = LAYERS[index];
    bars.forEach((bar, i) => bar.classList.toggle("is-open", i === index));
    hits.forEach((hit, i) => hit.setAttribute("aria-pressed", String(i === index)));
    number.textContent = `(Capa${pad(index + 1)})`;
    copy.textContent = text;
    if (!reduceMotion) {
      [number, copy].forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" }));
    }
  }

  hits.forEach((hit) => {
    hit.addEventListener("click", () => {
      touched = true;
      clearInterval(timer);
      timer = 0;
      open(Number(hit.dataset.layer));
    });
  });

  return {
    play() {
      if (touched || timer || reduceMotion) return;
      timer = setInterval(() => open((current + 1) % LAYERS.length), LAYER_MS);
    },
    stop() {
      clearInterval(timer);
      timer = 0;
    },
  };
}

function pad(n) {
  return String(n).padStart(2, "0");
}

/* ---------------------------------------- */
/* Pantalla 5: el mecanismo, paso a paso */
/* ---------------------------------------- */

// Los tres gráficos cuentan la misma señal, cada vez más "música":
//   01  la señal eléctrica de la planta, nerviosa y continua (se dibuja sola)
//   02  Biodata la lee: muestras puntuales, una tras otra
//   03  cada muestra pasa a ser una nota (como un piano roll)
// Todos miden 320 × 64 y usan currentColor, así siguen al tema.
// Son funciones (no constantes) para poder usarlas arriba, en SLIDES.

function mechanism() {
  const steps = [
    ["Cada planta genera microfluctuaciones eléctricas constantes", signalGraphic()],
    ["Biodata las capta en tiempo real", sensorGraphic()],
    ["Se traducen a notas — eso es biosonificación", notesGraphic()],
  ];

  return `
    <ol class="flow">
      ${steps
        .map(([text, graphic], i) => `
        <li class="flow__step" style="--step: ${i}">
          <span class="flow__index">${String(i + 1).padStart(2, "0")}</span>
          <div class="flow__body">
            ${graphic}
            <p class="flow__text">${text}</p>
          </div>
        </li>`)
        .join("")}
    </ol>
  `;
}

// La "actividad" de la planta en el instante i: tres senos mezclados
// (siempre da lo mismo, así el dibujo no cambia). Va de −16 a 16.
function activity(i) {
  return Math.sin(i * 1.3) * 7 + Math.sin(i * 0.47) * 6 + Math.sin(i * 3.1) * 3;
}

// Un decimal alcanza para el SVG
function round(n) {
  return Math.round(n * 10) / 10;
}

// 01: un brote a la izquierda y su señal hacia la derecha
function signalGraphic() {
  // La señal nace a la altura de las hojas del brote (x 52) y llega al borde
  const points = Array.from({ length: 34 }, (_, i) => `${52 + i * 8},${round(34 + activity(i))}`);
  return `
    <svg class="flow__graphic" viewBox="0 0 320 64" aria-hidden="true">
      <g transform="translate(-8 2) scale(0.95)">
        <g class="flow__sprout">
          <path d="M32 58V14" /><path d="M32 40c-10 1-18-4-21-12 9-2 18 1 21 12Z" /><path d="M32 40c10 1 18-4 21-12-9-2-18 1-21 12Z" />
        </g>
      </g>
      <polyline class="flow__signal" pathLength="1" points="${points.join(" ")}" />
    </svg>
  `;
}

// 02: el electrodo (con un pulso) y las lecturas: un palito con punto por muestra
function sensorGraphic() {
  const samples = Array.from({ length: 13 }, (_, k) => {
    const x = 52 + k * 21;
    const top = round(30 + activity(k * 3));
    return `
      <g class="flow__sample" style="--i: ${k}">
        <line x1="${x}" y1="58" x2="${x}" y2="${top}" /><circle cx="${x}" cy="${top}" r="2.5" />
      </g>`;
  });
  return `
    <svg class="flow__graphic" viewBox="0 0 320 64" aria-hidden="true">
      <line class="flow__guide" x1="40" y1="58" x2="320" y2="58" />
      <circle class="flow__pulse" cx="18" cy="32" r="10" />
      <circle class="flow__sensor" cx="18" cy="32" r="10" />
      <circle class="flow__sensor-dot" cx="18" cy="32" r="3" />
      ${samples.join("")}
    </svg>
  `;
}

// 03: cada lectura, redondeada a una de 5 alturas, es una nota; una línea
// (el cabezal) pasa por encima como si las tocara
function notesGraphic() {
  const rows = [8, 19, 30, 41, 52];
  const widths = [12, 20, 16];
  const notes = Array.from({ length: 13 }, (_, k) => {
    const row = Math.round(((activity(k * 3) + 16) / 32) * 4);
    return `<rect class="flow__note" style="--i: ${k}" x="${8 + k * 24}" y="${rows[4 - row]}" width="${widths[k % 3]}" height="6" rx="3" />`;
  });
  return `
    <svg class="flow__graphic" viewBox="0 0 320 64" aria-hidden="true">
      ${rows.map((y) => `<line class="flow__guide" x1="0" y1="${y + 3}" x2="320" y2="${y + 3}" />`).join("")}
      ${notes.join("")}
      <line class="flow__playhead" x1="0" y1="2" x2="0" y2="62" />
    </svg>
  `;
}
