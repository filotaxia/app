/* ============================================
   Views — Colección
   ============================================ */

// Colección (#/coleccion): todos los terrarios de
// Filotaxia, como la página "Terrarios" de filotaxia.com (los del catálogo de Supabase).
// No son terrarios propios (es una instalación: cualquiera escanea
// cualquiera, en el momento): tocar una tarjeta hace que ese terrario pase a
// ser "Mi terrario" (setMyTerrario, reemplaza al anterior) y abre esa
// pantalla (#/mi-terrario) — lo mismo que hace escanear su QR. Desde ahí, la
// card "Pieza" lleva a escucharlo.
// Un terrario retirado solo aparece si este teléfono ya lo tenía conectado.
//
// El encabezado es propio (header: false): "Colección" y cuántos hay;
// a la derecha, el interruptor galería / lista (sin íconos) y el punto de
// Ajustes. Debajo, la colección: en galería (grilla de fotos) o en lista
// (una fila por terrario, en orden (TR01, TR02…): fecha de grabación, foto,
// nombre, la duración de su pieza y, a la derecha, ›). En las dos vistas
// cada terrario muestra la duración de su pieza; el propio no se marca.
// La vista elegida se guarda en prefs.collection_view.
// Cada terrario tiene un + para agregarlo a favoritos (agregado, pasa a −)
// (store/favorites.js); el marcador del encabezado, al lado del
// interruptor, deja solo los favoritos (al volver a entrar
// se ven todos otra vez).
// El reproductor chico de abajo es de todo el sitio (layout/player-dock):
// acá se muestra abierto como barra; en las demás pantallas, cerrado.

import { TERRARIOS, codeOf } from "../../content/terrarios.js";
import { linkedIds } from "../../store/collection.js";
import { favoriteIds, toggleFavorite } from "../../store/favorites.js";
import { setMyTerrario } from "../../store/my-terrario.js";
import { get, set } from "../../store/store.js";
import { terrariumArt } from "../../components/terrarium-art/terrarium-art.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { formatTime } from "../../utils/format.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow, icon } from "../../utils/icons.js";

export const title = "Colección";

export async function render(root) {
  const linked = await linkedIds();
  let view = (await get("prefs")).collection_view ?? "gallery";

  const visible = TERRARIOS.filter((terrario) => terrario.status !== "retirado" || linked.includes(terrario.id));
  const favorites = new Set(await favoriteIds());
  let onlyFavorites = false;
  const labelOf = (terrario) => formatTime(terrario.duration);

  root.innerHTML = `
    <header class="collection-head">
      <div>
        <h1 class="collection-head__title" tabindex="-1">Colección</h1>
        <div class="collection-head__count">
          <p class="collection-head__subtitle" data-count role="status"></p>
          <button class="favorites-filter" type="button" data-only-favorites aria-pressed="false" aria-label="Ver solo favoritos">${icon("bookmark")}</button>
        </div>
      </div>
      <div class="collection-head__tools">
        <label class="view-toggle">
          <input type="checkbox" role="switch" data-view-toggle aria-label="Ver en lista" ${view === "list" ? "checked" : ""} />
          <span class="view-toggle__track" aria-hidden="true">
            <span class="view-toggle__thumb"></span>
          </span>
        </label>
        ${settingsLink()}
      </div>
    </header>

    <ul data-collection></ul>
    <p class="collection-empty" data-empty hidden>Todavía no tenés favoritos. Tocá el + de un terrario para agregarlo acá.</p>
  `;

  const list = root.querySelector("[data-collection]");
  const count = root.querySelector("[data-count]");
  const empty = root.querySelector("[data-empty]");
  const filterButton = root.querySelector("[data-only-favorites]");

  const paint = () => {
    const shown = onlyFavorites ? visible.filter((t) => favorites.has(t.id)) : visible;
    const noun = onlyFavorites ? "favorito" : "terrario";
    count.textContent = `${shown.length} ${noun}${shown.length === 1 ? "" : "s"}`;
    empty.hidden = !onlyFavorites || shown.length > 0;
    list.className = view === "list" ? "collection-list reveal-stagger" : "collection reveal-stagger";
    list.innerHTML = view === "list"
      ? [...shown].sort((a, b) => a.id.localeCompare(b.id)).map((t) => row(t, labelOf(t), favorites.has(t.id))).join("")
      : shown.map((t) => tile(t, favorites.has(t.id))).join("");
  };
  paint();

  root.querySelector("[data-view-toggle]").addEventListener("change", async (event) => {
    view = event.target.checked ? "list" : "gallery";
    paint();
    await set("prefs", { ...(await get("prefs")), collection_view: view });
  });

  filterButton.addEventListener("click", () => {
    onlyFavorites = !onlyFavorites;
    filterButton.setAttribute("aria-pressed", String(onlyFavorites));
    paint();
  });

  // El + de cada terrario
  list.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-favorite]");
    if (!button) return;
    const id = button.dataset.favorite;
    const added = await toggleFavorite(id);
    if (added) favorites.add(id);
    else favorites.delete(id);
    button.setAttribute("aria-pressed", String(added));
    // Con el filtro puesto, el que se desmarca sale de la lista
    if (onlyFavorites) {
      paint();
      filterButton.focus({ preventScroll: true });
    }
  });

  // Tocar una tarjeta: ese terrario pasa a ser "Mi terrario" (delegado en la
  // lista, no en cada tarjeta: paint() la vuelve a armar al cambiar de vista)
  list.addEventListener("click", async (event) => {
    const card = event.target.closest("[data-terrario-id]");
    if (!card) return;
    event.preventDefault();
    await setMyTerrario(card.dataset.terrarioId);
    location.hash = "#/mi-terrario";
  });
}

// Cada tarjeta pasa el terrario a "Mi terrario" y abre esa pantalla (como
// escanear su QR); desde ahí, la card "Pieza" lleva a escucharlo. Solo el
// nombre, el + y la flecha ↗ acá (sin la duración: la lista sí la muestra, ver row())
function tile(terrario, isFavorite) {
  return `
    <li class="collection__item">
      <a class="collection__tile" href="#/mi-terrario" data-terrario-id="${terrario.id}">
        ${terrariumArt({ size: "sm", photo: terrario.photo })}
        <span class="collection__row">
          <span class="collection__name">${escapeHTML(codeOf(terrario))}</span>
          ${arrow("up-right")}
        </span>
      </a>
      ${favoriteButton(terrario, isFavorite)}
    </li>
  `;
}

// El + va al lado del link, no adentro: un botón dentro de un link no es
// HTML válido, y tocarlo abriría el terrario
function favoriteButton(terrario, isFavorite) {
  return `<button class="favorite-btn" type="button" data-favorite="${terrario.id}" aria-pressed="${isFavorite}" aria-label="Favorito: ${escapeHTML(codeOf(terrario))}">${icon("plus")}</button>`;
}

// Una fila de la lista: la foto, el nombre y la duración; a la derecha, el + y ›
function row(terrario, label, isFavorite) {
  return `
    <li class="collection__item">
      <a class="collection-row" href="#/mi-terrario" data-terrario-id="${terrario.id}">
        <span class="collection-row__thumb">${terrariumArt({ size: "sm", photo: terrario.photo })}</span>
        <span class="collection-row__text">
          <span class="collection-row__name">${escapeHTML(codeOf(terrario))}</span>
          <span class="collection-row__status">${label}</span>
        </span>
        <span class="collection-row__end">${icon("chevron-right")}</span>
      </a>
      ${favoriteButton(terrario, isFavorite)}
    </li>
  `;
}
