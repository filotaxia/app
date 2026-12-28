/* ============================================
   Layout — Boot
   ============================================ */

// La pantalla de arranque: el logo de Filotaxia (isotipo, "Filotaxia" y
// "Armonía en Plantas") se arma con partículas. No hay imágenes de puntos:
// se dibuja el logo en un canvas oculto, del mismo tamaño y en el mismo
// lugar que .boot__brand, y cada píxel visible es el destino de un punto.
// Todos se pintan en una sola llamada de WebGL.
//
//   · Arranque: cada punto sale de 6–161px de su destino y en 1,65 s la nube
//     se contrae y se aclara hasta formar el logo.
//   · Dedo o mouse: aparta los puntos cercanos, con un giro leve; cada toque
//     se apaga en 720 ms.
//   · Quieto, deja de pedir cuadros.
//
// Con "reducir movimiento" o sin WebGL queda el logo quieto (.boot__brand).
//
// Arranca solo (primer <script type="module"> del body: corre antes que
// main.js) y se saca solo: deja ver el logo armado Y espera a que el router
// haya pintado la primera pantalla ("filotaxia:ready", de main.js).

const ASSEMBLY_MS = 1650;
const HOLD_MS = 1100;          // cuánto queda el logo armado antes de irse
const STILL_MS = 1800;         // lo mismo, sin animación
const TOUCH_MS = 720;
const TOUCHES = 8;             // últimas posiciones del puntero
const STEP = 1;                // un punto cada tantos px (CSS) del logo
const MIN_ALPHA = 56;          // de 255: menos que esto no se ve, no es un punto

const VERTEX = `
  attribute vec2 a_to;
  attribute vec4 a_color;
  attribute float a_seed;
  uniform vec2 u_size;
  uniform float u_dpr;
  uniform float u_time;
  uniform vec4 u_touch[${TOUCHES}];   // x, y, radio, fuerza
  varying vec4 v_color;
  varying float v_seed;

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

  void main() {
    float left = max(0.0, 1.0 - u_time / ${(ASSEMBLY_MS / 1000).toFixed(2)});
    left *= left;
    float angle = a_seed * 6.2831853;
    vec2 pos = a_to + vec2(cos(angle), sin(angle)) * (6.0 + 155.0 * hash(a_seed)) * left;

    for (int i = 0; i < ${TOUCHES}; i++) {
      vec4 touch = u_touch[i];
      vec2 away = a_to - touch.xy;
      float d = length(away);
      if (touch.w <= 0.0 || d >= touch.z) continue;   // lejos: no se mueve
      float push = 1.0 - d / touch.z;
      push *= push * touch.w;
      vec2 dir = away / max(d, 0.001);
      pos += (dir + vec2(-dir.y, dir.x) * 0.35) * push * 9.0;
    }

    gl_Position = vec4(pos / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    gl_PointSize = ${(STEP * 1.9).toFixed(2)} * u_dpr * (0.85 + 0.3 * hash(a_seed + 1.0));
    v_color = vec4(a_color.rgb, a_color.a * mix(1.0, 0.18, left));
    v_seed = a_seed;
  }`;

const FRAGMENT = `
  precision mediump float;
  varying vec4 v_color;
  varying float v_seed;

  void main() {
    // Rombo irregular: cada punto con un ancho y un alto algo distintos
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    p *= vec2(0.85 + 0.35 * fract(v_seed * 7.0), 0.85 + 0.35 * fract(v_seed * 13.0));
    float alpha = v_color.a * (1.0 - smoothstep(0.85, 1.15, p.x + p.y));
    gl_FragColor = vec4(v_color.rgb * alpha, alpha);
  }`;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

// La imagen que usa como máscara el isotipo o el logotipo (views/inicio.css)
const maskURL = (el) => {
  const style = getComputedStyle(el);
  return (style.maskImage || style.webkitMaskImage).match(/url\("?(.*?)"?\)/)[1];
};

// Dibuja cada parte del logo en un canvas oculto y devuelve los puntos:
// [x, y, r, g, b, a, semilla] por píxel visible, en px de la pantalla
async function samplePoints(brand) {
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const parts = [...brand.children];
  const tagline = parts.at(-1);
  const images = await Promise.all(parts.slice(0, -1).map((el) => loadImage(maskURL(el))));
  const font = getComputedStyle(tagline);
  const fontValue = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
  await document.fonts.load(fontValue, tagline.textContent);

  const data = [];
  parts.forEach((el, i) => {
    const rect = el.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(rect.width * dpr);
    canvas.height = Math.ceil(rect.height * dpr);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.scale(dpr, dpr);

    const style = getComputedStyle(el);
    if (el === tagline) {
      ctx.font = fontValue;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = style.color;
      ctx.fillText(el.textContent, rect.width / 2, rect.height / 2);
    } else {
      // La forma del PNG, pintada con el color del tema
      ctx.drawImage(images[i], 0, 0, rect.width, rect.height);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = style.backgroundColor;
      ctx.fillRect(0, 0, rect.width, rect.height);
    }

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let y = STEP / 2; y < rect.height; y += STEP) {
      for (let x = STEP / 2; x < rect.width; x += STEP) {
        const at = (Math.floor(y * dpr) * canvas.width + Math.floor(x * dpr)) * 4;
        if (pixels[at + 3] < MIN_ALPHA) continue;
        const seed = Math.abs(Math.sin(data.length * 12.9898) * 43758.5453) % 1;
        data.push(rect.left + x, rect.top + y,
          pixels[at] / 255, pixels[at + 1] / 255, pixels[at + 2] / 255, pixels[at + 3] / 255, seed);
      }
    }
  });
  return { data: new Float32Array(data), dpr };
}

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

// Arma las partículas. Devuelve una función para apagarlas
async function startParticles(boot, onStart) {
  const canvas = boot.querySelector("[data-boot-canvas]");
  const brand = boot.querySelector("[data-boot-brand]");
  const gl = canvas.getContext("webgl");
  if (!gl) throw new Error("sin WebGL");

  const program = createProgram(gl);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [["a_to", 2, 0], ["a_color", 4, 2], ["a_seed", 1, 6]].forEach(([name, size, offset]) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 7 * 4, offset * 4);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniform = (name) => gl.getUniformLocation(program, name);
  const uSize = uniform("u_size");
  const uDpr = uniform("u_dpr");
  const uTime = uniform("u_time");
  const uTouch = uniform("u_touch[0]");

  let count = 0;
  let start = 0;
  let raf = 0;
  let stopped = false;
  const touches = [];
  const touchData = new Float32Array(TOUCHES * 4);

  function paint(now) {
    raf = 0;
    const alive = touches.filter((touch) => now - touch.at < TOUCH_MS);
    touchData.fill(0);
    alive.forEach((t, i) => touchData.set([t.x, t.y, t.radius, 1 - (now - t.at) / TOUCH_MS], i * 4));
    gl.uniform4fv(uTouch, touchData);
    gl.uniform1f(uTime, (now - start) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
    // Armado y sin toques vivos: no pide más cuadros
    if (alive.length || now - start < ASSEMBLY_MS) request();
  }
  const request = () => { if (!raf && !stopped) raf = requestAnimationFrame(paint); };

  // Vuelve a muestrear el logo (al cambiar el tamaño o el tema)
  async function build() {
    const { data, dpr } = await samplePoints(brand);
    if (stopped) return;
    canvas.width = Math.round(boot.clientWidth * dpr);
    canvas.height = Math.round(boot.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uSize, boot.clientWidth, boot.clientHeight);
    gl.uniform1f(uDpr, dpr);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    count = data.length / 7;
    request();
  }

  let last = null;
  function touch(event) {
    const moved = last ? Math.hypot(event.clientX - last.x, event.clientY - last.y) : 0;
    last = { x: event.clientX, y: event.clientY };
    // Cuanto más rápido el movimiento, más grande el radio (23–58px)
    touches.push({ ...last, at: performance.now(), radius: Math.min(58, 23 + moved * 2) });
    if (touches.length > TOUCHES) touches.shift();
    request();
  }

  start = performance.now();
  await build();
  start = performance.now();    // el reloj corre desde el primer cuadro
  onStart();

  const rebuild = () => build();
  addEventListener("resize", rebuild);
  const themeWatch = new MutationObserver(rebuild);
  themeWatch.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  boot.addEventListener("pointerdown", touch);
  boot.addEventListener("pointermove", touch);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    removeEventListener("resize", rebuild);
    themeWatch.disconnect();
  };
}

export function bindBoot(root) {
  const boot = root.querySelector("[data-boot]");
  if (!boot) return;

  let ready = false;
  let done = false;
  let shownUntil = Infinity;    // hasta cuándo se ve, como mínimo
  let stopParticles = () => {};
  let timer = 0;

  function finish() {
    if (done) return;
    done = true;
    boot.addEventListener("transitionend", () => {
      boot.classList.add("boot--done");
      stopParticles();
    }, { once: true });
    boot.classList.add("boot--out");
    window.dispatchEvent(new Event("filotaxia:boot-out"));   // main.js: los avisos que esperan
  }

  function maybeFinish() {
    if (!ready || shownUntil === Infinity) return;
    clearTimeout(timer);
    timer = setTimeout(finish, Math.max(0, shownUntil - performance.now()));
  }

  const showStill = () => {
    boot.classList.remove("boot--particles");
    shownUntil = performance.now() + STILL_MS;
    maybeFinish();
  };

  if (reducedMotion()) {
    showStill();
  } else {
    startParticles(boot, () => {
      shownUntil = performance.now() + ASSEMBLY_MS + HOLD_MS;
      maybeFinish();
    }).then((stop) => { stopParticles = stop; })
      .catch((error) => { console.warn("[boot]", error); showStill(); });
  }

  window.addEventListener("filotaxia:ready", () => { ready = true; maybeFinish(); }, { once: true });
}
