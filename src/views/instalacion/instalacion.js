/* ============================================
   Views — Instalación
   ============================================ */

// Recorrido por la instalación (desde Ajustes): una sala en 3D con una
// escultura de bloques por terrario del catálogo, cada una con su pecera
// arriba. No avanza sola: se camina con el scroll (hacia arriba vuelve) y
// tocar un terrario abre su ficha con el QR, sobre la sala desenfocada. Al
// frenar frente a uno, arriba de su código en la barra aparece un globo con
// un QR (como el de la barra de la app) que también la abre.
//
// Cada pecera tiene su QR (qrPhotoOf, el mismo que se imprime). La ficha lo
// muestra en grande, dibujado como árbol de cubitos que baja hasta quedar
// plano (components/voxel-qr), para leerlo con otro teléfono. Quien está
// recorriendo con su celular no puede leer su propia pantalla: para eso está
// "Conectar", que entra igual que el QR de la base (views/qr).
//
// Al entrar, una ventana (intro.js) cuenta el recorrido y hace de cargador
// hasta que las peceras ya se ven.
//
// La escena está en escena.js. Three.js y GSAP se piden a jsDelivr recién al
// entrar; sin ellos (o sin WebGL, o con "reducir movimiento") quedan las
// fotos en lista, cada una con el link a su ficha.

import { TERRARIOS, codeOf, qrPhotoOf, qrImageOf } from "../../content/terrarios.js";
import { linkedIds } from "../../store/collection.js";
import { get, set } from "../../store/store.js";
import { voxelQr } from "../../components/voxel-qr/voxel-qr.js";
import { escapeHTML } from "../../utils/html.js";
import { qrLink } from "../../utils/qr.js";
import { icon } from "../../utils/icons.js";
import { crearEscena } from "./escena.js";
import { loader, bindLoader } from "../../components/loader/loader.js";
import { abrirIntro } from "./intro.js";
import { mostrarGesto } from "./gesto.js";

// Pantalla completa: sin header ni barra de la app. En la sala, abajo, una
// propia: salir, día o noche (solo para la sala, se recuerda en este teléfono)
// y un botón por terrario para ir directo
export const title = "Instalación";
export const nav = false;

const RECORRIDO = 5000;   // px de scroll que dura todo el camino

const titulo = `<h1 class="visually-hidden" tabindex="-1">Instalación</h1>`;

const salir = (clase) =>
  `<a class="${clase}" href="#/ajustes" aria-label="Salir de la instalación">${icon("log-out")}</a>`;

// Con QR en la foto, tocarlo es como escanearlo; sin él, va a su ficha
const destinoDe = (terrario) => escapeHTML(qrPhotoOf(terrario) ? `#/t/${terrario.qr_code}` : `#/terrario/${terrario.id}`);

const lista = (terrarios) => `
  ${titulo}
  ${salir("instalacion__salir")}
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

  let noche = (await get("prefs")).sala !== "dia";      // de entrada, de noche
  root.innerHTML = `
    ${titulo}
    <nav class="instalacion__indice" aria-label="Instalación">
      ${salir("instalacion__indice-icono")}
      <button class="instalacion__indice-icono" type="button" data-noche aria-label="Sala de noche" aria-pressed="${noche}">${icon("contrast")}</button>
      <span class="instalacion__indice-sep" aria-hidden="true"></span>
      ${terrarios.map((t, i) => `<button type="button" data-ir="${i}">${escapeHTML(codeOf(t))}</button>`).join("")}
    </nav>
    <button class="instalacion__globo" type="button" data-qr>${icon("qr-code")}</button>
    <div class="instalacion__gesto" data-gesto aria-hidden="true"></div>
    <div data-recorrido>
      <div class="instalacion__escenario" data-escenario>
        <canvas class="instalacion__canvas" data-canvas tabindex="0" role="button"
          aria-label="Sala con una escultura por terrario. Se recorre con el scroll; tocar o Enter muestra el QR de un terrario."></canvas>
      </div>
    </div>
    <ul class="visually-hidden">
      ${terrarios.map((t) => `<li><a href="${destinoDe(t)}">${escapeHTML(codeOf(t))}</a></li>`).join("")}
    </ul>`;

  const recorrido = root.querySelector("[data-recorrido]");
  const escenario = root.querySelector("[data-escenario]");
  const canvas = root.querySelector("[data-canvas]");

  // Al frenar frente a un terrario: su código queda marcado y arriba aparece
  // el globo del QR (suelto, fuera de la barra: ella recorta lo que sobresale)
  const barra = root.querySelector(".instalacion__indice");
  const botones = root.querySelectorAll("[data-ir]");
  const globo = root.querySelector("[data-qr]");
  let enfrente = -1;
  const ubicarGlobo = () => {
    globo.classList.toggle("is-on", enfrente >= 0);
    if (enfrente < 0) return;
    const r = botones[enfrente].getBoundingClientRect();
    globo.style.left = `${r.left + r.width / 2}px`;
    globo.setAttribute("aria-label", `Ver el QR de ${codeOf(terrarios[enfrente])}`);
  };
  const alFrenar = (indice, marcado) => {
    enfrente = indice;
    botones.forEach((boton, i) => boton.toggleAttribute("aria-current", i === marcado));
    ubicarGlobo();
  };
  barra.addEventListener("scroll", ubicarGlobo);
  window.addEventListener("resize", ubicarGlobo);

  // La ficha del terrario elegido: nombre, "Conectar" y su QR. Se cierra
  // tocando afuera o con Escape.
  let cerrarQr = null;
  const abrirTerrario = (indice) => {
    const terrario = terrarios[indice];
    const codigo = escapeHTML(codeOf(terrario));
    const dialogo = document.createElement("dialog");
    dialogo.className = "instalacion__qr";
    dialogo.tabIndex = -1;
    dialogo.setAttribute("aria-label", `Código QR de ${codeOf(terrario)}`);
    dialogo.innerHTML = `
      <div class="instalacion__ficha">
        <header class="instalacion__ficha-cabecera">
          <div>
            <p class="instalacion__ficha-texto">Terrario</p>
            <h2 class="instalacion__ficha-nombre">${codigo}</h2>
          </div>
          <a class="btn btn--primary" href="#/t/${escapeHTML(terrario.qr_code)}">Conectar</a>
        </header>
        <div class="instalacion__qr-caja">
          ${loader({ size: 28, label: "Armando el QR" })}
          <canvas class="instalacion__qr-canvas" tabindex="0" role="button" aria-pressed="false"
            aria-label="Código QR de ${codigo}. Tocar para cambiar entre árbol y código."></canvas>
        </div>
      </div>
      <button class="visually-hidden" type="button">Cerrar</button>`;

    let voxel = null;
    let cerrado = false;
    const cerrar = () => {
      if (cerrado) return;
      cerrado = true;
      cerrarQr = null;
      voxel?.destroy();
      dialogo.close();
      dialogo.remove();
      canvas.focus({ preventScroll: true });
    };
    cerrarQr = cerrar;
    dialogo.addEventListener("close", cerrar);                        // Escape
    dialogo.querySelector("button").addEventListener("click", cerrar);
    dialogo.addEventListener("click", (event) => { if (event.target === dialogo) cerrar(); });

    document.body.appendChild(dialogo);
    dialogo.showModal();
    dialogo.focus();

    const lienzo = dialogo.querySelector("canvas");
    const carga = bindLoader(dialogo);
    const sacarLoader = () => {
      carga.stop();
      dialogo.querySelector(".loader")?.remove();
    };
    voxelQr(lienzo, qrLink(terrario.qr_code))
      .then((creado) => {
        sacarLoader();
        if (cerrado) creado.destroy(); else voxel = creado;
      })
      .catch((error) => {
        sacarLoader();
        console.warn("[instalacion] qr", error);
        // Sin la animación queda el QR plano, si ese terrario lo tiene guardado
        const qr = qrImageOf(terrario);
        if (qr) lienzo.outerHTML = `<img class="instalacion__qr-plano" src="${escapeHTML(qr)}" alt="Código QR de ${codigo}">`;
        else cerrar();
      });
  };

  globo.addEventListener("click", () => abrirTerrario(enfrente));

  let escena = null;
  let salio = false;
  // Al empezar, la cámara va sola de la vista general al primer terrario; desde
  // ahí se sigue con el scroll
  let quitarGesto = null;
  const intro = abrirIntro(terrarios.length, {
    alEntrar: () => {
      canvas.focus({ preventScroll: true });
      escena?.irA(0);
      // La mano aparece cuando la cámara ya llegó (VIAJE, en escena.js)
      quitarGesto = mostrarGesto(root.querySelector("[data-gesto]"), 1600);
    },
  });
  botones.forEach((boton, i) => boton.addEventListener("click", () => escena?.irA(i)));
  const luz = root.querySelector("[data-noche]");
  luz.addEventListener("click", async () => {
    noche = !noche;
    luz.setAttribute("aria-pressed", String(noche));
    escena?.ponerNoche(noche);
    await set("prefs", { ...(await get("prefs")), sala: noche ? "noche" : "dia" });
  });

  // El router inserta la vista después de render(): recién ahí se puede medir
  requestAnimationFrame(async () => {
    try {
      const creada = await crearEscena({
        recorrido, escenario, canvas, largo: RECORRIDO,
        terrarios: terrarios.map((t) => ({ id: t.id, foto: qrPhotoOf(t) ?? t.photo, conQr: Boolean(qrPhotoOf(t)) })),
        noche,
        alElegir: abrirTerrario,
        alFrenar,
        cuadros: terrarios.map((t) => t.model_photo).filter(Boolean),
      });
      if (salio) creada.soltar();
      else {
        escena = creada;
        // Una pecera que falla cuenta igual: la sala no se queda esperando
        creada.fotos.forEach((foto) => foto.catch(() => {}).then(intro.avanzar));
      }
    } catch (error) {
      console.warn("[instalacion]", error);
      intro.cerrar();
      if (!salio) root.innerHTML = lista(terrarios);
    }
  });

  return () => {
    salio = true;
    intro.cerrar();
    quitarGesto?.();
    cerrarQr?.();
    window.removeEventListener("resize", ubicarGlobo);
    escena?.soltar();
  };
}
