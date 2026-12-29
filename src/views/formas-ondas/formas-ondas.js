/* ============================================
   Views — Formas y ondas
   ============================================ */

// Filotaxia (#/formas-ondas; se llega por el rombo de
// la barra): la génesis del proyecto. Arriba de todo, "leafwave": un cuadro
// oscuro de punta a punta que llega hasta el borde de arriba. Adentro, el
// header propio (no el de app-header, header: false): título "Formas" +
// subtítulo + Ajustes — así el foco, al entrar, cae en "Formas" —; debajo,
// el texto de la página Música de filotaxia.com ("Cada planta tiene una
// forma única…"), el "antes / después" (la hoja a la izquierda de la línea,
// su onda a la derecha; arrastrar la línea pasa de una a la otra) y, abajo,
// cuatro puntos, uno por forma de hoja — ver compare / bindCompare. Después, "1 proceso /
// 4 etapas" (de vuelta acá, antes vivía en la Guía): frase grande, slider
// de fotos con una línea que se llena y las etapas (ver bindSlider
// más abajo). Debajo, "Arte y música experimental" (cta-mesh): el bloque
// negro de la página Manifiesto de filotaxia.com, más bajo y sin el párrafo gris, con su mismo
// fondo animado (components/ocean-particles, bindOceanParticles) — su
// botón, "Explorar", lleva a #/secuenciador. Después, el
// nombre de la planta que se está mostrando ("Planta" de bajada, eyebrow)
// y components/particles: la hoja
// hecha de puntos (se puede empujar y hacer explotar tocando); las flechas
// ‹ › ya no recorren las cuatro formas únicas: recorren el catálogo de
// suculentas de abajo, planta por planta (bindParticles(root, { onStep })
// le pasa el mando de las flechas a esta vista, ver particles.js); tocar
// una planta del catálogo va directo a ella. Debajo del dibujo, su forma y
// su onda; después, el catálogo; y al final, las preguntas frecuentes
// (FORMS_FAQ, con la misma intro "(FAQ)" + frase grande que la Guía).
//
// #/formas-ondas/catalogo/haworthia-attenuata arranca en el catálogo
// (data-anchor="catalogo") con esa planta ya elegida.
// La card "Plantas." (components/plants-block) lleva a
// #/formas-ondas/terrario/02: solo el dibujo y el catálogo, con las plantas
// de ese terrario (renderTerrario).

import { particles, bindParticles } from "../../components/particles/particles.js";
import { waveButton, bindWaveButton } from "../../components/wave-button/wave-button.js";
import { bindOceanParticles } from "../../components/ocean-particles/ocean-particles.js";
import { PLANTAS, LEAVES, WAVE_NAMES, indexBySlug } from "../../content/plantas.js";
import { PROCESS, PROCESS_INTRO, PROCESS_PHOTOS, FORMS_FAQ, CTA_MESH } from "../../content/ayuda.js";
import { getTerrario, codeOf } from "../../content/terrarios.js";
import { escapeHTML } from "../../utils/html.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { arrow } from "../../utils/icons.js";

let currentIndex = 0;
const NOTES = ["C5", "E5", "G5", "E5"];   // las mismas para todas: así se comparan las ondas

export const title = "Formas";
export const header = false;

export function render(root, ctx) {
  if (ctx?.params.section === "terrario") {
    const terrario = getTerrario(ctx.params.plant);
    const plantas = plantsOf(terrario);
    // Sin ese terrario o sin plantas del catálogo, se muestra Formas entera
    if (plantas.length) return renderTerrario(root, terrario, plantas, ctx.from);
  }

  const found = ctx?.params.plant ? indexBySlug(ctx.params.plant) : -1;
  currentIndex = found >= 0 ? found : 0;

  root.innerHTML = `
    <section class="leafwave" aria-labelledby="formas-title">
      <header class="formas-head">
        <div>
          <h1 class="formas-head__title" id="formas-title" tabindex="-1">Formas</h1>
          <p class="formas-head__subtitle">De la forma a la vibración</p>
        </div>
        ${settingsLink()}
      </header>
      <p class="leafwave__text">
        Cada planta tiene una forma única y oscilación
        particular. Filotaxia asocia las formas de las hojas con los tipos de
        ondas musicales para darle voz a cada planta.
      </p>
      ${compare(SHAPES[0])}
      <div class="cmp-dots" role="group" aria-label="Forma de hoja">
        ${SHAPES.map((key, i) => `
          <button class="cmp-dots__dot" type="button" data-shape="${key}" aria-pressed="${i === 0}"
            aria-label="Hoja ${escapeHTML(LEAVES[key].label.toLowerCase())}"></button>`).join("")}
      </div>
    </section>

    <section class="process reveal" aria-labelledby="process-title">
      <h2 class="process__label" id="process-title">1 proceso / ${PROCESS.length} etapas</h2>
      <p class="process__intro">${escapeHTML(PROCESS_INTRO)}</p>

      <div class="process__slider">
        <ul class="process__track" data-process-track>
          ${PROCESS_PHOTOS.map(({ image, alt }) => `
            <li class="process__slide">
              <img class="process__photo" src="${image}" alt="${escapeHTML(alt)}" loading="lazy" decoding="async">
            </li>`).join("")}
        </ul>
        <div class="process__progress" aria-hidden="true"><span class="process__bar" data-process-bar></span></div>
      </div>

      <div class="process__stages" data-stages>
        ${PROCESS.map(([name, text], i) => `
          <div class="process__stage${i === 0 ? " is-active" : ""}" data-stage="${i}">
            <h3 class="process__stage-title">Etapa ${i + 1} / ${escapeHTML(name)}</h3>
            <p class="process__stage-text">${escapeHTML(text)}</p>
          </div>`).join("")}
      </div>
    </section>

    <section class="cta-mesh reveal" aria-labelledby="cta-mesh-title">
      <div class="cta-mesh__content">
        <div>
          <h2 class="cta-mesh__title" id="cta-mesh-title">${escapeHTML(CTA_MESH.title)}</h2>
          <div class="cta-mesh__actions">
            <a class="cta-mesh__link" href="${CTA_MESH.href}">${escapeHTML(CTA_MESH.cta)}
              <span class="cta-mesh__arrow" aria-hidden="true">→</span><span class="cta-mesh__line" aria-hidden="true"></span>
            </a>
          </div>
        </div>
        <div>
          <p class="cta-mesh__subtitle">${escapeHTML(CTA_MESH.subtitle)}</p>
        </div>
      </div>
    </section>

    ${artSection(PLANTAS[currentIndex])}

    ${catalogSection(PLANTAS)}

    <section class="faq formas-faq reveal" aria-labelledby="formas-faq-title">
      <div class="faq-intro">
        <p class="faq-intro__text" id="formas-faq-title">
          <span class="chip faq-intro__chip">(FAQ)</span>Las formas de las hojas y sus ondas.
        </p>
        <p class="chip faq-intro__label" aria-hidden="true">(Formas)</p>
      </div>
      <div>
        ${FORMS_FAQ.map(([question, answer]) => `
          <details class="faq__item">
            <summary class="faq__question">
              ${escapeHTML(question)}
              <span class="faq__toggle" aria-hidden="true"></span>
            </summary>
            <p class="faq__answer lead">${escapeHTML(answer)}</p>
          </details>`).join("")}
      </div>
    </section>
  `;

  bindSlider(root);
  const stopCompare = bindCompare(root);
  const stopOcean = bindOceanParticles(root.querySelector(".cta-mesh"));

  const particlesToy = bindCatalog(root, PLANTAS);

  return () => {
    particlesToy.stop();
    stopCompare();
    stopOcean();
  };
}

// Las plantas de un terrario (#/formas-ondas/terrario/02), adonde lleva su
// card "Plantas.": solo el dibujo de puntos y el catálogo, con las suyas.
function renderTerrario(root, terrario, plantas, from) {
  currentIndex = 0;
  const back = from.startsWith("escuchar")
    ? { href: `#/escuchar/${terrario.id}`, label: "Pieza" }
    : from.startsWith("terrario")
      ? { href: `#/terrario/${terrario.id}`, label: codeOf(terrario) }
      : { href: "#/mi-terrario", label: "Terrario" };

  root.innerHTML = `
    <header class="plants-head">
      <div class="plants-head__top">
        <a class="back-link" href="${back.href}">${arrow("left")} ${back.label}</a>
        ${settingsLink()}
      </div>
      <h1 class="plants-head__title" tabindex="-1">Las plantas de ${escapeHTML(codeOf(terrario))}</h1>
    </header>

    ${artSection(plantas[0], plantas.length === 1)}

    ${catalogSection(plantas)}
  `;

  const particlesToy = bindCatalog(root, plantas);
  return () => particlesToy.stop();
}

// Las plantas del terrario que están en el catálogo, sin repetir
function plantsOf(terrario) {
  const names = (terrario?.plants ?? []).map((name) => name.toLowerCase());
  return PLANTAS.filter(({ name }) => names.includes(name.toLowerCase()));
}

// El nombre de la planta que se muestra y su hoja hecha de puntos
// `single`: con una sola planta las flechas no van a ningún lado y se ocultan
function artSection(planta, single = false) {
  return `
    <section class="art${single ? " art--single" : ""} reveal" data-art data-anchor="catalogo">
      <header class="plant-heading">
        <div>
          <p class="plant-heading__label">Planta</p>
          <h3 class="plant-heading__name" data-plant-name>${escapeHTML(planta.name)}</h3>
        </div>
        ${waveButton()}
      </header>
      ${particles()}
    </section>
  `;
}

function catalogSection(plantas) {
  return `
    <section class="shapes-catalog reveal" aria-label="El catálogo">
      <ul class="shapes-catalog__list">
        ${plantas.map(({ name, photo }, i) => `
          <li>
            <button class="shapes-catalog__item" type="button" data-index="${i}"
              aria-label="Ver la hoja de ${escapeHTML(name)} en el dibujo de puntos">
              <img class="shapes-catalog__photo" src="src/assets/images/plantas/${photo}" alt="" loading="lazy" decoding="async">
              <span class="shapes-catalog__caption">
                <span class="shapes-catalog__name">${escapeHTML(name)}</span>
              </span>
            </button>
          </li>`).join("")}
      </ul>
    </section>
  `;
}

// Une el dibujo con el catálogo: las flechas del canvas recorren `plantas`
// (goTo), no las cuatro formas; tocar una tarjeta va directo a ella.
// Devuelve el dibujo, para apagarlo al salir.
function bindCatalog(root, plantas) {
  const art = root.querySelector("[data-art]");
  const nameEl = root.querySelector("[data-plant-name]");

  // El ▶ junto al nombre: la onda de la planta que se ve
  const sound = bindWaveButton(root, () => {
    const { name, leaf } = plantas[currentIndex];
    return { name, wave: LEAVES[leaf].wave, notes: NOTES };
  });

  // particlesToy se arma antes de goTo pero goTo se usa recién al tocar una
  // flecha o una planta, así que el orden no importa
  const particlesToy = bindParticles(root, {
    shape: plantas[currentIndex].leaf,
    onStep: (dir) => goTo(currentIndex + dir),
  });

  function goTo(i) {
    const n = plantas.length;
    currentIndex = ((i % n) + n) % n;
    const plant = plantas[currentIndex];
    particlesToy.show(plant.leaf);
    nameEl.textContent = plant.name;
    sound.refresh();
    document.title = `${plant.name} · Filotaxia`;
  }

  root.querySelectorAll("[data-index]").forEach((button) => {
    button.addEventListener("click", () => {
      goTo(Number(button.dataset.index));
      art.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  return {
    stop() {
      particlesToy.stop();
      sound.dispose();
    },
  };
}

// Hoja → onda: un "antes / después" (portado de un componente React,
// "Image compare"). A la izquierda de la línea, la hoja; a la derecha, su
// onda: arrastrar la línea muestra una forma o la otra. Abajo, cuatro
// puntos eligen la hoja (las cuatro formas de content/plantas.js; el
// encendido es la que se ve).
//
//   compare(key)       → el HTML, con la hoja `key` ("puntiaguda"…)
//   bindCompare(root)  → la arranca; devuelve la función que la apaga
//
// Solo se arrastra agarrando la perilla del centro: en el resto de la caja el
// dedo sigue haciendo scroll de la página.
// La línea es siempre recta: sigue al dedo y la capa de la hoja se corta en
// ese x. Arrastrar despacio la deja donde se suelta; un tirón con envión la
// lleva hasta el borde. La línea es el propio grip (un
// div, no un SVG), así puede ser de vidrio como la perilla.
const SHAPES = Object.keys(LEAVES);

function compare(key) {
  const { label, wave } = LEAVES[key];
  return `
    <div class="cmp" data-cmp role="slider" tabindex="0"
      aria-label="Hoja ${escapeHTML(label.toLowerCase())} u onda ${escapeHTML(WAVE_NAMES[wave].toLowerCase())}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
      <div class="cmp__layer cmp__layer--after">
        <span class="cmp__wave leaf-wave__icon leaf-wave__icon--${wave}" data-cmp-wave aria-hidden="true"></span>
        <span class="cmp__tag cmp__tag--after" data-cmp-tag="after"><span class="cmp__caption">onda</span> ${escapeHTML(WAVE_NAMES[wave])}</span>
      </div>
      <div class="cmp__layer cmp__layer--before" data-cmp-before>
        <img class="cmp__leaf" src="src/assets/images/hojas/${key}.webp" alt="" draggable="false" decoding="async" data-cmp-leaf>
        <span class="cmp__tag" data-cmp-tag="before"><span class="cmp__caption">hoja</span> ${escapeHTML(label)}</span>
      </div>
      <span class="cmp__grip" data-cmp-grip>
        <span class="cmp__knob" data-cmp-knob>
          <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
            <path d="M5 1 1 5l4 4M11 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </span>
    </div>
  `;
}

function bindCompare(root) {
  const box = root.querySelector("[data-cmp]");
  const before = box.querySelector("[data-cmp-before]");
  const grip = box.querySelector("[data-cmp-grip]");
  const knob = box.querySelector("[data-cmp-knob]");
  const tagBefore = box.querySelector('[data-cmp-tag="before"]');
  const tagAfter = box.querySelector('[data-cmp-tag="after"]');
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let cur = 0.5;            // dónde está la línea (0 = izquierda, 1 = derecha)
  let target = null;        // adónde se desliza sola (null = a ningún lado)
  let raf = 0;
  let drag = null;

  function draw() {
    const W = box.clientWidth;
    const x = (cur * W).toFixed(2);
    before.style.clipPath = `inset(0 ${W - x}px 0 0)`;
    grip.style.left = `${x}px`;
    // En los bordes la perilla no se sale de la caja: es lo único que se agarra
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
      raf = done ? 0 : requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  const glide = (to) => { target = to; loop(); };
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

  const onDown = (event) => {
    if (!knob.contains(event.target)) return;
    box.setPointerCapture?.(event.pointerId);
    const v = at(event.clientX);
    place(cur);   // frena un deslizamiento en curso
    // offset: la distancia entre el dedo y la línea, para que no salte al agarrarla
    drag = { v: 0, t: performance.now(), last: v, offset: cur - v };
    box.toggleAttribute("data-held", true);
  };
  const onMove = (event) => {
    if (!drag) return;
    const v = at(event.clientX);
    const now = performance.now();
    drag.v = (v - drag.last) / Math.max(1, now - drag.t);
    drag.t = now;
    drag.last = v;
    place(clamp(v + drag.offset, 0, 1));
  };
  const onUp = (event) => {
    const d = drag;
    drag = null;
    box.toggleAttribute("data-held", false);
    if (box.hasPointerCapture?.(event.pointerId)) box.releasePointerCapture(event.pointerId);
    // un tirón con envión la lleva hasta el borde hacia el que se tiró
    if (event.type === "pointerup" && d && Math.abs(d.v) > 0.0025) glide(d.v > 0 ? 1 : 0);
  };
  const onKey = (event) => {
    const step = { ArrowLeft: -0.1, ArrowRight: 0.1 }[event.key];
    if (!step) return;
    event.preventDefault();
    glide(clamp((target ?? cur) + step, 0, 1));
  };

  // Cambiar de hoja con los puntos: la foto, la onda y los nombres; la línea
  // queda donde está
  const dots = [...root.querySelectorAll("[data-shape]")];
  const onPick = (event) => {
    const button = event.target.closest("[data-shape]");
    if (!button) return;
    const key = button.dataset.shape;
    const { label, wave } = LEAVES[key];
    dots.forEach((dot) => dot.setAttribute("aria-pressed", String(dot === button)));
    box.querySelector("[data-cmp-leaf]").src = `src/assets/images/hojas/${key}.webp`;
    box.querySelector("[data-cmp-wave]").className = `cmp__wave leaf-wave__icon leaf-wave__icon--${wave}`;
    tagBefore.lastChild.textContent = ` ${label}`;
    tagAfter.lastChild.textContent = ` ${WAVE_NAMES[wave]}`;
    box.setAttribute("aria-label", `Hoja ${label.toLowerCase()} u onda ${WAVE_NAMES[wave].toLowerCase()}`);
  };
  const shapes = root.querySelector(".cmp-dots");

  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", onMove);
  box.addEventListener("pointerup", onUp);
  box.addEventListener("pointercancel", onUp);
  box.addEventListener("keydown", onKey);
  shapes.addEventListener("click", onPick);
  // Se dibuja cuando la caja ya tiene tamaño (las vistas se arman fuera de la página)
  const resize = new ResizeObserver(draw);
  resize.observe(box);

  return () => {
    cancelAnimationFrame(raf);
    resize.disconnect();
    shapes.removeEventListener("click", onPick);
  };
}

// El slider del proceso: se desliza con el dedo (scroll nativo) y la línea
// de abajo se llena a medida que avanza: arranca en 18% y llega al 100% al
// final, como en filotaxia.com. La etapa que se lee debajo es la de la foto
// que está al frente (una por etapa) y cambia con un fade (CSS, .is-active).
function bindSlider(root) {
  const track = root.querySelector("[data-process-track]");
  const bar = root.querySelector("[data-process-bar]");
  const stages = [...root.querySelectorAll("[data-stage]")];
  const slides = [...track.children];
  let current = 0;
  const paint = () => {
    const max = track.scrollWidth - track.clientWidth;
    const progress = max > 0 ? track.scrollLeft / max : 0;
    bar.style.transform = `scaleX(${0.18 + progress * 0.82})`;
    // En pantallas anchas la última foto no llega a ponerse al frente: al
    // final del recorrido cuenta igual como la última
    const step = slides[1].offsetLeft - slides[0].offsetLeft;
    const photo = progress > 0.99 ? slides.length - 1 : Math.round(track.scrollLeft / step) || 0;
    const index = Math.min(stages.length - 1, photo);
    if (index !== current) {
      stages[current].classList.remove("is-active");
      stages[index].classList.add("is-active");
      current = index;
    }
  };
  track.addEventListener("scroll", paint, { passive: true });
  paint();
}
