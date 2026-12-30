/* ============================================
   Views — Instalación
   ============================================ */

// El recorrido por la sala (que arma sala.js): la cámara, el scroll y los
// toques.
//
// El avance (0 → 1) sale del scroll:
//   0            vista general desde la entrada
//   0 → 0.96     se visita cada escultura, frenando en cada una: la primera de
//                frente y las demás desde el centro de la ronda, girando
//   resto        queda frente a la última, entera
// Los botones de abajo no recorren el camino: la cámara viaja directo de donde
// está al terrario elegido (irA).
// Solo se dibuja cuando algo cambia (scroll, viaje, luz, toque o tamaño).

import { armarSala } from "./sala.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/+esm";
const GSAP_URL = "https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm";
const TRIGGER_URL = "https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger/+esm";

const CAMINO = 0.96;
// Parte de cada tramo en la que la cámara se queda quieta frente al terrario
// (la mitad al llegar y la mitad antes de irse)
const PAUSA = 0.45;

const OJOS = 1.5;
const MIRA_Y = 1.15;      // altura que se mira: cerca de la pecera
const FOV = 52;           // apertura vertical en apaisado
const MIN_TAN_H = 0.37;   // lo mínimo que se ve a lo ancho (celular en vertical)
const VIAJE = 1.6;        // segundos de un viaje directo

export async function crearEscena({ recorrido, escenario, canvas, terrarios, cuadros, largo, noche, alElegir, alFrenar }) {
  const [THREE, { gsap }, { ScrollTrigger }] = await Promise.all([
    import(THREE_URL), import(GSAP_URL), import(TRIGGER_URL),
  ]);
  gsap.registerPlugin(ScrollTrigger);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Las sombras no cambian (nada se mueve salvo la cámara): se calculan una vez
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8d8479);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);

  const sala = armarSala({ THREE, renderer, scene, terrarios, cuadros, alCargar: () => dibujar() });
  const { peceras, reflejos, angulo, ronda: RONDA, frente: FRENTE } = sala;
  const n = terrarios.length;

  // ---- El recorrido ----
  const suave = gsap.parseEase("sine.inOut");
  let paradas = [];       // { pos, rumbo, lejos, miraY } de la vista general y cada escultura
  let tramos = [];        // la curva entre una parada y la siguiente

  function armarCamino(tanV, tanH) {
    // Distancia para ver una escultura entera, y para la vista general
    const cerca = Math.max(0.85 / tanV, 0.5 / tanH);
    const lejos = Math.max((RONDA + 0.5) / tanH, RONDA + 3.6);
    // Desde arriba, para que la del frente no tape a la del fondo
    paradas = [{ pos: new THREE.Vector3(0, 2.8, Math.min(lejos, FRENTE - 0.5)), rumbo: Math.PI, miraY: 0.6 }];
    paradas[0].lejos = paradas[0].pos.z;
    for (let i = 0; i < n; i++) {
      // La primera se mira desde la entrada (apenas de costado, para no ver la
      // del fondo justo detrás del vidrio); las demás, desde adentro
      const radio = i === 0 ? RONDA + cerca : RONDA - cerca;
      const costado = i === 0 ? -0.4 : 0;
      const pos = new THREE.Vector3(Math.sin(angulo(i)) * radio + costado, OJOS, Math.cos(angulo(i)) * radio);
      paradas.push({
        pos,
        rumbo: i === 0 ? Math.atan2(-costado, RONDA - pos.z) : angulo(i),
        lejos: cerca,
        miraY: MIRA_Y,
      });
    }
    tramos = paradas.slice(1).map((b, k) => {
      const puntos = [paradas[k].pos, b.pos];
      // De la primera a la segunda se entra a la ronda por el hueco entre las dos
      if (k === 1) {
        const hueco = angulo(1) / 2;
        puntos.splice(1, 0, new THREE.Vector3(Math.sin(hueco) * RONDA, OJOS, Math.cos(hueco) * RONDA));
      }
      return new THREE.CatmullRomCurve3(puntos, false, "centripetal");
    });
  }

  const actual = { pos: new THREE.Vector3(), mira: new THREE.Vector3() };
  // Hacia dónde mira, a mitad de camino (f) entre dos vistas
  function mirar(a, b, f) {
    // El giro va por el camino más corto
    const giro = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
    const rumbo = a.rumbo + giro * f;
    const lejos = a.lejos + (b.lejos - a.lejos) * f;
    actual.mira.set(
      actual.pos.x + Math.sin(rumbo) * lejos,
      a.miraY + (b.miraY - a.miraY) * f,
      actual.pos.z + Math.cos(rumbo) * lejos);
  }

  function poseDelAvance(p) {
    const tramo = Math.min(1, p / CAMINO) * n;
    const k = Math.min(Math.floor(tramo), n - 1);
    const salida = k === 0 ? 0 : PAUSA / 2;   // de la vista general se sale enseguida
    const f = suave(gsap.utils.clamp(0, 1, (tramo - k - salida) / (1 - PAUSA / 2 - salida)));
    // Frente a qué terrario está quieta (-1: en camino)
    actual.parado = f > 0.97 ? k : f < 0.03 && k > 0 ? k - 1 : -1;
    tramos[k].getPoint(f, actual.pos);
    mirar(paradas[k], paradas[k + 1], f);
    return actual;
  }

  // ---- Viaje directo a un terrario ----
  let vuelo = null;       // { i, curva, desde, hasta, t, tween }

  function poseDelVuelo() {
    vuelo.curva.getPoint(vuelo.t, actual.pos);
    mirar(vuelo.desde, vuelo.hasta, vuelo.t);
    actual.parado = -1;
    return actual;
  }

  function irA(i) {
    const hasta = paradas[i + 1];
    const dx = actual.mira.x - actual.pos.x, dz = actual.mira.z - actual.pos.z;
    const desde = { pos: actual.pos.clone(), rumbo: Math.atan2(dx, dz), lejos: Math.hypot(dx, dz), miraY: actual.mira.y };
    const puntos = [desde.pos, hasta.pos];
    // Entre la ronda y afuera se pasa por un hueco, no a través de una escultura
    const fuera = (v) => Math.hypot(v.x, v.z) > RONDA;
    if (fuera(desde.pos) !== fuera(hasta.pos)) {
      const adentro = fuera(desde.pos) ? hasta.pos : desde.pos;
      const hueco = (adentro.x < 0 ? 1 : -1) * angulo(1) / 2;
      puntos.splice(1, 0, new THREE.Vector3(Math.sin(hueco) * RONDA, OJOS, Math.cos(hueco) * RONDA));
    }
    vuelo?.tween.kill();
    vuelo = { i, desde, hasta, t: 0, curva: new THREE.CatmullRomCurve3(puntos, false, "centripetal") };
    vuelo.tween = gsap.to(vuelo, {
      t: 1, duration: VIAJE, ease: "power2.inOut",
      onUpdate: dibujar,
      onComplete: () => { vuelo = null; dibujar(); },
    });
    // El scroll ya queda en ese terrario: desde ahí se sigue recorriendo
    window.scrollTo({ top: ((i + 1) / n) * CAMINO * largo, behavior: "instant" });
  }

  // Si la persona se pone a recorrer durante un viaje, manda el scroll
  function cortar() {
    if (!vuelo) return;
    vuelo.tween.kill();
    vuelo = null;
    dibujar();
  }

  // ---- Dibujar ----
  const estado = { avance: 0 };
  let avisado = "-1,-1";

  function dibujar() {
    const { pos, mira, parado } = vuelo ? poseDelVuelo() : poseDelAvance(estado.avance);
    // En un viaje queda marcado el destino, aunque todavía no haya llegado
    const marcado = vuelo ? vuelo.i : parado;
    if (avisado !== `${parado},${marcado}`) {
      avisado = `${parado},${marcado}`;
      alFrenar(parado, marcado);
    }
    camera.position.copy(pos);
    camera.lookAt(mira);
    // Las peceras (y su reflejo) giran para quedar de frente a la cámara
    for (const pecera of [...peceras, ...reflejos]) {
      pecera.rotation.y = Math.atan2(camera.position.x - pecera.position.x, camera.position.z - pecera.position.z);
    }
    renderer.render(scene, camera);
  }

  // ---- Toque: elegir un terrario ----
  const rayo = new THREE.Raycaster();
  let apoyado = null;

  function elegir(punto) {
    let i;
    if (punto) {
      rayo.setFromCamera(punto, camera);
      i = peceras.indexOf(rayo.intersectObjects(peceras)[0]?.object);
    } else {                                   // teclado: el que está enfrente
      i = Math.round((estado.avance / CAMINO) * n) - 1;
    }
    if (i >= 0) alElegir(i);
  }

  const alApoyar = (event) => { apoyado = { x: event.clientX, y: event.clientY }; };
  // Con "click" y no al soltar el dedo: si no, ese mismo toque le llega a la
  // ventana recién abierta y la cierra
  const alTocar = (event) => {
    // Un arrastre (scroll) no es un toque
    if (!apoyado || Math.hypot(event.clientX - apoyado.x, event.clientY - apoyado.y) > 8) return;
    const r = canvas.getBoundingClientRect();
    elegir(new THREE.Vector2(
      ((event.clientX - r.left) / r.width) * 2 - 1,
      -((event.clientY - r.top) / r.height) * 2 + 1));
  };
  const alTeclear = (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); elegir(null); }
  };
  canvas.addEventListener("pointerdown", alApoyar);
  canvas.addEventListener("click", alTocar);
  canvas.addEventListener("keydown", alTeclear);
  canvas.addEventListener("touchstart", cortar, { passive: true });
  window.addEventListener("wheel", cortar, { passive: true });

  // ---- Tamaño: la sala llena la pantalla, sea cual sea su forma ----
  function medir() {
    const ancho = escenario.clientWidth;
    const alto = escenario.clientHeight;
    const forma = ancho / alto;
    // En vertical se abre la cámara hacia arriba y abajo para ver más a lo ancho
    const tanV = Math.max(Math.tan(THREE.MathUtils.degToRad(FOV / 2)), MIN_TAN_H / forma);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
    camera.aspect = forma;
    camera.updateProjectionMatrix();
    armarCamino(tanV, tanV * forma);
    renderer.setSize(ancho, alto, false);
    dibujar();
  }
  // Alto del documento: la pantalla más todo el recorrido
  recorrido.style.height = `calc(100vh + ${largo}px)`;
  medir();

  const animacion = gsap.to(estado, {
    avance: 1, ease: "none",
    onUpdate: dibujar,
    scrollTrigger: {
      start: 0,
      end: largo,
      scrub: 0.38,
    },
  });

  const observador = new ResizeObserver(medir);
  observador.observe(escenario);

  // ---- Día o noche ----
  const luz = { noche: noche ? 1 : 0 };
  const encender = () => { sala.ambiente(luz.noche); dibujar(); };
  encender();
  const ponerNoche = (si) => gsap.to(luz, { noche: si ? 1 : 0, duration: 0.7, overwrite: true, onUpdate: encender });

  // ---- Al salir: soltar todo ----
  const soltar = () => {
    vuelo?.tween.kill();
    gsap.killTweensOf(luz);
    window.removeEventListener("wheel", cortar);
    canvas.removeEventListener("touchstart", cortar);
    animacion.scrollTrigger.kill();
    animacion.kill();
    observador.disconnect();
    canvas.removeEventListener("pointerdown", alApoyar);
    canvas.removeEventListener("click", alTocar);
    canvas.removeEventListener("keydown", alTeclear);
    sala.soltar();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  return { irA, ponerNoche, soltar, fotos: sala.fotos };
}
