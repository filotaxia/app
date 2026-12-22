/* ============================================
   Video — Horizonte
   ============================================ */

// Unos 15 s verticales, en loop: las diez fotos de terrarios y los videos de las
// cuatro capas, todo cortado por el mismo arco. Cambia todo menos ese
// horizonte: materia → planta → señal → ondas. Para que no quede
// vacío arriba, muchas tomas llenan la pantalla (`lleno`) o tienen otra
// textura de cielo (`cielo`); el planeta solo sobre negro queda para la luna. Cada cuadro depende solo del segundo `t`, así se
// puede ver en vivo (video/index.html) o renderizar (node video/render.mjs).

import { createScene, W, H, APEX, R } from "./escena.js";
import { buildScore, seedFrom } from "../src/audio/score.js";
import { random } from "../src/utils/random.js";
import { renderAudio, TIP_STEP } from "./sonido.js";

// Las tomas que van y en qué orden, por su número (el de la lista TOMAS; se
// ven en video/tomas.html). La que no está acá, no va; la duración y el
// sonido se acomodan solos
export const ORDEN = [
  // materia y planta, intercaladas
  1, 11,    // grava y lava · rayada
  2, 13,    // piedra · aloe
  3, 16,    // luna · grande
  4, 14,    // lava y piedras · verde
  5, 17,    // las dos en negativo
  6, 18,    // curvas de nivel · contorno
  7, 15,    // sustrato que fluye · desde arriba
  8, 9,     // piedras y sustrato · brote
  // la señal y las ondas
  19, 20, 22, 23, 24, 25, 26,
];

export const FPS = 30;

const LIGHT = [0.905, 0.918, 0.95];   // el fondo de las fotos
const WHITE = "#fafafa";
const CX = W / 2;
const CY = APEX + R;                  // centro del planeta

// Suelos (macros): qué punto de la foto cae en lo más alto del arco
const GRAVA = { foto: 0, x: 0.62, y: 0.64, zoom: 2.7 };
const LAVA = { foto: 1, x: 0.15, y: 0.72, zoom: 3.7 };
const PIEDRA = { foto: 6, x: 0.17, y: 0.22, zoom: 2.0 };
const PIEDRA_2 = { foto: 1, x: 0.60, y: 0.63, zoom: 2.7 };
const VOLCANICA = { foto: 3, x: 0.17, y: 0.52, zoom: 3.4 };
const HOJAS = { foto: 3, x: 0.77, y: 0.42, zoom: 2.9, giro: 0.45, sombra: true };

// Plantas (se paran sobre el suelo)
const P_CEBRA = { foto: 4, x: 0.31, y: 0.74, zoom: 1.45 };
const P_ALOE = { foto: 8, x: 0.55, y: 0.70, zoom: 1.4 };
const P_CURVA = { foto: 7, x: 0.27, y: 0.74, zoom: 1.45 };
const P_VERDE = { foto: 5, x: 0.62, y: 0.72, zoom: 1.45 };
const P_GRANDE = { foto: 3, x: 0.68, y: 0.82, zoom: 1.15 };
const P_MUNDO = { foto: 9, x: 0.42, y: 0.52, zoom: 1.95 };
const P_ROSETA = { foto: 2, x: 0.60, y: 0.62, zoom: 1.6 };

// Los videos de las 4 capas (hojas de cuadros en video/capas/)
const CAPAS = {
  plantas: { url: "capas/plantas.jpg", cols: 8, count: 72, fps: 16.67, w: 400, h: 286 },
  sustrato: { url: "capas/sustrato.jpg", cols: 8, count: 72, fps: 14.29, w: 400, h: 400 },
  metal: { url: "capas/metal.jpg", cols: 8, count: 72, fps: 20, w: 400, h: 400 },
  piedras: { url: "capas/piedras.jpg", cols: 8, count: 29, fps: 10, w: 400, h: 266 },
};
const ROCAS = { capa: "piedras", x: 0.5, y: 0.02, zoom: 3.7 };

// Las puntas de las hojas de cada foto (x, y de 0 a 1), de izquierda a
// derecha: se marcan una por una y cada una suena según su altura
const TIPS = {
  2: [[0.4875, 0.369], [0.501, 0.217], [0.561, 0.113], [0.601, 0.090], [0.646, 0.247], [0.689, 0.353], [0.745, 0.466]],
  3: [[0.446, 0.25], [0.515, 0.128], [0.574, 0.072], [0.642, 0.035], [0.76, 0.205], [0.84, 0.36], [0.70, 0.62]],
  4: [[0.149, 0.461], [0.1565, 0.312], [0.179, 0.305], [0.2755, 0.083], [0.314, 0.148], [0.378, 0.379], [0.3965, 0.386], [0.492, 0.385]],
  5: [[0.455, 0.416], [0.485, 0.3125], [0.503, 0.152], [0.558, 0.196], [0.63, 0.086], [0.712, 0.16], [0.742, 0.26]],
  7: [[0.1975, 0.302], [0.271, 0.0955], [0.3155, 0.133], [0.358, 0.18], [0.4175, 0.177], [0.4325, 0.29], [0.462, 0.366]],
  8: [[0.405, 0.304], [0.4415, 0.21], [0.475, 0.079], [0.596, 0.136], [0.636, 0.096], [0.647, 0.246], [0.678, 0.277]],
  9: [[0.335, 0.227], [0.408, 0.232], [0.428, 0.255], [0.463, 0.30], [0.515, 0.446], [0.495, 0.66], [0.418, 0.74]],
};

// A pantalla completa
const T_PIEDRA = { foto: 6, x: 0.19, y: 0.50, zoom: 2.2 };
const T_HOJAS = { foto: 3, x: 0.775, y: 0.50, zoom: 2.2, sombra: true };
const T_CEBRA = { foto: 4, x: 0.305, y: 0.60, zoom: 4.3, sombra: true };
const T_ALOE = { foto: 8, x: 0.55, y: 0.50, zoom: 2.9, sombra: true };
const T_FLUJO = { capa: "sustrato", x: 0.55, y: 0.52, zoom: 5 };
const T_METAL = { capa: "metal", x: 0.45, y: 0.52, zoom: 5 };
const T_BROTE = { capa: "plantas", x: 0.51, y: 0.50, zoom: 5.4 };
const C_LAVA = { foto: 1, x: 0.15, y: 0.99, zoom: 3.7 };
const C_FLUJO = { capa: "sustrato", x: 0.5, y: 0.78, zoom: 3.3 };
const C_ROCAS = { capa: "piedras", x: 0.5, y: 0.98, zoom: 3.9 };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;

const canvas = document.querySelector("#video");
const ctx = canvas.getContext("2d");
const scene = await createScene(Array.from({ length: 10 }, (_, i) => `fotos/${i}.webp`), CAPAS);
await document.fonts.load('80px "PP Neue Montreal"');
const isotipo = new Image();
isotipo.src = "../src/assets/images/marca/isotipo.png";
await isotipo.decode();

// Una toma con WebGL. `move`: cuánto gira el suelo mientras dura
const photo = (options, move = 0.03) => (x, t) => {
  const zoom = 1 + 0.05 * x;
  const [from = 0, to = 1] = options.seg ?? [];     // qué tramo del video se ve
  const grow = (layer) => layer && { ...layer, zoom: layer.zoom * zoom, seg: from + (to - from) * x };
  ctx.drawImage(scene.draw({
    ...options,
    ground: grow(options.ground),
    plant: grow(options.plant),
    cielo: grow(options.cielo),
    luna: options.luna ? 0.34 + 0.5 * x : -9,
    spin: move * (x - 0.5),
    time: t,
  }), 0, 0);
};

// ============================================
// Las señales (dibujadas, sin foto)
// ============================================

const black = () => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); };

// La planta hecha de puntos: se sueltan del horizonte y suben
function buildDots(ground, plant) {
  const source = scene.draw({ ground, plant, look: "gris", gain: 1.5 });
  const flat = document.createElement("canvas");
  flat.width = W; flat.height = H;
  const c = flat.getContext("2d");
  c.drawImage(source, 0, 0);
  const { data } = c.getImageData(0, 0, W, H);
  const rand = random(7);
  const dots = [];
  for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) {
    const px = Math.floor(x + rand() * 7), py = Math.floor(y + rand() * 7);
    if (px >= W || py >= H) continue;
    const l = data[(py * W + px) * 4] / 255;
    if (l < 0.1 || rand() > 0.5 + l) continue;
    dots.push({ x: px, y: py, l, a: rand() * 6.28, v: rand(), late: rand() });
  }
  return dots;
}
const points = (ground, plant) => {
  let dots = null;
  return (x) => {
    dots ??= buildDots(ground, plant);
    black();
    ctx.fillStyle = WHITE;
    for (const d of dots) {
      // primero se sueltan los de arriba
      const go = clamp((x - 0.3 - 0.3 * clamp((d.y - 200) / 1400) - 0.12 * d.late) / 0.5) ** 2;
      const px = d.x + Math.cos(d.a + x * 3) * go * 170 * d.v;
      const py = d.y - go * (260 + 620 * d.v);
      const size = (2.2 + 4.6 * d.l) * (1 - 0.4 * go);
      ctx.globalAlpha = clamp(0.45 + 1.3 * d.l) * (1 - 0.6 * go);
      ctx.fillRect(px, py, size, size);
    }
    ctx.globalAlpha = 1;
  };
};

// Las cuatro ondas de las hojas, como surcos del planeta
const WAVES = {
  sine: (p) => Math.sin(p),
  triangle: (p) => (2 / Math.PI) * Math.asin(Math.sin(p)),
  square: (p) => Math.sign(Math.sin(p)),
  sawtooth: (p) => 2 * ((p / (2 * Math.PI)) - Math.floor(0.5 + p / (2 * Math.PI))),
};
// Cada onda llena la pantalla; una franja más fuerte baja por las líneas
const waves = (type) => (x, t) => {
  black();
  ctx.strokeStyle = WHITE;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  const order = Object.keys(WAVES).indexOf(type);
  for (let y = 40; y < H; y += 62) {
    const near = Math.exp(-(((y / H - (order + x) / 4) / 0.22) ** 2));
    ctx.globalAlpha = 0.35 + 0.65 * near;
    ctx.beginPath();
    for (let px = -10; px <= W + 10; px += 2) {
      const env = Math.exp(-(((px - CX) / 430) ** 2));
      const py = y - env * (10 + 34 * near) * WAVES[type](px * 0.052 + t * 9 + y * 0.012);
      px === -10 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

// La filotaxis: cada punto gira el ángulo áureo respecto del anterior. Al
// principio el ángulo está apenas corrido y las espirales se acomodan solas
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
function phyllotaxis(x, t) {
  black();
  ctx.fillStyle = WHITE;
  const off = 0.012 * (1 - ease(x / 0.8)) ** 2;
  const gap = 27;
  for (let n = 1; n < 1750; n++) {
    const r = gap * Math.sqrt(n) * (0.9 + 0.1 * x);
    const angle = n * (GOLDEN + off) + t * 0.12;
    const px = CX + Math.cos(angle) * r, py = H / 2 + Math.sin(angle) * r;
    if (py > H + 20 || py < -20 || px < -20 || px > W + 20) continue;
    const pulse = 0.5 + 0.5 * Math.sin(r * 0.014 - x * 16);   // un latido que sale del centro
    ctx.globalAlpha = 0.45 + 0.55 * pulse;
    ctx.beginPath();
    ctx.arc(px, py, (3 + r * 0.004) * (0.7 + 1.3 * pulse), 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Un disco de vinilo: surcos, dos brillos que giran y el isotipo al centro
function vinyl(x) {
  black();
  const cy = H / 2, outer = 930, label = 235;
  const light = ctx.createConicGradient(-1.2 + 0.7 * x, CX, cy);
  for (let half = 0; half < 2; half++) {
    for (const [at, a] of [[0, 0.16], [0.06, 0.2], [0.10, 0.95], [0.14, 0.24], [0.20, 0.16], [0.26, 0.5], [0.31, 0.16], [0.499, 0.16]])
      light.addColorStop(at + half / 2, `rgba(250, 250, 250, ${a})`);
  }
  ctx.strokeStyle = light;
  for (let i = 0, r = outer; r > label + 24; i++, r -= 7) {
    if (i % 24 > 21) continue;                                // el silencio entre temas
    ctx.lineWidth = i === 0 ? 6 : 1.6 + 1.9 * Math.abs(Math.sin(i * 12.9));
    ctx.beginPath();
    ctx.arc(CX, cy, r, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(CX, cy, label, 0, 7);
  ctx.fill();
  ctx.save();
  ctx.translate(CX, cy);
  ctx.rotate(-0.5 + 1.2 * x);
  const w = 230, h = (w * isotipo.height) / isotipo.width;
  ctx.drawImage(isotipo, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// La corona: el sonido crece como pasto sobre el horizonte
function crown(x, t) {
  black();
  const beat = (t * 4) % 1;                                   // cuatro golpes por segundo
  const hit = Math.floor(t * 4);
  const rand = random(hit + 3);
  const peaks = Array.from({ length: 6 }, () => ({ at: rand() * 1100 - 550, w: 50 + rand() * 120, h: 420 + rand() * 520 }));
  for (let s = -640; s <= 640; s += 16) {
    let h = 150 + 60 * Math.sin(s * 0.09 + t * 14);
    for (const p of peaks) h += p.h * Math.exp(-(((s - p.at) / p.w) ** 2)) * Math.exp(-beat * 1.5);
    h *= 0.55 + 0.45 * Math.abs(Math.sin(s * 7.31));
    const sin = Math.sin(s / R), cos = Math.cos(s / R);
    for (const [from, to, alpha] of [[8, 8 + h, 1], [-8, -8 - h * 0.9, 0.35]]) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(CX + sin * (R + from), CY - cos * (R + from));
      ctx.lineTo(CX + sin * (R + to), CY - cos * (R + to));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// Las marcas sobre las puntas: aparece una cada `step` segundos y una línea
// las une. `plant` es la planta tal como se dibujó (con su zoom)
function marks(plant, seconds, step, { color = WHITE, size = 64 } = {}) {
  const spots = TIPS[plant.foto].slice(0, Math.max(0, Math.floor(seconds / step + 1e-6) + 1)).map(([u, v]) => {
    return [CX + (u - plant.x) * 1673 * plant.zoom, APEX + (v - plant.y) * 940 * plant.zoom];
  });
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  spots.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.lineWidth = 4;
  spots.forEach(([px, py], i) => {
    const fresh = 1 - ease((seconds - i * step) / 0.22);      // entra grande y se ajusta
    const half = (size / 2) * (1 + 0.9 * fresh), cross = size * 0.17;
    ctx.globalAlpha = 0.5 * fresh;
    ctx.fillRect(px - half, py - half, half * 2, half * 2);
    ctx.globalAlpha = 1;
    ctx.strokeRect(px - half, py - half, half * 2, half * 2);
    ctx.beginPath();
    ctx.moveTo(px - cross, py); ctx.lineTo(px + cross, py);
    ctx.moveTo(px, py - cross); ctx.lineTo(px, py + cross);
    ctx.stroke();
  });
}
// Una toma de planta con sus marcas; en fondo claro, en negro
const tracked = (length, name, options) => {
  const draw = photo(options);
  const dark = options.sky === LIGHT;
  return [length, name, (x, t) => {
    draw(x, t);
    const plant = { ...options.plant, zoom: options.plant.zoom * (1 + 0.05 * x) };
    marks(plant, x * length, TIP_STEP, { color: dark ? "#141413" : WHITE });
  }, "puntas", TIPS[options.plant.foto]];
};

// Ráfaga: todo lo anterior, de a un octavo de segundo
const BURST = [
  photo({ ground: T_PIEDRA, lleno: true }), photo({ ground: T_HOJAS, lleno: true }),
  photo({ ground: GRAVA, cielo: C_LAVA }), photo({ ground: T_CEBRA, lleno: true }),
  photo({ ground: T_FLUJO, lleno: true, seg: [4, 4.2], gain: 1.4 }), photo({ ground: T_METAL, lleno: true, seg: [2, 2.1] }),
  photo({ ground: T_BROTE, lleno: true, seg: [3.1, 3.2] }), photo({ ground: T_ALOE, lleno: true }),
];
const burst = (x, t) => BURST[Math.min(7, Math.floor(x * 8))]((x * 8) % 1, t);

// La partitura del TR01 como un dial: pasa por debajo de un cabezal fijo
const { notes } = buildScore({ seed: seedFrom("01"), duration: 251 });
const pitches = notes.map((n) => Math.log2(n.freq));
const low = Math.min(...pitches), high = Math.max(...pitches);
function dial(x) {
  black();
  ctx.save();
  ctx.translate(0, -560);                // el arco sube: las notas llenan la pantalla
  const now = 60 + 17 * x;               // segundo de la pieza bajo el cabezal
  const PER = 0.034;                     // radianes por segundo de música
  const at = (time, r) => [CX + Math.sin((time - now) * PER) * r, CY - Math.cos((time - now) * PER) * r];
  const arc = (from, to, r) => {
    const per = (PER * R) / r;           // el mismo ancho por segundo en todas las filas
    ctx.beginPath();
    ctx.arc(CX, CY, r, (from - now) * per - Math.PI / 2, (to - now) * per - Math.PI / 2);
    ctx.stroke();
  };
  ctx.strokeStyle = ctx.fillStyle = WHITE;
  ctx.lineWidth = 5;
  arc(now - 20, now + 20, R);
  ctx.textAlign = "center";
  ctx.font = '58px "PP Neue Montreal"';
  for (let s = Math.floor(now) - 14; s < now + 14; s++) {
    const big = s % 5 === 0;
    ctx.lineWidth = big ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(...at(s, R));
    ctx.lineTo(...at(s, R - (big ? 50 : 26)));
    ctx.stroke();
    if (!big) continue;
    const [px, py] = at(s, R - 116);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((s - now) * PER);
    ctx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, 0, 0);
    ctx.restore();
  }
  ctx.lineCap = "butt";
  notes.forEach((note, i) => {
    if (note.time + note.length < now - 16 || note.time > now + 16) return;
    const on = now >= note.time && now < note.time + note.length;
    const r = R - 1130 + ((pitches[i] - low) / (high - low)) * 910;
    ctx.lineWidth = on ? 34 : 24;
    ctx.globalAlpha = on ? 1 : 0.4;
    arc(note.time, note.time + note.length * 0.8, r);
  });
  ctx.globalAlpha = 1;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CX, APEX - 96);
  ctx.lineTo(CX, H + 560);
  ctx.stroke();
  ctx.restore();
}

// ============================================
// El final: la pantalla LCD, el texto y la marca
// ============================================

// ============================================
// El montaje
// ============================================


const NEG = { look: "negativo" };

// Las tomas, numeradas desde 1: [cuánto dura, nombre, qué se ve, con qué suena].
// El principio y el final son fijos, porque arman el loop
export const TOMAS = [
  // Materia
  [0.5, "Grava y lava", photo({ ground: GRAVA, cielo: C_LAVA }), "grava"],
  [0.75, "Piedra", photo({ ground: T_PIEDRA, lleno: true }), "piedra"],
  [0.5, "Luna", photo({ ground: VOLCANICA, luna: true }), "luna"],
  [0.5, "Lava y piedras", photo({ ground: LAVA, cielo: C_ROCAS, seg: [0.2, 1.1] }), "grava"],
  [0.5, "Piedra en negativo", photo({ ground: T_PIEDRA, lleno: true, ...NEG, gain: 1.5 }), "piedra"],
  [0.5, "Curvas de nivel", photo({ ground: T_PIEDRA, lleno: true, look: "curvas", gain: 1.2 }), "senal"],
  [1.0, "Sustrato que fluye", photo({ ground: T_FLUJO, lleno: true, seg: [0, 4.9], gain: 1.5 }, 0.02), "agua"],
  [0.75, "Piedras y sustrato", photo({ ground: ROCAS, cielo: C_FLUJO, seg: [0.4, 2.8], gain: 1.2 }), "piedra"],
  // Planta
  [1.25, "Brote que crece", photo({ ground: T_BROTE, lleno: true, seg: [0, 3.35] }, 0.01), "crece"],
  [0.5, "Hojas en macro", photo({ ground: T_HOJAS, lleno: true }), "hoja"],
  tracked(0.75, "Puntas: rayada", { ground: LAVA, plant: P_CEBRA }),
  [0.5, "Rayas en macro", photo({ ground: T_CEBRA, lleno: true }), "hoja"],
  tracked(0.75, "Puntas: aloe", { ground: PIEDRA_2, plant: P_ALOE, sky: LIGHT }),
  tracked(0.75, "Puntas: verde", { ground: GRAVA, plant: P_VERDE, sky: LIGHT }),
  tracked(0.75, "Puntas: desde arriba", { ground: GRAVA, plant: P_MUNDO }),
  tracked(1.25, "Puntas: grande", { ground: HOJAS, plant: P_GRANDE }),
  // Señal
  tracked(0.75, "Puntas: negativo", { ground: PIEDRA_2, plant: P_ROSETA, ...NEG, gain: 1.2 }),
  tracked(0.75, "Puntas: contorno", { ground: HOJAS, plant: P_CURVA, look: "contorno", gain: 1.5 }),
  [0.75, "Agujas de metal", photo({ ground: T_METAL, lleno: true, seg: [0, 3.4] }, 0.02), "metal"],
  [0.5, "Planta en trama", photo({ ground: PIEDRA_2, plant: P_ALOE, look: "trama", cell: 17, gain: 1.25 }), "senal"],
  [1.25, "Espiral de filotaxis", phyllotaxis, "filotaxis"],
  [1, "Planta en puntos", points(HOJAS, P_GRANDE), "subida"],
  // Música
  [0.25, "Onda senoidal", waves("sine"), "sine"],
  [0.25, "Onda triangular", waves("triangle"), "triangle"],
  [0.25, "Onda cuadrada", waves("square"), "square"],
  [0.25, "Onda diente de sierra", waves("sawtooth"), "sawtooth"],
  [0.75, "Vinilo", vinyl, "vinilo"],
  [1, "Barras de sonido", crown, "corona"],
  [1.25, "Partitura", dial, "partitura"],
  [1, "Ráfaga", burst, "rafaga"],
];

// ============================================
// Un video por terrario (el fondo del reproductor)
// ============================================

// Diez segundos en loop y sin sonido (suena la pieza). Se intercalan las
// imágenes de ese terrario —entero, su malla, sus plantas y piedras— con las
// del video de arriba: las capas que se mueven, la señal y sus ondas.

// El terrario entero: la foto de producto (cuadrada) centrada un poco arriba,
// donde no la tapan los controles; su fondo liso se estira hasta los bordes
const SIDE = 1000, LEFT = (W - SIDE) / 2, TOP = 330;
async function wholePhoto(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const page = document.createElement("canvas");
  page.width = W; page.height = H;
  const c = page.getContext("2d");
  c.imageSmoothingQuality = "high";
  // Cada borde se reduce a ocho colores promedio antes de estirarlo: así
  // queda un degradado liso, sin rayas
  const n = image.naturalWidth, edge = 6;
  const copy = document.createElement("canvas");
  copy.width = copy.height = n;
  const source = copy.getContext("2d");
  source.drawImage(image, 0, 0, n, n);
  const stretch = (sx, sy, sw, sh, x, y, w, h) => {
    const small = document.createElement("canvas");
    small.width = sw > edge ? 8 : 1;
    small.height = sh > edge ? 8 : 1;
    const s = small.getContext("2d");
    const bw = sw / small.width, bh = sh / small.height;
    for (let j = 0; j < small.height; j++) for (let i = 0; i < small.width; i++) {
      const { data } = source.getImageData(sx + i * bw, sy + j * bh, bw, bh);
      const sum = [0, 0, 0];
      for (let k = 0; k < data.length; k += 4) for (let m = 0; m < 3; m++) sum[m] += data[k + m];
      s.fillStyle = `rgb(${sum.map((v) => v / (data.length / 4)).join(" ")})`;
      s.fillRect(i, j, 1, 1);
    }
    c.drawImage(small, x, y, w, h);
  };
  const right = LEFT + SIDE, bottom = TOP + SIDE;
  stretch(0, 0, n, edge, 0, 0, W, TOP + 1);
  stretch(0, n - edge, n, edge, 0, bottom - 1, W, H - bottom + 1);
  stretch(0, 0, edge, n, 0, TOP, LEFT + 1, SIDE);
  stretch(n - edge, 0, edge, n, right - 1, TOP, W - right + 1, SIDE);
  c.drawImage(image, LEFT, TOP, SIDE, SIDE);
  return page;
}
// La malla en blanco sobre negro: la diferencia entre la foto y ella misma
// desenfocada deja solo las líneas, sin el fondo ni la sombra
function wire(page) {
  const lines = document.createElement("canvas");
  lines.width = W; lines.height = H;
  const c = lines.getContext("2d");
  c.filter = "blur(14px)";
  c.drawImage(page, 0, 0);
  c.filter = "none";
  c.globalCompositeOperation = "difference";
  c.drawImage(page, 0, 0);
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const o = out.getContext("2d");
  o.filter = "grayscale(1) brightness(5) contrast(1.4)";
  o.drawImage(lines, 60, 60, W - 120, H - 120, 60, 60, W - 120, H - 120);   // sin el borde, que el desenfoque ensucia
  return out;
}
// Pasa por las fotos de `names` en partes iguales, acercándose apenas
const whole = (pages, names) => (x) => {
  const page = pages[names[Math.min(names.length - 1, Math.floor(x * names.length))]];
  const zoom = 1 + 0.05 * x;
  ctx.save();
  ctx.translate(CX, TOP + SIDE / 2);
  ctx.scale(zoom, zoom);
  ctx.drawImage(page, -CX, -(TOP + SIDE / 2));
  ctx.restore();
};

// Las tomas del onboarding que no dependen de una foto
const FLUJO = (length) => [length, "Sustrato que fluye", photo({ ground: T_FLUJO, lleno: true, seg: [0, 4.9], gain: 1.5 }, 0.02)];
const PIEDRAS = (length) => [length, "Piedras y sustrato", photo({ ground: ROCAS, cielo: C_FLUJO, seg: [0.4, 2.8], gain: 1.2 })];
const BROTE = (length) => [length, "Brote que crece", photo({ ground: T_BROTE, lleno: true, seg: [0, 3.35] }, 0.01)];
const METAL = (length) => [length, "Agujas de metal", photo({ ground: T_METAL, lleno: true, seg: [0, 3.4] }, 0.02)];
const onda = (type) => [0.25, "Onda", waves(type)];
const suelo = (length, options) => [length, "Suelo", photo(options)];
const NIVEL = { look: "curvas", gain: 1.2 };
const CONTORNO = { look: "contorno", gain: 1.5 };
const TRAMA = { look: "trama", cell: 17, gain: 1.25 };

const ROCA_1 = { foto: 2, x: 0.18, y: 0.80, zoom: 2.7 };          // la piedra grande del TR01
const T_ROCA_2 = { foto: 1, x: 0.61, y: 0.84, zoom: 4.6 };        // la del TR02
const T_GRAVA = { foto: 0, x: 0.55, y: 0.86, zoom: 4.6 };         // la grava del TR03

// Cada terrario, con sus fotos (video/fotos), y las ondas de sus hojas.
// w: el terrario entero — "foto", "planta" y "piedra" (esa parte en malla), "malla",
// "lineas" (la malla en blanco sobre negro)
const TERRARIOS = {
  "01": (w) => [
    [0.75, "Entero", w(["foto"])],
    FLUJO(0.75),
    suelo(0.5, { ground: T_PIEDRA, lleno: true }),
    tracked(1, "Puntas", { ground: ROCA_1, plant: P_ROSETA }),
    BROTE(0.75),
    [1, "A malla", w(["foto", "planta", "piedra", "malla"])],
    PIEDRAS(0.75),
    suelo(0.5, { ground: T_PIEDRA, lleno: true, ...NIVEL }),
    tracked(0.75, "Puntas", { ground: PIEDRA, plant: P_ROSETA, ...NEG, gain: 1.2 }),
    METAL(0.75),
    suelo(0.5, { ground: PIEDRA, plant: P_ROSETA, ...TRAMA }),
    [0.5, "Malla", w(["lineas"])],
    [1, "Puntos", points(PIEDRA, P_ROSETA)],
    onda("triangle"), onda("sine"),
  ],
  "02": (w) => [
    [0.75, "Entero", w(["foto"])],
    BROTE(0.75),
    tracked(0.75, "Puntas", { ground: PIEDRA_2, plant: P_ALOE, sky: LIGHT }),
    PIEDRAS(0.75),
    suelo(0.5, { ground: T_ROCA_2, lleno: true }),
    tracked(1, "Puntas", { ground: LAVA, plant: P_VERDE }),
    FLUJO(0.75),
    [1, "A malla", w(["foto", "piedra", "planta", "malla"])],
    METAL(0.75),
    suelo(0.5, { ground: PIEDRA_2, plant: P_ALOE, ...TRAMA }),
    [0.5, "Malla", w(["lineas"])],
    tracked(0.5, "Puntas", { ground: LAVA, plant: P_VERDE, ...CONTORNO }),
    [1, "Puntos", points(PIEDRA_2, P_ALOE)],
    onda("sine"), onda("triangle"),
  ],
  "03": (w) => [
    [0.75, "Entero", w(["foto"])],
    METAL(0.75),
    suelo(0.5, { ground: T_GRAVA, lleno: true }),
    tracked(1, "Puntas", { ground: GRAVA, plant: P_CEBRA }),
    FLUJO(0.75),
    [1, "A malla", w(["foto", "planta", "piedra", "malla"])],
    BROTE(0.75),
    tracked(0.75, "Puntas", { ground: GRAVA, plant: P_CEBRA, ...NEG, gain: 1.2 }),
    PIEDRAS(0.75),
    suelo(0.5, { ground: T_GRAVA, lleno: true, ...NIVEL }),
    [0.5, "Malla", w(["lineas"])],
    suelo(0.5, { ground: GRAVA, plant: P_CEBRA, ...CONTORNO }),
    [1, "Puntos", points(GRAVA, P_CEBRA)],
    onda("sawtooth"), onda("square"),
  ],
  "04": (w) => [
    [0.75, "Entero", w(["foto"])],
    PIEDRAS(0.75),
    tracked(1, "Puntas", { ground: HOJAS, plant: P_GRANDE }),
    FLUJO(0.75),
    suelo(0.5, { ground: VOLCANICA, luna: true }),
    tracked(0.75, "Puntas", { ground: VOLCANICA, plant: P_MUNDO }),
    METAL(0.75),
    [1, "A malla", w(["foto", "piedra", "planta", "malla"])],
    BROTE(0.75),
    tracked(0.75, "Puntas", { ground: HOJAS, plant: P_CURVA, ...CONTORNO }),
    [0.5, "Malla", w(["lineas"])],
    suelo(0.25, { ground: T_HOJAS, lleno: true }),
    [1, "Puntos", points(HOJAS, P_GRANDE)],
    onda("triangle"), onda("sawtooth"),
  ],
};
async function terrarioShots(id) {
  const folder = `../src/assets/images/terrarios/finales/TR${id}/tr${id}`;
  const files = { foto: ".jpg", planta: "-2.webp", piedra: "-3.webp", malla: "-4.webp" };
  const pages = {};
  for (const [name, end] of Object.entries(files)) pages[name] = await wholePhoto(folder + end);
  pages.lineas = wire(pages.malla);
  return TERRARIOS[id]((names) => whole(pages, names));
}

// Arma la película con las tomas de `orden` (números de TOMAS, o las tomas mismas)
export function makeFilm(orden = ORDEN) {
  // [empieza, qué se ve, sonido, puntas]
  const cuts = [];
  let duration = 0;
  orden.forEach((toma) => {
    const [length, , draw, sound, tips] = Array.isArray(toma) ? toma : TOMAS[toma - 1];
    cuts.push([duration, draw, sound, tips]);
    duration += length;
  });

  function drawFrame(t) {
    const index = cuts.findLastIndex(([start]) => t >= start - 1e-6);
    const [start, draw] = cuts[index];
    const end = cuts[index + 1]?.[0] ?? duration;
    draw((t - start) / (end - start), t);
  }

  return { drawFrame, canvas, DURATION: duration, FPS, audio: () => renderAudio(cuts, duration) };
}
// En vivo: se repite sola; un clic la pausa. Con ?t=3.2 queda en ese segundo;
// con ?terrario=01, el video de ese terrario
const params = new URLSearchParams(location.search);
window.film = makeFilm(params.has("terrario") ? await terrarioShots(params.get("terrario")) : ORDEN);
if (params.has("t")) window.film.drawFrame(Number(params.get("t")));
else if (!params.has("render") && !document.querySelector("#tomas")) {
  let from = performance.now(), paused = 0;
  canvas.addEventListener("click", () => {
    if (paused) { from += performance.now() - paused; paused = 0; } else paused = performance.now();
  });
  (function tick() {
    if (!paused) window.film.drawFrame(((performance.now() - from) / 1000) % window.film.DURATION);
    requestAnimationFrame(tick);
  })();
}
window.ready = true;
