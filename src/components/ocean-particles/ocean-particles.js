/* ============================================
   Components — Ocean particles
   ============================================ */

// El fondo animado del bloque "Arte y música experimental" (Formas): un mar
// de puntos que ondulan, portado del "ocean-particles" de filotaxia.com
// (inspo/proyecto-filotaxia/src/js/components/ocean-particles.js). Igual
// que la web: si el navegador tiene WebGPU (y no pide menos movimiento), la
// simulación FFT de ocean-webgpu.js; si no, o si esa falla, el océano WebGL
// de acá abajo, con Three.js.
//
// Three.js (unos 150 KB) se carga solo si hace falta, recién cuando la
// sección está por entrar en pantalla (igual que GSAP en Cuidados o jsQR en
// el escáner), desde jsDelivr.
//
//   bindOceanParticles(section)   → arranca la animación adentro de
//                                    `section` (un <section> con posición
//                                    relativa); devuelve la función que la
//                                    apaga

import { initWebGpuOcean } from "./ocean-webgpu.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.179.1/+esm";
const WAVE_COUNT = 32;

// Olas Gerstner con amplitudes de un espectro de Phillips: aproxima el look
// de un océano FFT sin compute shaders.
function buildSpectrum(THREE) {
  const g = 9.81;
  const windSpeed = 9;
  const windDir = new THREE.Vector2(1, 0.35).normalize();
  const L = (windSpeed * windSpeed) / g;
  const waves = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (let i = 0; i < WAVE_COUNT; i++) {
    const wavelength = THREE.MathUtils.lerp(28, 1.4, Math.pow(i / (WAVE_COUNT - 1), 0.8));
    const k = (2 * Math.PI) / wavelength;
    const angle = (rand() - 0.5) * Math.PI * 0.9;
    const dir = windDir.clone().rotateAround(new THREE.Vector2(), angle);
    const kDotW = Math.max(dir.dot(windDir), 0);
    const phillips = (Math.exp(-1 / Math.pow(k * L, 2)) / Math.pow(k, 4)) * kDotW * kDotW;
    waves.push({ dir, k, amp: Math.sqrt(phillips), omega: Math.sqrt(g * k), phase: rand() * Math.PI * 2 });
  }

  const maxAmp = Math.max(...waves.map((w) => w.amp));
  return waves.map((w) => ({ ...w, amp: (w.amp / maxAmp) * 0.9 * Math.pow(w.k / waves[0].k, -0.15) }));
}

const vertexShader = /* glsl */ `
    #define WAVE_COUNT ${WAVE_COUNT}
    uniform float uTime;
    uniform vec4 uWaves[WAVE_COUNT]; // dir.xy, k, amp
    uniform vec2 uWaveExtra[WAVE_COUNT]; // omega, phase
    uniform float uPixelRatio;
    uniform float uSize;
    varying float vHeight;
    varying float vDepth;

    void main() {
        vec3 p = position;
        vec3 displaced = p;
        for (int i = 0; i < WAVE_COUNT; i++) {
            vec2 d = uWaves[i].xy;
            float k = uWaves[i].z;
            float a = uWaves[i].w;
            float theta = k * dot(d, p.xz) - uWaveExtra[i].x * uTime + uWaveExtra[i].y;
            float choppy = 0.85;
            displaced.xz -= d * (choppy * a) * sin(theta);
            displaced.y += a * cos(theta);
        }
        vHeight = displaced.y;
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPixelRatio * (12.0 / vDepth);
    }
`;

const fragmentShader = /* glsl */ `
    uniform float uFar;
    varying float vHeight;
    varying float vDepth;

    void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, r);
        float fog = 1.0 - smoothstep(uFar * 0.25, uFar, vDepth);
        float crest = smoothstep(-1.2, 1.6, vHeight);
        float alpha = soft * fog * mix(0.45, 1.0, crest);
        gl_FragColor = vec4(vec3(0.92), alpha);
    }
`;

function createCanvas(section) {
  const canvas = document.createElement("canvas");
  canvas.className = "ocean-particles";
  canvas.setAttribute("aria-hidden", "true");
  section.prepend(canvas);
  return canvas;
}

// WebGPU primero (como la web); si no está o falla, WebGL con Three.js
async function startOcean(section) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (navigator.gpu && !reducedMotion) {
    const canvas = createCanvas(section);
    try {
      const stop = await initWebGpuOcean(section, canvas);
      return () => { stop(); canvas.remove(); };
    } catch (error) {
      console.warn("ocean-particles: WebGPU no disponible, usando WebGL.", error);
      canvas.remove();
    }
  }
  const THREE = await import(THREE_URL);
  return initThreeOcean(section, THREE);
}

function initThreeOcean(section, THREE) {
  const canvas = createCanvas(section);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const pixelRatio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(0, 6.5, 14);
  camera.lookAt(0, -1, -12);

  const isMobile = window.matchMedia("(max-width: 768px)").matches;
  const size = 80;
  const segments = isMobile ? 220 : 320;
  const positions = new Float32Array((segments + 1) * (segments + 1) * 3);
  let idx = 0;
  for (let z = 0; z <= segments; z++) {
    for (let x = 0; x <= segments; x++) {
      positions[idx++] = (x / segments - 0.5) * size;
      positions[idx++] = 0;
      positions[idx++] = (z / segments - 0.5) * size - 24;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const spectrum = buildSpectrum(THREE);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWaves: { value: spectrum.map((w) => new THREE.Vector4(w.dir.x, w.dir.y, w.k, w.amp)) },
      uWaveExtra: { value: spectrum.map((w) => new THREE.Vector2(w.omega, w.phase)) },
      uPixelRatio: { value: pixelRatio },
      uSize: { value: isMobile ? 2.2 : 2.0 },
      uFar: { value: 75 },
    },
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = section;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 70 : 45;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(section);
  resize();

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let elapsed = 0;
  let visible = false;
  let rafId = null;

  const render = () => {
    elapsed += Math.min(clock.getDelta(), 0.05) * 0.6;
    material.uniforms.uTime.value = elapsed;
    renderer.render(scene, camera);
    rafId = visible && !reducedMotion ? requestAnimationFrame(render) : null;
  };

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && rafId === null) {
      clock.getDelta();
      render();
    }
  });
  intersection.observe(section);

  return () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    intersection.disconnect();
    resizeObserver.disconnect();
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.remove();
  };
}

// Arranca recién cuando el bloque se acerca a la pantalla: la simulación es
// pesada para la GPU de un celular.
export function bindOceanParticles(section) {
  let disposed = false;
  let dispose = () => {};

  const lazyInit = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      lazyInit.unobserve(entry.target);
      // Si la vista se cerró mientras arrancaba, se apaga apenas termina
      startOcean(section).then((stop) => {
        if (disposed) stop();
        else dispose = stop;
      });
    });
  }, { rootMargin: "50% 0px" });
  lazyInit.observe(section);

  return () => {
    disposed = true;
    lazyInit.disconnect();
    dispose();
  };
}
