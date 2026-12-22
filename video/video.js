/* ============================================
   Video — Horizonte
   ============================================ */

// Unos 28 s verticales, en loop: las diez fotos de terrarios y los videos de las
// cuatro capas, todo cortado por el mismo arco. Cambia todo menos ese
// horizonte: materia → planta → señal → música → la marca. Para que no quede
// vacío arriba, muchas tomas llenan la pantalla (`lleno`) o tienen otra
// textura de cielo (`cielo`); el planeta solo sobre negro queda para la luna. Cada cuadro depende solo del segundo `t`, así se
// puede ver en vivo (video/index.html) o renderizar (node video/render.mjs).

import { createScene, W, H, APEX, R } from "./escena.js";
import { buildScore, seedFrom } from "../src/audio/score.js";
import { random } from "../src/utils/random.js";
import { renderAudio, TIP_STEP, TIP_STEP_END } from "./sonido.js";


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
const inOut = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));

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
let dots = null;
function buildDots() {
  const source = scene.draw({ ground: HOJAS, plant: P_GRANDE, look: "gris", gain: 1.5 });
  const flat = document.createElement("canvas");
  flat.width = W; flat.height = H;
  const c = flat.getContext("2d");
  c.drawImage(source, 0, 0);
  const { data } = c.getImageData(0, 0, W, H);
  const rand = random(7);
  dots = [];
  for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) {
    const px = Math.floor(x + rand() * 7), py = Math.floor(y + rand() * 7);
    if (px >= W || py >= H) continue;
    const l = data[(py * W + px) * 4] / 255;
    if (l < 0.1 || rand() > 0.5 + l) continue;
    dots.push({ x: px, y: py, l, a: rand() * 6.28, v: rand(), late: rand() });
  }
}
function points(x) {
  if (!dots) buildDots();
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
}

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

const LOOP_IN = 1;                       // el principio es la cola del final
const END_LENGTH = 5.5;                  // cuánto dura el final
// Cada barrido de la lectura trae otro terrario; el último es el primero
const WORLDS = [
  { ground: GRAVA, plant: { ...P_CURVA, zoom: 0.8, x: 0.42 } },
  { ground: VOLCANICA, plant: { ...P_GRANDE, zoom: 0.7, x: 0.50, y: 0.80 } },
  { ground: LAVA, plant: { ...P_CEBRA, zoom: 0.8, x: 0.40 } },
];
export const SCANS = [1.0, 2.35, 3.7];   // segundos, desde que empieza el final
const SCAN_TIME = 0.8;

// `s`: segundos desde que empieza la toma final (sigue después del loop)
function lcd(s, t) {
  const total = END_LENGTH + LOOP_IN;
  const cell = Math.max(9, Math.round(30 - 21 * ease(s / 0.8)));   // los píxeles se afinan
  const zoom = 1 + 0.02 * s;
  const passed = SCANS.filter((at) => s >= at).length;
  const x = passed ? (s - SCANS[passed - 1]) / SCAN_TIME : 9;
  const line = 380 + 1700 * x;                                     // por dónde va la lectura
  const world = (index) => {
    const { ground, plant } = WORLDS[index % WORLDS.length];
    return scene.draw({
      ground: { ...ground, zoom: ground.zoom * zoom },
      plant: { ...plant, zoom: plant.zoom * zoom },
      look: "lcd", cell, gain: [1.15, 1.6, 1.3][index % 3],
      spin: 0.016 * (s - total / 2),
      scan: x < 1 ? line - APEX : -9999,
      time: t,
    });
  };
  ctx.drawImage(world(passed), 0, 0);
  // cada terrario que llega queda marcado, al ritmo de su melodía
  const { plant } = WORLDS[passed % WORLDS.length];
  const since = s - (passed ? SCANS[passed - 1] : 0.2) - 0.1;
  marks({ ...plant, zoom: plant.zoom * zoom }, since, TIP_STEP_END, { size: 40 });
  if (x < 1) {
    ctx.globalAlpha = 1;
    ctx.drawImage(world(passed - 1), 0, line, W, H - line, 0, line, W, H - line);
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, line - 2, W, 4);
  }
}

function words(s) {
  ctx.fillStyle = WHITE;
  ctx.textAlign = "left";
  ctx.font = '104px "PP Neue Montreal"';
  ctx.letterSpacing = "-1.5px";
  const first = "Cada terrario", second = "suena distinto.";
  if (s < 3.1) {
    // entra letra por letra, como una lectura
    const n = Math.floor(clamp((s - 0.15) / 0.7) * (first.length + second.length));
    ctx.fillText(first.slice(0, n), 120, 300);
    ctx.fillText(second.slice(0, Math.max(0, n - first.length)), 262, 408);
  } else {
    // la marca: isotipo + nombre; el nombre se borra antes del loop
    const gone = clamp((s - 4.85) / 0.35);
    const name = "Filotaxia".slice(0, Math.ceil(9 * (1 - gone)));
    const full = ctx.measureText("Filotaxia").width;
    const w = 128, h = (w * isotipo.height) / isotipo.width;
    const shown = full * (1 - inOut(gone)) + (gone < 1 ? 26 * (1 - gone) : 0);
    const x = CX - (w + shown) / 2;
    ctx.globalAlpha = 1 - clamp((s - 5.3) / 0.12);
    ctx.save();
    ctx.filter = "invert(1)";
    ctx.drawImage(isotipo, x, 377 - h / 2 - 30, w, h);
    ctx.restore();
    if (name && gone < 1) ctx.fillText(name, x + w + 26, 377);
    ctx.globalAlpha = 1;
  }
  ctx.letterSpacing = "0px";
}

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
  [1, "Planta en puntos", points, "subida"],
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
// Arma la película con las tomas de `orden`
export function makeFilm(orden = ORDEN) {
  // [empieza, qué se ve, sonido, puntas]
  const cuts = [[0, null, "grave"]];
  let clock = LOOP_IN;
  orden.forEach((number) => {
    const [length, , draw, sound, tips] = TOMAS[number - 1];
    cuts.push([clock, draw, sound, tips]);
    clock += length;
  });
  const endAt = clock;
  const duration = endAt + END_LENGTH;
  cuts.push([endAt, null, "final"]);

  function drawFrame(t) {
    const index = cuts.findLastIndex(([start]) => t >= start - 1e-6);
    const [start, draw] = cuts[index];
    if (draw) draw((t - start) / (cuts[index + 1][0] - start), t);
    else if (index === 0) lcd(END_LENGTH + t, t + duration);
    else { lcd(t - endAt, t); words(t - endAt); }
  }

  const melodies = SCANS.map((at, i) => [at, TIPS[WORLDS[(i + 1) % WORLDS.length].plant.foto]]);
  return { drawFrame, canvas, DURATION: duration, FPS, audio: () => renderAudio(cuts, duration, melodies) };
}
window.film = makeFilm();

// En vivo: se repite sola; un clic la pausa. Con ?t=3.2 queda en ese segundo
const params = new URLSearchParams(location.search);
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
