/* ============================================
   Views — Instalación
   ============================================ */

// La mano que muestra que la sala se recorre deslizando el dedo: una animación
// Lottie ("swipe up" de Carlos Fernández Gallego, lottiefiles.com, Lottie
// Simple License) sobre la sala, que se va con el primer gesto.
//
//   const quitar = mostrarGesto(caja, 1600)   // aparece a los 1,6 s
//   quitar()                                  // al irse de la pantalla
//
// El reproductor (lottie-web) se pide a jsDelivr recién acá. Si él o el archivo
// no cargan, no se muestra nada: la sala funciona igual.

const LOTTIE_URL = "https://cdn.jsdelivr.net/npm/lottie-web@5.12.2/build/player/lottie_light.min.js/+esm";
const ANIMACION = "src/assets/lottie/swipe-up.json";
// El archivo es un lienzo de 1600×1200 con la mano chica en el medio: se
// muestra solo la zona donde se mueve (si se cambia la animación, medirla)
const RECORTE = "700 225 480 740";
// Lo primero que haga la persona (tocar, rueda o teclado) ya la da por vista
const GESTOS = ["pointerdown", "wheel", "keydown"];

// Como se ve en lottiefiles.com, solo el contorno, pero en blanco sobre la
// sala. El archivo es líneas oscuras con relleno blanco, y ese relleno hace
// falta (el dedo tapa lo que tiene detrás): por eso no se saca. Este filtro lo
// apoya sobre blanco y después lo oscuro queda blanco y lo blanco, transparente
const FILTRO = `
  <filter id="gesto-linea" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="1200" color-interpolation-filters="sRGB">
    <feFlood flood-color="white" result="papel" />
    <feMerge result="dibujo"><feMergeNode in="papel" /><feMergeNode in="SourceGraphic" /></feMerge>
    <feColorMatrix in="dibujo" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -0.4 -0.4 -0.4 0 1.2" />
  </filter>`;

// Achicada, la línea del archivo queda muy fina: se engrosa para que se vea
const GROSOR = 1.5;
function engrosar(nodo) {
  if (!nodo || typeof nodo !== "object") return;
  if (nodo.ty === "st" && typeof nodo.w?.k === "number") nodo.w.k *= GROSOR;
  Object.values(nodo).forEach(engrosar);
}

export function mostrarGesto(caja, demora = 0) {
  let animacion = null;
  let quitado = false;

  const quitar = () => {
    if (quitado) return;
    quitado = true;
    clearTimeout(espera);
    GESTOS.forEach((gesto) => window.removeEventListener(gesto, quitar));
    caja.classList.remove("is-on");
    setTimeout(() => animacion?.destroy(), 300);      // después de desvanecerse
  };

  const espera = setTimeout(async () => {
    try {
      const [{ default: lottie }, respuesta] = await Promise.all([import(LOTTIE_URL), fetch(ANIMACION)]);
      if (!respuesta.ok) throw new Error(`Falta ${ANIMACION}`);
      const animationData = await respuesta.json();
      if (quitado) return;
      engrosar(animationData);
      animacion = lottie.loadAnimation({
        container: caja, renderer: "svg", loop: true, autoplay: true, animationData,
        rendererSettings: { viewBoxSize: RECORTE },
      });
      animacion.addEventListener("DOMLoaded", () => {
        const svg = caja.querySelector("svg");
        svg.querySelector(":scope > g").setAttribute("filter", "url(#gesto-linea)");
        svg.insertAdjacentHTML("afterbegin", FILTRO);
        caja.classList.add("is-on");
      });
    } catch (error) {
      console.warn("[instalacion] gesto", error);
    }
  }, demora);

  GESTOS.forEach((gesto) => window.addEventListener(gesto, quitar, { passive: true }));
  return quitar;
}
