/* ============================================
   Views — Instalación
   ============================================ */

// Recorrido por la instalación (desde Ajustes): una sala en 3D con una
// escultura de bloques por terrario del catálogo, cada una con su pecera
// arriba. No avanza sola: se camina con el scroll (hacia arriba vuelve) y
// tocar un terrario lo acerca.
//
// Cada pecera tiene su QR (qrPhotoOf, el mismo que se imprime). Al acercarse,
// aparece grande arriba a la derecha (qrImageOf) con una bajada: se lee con
// otro teléfono o se toca, y entra a la app con ese terrario, igual que el QR
// de la base (views/qr).
//
// La escena está en escena.js. Three.js y GSAP se piden a jsDelivr recién al
// entrar; sin ellos (o sin WebGL, o con "reducir movimiento") quedan las
// fotos en lista, cada una con el link a su ficha.

import { TERRARIOS, codeOf, qrPhotoOf, qrImageOf } from "../../content/terrarios.js";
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

// Con QR en la foto, tocarlo es como escanearlo; sin él, va a su ficha
const destinoDe = (terrario) => escapeHTML(qrPhotoOf(terrario) ? `#/t/${terrario.qr_code}` : `#/terrario/${terrario.id}`);

const lista = (terrarios) => `
  ${cabecera()}
  <ul class="instalacion__lista">
    ${terrarios.map((terrario) => `
      <li><a href="${destinoDe(terrario)}">
        <img src="${escapeHTML(qrPhotoOf(terrario) ?? terrario.photo)}" alt="${escapeHTML(codeOf(terrario))}" loading="lazy">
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
          aria-label="Sala con una escultura por terrario. Se recorre con el scroll; tocar o Enter acerca un terrario, y tocar su QR entra a la app."></canvas>
      </div>
    </div>
    <a class="instalacion__qr reveal" data-qr hidden>
      <img data-qr-imagen alt="">
      <span><span data-qr-nombre></span> <span class="instalacion__qr-texto">Tocá acá para conectarlo, o leelo con la cámara de otro teléfono.</span></span>
    </a>
    <ul class="visually-hidden">
      ${terrarios.map((t) => `<li><a href="${destinoDe(t)}">${escapeHTML(codeOf(t))}</a></li>`).join("")}
    </ul>`;

  const recorrido = root.querySelector("[data-recorrido]");
  const escenario = root.querySelector("[data-escenario]");
  const canvas = root.querySelector("[data-canvas]");

  // El QR grande del terrario acercado (uno sin foto con QR no lo muestra)
  const tarjeta = root.querySelector("[data-qr]");
  const alAcercar = (indice) => {
    const terrario = terrarios[indice];
    if (!qrImageOf(terrario)) return;
    tarjeta.href = `#/t/${terrario.qr_code}`;
    tarjeta.querySelector("[data-qr-imagen]").src = qrImageOf(terrario);
    tarjeta.querySelector("[data-qr-imagen]").alt = `Código QR de ${codeOf(terrario)}`;
    tarjeta.querySelector("[data-qr-nombre]").textContent = `${codeOf(terrario)}.`;
    tarjeta.hidden = false;
  };
  const alAlejar = () => { tarjeta.hidden = true; };

  let destruir = null;
  let salio = false;

  // El router inserta la vista después de render(): recién ahí se puede medir
  requestAnimationFrame(async () => {
    try {
      const limpiar = await crearEscena({
        recorrido, escenario, canvas, largo: RECORRIDO,
        terrarios: terrarios.map((t) => ({
          id: t.id,
          foto: qrPhotoOf(t) ?? t.photo,
          codigo: qrPhotoOf(t) ? t.qr_code : null,
        })),
        alEntrar: (codigo) => { location.hash = `#/t/${codigo}`; },
        alAcercar,
        alAlejar,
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
