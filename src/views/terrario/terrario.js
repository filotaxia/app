/* ============================================
   Views — Terrario
   ============================================ */

// Ficha del terrario: ilustración, número, nombre e historia.
// Se llega escaneando su QR (con la cámara del teléfono o desde Conectar):
// el link /t/<código> (views/qr) marca que llegó escaneando y abre la
// Bienvenida (el onboarding, views/bienvenida), que al cerrarse abre la ficha,
// que entonces suma el terrario a la colección (no hace falta cuenta) y se
// queda acá, para que la persona pueda informarse antes de ir a escuchar
// la pieza (views/escuchar).
// No son terrarios propios (es una instalación: cualquiera escanea
// cualquiera, en el momento), así que no hay un "primero" que se queda para
// siempre: CADA escaneo pasa a ser "Mi terrario" (store/my-terrario.js,
// connectScanned en store/collection.js), reemplazando al anterior. Tocar una tarjeta de Colección
// hace lo mismo (views/coleccion/coleccion.js).
// Sin escanear (desde Colección, o escribiendo #/terrario/03) se ve igual:
// cualquiera puede ver y escuchar cualquier terrario; solo no se suma.
// Debajo de la historia, "Especificaciones", como en filotaxia.com: la ficha
// técnica (grabación, modelo —si es abierto o cerrado—, medidas, plantas…).
// Cada planta es un link a sus plantas en Formas, y al final la duración de
// la pieza lleva al reproductor (views/escuchar).
// Arriba, "← Mi terrario" o "← Colección" a la izquierda (como en Escuchar)
// y Ajustes a la derecha.
// Más abajo, como en la página del terrario en filotaxia.com
// (terrario-secciones.js): Características (slider) y Preguntas frecuentes
// al final ("Cómo funciona" se movió a Guía, primera sección).

import { getTerrario, codeOf, storyOf } from "../../content/terrarios.js";
import { connectScanned } from "../../store/collection.js";
import { takeScanIntent } from "../../utils/scan-intent.js";
import { myTerrarioId } from "../../store/my-terrario.js";
import { terrariumArt } from "../../components/terrarium-art/terrarium-art.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { toast } from "../../components/toast/toast.js";
import { formatDate, formatTime } from "../../utils/format.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { sections, heading } from "./terrario-secciones.js";
import { photoCompare, bindPhotoCompare } from "./terrario-compare.js";

export const title = ({ params }) => {
  const terrario = getTerrario(params.id);
  return terrario ? codeOf(terrario) : "Terrario";
};

export async function render(root, { params, from }) {
  const terrario = getTerrario(params.id);

  if (!terrario) {
    root.innerHTML = notFound();
    return;
  }

  // ¿Llegó escaneando su QR? Solo así se conecta y cuenta como
  // "Última conexión". Abrirla desde otra pantalla no cuenta.
  const scanned = takeScanIntent(terrario.id);

  // Escaneo: se conecta y se queda en la ficha, para que la persona pueda
  // informarse antes de ir a escuchar la pieza.
  if (scanned) {
    await connectScanned(terrario.id);
    toast(`${codeOf(terrario)} es tu terrario`);
  }

  const isMine = (await myTerrarioId()) === terrario.id;
  const back = backTo(from, isMine);

  root.innerHTML = `
    <article class="screen terrario">
      <div class="terrario__top">
        <a class="back-link" href="${back.href}">${arrow("left")} ${back.label}</a>
        ${settingsLink()}
      </div>
      <div class="terrario__art reveal">
        ${terrario.model_photo && terrario.photo ? photoCompare(terrario) : terrariumArt({ photo: terrario.model_photo ?? terrario.photo })}
      </div>

      <div class="terrario__info reveal-stagger">
        <p class="terrario__story lead">${escapeHTML(storyOf(terrario))}</p>
      </div>

      ${specs(terrario)}

      ${sections(terrario)}
    </article>
  `;

  return bindPhotoCompare(root);
}

// "Especificaciones": filas con la etiqueta chica a la izquierda y el dato a
// la derecha. Las filas con `href` (las plantas y la pieza) son links: toda la
// fila se toca (el <a> del dato se estira con ::after en CSS).
function specs(terrario) {
  const duration = formatTime(terrario.duration);
  const plants = `#/formas-ondas/terrario/${terrario.id}`;
  const rows = [
    ["Grabación", formatDate(terrario.recorded)],
    ["Modelo", terrario.specs?.ecosistema ?? "Abierto"],   // todos son abiertos
    ["Recipiente", terrario.specs?.recipiente],
    ["Medidas", terrario.specs?.medidas],
    ...(terrario.plants ?? []).map((plant, i) => [`Planta ${String(i + 1).padStart(2, "0")}`, plant, plants, `Ver ${plant}`]),
    ["Pieza", duration, `#/escuchar/${terrario.id}`, `Escuchar la pieza (${duration})`],
  ].filter(([, value]) => value);

  return `
    <section class="specs reveal" aria-labelledby="specs-title">
      ${heading("specs-title", "Especificaciones")}
      <dl class="specs__list">
        ${rows.map(specRow).join("")}
      </dl>
    </section>
  `;
}

function specRow([label, value, href, ariaLabel]) {
  return `
    <div class="specs__row${href ? " specs__row--link" : ""}">
      <dt class="specs__label">${escapeHTML(label)}</dt>
      <dd class="specs__value">
        ${href
          ? `<a class="specs__link" href="${href}" aria-label="${escapeHTML(ariaLabel)}">${escapeHTML(value)} ${arrow()}</a>`
          : escapeHTML(value)}
      </dd>
    </div>`;
}

// "←" vuelve a donde estaba la persona (Mi terrario o Colección); si llegó
// de otro lado (el reproductor, Ajustes), a la sección de este terrario.
// La misma regla que el reproductor (views/escuchar).
function backTo(from = "", isMine) {
  if (from.startsWith("mi-terrario")) return { href: "#/mi-terrario", label: "Terrario" };
  if (from === "coleccion") return { href: "#/coleccion", label: "Colección" };
  return isMine ? { href: "#/mi-terrario", label: "Terrario" } : { href: "#/coleccion", label: "Colección" };
}

function notFound() {
  return `
    <section class="screen terrario terrario--empty">
      <div class="terrario__info reveal-stagger">
        <p class="eyebrow">Terrario</p>
        <h1 class="title" tabindex="-1">No encontramos este terrario</h1>
        <p class="lead">El código no corresponde a ningún terrario de Filotaxia. Probá escanearlo de nuevo.</p>
      </div>
      <div class="screen__actions">
        <a class="btn btn--primary" href="#/escanear">Volver a intentar</a>
      </div>
    </section>
  `;
}
