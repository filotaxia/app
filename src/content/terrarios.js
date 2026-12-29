/* ============================================
   Content — Terrarios
   ============================================ */

// Catálogo de terrarios. Ya no está escrito acá: vive en Supabase (tabla
// `terrarios`) y lo carga store/catalog.js al arrancar la app (main.js),
// antes de pintar la primera pantalla. Este archivo lo guarda y lo sirve a
// las vistas igual que siempre: TERRARIOS, getTerrario(id), codeOf(terrario).
//
// Cada terrario tiene un QR pegado en la base con el link
// https://app.filotaxia.com/t/<qr_code> (ver utils/qr.js). Su nombre es su
// código: "TR01" (codeOf(), abajo); no tienen otro nombre. `recorded` es el
// día en que la planta empezó a sonar ("YYYY-MM-DD") y `duration` el largo
// de la pieza en segundos.
//
// `care`: sus cuidados (ver utils/care.js) — cada cuántos días regar y
// ventilar (null = ecosistema abierto, no se ventila), rangos ideales de
// humedad y temperatura, tipo y horas de luz.
//
// Otros campos (la forma la arma utils/catalog.js a partir de la fila):
//   qr_code  el código del QR impreso: "k7f2q9" (no cambia nunca)
//   status   "publicado" o "retirado" (los borradores no llegan a la app)
//   model    código del modelo ("TR01")
//   photo    foto del terrario (src/assets/… o Supabase Storage; si no hay, se dibuja el brote)
//   model_photo  foto alternativa (render/wireframe del modelo 3D) para la portada de la ficha;
//                si está, reemplaza a `photo` ahí solamente (views/terrario/terrario.js)
//   specs    { ecosistema, recipiente, medidas }
//   plants   nombres de las plantas (los de content/plantas.js, que suma foto, hoja y onda)
//   waves    formas de onda de su pieza ("triangle", "sine"...); por defecto, seno
//   video    video del terrario para el fondo del reproductor ("Cambiar a video"),
//            si se subió uno en el panel; si no, videoOf() da el de la app
//   midi     las dos secuencias MIDI grabadas con los Biodata: { plantas, sustrato }
//            plantas = Biodata 02 (suculentas); sustrato = Biodata 01 (sustrato,
//            gravas, piedra pómez y ambient). Se ven en la Partitura del reproductor
//            (audio/lanes.js); si falta uno, esa secuencia se simula

import { storyWithAges } from "../utils/story.js";
import { todayKey } from "../utils/dates.js";

// El array es siempre el mismo (las vistas lo importan una vez);
// setCatalog() le cambia el contenido.
export const TERRARIOS = [];

export function setCatalog(terrarios) {
  const sorted = [...terrarios].sort((a, b) => a.id.localeCompare(b.id));
  TERRARIOS.splice(0, TERRARIOS.length, ...sorted);
}

export function terrarioIds() {
  return TERRARIOS.map((terrario) => terrario.id);
}

export function getTerrario(id) {
  return TERRARIOS.find((terrario) => terrario.id === id) ?? null;
}

export function getTerrarioByQr(code) {
  return TERRARIOS.find((terrario) => terrario.qr_code === code) ?? null;
}

// El código corto del terrario, como en filotaxia.com: "TR01"
export function codeOf(terrario) {
  return terrario.model ?? `TR${terrario.id}`;
}

// Los videos hechos para la app, uno por terrario: 10 s en loop, verticales y
// sin sonido (se generan con node video/render.mjs --terrario 01)
const VIDEOS = {
  "01": "src/assets/videos/terrarios/tr01.mp4",
  "02": "src/assets/videos/terrarios/tr02.mp4",
  "03": "src/assets/videos/terrarios/tr03.mp4",
  "04": "src/assets/videos/terrarios/tr04.mp4",
};

// Los terrarios con imagen propia en la bienvenida del onboarding: el vaso
// real con sus plantas y piedras en malla, una por tema
// (src/assets/images/bienvenida/tr01-claro.webp y tr01-oscuro.webp)
const WELCOME_ART = ["01", "02", "03", "04"];
const WELCOME_FALLBACK = "04";   // uno nuevo sin la suya, o ninguno escaneado

// → { id, claro, oscuro }
export function welcomeArtOf(terrario) {
  const id = WELCOME_ART.includes(terrario?.id) ? terrario.id : WELCOME_FALLBACK;
  const path = (tema) => `src/assets/images/bienvenida/tr${id}-${tema}.webp`;
  return { id, claro: path("claro"), oscuro: path("oscuro") };
}

// La foto con el QR del terrario puesto en la pecera, para la Instalación:
// su foto de producto llevada al estilo de la de Conectar (con Higgsfield) y
// encima el mismo QR que se imprime desde el panel, sin generar por IA
// (null si no la tiene: uno nuevo se ve sin QR)
const QR_PHOTOS = ["01", "02", "03", "04"];

export function qrPhotoOf(terrario) {
  return QR_PHOTOS.includes(terrario.id) ? `src/assets/images/instalacion/tr${terrario.id}-qr.jpg` : null;
}

// Ese mismo QR solo (el SVG que baja el panel), para mostrarlo grande al
// acercarse a un terrario en la Instalación
export function qrImageOf(terrario) {
  return QR_PHOTOS.includes(terrario.id) ? `src/assets/images/instalacion/tr${terrario.id}-qr.svg` : null;
}

// El video del terrario: el subido en el panel o el de la app (null si no hay)
export function videoOf(terrario) {
  return terrario.video ?? VIDEOS[terrario.id] ?? null;
}

// La historia como se muestra: con sus días contados a hoy (utils/story.js)
export const storyOf = (terrario) => storyWithAges(terrario.story, terrario.specs?.creado, terrario.recorded, todayKey());
