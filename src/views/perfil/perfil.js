/* ============================================
   Views — Perfil
   ============================================ */

// La cuenta de Google con la que se entró (store/auth.js guarda solo nombre,
// mail y foto): foto, nombre, mail, sus terrarios y "Cerrar sesión". Se llega
// al volver de Google y desde Ajustes. Sin cuenta, ofrece entrar.

import { get } from "../../store/store.js";
import { signOut, startGoogleSignIn } from "../../store/auth.js";
import { myTerrarioId } from "../../store/my-terrario.js";
import { linkedIds } from "../../store/collection.js";
import { getTerrario, codeOf } from "../../content/terrarios.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";

export const title = "Perfil";
export const header = true;
export const back = () => "#/ajustes";

export async function render(root) {
  const profile = await get("profile");
  const own = getTerrario(await myTerrarioId());
  const connected = (await linkedIds()).length;

  if (!profile) {
    root.innerHTML = `
      <div class="profile reveal">
        <p class="lead">Todavía no entraste con ninguna cuenta.</p>
        <button class="profile__button" type="button" data-google>Continuar con Google</button>
      </div>`;
    root.querySelector("[data-google]").addEventListener("click", () => startGoogleSignIn("#/perfil"));
    return;
  }

  const name = profile.name || profile.email;
  root.innerHTML = `
    <div class="profile reveal">
      <div class="profile__id">
        <span class="profile__photo" aria-hidden="true">${escapeHTML(name.charAt(0).toUpperCase())}${
          profile.photo ? `<img src="${escapeHTML(profile.photo)}" alt="" referrerpolicy="no-referrer">` : ""}</span>
        <div>
          <p class="profile__name">${escapeHTML(name)}</p>
          <p class="lead">${escapeHTML(profile.email)}</p>
        </div>
      </div>
      <nav class="list" aria-label="Tu cuenta">
        ${own ? `<a class="list-row" href="#/mi-terrario"><span>Mi terrario</span><span class="profile__value">${codeOf(own)} ${arrow()}</span></a>` : ""}
        <a class="list-row" href="#/coleccion"><span>Terrarios conectados</span><span class="profile__value">${connected} ${arrow()}</span></a>
      </nav>
      <button class="profile__button" type="button" data-signout>Cerrar sesión</button>
    </div>`;

  // La foto viene de Google: sin señal (o si falla) queda la inicial
  root.querySelector("img")?.addEventListener("error", (event) => event.target.remove());
  root.querySelector("[data-signout]").addEventListener("click", async () => {
    await signOut();
    location.hash = "#/ajustes";
  });
}
