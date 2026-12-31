/* ============================================
   Views — Escanear (Historial)
   ============================================ */

// La pantalla de Conectar: arriba una
// tarjeta oscura con el título, la cámara y "Conectar"; abajo, sobre gris
// claro, los últimos scans. Solo arma el HTML: la cámara la maneja escanear.js
// con los mismos ganchos. Los avisos (sin permiso, QR ajeno) van dentro del visor.
//
// El historial sale de la colección: un terrario por fila, con el momento de su
// último scan (volver a escanear uno lo sube; no se guarda cada lectura).

import { getTerrario, codeOf } from "../../content/terrarios.js";
import { recentScans } from "../../store/collection.js";
import { loader } from "../../components/loader/loader.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { dateKey, todayKey, daysBetween } from "../../utils/dates.js";
import { formatDate } from "../../utils/format.js";

export async function loadHistory() {
  return (await recentScans())
    .map(({ id, at }) => ({ terrario: getTerrario(id), at: new Date(at) }))
    .filter((scan) => scan.terrario);
}

// "Hoy, 14:32", "Ayer, 09:05" o "28/12/2026, 18:40"
function when(date) {
  const day = dateKey(date);
  const ago = daysBetween(day, todayKey());
  const label = ago === 0 ? "Hoy" : ago === 1 ? "Ayer" : formatDate(day);
  const time = [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
  return `${label}, ${time}`;
}

// La fila entera lleva a la ficha (que no conecta nada); el cuadro con la
// flecha es el botón a la vista
const row = ({ terrario, at }) => `
  <li>
    <a class="scanlog__row" href="#/terrario/${escapeHTML(terrario.id)}">
      <span class="scanlog__thumb">
        ${terrario.photo ? `<img src="${escapeHTML(terrario.photo)}" alt="" loading="eager" />` : ""}
      </span>
      <span class="scanlog__name">${escapeHTML(codeOf(terrario))}<small>${when(at)}</small></span>
      <span class="scanlog__go">${arrow()}</span>
    </a>
  </li>
`;

export function historyMarkup(scans) {
  return `
    <section class="scanlog">
      <div class="scanlog__card">
        <h1 class="scanlog__title" tabindex="-1">Un código, una pieza</h1>

        <div class="scanlog__window" data-frame data-state="starting">
          <video class="scanlog__video" data-video playsinline muted autoplay></video>
          ${loader({ size: 28, label: "Abriendo la cámara" })}
          <span class="scan__corner scan__corner--tl" aria-hidden="true"></span>
          <span class="scan__corner scan__corner--tr" aria-hidden="true"></span>
          <span class="scan__corner scan__corner--bl" aria-hidden="true"></span>
          <span class="scan__corner scan__corner--br" aria-hidden="true"></span>
          <div class="scanlog__message">
            <p class="scanlog__hint" data-hint aria-live="polite">Apuntá la cámara al QR de su base.</p>
            <button class="scan__retry" type="button" data-retry hidden>Reintentar</button>
          </div>
        </div>

        <button class="scanlog__connect btn" type="button" data-connect>Conectar</button>
      </div>

      <div class="scanlog__history">
        <header class="scanlog__history-head">
          <h2>Últimos scans</h2>
          <a href="#/coleccion">Ver colección</a>
        </header>
        ${scans.length
          ? `<ul>${scans.map(row).join("")}</ul>`
          : `<p class="lead">Todavía no conectaste ningún terrario.</p>`}
      </div>
    </section>
  `;
}
