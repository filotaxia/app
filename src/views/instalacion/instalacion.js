/* ============================================
   Views — Instalación
   ============================================ */

// Recorrido por la instalación (desde Ajustes): una sala en 3D con una
// escultura de bloques por terrario del catálogo, cada una con su pecera
// arriba. No avanza sola: se camina con el scroll (hacia arriba vuelve) y
// tocar un terrario lo acerca.
//
// La escena está en escena.js. Three.js y GSAP se piden a jsDelivr recién al
// entrar; sin ellos (o sin WebGL, o con "reducir movimiento") quedan las
// fotos en lista, cada una con el link a su ficha.

import { TERRARIOS, codeOf } from "../../content/terrarios.js";
import { linkedIds } from "../../store/collection.js";
import { escapeHTML } from "../../utils/html.js";
import { icon } from "../../utils/icons.js";
import { crearEscena } from "./escena.js";

// Pantalla completa: sin header ni barra, solo la flecha para volver
export const title = "Instalación";
export const nav = false;

const RECORRIDO = 3550;   // px de scroll que dura todo el camino

const cabecera = () => `
  <h1 class="visually-hidden" tabindex="-1">Instalación</h1>
  <a class="instalacion__volver" href="#/ajustes" aria-label="Volver">${icon("chevron-left")}</a>`;

const lista = (terrarios) => `
  ${cabecera()}
  <ul class="instalacion__lista">
    ${terrarios.map((terrario) => `
      <li><a href="#/terrario/${escapeHTML(terrario.id)}">
        <img src="${escapeHTML(terrario.photo)}" alt="${escapeHTML(codeOf(terrario))}" loading="lazy">
      </a></li>`).join("")}
  </ul>`;

export async function render(root) {
  const linked = await linkedIds();
  // Los mismos que muestra Colección, si tienen foto
  const terrarios = TERRARIOS.filter((t) => t.photo && (t.status !== "retirado" || linked.includes(t.id)));
  const quieta = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (quieta || terrarios.length < 2) {
    root.innerHTML = lista(terrarios);
    return;
  }

  root.innerHTML = `
    ${cabecera()}
    <div data-recorrido>
      <div class="instalacion__escenario" data-escenario>
        <canvas class="instalacion__canvas" data-canvas tabindex="0" role="button"
          aria-label="Sala con una escultura por terrario. Se recorre con el scroll; tocar o Enter acerca un terrario."></canvas>
      </div>
    </div>
    <ul class="visually-hidden">
      ${terrarios.map((t) => `<li><a href="#/terrario/${escapeHTML(t.id)}">${escapeHTML(codeOf(t))}</a></li>`).join("")}
    </ul>`;

  const recorrido = root.querySelector("[data-recorrido]");
  const escenario = root.querySelector("[data-escenario]");
  const canvas = root.querySelector("[data-canvas]");

  let destruir = null;
  let salio = false;

  // El router inserta la vista después de render(): recién ahí se puede medir
  requestAnimationFrame(async () => {
    try {
      const limpiar = await crearEscena({
        recorrido, escenario, canvas, largo: RECORRIDO,
        terrarios: terrarios.map((t) => ({ id: t.id, foto: t.photo })),
        cuadros: terrarios.map((t) => t.model_photo).filter(Boolean),
      });
      if (salio) limpiar();
      else destruir = limpiar;
    } catch (error) {
      console.warn("[instalacion]", error);
      if (!salio) root.innerHTML = lista(terrarios);
    }
  });

  return () => {
    salio = true;
    destruir?.();
  };
}
