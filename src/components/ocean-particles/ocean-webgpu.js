/* ============================================
   Components — Ocean particles (WebGPU)
   ============================================ */

// El océano de puntos de filotaxia.com en su versión WebGPU, la que la web
// usa cuando el navegador la tiene (Chrome, Safari nuevo): una simulación
// de oleaje FFT de 512×512 (espectro de Phillips → 18 pasadas de FFT
// inversa → alturas, normales y espuma), dibujada como 262.144 puntos y con
// un brillo (bloom) encima. Portado de
// inspo/proyecto-filotaxia/src/js/components/fft-ocean/: los mismos
// shaders WGSL y los mismos parámetros (TUNING), pero sin la librería
// "vgpu" ni build — acá WebGPU a mano: una textura por paso, un pipeline
// por shader y un render pass por paso, en el mismo orden que el original.
//
//   initWebGpuOcean(section, canvas) → arranca (async); devuelve la función
//                                       que la apaga. Si algo falla (sin
//                                       adaptador, un shader que no
//                                       compila) tira el error, y
//                                       ocean-particles.js pasa a la
//                                       versión WebGL.

const RES = 512;          // resolución de la simulación (puntos por lado)
const AXIS_STAGES = 9;    // log2(512): pasadas de FFT por eje

const TUNING = {
  simulation: {
    oceanSize: 200,
    worldSize: 400,
    timeScale: 0.6,
    spectrumTimeScale: 0.5,
    windSpeed: 12.9,
    windAngle: 4.83,
    amplitude: 1.3,
    choppiness: 1.51,
    displacementScale: 0.005,
    foamThreshold: 0,
  },
  particles: {
    pointSize: 0.75,
    fadeNear: 60,
    fadeFar: 250,
    fadePower: 3.2,
    oceanColor: [0.003035269835488375, 0.003035269835488375, 0.003035269835488375, 0],
    neonColor: [1, 1, 1, 0],
    foamColor: [1, 1, 1, 0],
  },
  camera: {
    eye: [0, 30, 90],
    target: [0, 5, 55],
    pitchDegrees: -10,
    fovDegrees: 90,
    near: 0.1,
    far: 2000,
  },
  bloom: {
    threshold: 0.3,
    smoothWidth: 0.01,
    strength: 0.08,
    radius: 0.46,
    levels: 5,
    kernelRadii: [6, 10, 14, 18, 22],
  },
};

const SIM_FORMAT = "rgba32float";
const HDR_FORMAT = "rgba16float";

// ── Shaders (WGSL, copiados del original; lo de ocean-common.wgsl va
//    pegado adelante de los que lo importaban) ─────────────────────────

const COMMON = /* wgsl */ `
const PI: f32 = 3.141592653589793;
const G: f32 = 9.81;

fn cmul(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

fn wrapCoord(coord: vec2i, N: i32) -> vec2u {
  let wrapped = (coord % vec2i(N) + vec2i(N)) % vec2i(N);
  return vec2u(wrapped);
}

fn wrapLoad(tex: texture_2d<f32>, coord: vec2i, N: i32) -> vec4f {
  return textureLoad(tex, wrapCoord(coord, N), 0);
}
`;

// El triángulo que tapa toda la pantalla de cada pasada "de efecto"; uv
// arranca arriba a la izquierda, como las texturas de WebGPU
const FULLSCREEN = /* wgsl */ `
struct Out {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
};
@vertex fn main(@builtin(vertex_index) i: u32) -> Out {
  let p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0))[i];
  var o: Out;
  o.position = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return o;
}
`;

const NOISE = /* wgsl */ `
const SEED: u32 = 0x6f636561u;
const RESOLUTION: u32 = 512u;

fn mulberryAt(callIndex: u32) -> f32 {
  let state = SEED + 0x6d2b79f5u * (callIndex + 1u);
  var t = state;
  t = (t ^ (t >> 15u)) * (t | 1u);
  t = t ^ (t + ((t ^ (t >> 7u)) * (t | 61u)));
  return f32(t ^ (t >> 14u)) / 4294967296.0;
}
fn gaussianPair(callIndex: u32) -> vec2f {
  let u1 = max(mulberryAt(callIndex), 1.17549435e-38);
  let u2 = mulberryAt(callIndex + 1u);
  let magnitude = sqrt(-2.0 * log(u1));
  let angle = 6.283185307179586 * u2;
  return magnitude * vec2f(cos(angle), sin(angle));
}
@fragment fn fs_main(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let coord = vec2u(position.xy - vec2f(0.5));
  let base = (coord.y * RESOLUTION + coord.x) * 4u;
  return vec4f(gaussianPair(base), gaussianPair(base + 2u));
}
`;

const INITIAL_SPECTRUM = COMMON + /* wgsl */ `
struct InitialSpectrumUniforms {
  resolution: f32,
  size: f32,
  windSpeed: f32,
  windAngle: f32,
  amplitude: f32,
};
@group(0) @binding(0) var<uniform> u: InitialSpectrumUniforms;
@group(0) @binding(1) var u_noise: texture_2d<f32>;

fn phillips(k: vec2f) -> f32 {
  let kk = dot(k, k);
  if (kk < 1e-8) { return 0.0; }
  let w = vec2f(cos(u.windAngle), sin(u.windAngle));
  let L = (u.windSpeed * u.windSpeed) / G;
  let kdotw = dot(normalize(k), w);
  var ph = u.amplitude * exp(-1.0 / (kk * L * L)) / (kk * kk) * (kdotw * kdotw);
  let l = L * 0.001;
  ph *= exp(-kk * l * l);
  if (kdotw < 0.0) { ph *= 0.07; }
  return ph;
}

@fragment fn fs_main(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let coord = position.xy - vec2f(0.5);
  let n = select(coord.x - u.resolution, coord.x, coord.x < u.resolution * 0.5);
  let m = select(coord.y - u.resolution, coord.y, coord.y < u.resolution * 0.5);
  let k = (2.0 * PI / u.size) * vec2f(n, m);

  let rnd = textureLoad(u_noise, vec2u(coord), 0);

  let h0k    = (1.0 / sqrt(2.0)) * vec2f(rnd.x, rnd.y) * sqrt(phillips(k));
  let h0negk = (1.0 / sqrt(2.0)) * vec2f(rnd.z, rnd.w) * sqrt(phillips(-k));

  return vec4f(h0k, h0negk.x, -h0negk.y);
}
`;

const SPECTRUM = COMMON + /* wgsl */ `
struct SpectrumUniforms {
  resolution: f32,
  size: f32,
  time: f32,
  choppiness: f32,
};
@group(0) @binding(0) var<uniform> u: SpectrumUniforms;
@group(0) @binding(1) var u_initialSpectrum: texture_2d<f32>;

@fragment fn fs_main(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let coord = position.xy - vec2f(0.5);
  let n = select(coord.x - u.resolution, coord.x, coord.x < u.resolution * 0.5);
  let m = select(coord.y - u.resolution, coord.y, coord.y < u.resolution * 0.5);
  let k = (2.0 * PI / u.size) * vec2f(n, m);
  let kLen = length(k);

  let h0 = textureLoad(u_initialSpectrum, vec2u(coord), 0);
  let w = sqrt(G * kLen) * u.time;
  let expp = vec2f(cos(w),  sin(w));
  let expm = vec2f(cos(w), -sin(w));

  let h = cmul(h0.rg, expp) + cmul(h0.ba, expm);

  var kn = vec2f(0.0);
  if (kLen > 0.0) { kn = k / kLen; }
  let negI_h = vec2f(h.y, -h.x);
  let hx = negI_h * kn.x * u.choppiness;
  let hz = negI_h * kn.y * u.choppiness;

  let cA = vec2f(hx.x - h.y, hx.y + h.x);
  let cB = hz;
  return vec4f(cA, cB);
}
`;

const IFFT_STAGE = COMMON + /* wgsl */ `
struct IfftStageUniforms {
  resolution: f32,
  subtransformSize: f32,
  horizontal: f32,
};
@group(0) @binding(0) var<uniform> u: IfftStageUniforms;
@group(0) @binding(1) var u_input: texture_2d<f32>;

@fragment fn fs_main(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let N = i32(u.resolution);
  let horizontal = u.horizontal > 0.5;
  let index = select(position.y - 0.5, position.x - 0.5, horizontal);

  let evenIndex = floor(index / u.subtransformSize) * (u.subtransformSize * 0.5)
                + (index % (u.subtransformSize * 0.5));

  let evenCoord = select(
    vec2i(i32(position.x - 0.5), i32(evenIndex)),
    vec2i(i32(evenIndex), i32(position.y - 0.5)),
    horizontal,
  );
  let oddCoord = select(
    vec2i(i32(position.x - 0.5), i32(evenIndex + u.resolution * 0.5)),
    vec2i(i32(evenIndex + u.resolution * 0.5), i32(position.y - 0.5)),
    horizontal,
  );
  let even = wrapLoad(u_input, evenCoord, N);
  let odd = wrapLoad(u_input, oddCoord, N);

  let twiddleArg = 2.0 * PI * (index / u.subtransformSize);
  let twiddle = vec2f(cos(twiddleArg), sin(twiddleArg));

  let outA = even.xy + cmul(twiddle, odd.xy);
  let outB = even.zw + cmul(twiddle, odd.zw);
  return vec4f(outA, outB);
}
`;

const NORMAL_FOAM = COMMON + /* wgsl */ `
struct NormalFoamUniforms {
  resolution: f32,
  worldSize: f32,
  displacementScale: f32,
  foamThreshold: f32,
};
@group(0) @binding(0) var<uniform> u: NormalFoamUniforms;
@group(0) @binding(1) var u_displacement: texture_2d<f32>;

@fragment fn fs_main(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let N = i32(u.resolution);
  let coord = vec2i(position.xy - vec2f(0.5));
  let dx = u.worldSize / u.resolution;

  let r = wrapLoad(u_displacement, coord + vec2i(1, 0), N).xyz * u.displacementScale;
  let l = wrapLoad(u_displacement, coord - vec2i(1, 0), N).xyz * u.displacementScale;
  let t = wrapLoad(u_displacement, coord + vec2i(0, 1), N).xyz * u.displacementScale;
  let b = wrapLoad(u_displacement, coord - vec2i(0, 1), N).xyz * u.displacementScale;

  let dhdx = (r.y - l.y) / (2.0 * dx);
  let dhdz = (t.y - b.y) / (2.0 * dx);
  let normal = normalize(vec3f(-dhdx, 1.0, -dhdz));

  let dDxdx = (r.x - l.x) / (2.0 * dx);
  let dDzdz = (t.z - b.z) / (2.0 * dx);
  let dDxdz = (t.x - b.x) / (2.0 * dx);
  let dDzdx = (r.z - l.z) / (2.0 * dx);
  let J = (1.0 + dDxdx) * (1.0 + dDzdz) - dDxdz * dDzdx;

  let foam = 1.0 - smoothstep(u.foamThreshold, u.foamThreshold + 0.8, J);
  return vec4f(normal, foam);
}
`;

const PARTICLES = /* wgsl */ `
struct ParticleUniforms {
  view: mat4x4f,
  projection: mat4x4f,
  viewport: vec4f,
  world: vec4f,
  fade: vec4f,
  oceanColor: vec4f,
  neonColor: vec4f,
  foamColor: vec4f,
};

struct VertexOut {
  @builtin(position) position: vec4f,
  @location(0) pointCoord: vec2f,
  @location(1) foam: f32,
  @location(2) normal: vec3f,
  @location(3) viewDir: vec3f,
  @location(4) height: f32,
  @location(5) fade: f32,
};

@group(0) @binding(0) var<uniform> u: ParticleUniforms;
@group(0) @binding(1) var u_displacement: texture_2d<f32>;
@group(0) @binding(2) var u_normalFoam: texture_2d<f32>;

fn quadCorner(vertexIndex: u32) -> vec2f {
  let cornerIndex = array<u32, 6>(0u, 1u, 2u, 2u, 1u, 3u)[vertexIndex % 6u];
  switch (cornerIndex) {
    case 0u: { return vec2f(-1.0, -1.0); }
    case 1u: { return vec2f( 1.0, -1.0); }
    case 2u: { return vec2f(-1.0,  1.0); }
    default: { return vec2f( 1.0,  1.0); }
  }
}

@vertex fn vs_main(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> VertexOut {
  let resolution = max(1u, u32(u.viewport.w));
  let i = instanceIndex % resolution;
  let j = instanceIndex / resolution;
  let particleRef = vec2f(f32(i), f32(j)) / f32(resolution);
  let texCoord = vec2u(i, j);

  let disp = textureLoad(u_displacement, texCoord, 0).xyz * u.world.y;
  let nf = textureLoad(u_normalFoam, texCoord, 0);

  let halfWorld = u.world.x * 0.5;
  let base = vec3f(
    particleRef.x * u.world.x - halfWorld,
    0.0,
    particleRef.y * u.world.x - halfWorld,
  );
  let pos = base + disp;

  let mv = u.view * vec4f(pos, 1.0);
  let viewDir = -mv.xyz;
  let dist = -mv.z;
  let f = 1.0 - smoothstep(u.fade.x, u.fade.y, dist);
  let fade = pow(clamp(f, 0.0, 1.0), u.fade.z);

  let projected = u.projection * mv;
  let ndc = projected.xy / projected.w;

  let corner = quadCorner(vertexIndex);
  let pointSizePx = 2.0 * u.world.z * u.viewport.z;
  let clipOffset = corner * (pointSizePx / u.viewport.xy) * projected.w;
  let clip = vec4f(ndc * projected.w + clipOffset, projected.z, projected.w);

  var out: VertexOut;
  out.position = clip;
  out.pointCoord = corner * 0.5 + vec2f(0.5);
  out.foam = nf.w;
  out.normal = nf.xyz;
  out.viewDir = viewDir;
  out.height = disp.y;
  out.fade = fade;
  return out;
}

@fragment fn fs_main(in: VertexOut) -> @location(0) vec4f {
  let cc = in.pointCoord - vec2f(0.5);
  let d2 = dot(cc, cc);
  if (d2 > 0.25) {
    discard;
  }

  let n = normalize(in.normal);
  let v = normalize(in.viewDir);
  let fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);

  let foam = clamp(in.foam, 0.0, 1.0);
  let crest = smoothstep(-0.5, 1.5, in.height);

  var color = u.oceanColor.rgb * 0.5;
  color += u.neonColor.rgb * crest * 0.5;
  color += u.neonColor.rgb * fresnel * 0.15;
  color = mix(color, u.foamColor.rgb, foam);
  var alpha = 0.02 + crest * 0.06 + fresnel * 0.04;
  alpha = mix(alpha, 1.0, foam);
  color *= in.fade;
  alpha *= in.fade;
  return vec4f(color, clamp(alpha, 0.0, 1.0));
}
`;

const BLOOM_BRIGHT = /* wgsl */ `
struct BrightUniforms {
  luminosityThreshold: f32,
  smoothWidth: f32,
  _pad0: vec2f,
};
@group(0) @binding(0) var<uniform> uniforms: BrightUniforms;
@group(0) @binding(1) var tDiffuse: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;

fn luminance(rgb: vec3f) -> f32 {
  return dot(rgb, vec3f(0.299, 0.587, 0.114));
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let texel = textureSample(tDiffuse, linearSampler, uv);
  let v = luminance(texel.xyz);
  let outputColor = vec4f(vec3f(0.0), 0.0);
  let alpha = smoothstep(uniforms.luminosityThreshold, uniforms.luminosityThreshold + uniforms.smoothWidth, v);
  return mix(outputColor, texel, alpha);
}
`;

const BLOOM_BLUR = /* wgsl */ `
const KERNEL_RADIUS: u32 = 22u;
struct BlurUniforms {
  direction: vec2f,
  invSize: vec2f,
  gaussianCoefficients0: vec4f,
  gaussianCoefficients1: vec4f,
  gaussianCoefficients2: vec4f,
  gaussianCoefficients3: vec4f,
  gaussianCoefficients4: vec4f,
  gaussianCoefficients5: vec4f,
};
@group(0) @binding(0) var<uniform> uniforms: BlurUniforms;
@group(0) @binding(1) var colorTexture: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;

fn coefficient(i: u32) -> f32 {
  let packed = array<vec4f, 6>(
    uniforms.gaussianCoefficients0,
    uniforms.gaussianCoefficients1,
    uniforms.gaussianCoefficients2,
    uniforms.gaussianCoefficients3,
    uniforms.gaussianCoefficients4,
    uniforms.gaussianCoefficients5
  );
  return packed[i / 4u][i % 4u];
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var weightSum = coefficient(0u);
  var diffuseSum = textureSample(colorTexture, linearSampler, uv).rgb * weightSum;
  for (var i = 1u; i < KERNEL_RADIUS; i = i + 1u) {
    let x = f32(i);
    let w = coefficient(i);
    let uvOffset = uniforms.direction * uniforms.invSize * x;
    let sample1 = textureSample(colorTexture, linearSampler, uv + uvOffset).rgb;
    let sample2 = textureSample(colorTexture, linearSampler, uv - uvOffset).rgb;
    diffuseSum = diffuseSum + (sample1 + sample2) * w;
  }
  return vec4f(diffuseSum, 1.0);
}
`;

const BLOOM_COMPOSITE = /* wgsl */ `
struct CompositeUniforms {
  bloomStrength: f32,
  bloomRadius: f32,
  _pad0: vec2f,
  bloomFactors0: vec4f,
  bloomFactors1: vec4f,
};
@group(0) @binding(0) var<uniform> uniforms: CompositeUniforms;
@group(0) @binding(1) var blurTexture1: texture_2d<f32>;
@group(0) @binding(2) var blurTexture2: texture_2d<f32>;
@group(0) @binding(3) var blurTexture3: texture_2d<f32>;
@group(0) @binding(4) var blurTexture4: texture_2d<f32>;
@group(0) @binding(5) var blurTexture5: texture_2d<f32>;
@group(0) @binding(6) var linearSampler: sampler;

fn factor(i: u32) -> f32 {
  let v = array<f32, 8>(
    uniforms.bloomFactors0.x, uniforms.bloomFactors0.y, uniforms.bloomFactors0.z, uniforms.bloomFactors0.w,
    uniforms.bloomFactors1.x, uniforms.bloomFactors1.y, uniforms.bloomFactors1.z, uniforms.bloomFactors1.w
  );
  return v[i];
}

fn lerpBloomFactor(f: f32) -> f32 {
  let mirrorFactor = 1.2 - f;
  return mix(f, mirrorFactor, uniforms.bloomRadius);
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let bloom = 3.0 * uniforms.bloomStrength * (
    lerpBloomFactor(factor(0u)) * textureSample(blurTexture1, linearSampler, uv).rgb +
    lerpBloomFactor(factor(1u)) * textureSample(blurTexture2, linearSampler, uv).rgb +
    lerpBloomFactor(factor(2u)) * textureSample(blurTexture3, linearSampler, uv).rgb +
    lerpBloomFactor(factor(3u)) * textureSample(blurTexture4, linearSampler, uv).rgb +
    lerpBloomFactor(factor(4u)) * textureSample(blurTexture5, linearSampler, uv).rgb
  );
  let bloomAlpha = max(bloom.r, max(bloom.g, bloom.b));
  return vec4f(bloom, bloomAlpha);
}
`;

const PRESENT = /* wgsl */ `
@group(0) @binding(0) var sceneHDR: texture_2d<f32>;
@group(0) @binding(1) var bloomTexture: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;

fn LinearTosRGB(value: vec4f) -> vec4f {
  let lt = value.rgb * 12.92;
  let gt = 1.055 * pow(value.rgb, vec3f(0.41666)) - vec3f(0.055);
  let rgb = select(gt, lt, value.rgb <= vec3f(0.0031308));
  return vec4f(rgb, value.a);
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let scene = textureSample(sceneHDR, linearSampler, uv);
  let bloom = textureSample(bloomTexture, linearSampler, uv);
  return LinearTosRGB(vec4f(scene.rgb + bloom.rgb, max(scene.a, bloom.a)));
}
`;

// ── Cálculos fijos (camera.ts, tuning.ts, ocean-graph.ts) ────────────

// La cámara fija del original (matrices en columnas, como las lee WGSL)
function oceanCamera(width, height) {
  const { eye, target, pitchDegrees, fovDegrees, near, far } = TUNING.camera;
  const angle = Math.atan2(eye[1] - target[1], eye[2] - target[2]) - (pitchDegrees * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const f = 1 / Math.tan((fovDegrees * Math.PI) / 360);

  const view = new Float32Array(16);
  view[0] = view[15] = 1;
  view[5] = view[10] = c;
  view[6] = s;
  view[9] = -s;
  view[13] = -(c * eye[1] - s * eye[2]);
  view[14] = -(s * eye[1] + c * eye[2]);

  const projection = new Float32Array(16);
  projection[0] = f / (width / Math.max(1, height));
  projection[5] = f;
  projection[10] = far / (near - far);
  projection[11] = -1;
  projection[14] = (far * near) / (near - far);
  return { view, projection };
}

function gaussianCoefficients(kernelRadius) {
  return Array.from({ length: 24 }, (_, index) =>
    index < kernelRadius
      ? (0.39894 * Math.exp((-0.5 * index * index) / (kernelRadius / 3) ** 2)) / (kernelRadius / 3)
      : 0,
  );
}

// Los 5 niveles del bloom: la mitad del tamaño, después la mitad de eso…
function bloomSizes(width, height) {
  let w = Math.max(1, Math.round(width / 2));
  let h = Math.max(1, Math.round(height / 2));
  return Array.from({ length: TUNING.bloom.levels }, () => {
    const level = [w, h];
    w = Math.max(1, Math.round(w / 2));
    h = Math.max(1, Math.round(h / 2));
    return level;
  });
}

// Las 18 pasadas de la FFT (Stockham): 9 horizontales y 9 verticales,
// alternando entre "ping" y "pong"
function ifftStages() {
  return Array.from({ length: AXIS_STAGES * 2 }, (_, index) => {
    const output = index % 2 ? "pong" : "ping";
    return {
      horizontal: index < AXIS_STAGES,
      subtransformSize: 2 ** ((index % AXIS_STAGES) + 1),
      input: index === 0 ? "spectrum" : output === "ping" ? "pong" : "ping",
      output,
    };
  });
}

// ── El renderer ─────────────────────────────────────────────────────

export async function initWebGpuOcean(section, canvas) {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("WebGPU sin adaptador");
  const device = await adapter.requestDevice();
  const context = canvas.getContext("webgpu");
  const canvasFormat = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format: canvasFormat, alphaMode: "premultiplied" });

  const USAGE_TARGET = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
  const texture = (width, height, format) => device.createTexture({ size: [width, height], format, usage: USAGE_TARGET });
  // Un buffer de uniforms con estos números (float32, en el orden del struct)
  const uniforms = (values) => {
    const buffer = device.createBuffer({
      size: Math.max(16, Math.ceil((values.length * 4) / 16) * 16),
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, new Float32Array(values));
    return buffer;
  };
  const linearSampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });

  // Pipelines: createRenderPipelineAsync falla (y se pasa a WebGL) si un
  // shader no compila
  const fullscreen = device.createShaderModule({ code: FULLSCREEN });
  const effect = (code, format) => device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module: fullscreen, entryPoint: "main" },
    fragment: { module: device.createShaderModule({ code }), entryPoint: "fs_main", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const particlesModule = device.createShaderModule({ code: PARTICLES });
  const [noiseFx, initialFx, spectrumFx, ifftFx, normalsFx, particlesFx, brightFx, blurFx, compositeFx, presentFx] =
    await Promise.all([
      effect(NOISE, SIM_FORMAT),
      effect(INITIAL_SPECTRUM, SIM_FORMAT),
      effect(SPECTRUM, SIM_FORMAT),
      effect(IFFT_STAGE, SIM_FORMAT),
      effect(NORMAL_FOAM, SIM_FORMAT),
      device.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module: particlesModule, entryPoint: "vs_main" },
        fragment: {
          module: particlesModule,
          entryPoint: "fs_main",
          targets: [{
            format: HDR_FORMAT,
            blend: {
              color: { srcFactor: "src-alpha", dstFactor: "one" },
              alpha: { srcFactor: "one", dstFactor: "one" },
            },
          }],
        },
        primitive: { topology: "triangle-list" },
      }),
      effect(BLOOM_BRIGHT, HDR_FORMAT),
      effect(BLOOM_BLUR, HDR_FORMAT),
      effect(BLOOM_COMPOSITE, HDR_FORMAT),
      effect(PRESENT, canvasFormat),
    ]);

  // Bind group con los recursos en el orden de sus @binding
  const bind = (pipeline, resources) => device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: resources.map((resource, binding) => ({
      binding,
      resource: resource instanceof GPUBuffer ? { buffer: resource }
        : resource instanceof GPUTexture ? resource.createView()
        : resource,
    })),
  });

  // --- La simulación (512×512, no depende del tamaño de la pantalla) ---
  const { simulation: sim } = TUNING;
  const simTex = {};
  for (const name of ["noise", "h0", "spectrum", "ping", "pong", "normalFoam"]) {
    simTex[name] = texture(RES, RES, SIM_FORMAT);
  }
  const initialBind = bind(initialFx, [
    uniforms([RES, sim.oceanSize, sim.windSpeed, sim.windAngle, sim.amplitude]),
    simTex.noise,
  ]);
  const spectrumBuffer = uniforms([RES, sim.oceanSize, 0, sim.choppiness]);
  const spectrumBind = bind(spectrumFx, [spectrumBuffer, simTex.h0]);
  const ifft = ifftStages().map((stage) => ({
    output: simTex[stage.output],
    group: bind(ifftFx, [
      uniforms([RES, stage.subtransformSize, stage.horizontal ? 1 : 0]),
      simTex[stage.input],
    ]),
  }));
  const displacement = ifft.at(-1).output;
  const normalsBind = bind(normalsFx, [
    uniforms([RES, sim.worldSize, sim.displacementScale, sim.foamThreshold]),
    displacement,
  ]);
  const particlesBuffer = device.createBuffer({ size: 56 * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const particlesBind = bind(particlesFx, [particlesBuffer, displacement, simTex.normalFoam]);
  const brightBuffer = uniforms([TUNING.bloom.threshold, TUNING.bloom.smoothWidth, 0, 0]);
  const compositeBuffer = uniforms([TUNING.bloom.strength, TUNING.bloom.radius, 0, 0, 1, 0.8, 0.6, 0.4, 0.2, 0, 0, 0]);

  // --- Lo que depende del tamaño del canvas: se rearma al cambiar ---
  let screen = null;
  let needsInitialSpectrum = true;

  function buildScreen(width, height) {
    if (screen) screen.textures.forEach((t) => t.destroy());
    const textures = [];
    const own = (t) => { textures.push(t); return t; };
    const scene = own(texture(width, height, HDR_FORMAT));
    const sizes = bloomSizes(width, height);
    const bright = own(texture(sizes[0][0], sizes[0][1], HDR_FORMAT));
    const composite = own(texture(sizes[0][0], sizes[0][1], HDR_FORMAT));

    const blur = (source, output, direction, radius) => bind(blurFx, [
      uniforms([...direction, 1 / output.width, 1 / output.height, ...gaussianCoefficients(radius)]),
      source,
      linearSampler,
    ]);
    let input = bright;
    const levels = sizes.map(([w, h], index) => {
      const horizontal = own(texture(w, h, HDR_FORMAT));
      const vertical = own(texture(w, h, HDR_FORMAT));
      const radius = TUNING.bloom.kernelRadii[index];
      const level = {
        horizontal,
        vertical,
        horizontalGroup: blur(input, horizontal, [1, 0], radius),
        verticalGroup: blur(horizontal, vertical, [0, 1], radius),
      };
      input = vertical;
      return level;
    });

    const { particles: p } = TUNING;
    const camera = oceanCamera(width, height);
    device.queue.writeBuffer(particlesBuffer, 0, new Float32Array([
      ...camera.view,
      ...camera.projection,
      width, height, 1, RES,
      sim.worldSize, sim.displacementScale, p.pointSize, 0,
      p.fadeNear, p.fadeFar, p.fadePower, 0,
      ...p.oceanColor,
      ...p.neonColor,
      ...p.foamColor,
    ]));

    screen = {
      textures,
      scene,
      bright,
      composite,
      levels,
      brightGroup: bind(brightFx, [brightBuffer, scene, linearSampler]),
      compositeGroup: bind(compositeFx, [compositeBuffer, ...levels.map((l) => l.vertical), linearSampler]),
      presentGroup: bind(presentFx, [scene, composite, linearSampler]),
    };
  }

  // Tamaño en píxeles del dispositivo, con la densidad entre 1 y 1,6 (como
  // el original)
  function fit() {
    const dpr = Math.min(1.6, Math.max(1, window.devicePixelRatio || 1));
    const width = Math.max(1, Math.round(section.clientWidth * dpr));
    const height = Math.max(1, Math.round(section.clientHeight * dpr));
    if (screen && canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    buildScreen(width, height);
  }
  fit();

  const pass = (encoder, view, pipeline, group, vertices = 3, instances = 1) => {
    const p = encoder.beginRenderPass({
      colorAttachments: [{ view, clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: "clear", storeOp: "store" }],
    });
    p.setPipeline(pipeline);
    if (group) p.setBindGroup(0, group);
    p.draw(vertices, instances);
    p.end();
  };

  // Un cuadro: el mismo orden de pasadas que renderGraph del original
  function render(seconds) {
    const time = seconds * sim.timeScale * sim.spectrumTimeScale;
    device.queue.writeBuffer(spectrumBuffer, 0, new Float32Array([RES, sim.oceanSize, time, sim.choppiness]));
    const encoder = device.createCommandEncoder();
    if (needsInitialSpectrum) {
      pass(encoder, simTex.noise.createView(), noiseFx, null);
      pass(encoder, simTex.h0.createView(), initialFx, initialBind);
      needsInitialSpectrum = false;
    }
    pass(encoder, simTex.spectrum.createView(), spectrumFx, spectrumBind);
    for (const stage of ifft) pass(encoder, stage.output.createView(), ifftFx, stage.group);
    pass(encoder, simTex.normalFoam.createView(), normalsFx, normalsBind);
    pass(encoder, screen.scene.createView(), particlesFx, particlesBind, 6, RES * RES);
    pass(encoder, screen.bright.createView(), brightFx, screen.brightGroup);
    for (const level of screen.levels) {
      pass(encoder, level.horizontal.createView(), blurFx, level.horizontalGroup);
      pass(encoder, level.vertical.createView(), blurFx, level.verticalGroup);
    }
    pass(encoder, screen.composite.createView(), compositeFx, screen.compositeGroup);
    pass(encoder, context.getCurrentTexture().createView(), presentFx, screen.presentGroup);
    device.queue.submit([encoder.finish()]);
  }

  // Primer cuadro ya, para saber que anda antes de dar por buena la
  // versión WebGPU (un error de validación acá pasa a WebGL)
  device.pushErrorScope("validation");
  render(0);
  const error = await device.popErrorScope();
  if (error) {
    device.destroy();
    throw new Error(error.message);
  }

  // Corre solo mientras la sección se ve; el tiempo sigue de donde quedó
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  const loop = (now) => {
    elapsed += Math.min(0.05, (now - last) / 1000);
    last = now;
    render(elapsed);
    raf = requestAnimationFrame(loop);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    } else if (!entry.isIntersecting && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  visibility.observe(section);
  const resize = new ResizeObserver(fit);
  resize.observe(section);

  return () => {
    cancelAnimationFrame(raf);
    visibility.disconnect();
    resize.disconnect();
    device.destroy();
  };
}
