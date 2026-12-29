/* ============================================
   Components — Voxel QR
   ============================================ */

// Un árbol de cubitos parado sobre una baldosa isométrica que es un QR de
// verdad. La cámara baja girando hasta mirarlo desde arriba, y la copa y la
// baldosa se leen como un solo código plano.
//
// Es el "Voxel QR" de Louis Studios (21st.dev/@louisstudios/components/voxel-qr)
// pasado de React a JS plano, sin el campo de texto ni la demo. Visto desde
// arriba es el mismo QR que se imprime desde el panel: negro y blanco puros,
// con el isotipo en el centro (utils/qr.js).
//
//   const voxel = await voxelQr(canvas, link);   // el logo se suma al lado del canvas
//   voxel.destroy();
//
// Tocar el canvas (o Enter) cambia entre árbol y código; arrastrar lo gira.

import { logoLayout, clearHole } from "../../utils/qr.js";

const LIBRARY = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm";
const LOGO_URL = new URL("../../assets/images/marca/isotipo.png", import.meta.url).href;
const MARGEN = 4;        // baldosas claras alrededor del código (sin ellas no se lee)

// Los tonos del árbol. La baldosa es negro y blanco puros, como el impreso
const PALETA = {
  deep: [20, 20, 19], mid: [52, 52, 50], light: [96, 96, 93],   // copa
  bark: [74, 74, 71],                                           // tronco
};
const NEGRO = [0, 0, 0];
const BLANCO = [255, 255, 255];

// ---- Colores ----
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const entre01 = (v) => Math.min(1, Math.max(0, v));
// Las caras de costado: más oscuras, conservando los brillos
const costado = (c) => c.map((v) => v * (0.45 + 0.39 * entre01((v - 90) / 146) ** 2));
// Azar repetible: el mismo link da siempre el mismo árbol
function azar(a, b, c) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ---- Los cubitos ----
// por cubo: posición 3, color de arriba 3, de costado 3, cuándo brota y de
// qué color queda al aplanarse (0 negro, 1 blanco)
const DATOS = 11;

// Una baldosa por módulo, el tronco al centro y una columna de copa sobre
// cada módulo oscuro. `impresos` son los módulos con el hueco del logo: es lo
// que se ve plano. La copa sale de todos (`modulos`), para que el árbol no
// quede agujereado
function armarCubos(modulos, impresos) {
  const codigo = modulos.length;
  const n = codigo + MARGEN * 2;
  const c = (n - 1) / 2;
  const radio = 0.47 * codigo;                          // hasta dónde llega la copa
  const alto = Math.max(1, (codigo / 29) ** 0.6);       // códigos grandes: copa más alta
  const medio = 15 * alto, arriba = 8.6 * alto, abajo = 4.5;
  const salida = [];
  let plano = 1;                                        // el de la columna actual
  const cubo = (x, y, z, top, lado) => {
    const nace = y >= 0 ? y * 0.012 : -1e4;             // la copa brota de abajo arriba
    salida.push(x - c, y + 0.5, z - c,
      ...top.map((v) => v / 255), ...lado.map((v) => v / 255), nace, plano);
  };

  // El tronco: dos columnas de ancho, con muescas
  const centro = Math.round(c);
  const tronco = new Map(
    [[-1, -2, 9], [0, -2, 9], [0, -1, 10], [0, 0, 10], [-1, 0, 9], [-1, 1, 9], [0, 1, 9]]
      .map(([dx, dz, h]) => [`${centro + dx},${centro + dz}`, h]));

  for (let fila = 0; fila < n; fila++) {
    for (let col = 0; col < n; col++) {
      const oscuro = Boolean(modulos[fila - MARGEN]?.[col - MARGEN]);
      const impreso = Boolean(impresos[fila - MARGEN]?.[col - MARGEN]);
      const r = Math.hypot(col - c, fila - c) + (azar(col, fila, 3) - 0.5) * 0.9;
      const bajoCopa = r <= radio;

      // La baldosa: arriba lleva el color del módulo
      plano = impreso ? 0 : 1;
      const top = impreso ? NEGRO : BLANCO;
      cubo(col, -1, fila, top, costado(top));

      const troncoAlto = tronco.get(`${col},${fila}`);
      if (troncoAlto) {
        for (let z = 0; z < troncoAlto; z++) {
          const tono = mix(PALETA.bark, NEGRO, azar(col, fila, 40 + z) * 0.3 - 0.1);
          cubo(col, z, fila, tono, costado(tono));
        }
      }

      // La copa: domo redondeado arriba y base más cuadrada
      if (oscuro && bajoCopa) {
        const q = entre01(r / radio);
        const domo = (1 - q ** 1.25) ** (1 / 1.25);
        const base = Math.cbrt(1 - q * q * q);
        const hasta = Math.round(medio + arriba * domo + (azar(col, fila, 5) - 0.5) * 2.4);
        let desde = Math.round(medio - abajo * base + (azar(col, fila, 6) - 0.5) * 2.4);
        if (azar(col, fila, 7) < 0.12) desde -= 1 + Math.floor(azar(col, fila, 8) * 2);
        desde = Math.max(troncoAlto ?? 1, desde);
        const tope = Math.max(desde, hasta);
        for (let z = desde; z <= tope; z++) {
          const altura = (z - (medio - abajo)) / (arriba + abajo);
          const t = entre01(0.5 + (azar(col, fila, 100 + z) - 0.5) * 1.05 + (altura - 0.5) * 0.3);
          const color = t < 0.5 ? mix(PALETA.deep, PALETA.mid, t * 2) : mix(PALETA.mid, PALETA.light, (t - 0.5) * 2);
          cubo(col, z, fila, color, costado(color));
        }
      }
    }
  }
  return { n, cantidad: salida.length / DATOS, datos: new Float32Array(salida) };
}

// ---- WebGL ----
const VERT = `#version 300 es
in vec3 a_v; in vec3 a_n; in vec2 a_uv;
in vec3 i_pos; in vec3 i_top; in vec3 i_side; in vec2 i_life;
uniform vec3 u_r; uniform vec3 u_u; uniform vec3 u_d;
uniform vec2 u_px; uniform float u_dz; uniform float u_t; uniform float u_plano;
out vec3 v_col; out vec2 v_uv; out float v_side;
void main() {
  // i_life.x es cuándo brota el cubo (menos de -1000: ya está); rebota al llegar
  float s = 1.0;
  if (i_life.x > -1000.0) {
    float a = u_t - i_life.x;
    s = a <= 0.0 ? 0.0 : 1.0 - exp(-14.0 * a) * cos(18.0 * a);
  }
  vec3 p = i_pos + a_v * max(s, 0.0);
  gl_Position = vec4(dot(p, u_r) * u_px.x, dot(p, u_u) * u_px.y, dot(p, u_d) * u_dz, 1.0);
  bool top = a_n.y > 0.5;
  v_col = mix(top ? i_top : i_side, vec3(i_life.y), u_plano);
  v_side = top ? 0.0 : 1.0;
  v_uv = a_uv;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 v_col; in vec2 v_uv; in float v_side;
out vec4 o;
void main() {
  vec2 e2 = min(v_uv, 1.0 - v_uv);
  float e = min(e2.x, e2.y);
  float w = fwidth(e) * 1.2;
  float line = 1.0 - smoothstep(0.02, 0.02 + w + 0.025, e);
  o = vec4(v_col * (1.0 - 0.14 * line * v_side), 1.0);
}`;

// Un cubo (sin la cara de abajo) dibujado una vez por cada dato
function crearDibujante(gl, cubos) {
  const programa = gl.createProgram();
  for (const [tipo, fuente] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, fuente);
    gl.compileShader(shader);
    gl.attachShader(programa, shader);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error("No se pudo preparar WebGL");

  const vertices = [];
  const cara = (puntos, normal) => {
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) vertices.push(...puntos[k], ...normal, ...uv[k]);
  };
  const h = 0.5;
  cara([[-h, h, -h], [-h, h, h], [h, h, h], [h, h, -h]], [0, 1, 0]);
  cara([[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]], [0, 0, 1]);
  cara([[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]], [0, 0, -1]);
  cara([[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]], [1, 0, 0]);
  cara([[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]], [-1, 0, 0]);

  gl.useProgram(programa);
  const atributo = (nombre, tamano, paso, desde, porCubo) => {
    const lugar = gl.getAttribLocation(programa, nombre);
    gl.enableVertexAttribArray(lugar);
    gl.vertexAttribPointer(lugar, tamano, gl.FLOAT, false, paso * 4, desde * 4);
    gl.vertexAttribDivisor(lugar, porCubo);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  atributo("a_v", 3, 8, 0, 0);
  atributo("a_n", 3, 8, 3, 0);
  atributo("a_uv", 2, 8, 6, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, cubos.datos, gl.STATIC_DRAW);
  atributo("i_pos", 3, DATOS, 0, 1);
  atributo("i_top", 3, DATOS, 3, 1);
  atributo("i_side", 3, DATOS, 6, 1);
  atributo("i_life", 2, DATOS, 9, 1);

  const u = Object.fromEntries(["r", "u", "d", "px", "dz", "t", "plano"]
    .map((nombre) => [nombre, gl.getUniformLocation(programa, `u_${nombre}`)]));
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE);

  // camara: { giro, inclinacion } en radianes y escala en px por cubo
  return (ancho, alto, { giro, inclinacion, escala, plano }, t) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inclinacion), si = Math.sin(inclinacion);
    gl.uniform3f(u.r, cg, 0, sg);
    gl.uniform3f(u.u, sg * si, ci, -cg * si);
    gl.uniform3f(u.d, sg * ci, -si, -cg * ci);
    gl.uniform2f(u.px, (2 * escala) / ancho, (2 * escala) / alto);
    gl.uniform1f(u.dz, 1 / 120);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.plano, plano);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, cubos.cantidad);
  };
}

// ---- Movimiento ----
const GRADO = Math.PI / 180;
const ISO_GIRO = 45 * GRADO;
const ISO_INCLINACION = 31.9 * GRADO;
const GIRAR = 0.5;            // segundos entre árbol y código
const ESPERA = 1400;          // ms que se ve el árbol antes de pasar solo al código
const ANCHO = 884;            // el dibujo está pensado sobre 884 px de ancho
const ANCHO_CODIGO = 830;     // de esos, cuánto ocupa el código plano
// Arranca rápido y frena largo; la vuelta arranca un poco más suave
const curva = (x, vuelta) => 1 - (1 - x) ** (vuelta ? 1.9 : 3);

async function modulosDe(link) {
  const { default: qrcode } = await import(LIBRARY);
  const qr = qrcode(0, "H");   // H: el tronco tapa unos módulos del centro
  qr.addData(link);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, f) => Array.from({ length: n }, (_, c) => qr.isDark(f, c)));
}

export async function voxelQr(canvas, link) {
  const marca = new Image();
  marca.src = LOGO_URL;
  const [modulos] = await Promise.all([modulosDe(link), marca.decode()]);
  // El mismo hueco y el mismo logo que el QR impreso
  const { hole, logo } = logoLayout(modulos.length, marca.naturalWidth / marca.naturalHeight);
  const cubos = armarCubos(modulos, clearHole(modulos, hole));
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) throw new Error("Sin WebGL 2");
  const dibujar = crearDibujante(gl, cubos);
  // El logo va encima, centrado, y aparece cuando el código queda plano
  marca.className = "voxel-qr__logo";
  marca.alt = "";
  marca.style.width = `${(logo.width / cubos.n) * (ANCHO_CODIGO / ANCHO) * 100}%`;
  marca.style.opacity = 0;
  canvas.after(marca);

  // La vista: 0 = árbol, 1 = código
  const vista = { desde: 0, hasta: 0, inicio: -100, duracion: GIRAR };
  // El giro que se le da con el dedo, con resorte
  const giro = { valor: 0, vel: 0, meta: 0 };
  const inclinacion = { valor: 0, vel: 0 };
  let dedo = null;
  let cuadro = 0;
  let nacio = 0;       // cuándo se dibujó por primera vez
  let antes = 0;

  const avance = (t) => {
    const x = entre01((t - vista.inicio) / vista.duracion);
    return vista.desde + (vista.hasta - vista.desde) * curva(x, vista.hasta < vista.desde);
  };

  function paso(ms) {
    cuadro = 0;
    const t = ms / 1000;
    const dt = antes ? Math.min(0.05, Math.max(0, t - antes)) : 0.016;
    antes = t;
    nacio ||= t;

    let quieto = true;
    if (!dedo) {
      giro.vel += ((giro.meta - giro.valor) * 60 - giro.vel * 2 * Math.sqrt(60) * 0.78) * dt;
      giro.valor += giro.vel * dt;
      inclinacion.vel += (-inclinacion.valor * 90 - inclinacion.vel * 2 * Math.sqrt(90) * 0.8) * dt;
      inclinacion.valor += inclinacion.vel * dt;
      if (Math.abs(giro.meta - giro.valor) < 0.02 && Math.abs(giro.vel) < 0.05) { giro.valor = giro.meta; giro.vel = 0; }
      else quieto = false;
      if (Math.abs(inclinacion.valor) < 0.02 && Math.abs(inclinacion.vel) < 0.05) { inclinacion.valor = 0; inclinacion.vel = 0; }
      else quieto = false;
    }
    if (t < vista.inicio + vista.duracion + 0.02 || t < nacio + 1) quieto = false;

    const ancho = canvas.clientWidth;
    const alto = canvas.clientHeight;
    if (!ancho) return;
    const densidad = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(ancho * densidad) || canvas.height !== Math.round(alto * densidad)) {
      canvas.width = Math.round(ancho * densidad);
      canvas.height = Math.round(alto * densidad);
    }

    const e = avance(t);
    const enArbol = 760 / (cubos.n * Math.SQRT2);    // la baldosa de punta a punta
    const enCodigo = ANCHO_CODIGO / cubos.n;         // el código casi a todo el ancho
    const plano = entre01((e - 0.5) / 0.5);          // de sombreado a negro y blanco
    marca.style.opacity = plano;
    dibujar(ancho, alto, {
      giro: ISO_GIRO * (1 - e) + giro.valor * GRADO,
      inclinacion: Math.min(90 * GRADO, ISO_INCLINACION * (1 - e) + 90 * GRADO * e + inclinacion.valor * GRADO * (1 - e * 0.6)),
      escala: (enArbol + (enCodigo - enArbol) * e) * (ancho / ANCHO),
      plano,
    }, t - nacio);

    if (!quieto) pedir();
  }
  const pedir = () => { cuadro ||= requestAnimationFrame(paso); };

  function mostrar(codigo) {
    const ahora = performance.now() / 1000;
    vista.desde = avance(ahora);
    vista.hasta = codigo ? 1 : 0;
    vista.inicio = ahora;
    vista.duracion = GIRAR * Math.max(0.35, Math.abs(vista.hasta - vista.desde));
    // El código siempre cae derecho: se deshace el giro que se le haya dado
    if (codigo) { giro.valor = ((giro.valor % 360) + 540) % 360 - 180; giro.meta = 0; }
    canvas.setAttribute("aria-pressed", String(codigo));
    pedir();
  }
  const alternar = () => mostrar(vista.hasta === 0);

  // ---- Dedo: arrastrar gira, un toque cambia de vista ----
  const alApoyar = (event) => {
    clearTimeout(solo);
    dedo = { x: event.clientX, y: event.clientY, desdeX: event.clientX, desdeY: event.clientY, hora: performance.now(), lejos: 0 };
    giro.vel = 0;
    canvas.setPointerCapture(event.pointerId);
    pedir();
  };
  const alMover = (event) => {
    if (!dedo) return;
    const dx = event.clientX - dedo.x;
    const dy = event.clientY - dedo.y;
    dedo.x = event.clientX;
    dedo.y = event.clientY;
    dedo.lejos = Math.max(dedo.lejos, Math.hypot(dedo.x - dedo.desdeX, dedo.y - dedo.desdeY));
    const porPx = 0.45 / Math.max(0.4, canvas.clientWidth / ANCHO);
    giro.valor -= dx * porPx;
    giro.vel = (-dx * porPx) / 0.016;
    inclinacion.valor = Math.max(-14, Math.min(14, inclinacion.valor + dy * 0.12));
    inclinacion.vel = 0;
    pedir();
  };
  const alSoltar = (event) => {
    if (!dedo) return;
    const toque = event.type === "pointerup" && dedo.lejos < 6 && performance.now() - dedo.hora < 500;
    dedo = null;
    if (toque) { giro.vel = 0; alternar(); }
    else if (vista.hasta === 1) giro.meta = 0;
    // Envión: queda en el cuarto de vuelta más cercano hacia donde iba
    else giro.meta = Math.round((giro.valor + Math.max(-120, Math.min(120, giro.vel * 0.12))) / 90) * 90;
    pedir();
  };
  const alTeclear = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    clearTimeout(solo);
    alternar();
  };

  canvas.addEventListener("pointerdown", alApoyar);
  canvas.addEventListener("pointermove", alMover);
  canvas.addEventListener("pointerup", alSoltar);
  canvas.addEventListener("pointercancel", alSoltar);
  canvas.addEventListener("keydown", alTeclear);
  const observador = new ResizeObserver(pedir);
  observador.observe(canvas);
  const solo = setTimeout(() => mostrar(true), ESPERA);
  pedir();

  return {
    destroy() {
      clearTimeout(solo);
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      marca.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
