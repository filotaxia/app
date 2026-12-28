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
// Solo se dibuja cuando algo cambia (scroll, toque o tamaño).

import { armarSala } from "./sala.js";
import { zonaQr } from "./recorte.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/+esm";
const GSAP_URL = "https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm";
const TRIGGER_URL = "https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger/+esm";

const CAMINO = 0.96;

const OJOS = 1.5;
const MIRA_Y = 0.95;      // altura que se mira: la mitad de una escultura
const FOV = 52;           // apertura vertical en apaisado
const MIN_TAN_H = 0.37;   // lo mínimo que se ve a lo ancho (celular en vertical)

export async function crearEscena({ recorrido, escenario, canvas, terrarios, cuadros, largo, alEntrar }) {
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
  const { peceras, reflejos, angulo, ronda: RONDA, frente: FRENTE, pecera: PECERA } = sala;
  const n = terrarios.length;

  // ---- El recorrido ----
  const suave = gsap.parseEase("sine.inOut");
  let paradas = [];       // { pos, rumbo, lejos, miraY } de la vista general y cada escultura
  let tramos = [];        // la curva entre una parada y la siguiente

  function armarCamino(tanV, tanH) {
    // Distancia para ver una escultura entera, y para la vista general
    const cerca = Math.max(1.05 / tanV, 0.75 / tanH);
    const lejos = Math.max((RONDA + 0.5) / tanH, RONDA + 3.6);
    // Desde arriba, para que la del frente no tape a la del fondo
    paradas = [{ pos: new THREE.Vector3(0, 2.8, Math.min(lejos, FRENTE - 0.5)), rumbo: Math.PI, miraY: 0.6 }];
    paradas[0].lejos = paradas[0].pos.z;
    for (let i = 0; i < n; i++) {
      // La primera se mira desde la entrada (apenas de costado, para no ver la
      // del fondo justo detrás del vidrio); las demás, desde adentro
      const radio = i === 0 ? RONDA + cerca : RONDA - cerca;
      const costado = i === 0 ? -0.55 : 0;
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
  function poseDelAvance(p) {
    const tramo = Math.min(1, p / CAMINO) * n;
    const k = Math.min(Math.floor(tramo), n - 1);
    const f = suave(tramo - k);
    const a = paradas[k], b = paradas[k + 1];
    tramos[k].getPoint(f, actual.pos);
    // El giro va por el camino más corto
    const giro = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
    const rumbo = a.rumbo + giro * f;
    const lejos = a.lejos + (b.lejos - a.lejos) * f;
    actual.mira.set(
      actual.pos.x + Math.sin(rumbo) * lejos,
      a.miraY + (b.miraY - a.miraY) * f,
      actual.pos.z + Math.cos(rumbo) * lejos);
    return actual;
  }

  // ---- Dibujar ----
  const estado = { avance: 0 };
  const inspeccion = { cuanto: 0 };
  let destino = null;     // la pose a la que acerca un toque
  const miraTemp = new THREE.Vector3();

  function dibujar() {
    const { pos, mira } = poseDelAvance(estado.avance);
    camera.position.copy(pos);
    miraTemp.copy(mira);
    if (destino) {
      camera.position.lerp(destino.pos, inspeccion.cuanto);
      miraTemp.lerp(destino.mira, inspeccion.cuanto);
    }
    camera.lookAt(miraTemp);
    // Las peceras (y su reflejo) giran para quedar de frente a la cámara
    for (const pecera of [...peceras, ...reflejos]) {
      pecera.rotation.y = Math.atan2(camera.position.x - pecera.position.x, camera.position.z - pecera.position.z);
    }
    renderer.render(scene, camera);
  }

  // ---- Toque: acercarse a un terrario, entrar por su QR y volver ----
  const rayo = new THREE.Raycaster();
  let abierto = false;
  let apoyado = null;
  let distanciaVer = 1;

  function cerrar(duracion = 0.7) {
    if (!abierto) return;
    abierto = false;
    gsap.to(inspeccion, {
      cuanto: 0, duration: duracion, ease: "power2.inOut", overwrite: true,
      onUpdate: dibujar, onComplete: () => { destino = null; },
    });
  }

  // ¿El toque cayó sobre el QR de esa pecera? (con un margen para el dedo)
  function sobreElQr(i, uv) {
    if (!terrarios[i].codigo) return false;
    const { u0, u1, v0, v1 } = zonaQr(terrarios[i].id);
    const mu = (u1 - u0) * 0.4, mv = (v1 - v0) * 0.4;
    return uv.x > u0 - mu && uv.x < u1 + mu && uv.y > v0 - mv && uv.y < v1 + mv;
  }

  function abrir(punto) {
    let i, uv;
    if (punto) {
      rayo.setFromCamera(punto, camera);
      const toque = rayo.intersectObjects(peceras)[0];
      i = peceras.indexOf(toque?.object);
      uv = toque?.uv;
    } else {                                   // teclado: el que está enfrente
      i = Math.round((estado.avance / CAMINO) * n) - 1;
    }
    // Con uno acercado (o ya frente al último), su QR entra a la app
    const enFrente = abierto || (estado.avance >= CAMINO && i === n - 1);
    if (uv && enFrente && sobreElQr(i, uv)) return alEntrar(terrarios[i].codigo);
    if (abierto) return cerrar();
    if (i < 0 || (estado.avance >= CAMINO && i !== n - 1)) return;
    // Se acerca en línea recta hacia donde ya se está mirando
    const mira = peceras[i].position.clone();
    const pos = camera.position.clone().sub(mira).setLength(distanciaVer).add(mira);
    destino = { pos, mira };
    abierto = true;
    gsap.to(inspeccion, { cuanto: 1, duration: 0.9, ease: "power2.inOut", overwrite: true, onUpdate: dibujar });
  }

  const alApoyar = (event) => { apoyado = { x: event.clientX, y: event.clientY }; };
  const alSoltar = (event) => {
    // Un arrastre (scroll) no es un toque
    if (!apoyado || Math.hypot(event.clientX - apoyado.x, event.clientY - apoyado.y) > 8) return;
    const r = canvas.getBoundingClientRect();
    abrir(new THREE.Vector2(
      ((event.clientX - r.left) / r.width) * 2 - 1,
      -((event.clientY - r.top) / r.height) * 2 + 1));
  };
  const alTeclear = (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); abrir(null); }
    if (event.key === "Escape") cerrar();
  };
  canvas.addEventListener("pointerdown", alApoyar);
  canvas.addEventListener("pointerup", alSoltar);
  canvas.addEventListener("keydown", alTeclear);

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
    distanciaVer = Math.max((PECERA * 0.62) / (tanV * forma), (PECERA * 0.6) / tanV);
    armarCamino(tanV, tanV * forma);
    renderer.setSize(ancho, alto, false);
    destino = null;
    inspeccion.cuanto = 0;
    abierto = false;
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
      onUpdate: () => cerrar(0.3),
    },
  });

  const observador = new ResizeObserver(() => {
    gsap.killTweensOf(inspeccion);
    medir();
  });
  observador.observe(escenario);

  // ---- Al salir: soltar todo ----
  return () => {
    animacion.scrollTrigger.kill();
    animacion.kill();
    gsap.killTweensOf(inspeccion);
    observador.disconnect();
    canvas.removeEventListener("pointerdown", alApoyar);
    canvas.removeEventListener("pointerup", alSoltar);
    canvas.removeEventListener("keydown", alTeclear);
    sala.soltar();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
