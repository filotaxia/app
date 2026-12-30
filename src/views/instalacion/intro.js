/* ============================================
   Views — Instalación
   ============================================ */

// La ventana de entrada a la sala: qué es el recorrido y, mientras se cargan
// los terrarios, una línea que se va llenando. Es la misma ficha sobre la sala
// desenfocada que abre un terrario (instalacion.css).
//
//   const intro = abrirIntro(4, { alEntrar })
//   intro.avanzar()   → se cargó uno más; con el último se habilita "Empezar"
//   intro.cerrar()    → la saca sin más (al irse de la pantalla)
//
// Hasta que no cargan todos no se puede pasar a la sala: solo salir de la
// instalación (la flecha o Escape).

import { icon } from "../../utils/icons.js";
import { loader, bindLoader } from "../../components/loader/loader.js";

const SALIDA = "#/ajustes";

export function abrirIntro(total, { alEntrar } = {}) {
  const dialogo = document.createElement("dialog");
  dialogo.className = "instalacion__qr instalacion__intro";
  dialogo.tabIndex = -1;
  dialogo.setAttribute("aria-labelledby", "intro-titulo");
  dialogo.innerHTML = `
    <div class="instalacion__ficha">
      <header class="instalacion__ficha-cabecera">
        <div>
          <p class="instalacion__ficha-texto">Filotaxia</p>
          <h2 class="instalacion__ficha-nombre" id="intro-titulo">Instalación</h2>
        </div>
        <a class="btn btn--icon" href="${SALIDA}" aria-label="Salir de la instalación">${icon("log-out")}</a>
      </header>
      <p class="instalacion__intro-texto">Un recorrido por una sala con una escultura por terrario. Con el scroll se avanza de una a otra, para vivir la experiencia de conectar con cada terrario: al tocarlo se abre su código QR.</p>
      <div class="instalacion__carga">
        <div class="instalacion__carga-estado">
          ${loader({ size: 18, label: null })}
          <p class="instalacion__ficha-texto" role="status" data-estado>Cargando terrarios…</p>
        </div>
        <div class="instalacion__carga-linea" aria-hidden="true"><span data-linea></span></div>
      </div>
      <button class="btn btn--primary btn--block" type="button" data-entrar disabled>Empezar</button>
    </div>`;

  const boton = dialogo.querySelector("[data-entrar]");
  const linea = dialogo.querySelector("[data-linea]");
  const estado = dialogo.querySelector("[data-estado]");
  let cargados = 0;
  let listo = false;
  let cerrada = false;

  // Un paso de más en la línea: así no arranca vacía (primero llega la sala)
  const pintar = () => { linea.style.transform = `scaleX(${(cargados + 1) / (total + 1)})`; };

  const carga = bindLoader(dialogo);
  const sacarLoader = () => {
    carga.stop();
    dialogo.querySelector(".loader")?.remove();
  };

  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    carga.stop();
    dialogo.close();
    dialogo.remove();
  };
  const entrar = () => {
    cerrar();
    alEntrar?.();
  };

  boton.addEventListener("click", entrar);
  dialogo.addEventListener("click", (event) => { if (listo && event.target === dialogo) entrar(); });
  // Escape: con todo cargado entra a la sala; antes, sale de la instalación
  dialogo.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (listo) entrar();
    else location.hash = SALIDA;
  });

  document.body.appendChild(dialogo);
  dialogo.showModal();
  dialogo.focus();
  pintar();

  return {
    cerrar,
    avanzar() {
      cargados++;
      pintar();
      if (cargados < total) {
        estado.textContent = `Cargando terrarios… ${cargados} de ${total}`;
        return;
      }
      listo = true;
      sacarLoader();
      estado.textContent = "Terrarios listos";
      boton.disabled = false;
      if (!cerrada) boton.focus();
    },
  };
}
