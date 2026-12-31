/* ============================================
   Views — Escanear
   ============================================ */

// Escaneo del QR del terrario, con la cámara del celular.
//
// - La pantalla (escanear-historial.js): una tarjeta oscura con el título, la
//   cámara y "Conectar", y abajo los últimos scans.
// - Al leer un QR de Filotaxia (https://app.filotaxia.com/t/<código>,
//   utils/qr.js) va a #/t/<código>, que conecta el terrario
//   (camera/qr-camera.js: anda en iPhone y en Android).
// - Si la persona no da permiso, se explica cómo darlo y se puede reintentar.
// - También se puede escanear con la app de cámara del teléfono: el QR es
//   ese mismo link y abre la app directo en el terrario.
// - El botón "Conectar" (por ahora, herramienta de prueba) conecta un terrario
//   al azar pasando por su link, como si se hubiera escaneado.
// Para la persona esto es "Conectar" (tono de la marca: escanear es solo el
// cómo). Se llega desde la barra, "Conectar" en Mi terrario, el QR chico de la
// card Pieza o "Conectar mi terrario" (reproductor). Sin terrario conectado,
// Mi terrario muestra esta misma pantalla.
//
// HAY OTRO DISEÑO GUARDADO, oculto: el "Visor" (la cámara a pantalla completa,
// viewfinderMarkup, más abajo). Con SHOW_VIEWFINDER en true vuelve a verse.
// Los dos usan la misma lógica y los mismos ganchos: [data-frame],
// [data-video], [data-hint], [data-retry] y [data-connect].

import { terrarioIds, getTerrario } from "../../content/terrarios.js";
import { linkedIds } from "../../store/collection.js";
import { startQrCamera } from "../../camera/qr-camera.js";
import { parseQrLink } from "../../utils/qr.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { loader, bindLoader } from "../../components/loader/loader.js";
import { loadHistory, historyMarkup } from "./escanear-historial.js";

export const title = "Conectar";

const HINTS = {
  default: "Apuntá la cámara al QR de su base.",
  denied: "Para conectar, permití el acceso a la cámara <br />en los ajustes del navegador.",
  insecure: "La cámara necesita una conexión segura (https). <br />Podés usar la cámara del teléfono.",
  unknown: "Este QR no es de un terrario de Filotaxia. <br />Probá con el que está en la base.",
};

const SHOW_VIEWFINDER = false;   // el diseño anterior, oculto

function viewfinderMarkup() {
  return `
    <section class="scan" data-frame data-state="starting">
      <video class="scan__video" data-video playsinline muted autoplay></video>

      <div class="scan__layer">
        <div class="scan__top">${settingsLink()}</div>
        <h1 class="scan__title reveal" tabindex="-1">Un código,<br />una pieza</h1>

        <div class="scan__middle">
          <div class="scan__window">
            ${loader({ size: 28, label: "Abriendo la cámara" })}
            <span class="scan__corner scan__corner--tl" aria-hidden="true"></span>
            <span class="scan__corner scan__corner--tr" aria-hidden="true"></span>
            <span class="scan__corner scan__corner--bl" aria-hidden="true"></span>
            <span class="scan__corner scan__corner--br" aria-hidden="true"></span>
          </div>
          <p class="scan__hint lead" data-hint aria-live="polite">${HINTS.default}</p>
          <button class="scan__retry" type="button" data-retry hidden>Reintentar</button>
        </div>

        <button class="scan__connect btn" type="button" data-connect>Conectar</button>
      </div>
    </section>
  `;
}

export async function render(root) {
  root.innerHTML = SHOW_VIEWFINDER ? viewfinderMarkup() : historyMarkup(await loadHistory());

  const frame = root.querySelector("[data-frame]");
  const hint = root.querySelector("[data-hint]");
  const retry = root.querySelector("[data-retry]");
  const video = root.querySelector("[data-video]");
  // Solo se ve mientras data-state="starting" (escanear.css); igual se anima
  // todo el tiempo, como el video, para no tener que parar/arrancar con cada cambio
  const stopLoader = bindLoader(frame).stop;

  root.querySelector("[data-connect]").addEventListener("click", async () => {
    location.hash = `#/t/${getTerrario(await simulatedId()).qr_code}`;
  });

  let lastUnknown = "";
  let stop = () => {};

  const start = () => {
    stop();
    stop = startQrCamera(video, {
      onState(state) {
        frame.dataset.state = state;
        hint.innerHTML = HINTS[state] ?? HINTS.default;
        hint.removeAttribute("data-alert");
        retry.hidden = state !== "denied";
      },
      onCode(text) {
        const code = parseQrLink(text);
        if (code) {
          stop();
          navigator.vibrate?.(30);
          location.hash = `#/t/${code}`;
        } else if (text !== lastUnknown) {
          // Un QR que no es nuestro: se avisa una vez, sin cortar la cámara
          lastUnknown = text;
          hint.innerHTML = HINTS.unknown;
          hint.setAttribute("data-alert", "");   // en el Historial se muestra sobre el video
        }
      },
    });
  };

  retry.addEventListener("click", start);
  start();

  return () => {
    stop();
    stopLoader();
  };
}

// El terrario de prueba: uno del catálogo al azar, entre los que todavía no se
// escanearon (así la demo siempre suma uno nuevo); si ya están todos, cualquiera.
async function simulatedId() {
  const linked = await linkedIds();
  const missing = terrarioIds().filter((id) => !linked.includes(id));
  const pool = missing.length ? missing : terrarioIds();
  return pool[Math.floor(Math.random() * pool.length)];
}
