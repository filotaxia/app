/* ============================================
   Views — Cuidados
   ============================================ */

// Cuidados (#/mi-terrario/cuidados): se llega desde la card "Cuidados." de
// Mi terrario; "← Terrario" vuelve ahí. La ruta empieza con "mi-terrario",
// así la barra sigue marcando esa sección.
//
//   Guía           riego, luz y sustrato: igual para todos los terrarios, con
//                  el mismo diseño que "Cómo funciona" de la ficha (foto que
//                  cambia al tocar el paso, mismas clases .how, terrario.css)
//   Preguntas      las preguntas frecuentes de cuidados de filotaxia.com, con
//                  la misma intro "(FAQ)" + frase grande que Guía (filotaxia.js)

import { CARE_GUIDE, CARE_FAQ } from "../../content/ayuda.js";
import { markStep } from "../../store/journey.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";

const GSAP_URL = "https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm";

// "Cuidados" queda solo para la pestaña: la página no lleva el header
// grande ("Cuidados" + el código del terrario). Arriba va la misma fila que
// la ficha (terrario.js, .terrario__top): "← Terrario" (vuelve a Mi
// terrario) a la izquierda y el punto de Ajustes a la derecha; debajo, el
// título "Cuatro fundamentos para cuidar el terrario." (el h1: el foco cae
// ahí al entrar).
export const title = "Cuidados";
export const header = false;

export async function render(root) {
  markStep("cuidado");   // paso 04 del recorrido (views/filotaxia)

  root.innerHTML = `
    <header class="care-head">
      <div class="care-head__top">
        <a class="back-link" href="#/mi-terrario">${arrow("left")} Terrario</a>
        ${settingsLink()}
      </div>
      <h1 class="guide-title care-title" id="guide-title" tabindex="-1">Cuatro fundamentos para cuidar el terrario.</h1>
    </header>

    <section class="how reveal" aria-labelledby="guide-title">
      <div class="how__images">
        ${CARE_GUIDE.map(({ image, alt }, i) => `
          <img class="how__image${i === 0 ? " is-active" : ""}" src="${image}" alt="${escapeHTML(alt)}" loading="lazy" decoding="async">`).join("")}
      </div>
      <ol class="how__list">
        ${CARE_GUIDE.map(({ topic, text }, i) => `
          <li>
            <button class="how__step" type="button" aria-pressed="${i === 0}">
              <span class="how__number">${String(i + 1).padStart(2, "0")}/</span>
              <span class="how__text">(${escapeHTML(topic)}) ${escapeHTML(text)}</span>
              ${arrow()}
            </button>
          </li>`).join("")}
      </ol>
    </section>

    <section class="faq care-faq reveal" aria-labelledby="faq-title">
      <div class="faq-intro">
        <p class="faq-intro__text" id="faq-title">
          <span class="chip faq-intro__chip">(FAQ)</span>Los terrarios son sistemas vivos y cada uno tiene sus particularidades.
        </p>
        <p class="chip faq-intro__label" aria-hidden="true">(Cuidados)</p>
      </div>
      <div>
        ${CARE_FAQ.map(([question, answer]) => `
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

  return bindGuide(root.querySelector(".how"));
}

// Igual que "Cómo funciona" (views/terrario/terrario-secciones.js): al tocar
// un paso, la foto de arriba cambia con la misma animación de GSAP (la de
// antes se apaga, la nueva entra bajando apenas). Sin red o con "reducir
// movimiento", cambia sin animación.
function bindGuide(section) {
  const images = [...section.querySelectorAll(".how__image")];
  const steps = [...section.querySelectorAll(".how__step")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let active = 0;
  let gsap = null;

  if (!calm) {
    import(GSAP_URL)
      .then((module) => { gsap = module.gsap; })
      .catch(() => {});   // sin red: cambia sin animación
  }

  steps.forEach((step, index) => {
    step.addEventListener("click", () => {
      if (index === active) return;
      const from = images[active];
      const to = images[index];
      steps[active].setAttribute("aria-pressed", "false");
      step.setAttribute("aria-pressed", "true");
      active = index;

      from.classList.remove("is-active");
      to.classList.add("is-active");

      if (!gsap) return;
      gsap.killTweensOf(images);
      gsap.to(from, { opacity: 0, duration: 0.4, ease: "power2.inOut" });
      gsap.fromTo(to, { opacity: 0, y: -24 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" });
    });
  });

  return () => gsap?.killTweensOf(images);
}
