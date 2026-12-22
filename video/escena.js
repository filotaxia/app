/* ============================================
   Video — Escena (WebGL)
   ============================================ */

// Dibuja un "planeta": la textura de una foto recortada por el arco que
// comparten todas las tomas (el borde de vidrio) y, si la toma la tiene,
// una planta de otra foto parada encima, sin su fondo.
// Encima va un tratamiento de imagen: natural, negativo, pantalla LCD…

export const W = 1080;
export const H = 1920;
export const APEX = 990;      // altura del punto más alto del arco
export const R = 1441;        // radio del arco

export const LOOKS = { natural: 0, negativo: 1, lcd: 2, umbral: 3, contorno: 4, trama: 5, gris: 6, curvas: 7 };

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `precision highp float;
uniform sampler2D uG, uP, uS;
uniform vec2 uGs, uPs, uSs;        // tamaño de cada foto, en px
uniform vec4 uGv, uPv, uSv;        // x, y de la foto que cae en el ápice · zoom · giro
uniform float uFill, uShade, uHasS, uMoon, uHasP, uFull, uSpin, uLook, uCell, uGain, uTime, uScan;
uniform vec3 uSky;
const float R = ${R}.0;

float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }

// Catmull-Rom: al ampliar la foto queda más nítida que con el filtro común
vec4 w4(float f){ return vec4(f*(-.5+f*(1.-.5*f)), 1.+f*f*(-2.5+1.5*f), f*(.5+f*(2.-1.5*f)), f*f*(-.5+.5*f)); }
vec3 cubic(sampler2D s, vec2 size, vec2 px){
  vec2 b = floor(px - .5), f = px - .5 - b;
  vec4 wx = w4(f.x), wy = w4(f.y);
  vec3 c = vec3(0.);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    float k = (i==0?wx.x:i==1?wx.y:i==2?wx.z:wx.w) * (j==0?wy.x:j==1?wy.y:j==2?wy.z:wy.w);
    c += k * texture2D(s, (b + vec2(float(i)-1., float(j)-1.) + .5) / size).rgb;
  }
  return clamp(c, 0., 1.);
}
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

// El fondo de las fotos es claro y apenas azulado; todo lo demás es terrario
float backdrop(vec3 c, float from){
  return smoothstep(from, from + .14, lum(c)) * smoothstep(-.03, .015, c.b - c.r);
}

// p: píxeles desde el ápice, y hacia abajo. Devuelve color + cuánto es "cosa"
vec4 scene(vec2 p){
  vec2 center = vec2(0., R);
  float d = R - length(p - center);                       // > 0: adentro del planeta
  float inside = smoothstep(-.8, .8, d);

  vec2 g = rot(p - center, uSpin) + center;               // el suelo gira sobre su centro
  vec3 ground = cubic(uG, uGs, uGv.xy + rot(g, uGv.w) / uGv.z);
  ground *= 1. - .93 * uShade * backdrop(ground, .68);             // entre las hojas, sombra en vez de fondo
  if (uFill > .5) {                                       // a pantalla completa, sin arco
    vec2 far = (p - vec2(0., -30.)) / vec2(900., 1500.);
    return vec4(ground * (1.08 - .5 * dot(far, far)), 1.);
  }
  float depth = clamp(d / 900., 0., 1.);
  ground *= mix(1.12, .5, depth);                         // la luz viene de arriba
  ground *= mix(.5, 1., smoothstep(0., 26., d));          // canto oscuro del vidrio
  ground += .5 * exp(-pow((d - 5.) / 3.5, 2.)) * exp(-pow((p.x + 160.) / 330., 2.)); // brillo
  // como una luna: la luz entra desde la izquierda
  ground *= mix(1., .02 + 1.35 * smoothstep(260., -260., p.x + .35 * d - (uMoon - .5) * 2000.), step(-1., uMoon));
  vec3 sky = uSky;
  if (uHasS > .5) sky = cubic(uS, uSs, uSv.xy + rot(p, uSv.w) / uSv.z) * mix(1., .35, smoothstep(-500., 0., p.y));
  vec4 o = vec4(mix(sky, ground, inside), max(inside, uHasS));

  if (uHasP > .5) {
    vec2 px = uPv.xy + rot(p, uPv.w) / uPv.z;
    vec2 uv = px / uPs;
    if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
      vec3 c = cubic(uP, uPs, px);
      // arriba de todo asoma el borde del vidrio, más oscuro: también se va
      float glass = smoothstep(.0, .03, c.b - max(c.r, c.g)) * (1. - smoothstep(.14, .22, uv.y));
      float a = 1. - max(backdrop(c, .60), glass);
      if (uFull > .5) a = 1.;
      a *= smoothstep(0., .10, 1. - uv.y);                // se funde con el suelo
      a *= smoothstep(0., .02, uv.x) * smoothstep(0., .02, 1. - uv.x);
      c *= mix(1., .5, clamp(d / 900., 0., 1.));
      o = vec4(mix(o.rgb, c, a), max(o.a, a));
    }
  }
  return o;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec2 p = vec2(gl_FragCoord.x - ${W / 2}.0, ${H}.0 - gl_FragCoord.y - ${APEX}.0);
  vec3 c;
  if (uLook > 1.5 && uLook < 2.5) {                       // pantalla LCD en grises
    vec2 cell = floor(p / uCell) + .5, f = fract(p / uCell);
    vec4 s = scene(cell * uCell);
    float l = pow(lum(s.rgb), .85) * uGain;
    float band = exp(-pow((p.y - uScan) / 120., 2.));     // la lectura que baja
    l *= 1. + .6 * band;
    float grid = smoothstep(0., .22, f.x) * smoothstep(0., .30, f.y);
    c = mix(uSky, vec3(l) * mix(.42, 1.08, grid), s.a);
  } else if (uLook > 4.5 && uLook < 5.5) {                // trama de puntos
    vec2 r = rot(p, .6);
    vec2 cell = floor(r / uCell) + .5, f = fract(r / uCell) - .5;
    vec4 s = scene(rot(cell * uCell, -.6));
    float l = lum(s.rgb) * uGain * s.a;
    float rad = .72 * sqrt(clamp(l, 0., 1.));
    c = vec3(1. - smoothstep(rad - .1, rad + .02, length(f)));
  } else {
    vec4 s = scene(p);
    float l = lum(s.rgb);
    if (uLook < .5) c = s.rgb * uGain;
    else if (uLook < 1.5) c = mix(uSky, vec3(pow(1. - l, 1.9)) * uGain, s.a);
    else if (uLook < 3.5) c = mix(uSky, vec3(smoothstep(.36, .40, l * uGain)), s.a);
    else if (uLook < 4.5) {                               // solo los contornos
      float e = 2.2;
      float gx = lum(scene(p + vec2(e, 0.)).rgb) - lum(scene(p - vec2(e, 0.)).rgb);
      float gy = lum(scene(p + vec2(0., e)).rgb) - lum(scene(p - vec2(0., e)).rgb);
      c = vec3(smoothstep(.10, .34, length(vec2(gx, gy)) * uGain));
    } else if (uLook > 6.5) {                             // curvas de nivel, como un mapa
      // relieve = la foto muy desenfocada; el mismo desenfoque da la pendiente,
      // y con ella la línea sale igual de gruesa en todos lados
      float m = 0., sum = 0.;
      vec2 slope = vec2(0.);
      for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
        vec2 o = vec2(float(i), float(j)) * 11.;
        float w = exp(-dot(o, o) / 700.), v = lum(scene(p + o).rgb);
        m += w * v; slope += w * v * o / 350.; sum += w;
      }
      float k = 15. * uGain;
      float line = abs(fract(m / sum * k + uTime * .5) - .5) / max(length(slope) / sum * k, .0004);
      c = vec3(1. - smoothstep(1.2, 2.6, line)) * s.a;
    } else c = mix(uSky, vec3(l) * uGain, s.a);
  }
  c += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .035;  // grano
  gl_FragColor = vec4(c, 1.);
}`;

// capas: los videos de las 4 capas, cada uno como una hoja de cuadros
// { url, cols, count, fps, w, h }
export async function createScene(urls, capas = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false });

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "a");
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(program, name);
  const photos = await Promise.all(urls.map(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    // WebGL 1 no repite texturas que no sean potencia de 2: se pasa a 2048×1024
    // conservando las medidas originales para el encuadre
    const pot = document.createElement("canvas");
    pot.width = 2048;
    pot.height = 1024;
    const ctx = pot.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, 2048, 1024);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pot);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    return { texture, w: image.naturalWidth, h: image.naturalHeight };
  }));

  const videos = {};
  await Promise.all(Object.entries(capas).map(async ([name, capa]) => {
    const image = new Image();
    image.src = capa.url;
    await image.decode();
    const frame = document.createElement("canvas");
    frame.width = frame.height = 1024;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    videos[name] = { ...capa, image, frame, ctx: frame.getContext("2d"), texture };
  }));

  // Pone en la textura el cuadro del segundo `seg` (mezcla los dos vecinos,
  // porque los videos tienen menos cuadros por segundo que este)
  function showFrame(video, seg) {
    const at = Math.min(video.count - 1, Math.max(0, seg * video.fps));
    const a = Math.floor(at), b = Math.min(video.count - 1, a + 1);
    for (const [index, alpha] of [[a, 1], [b, at - a]]) {
      video.ctx.globalAlpha = alpha;
      video.ctx.drawImage(video.image, (index % video.cols) * video.w, Math.floor(index / video.cols) * video.h,
        video.w, video.h, 0, 0, 1024, 1024);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video.frame);
  }

  // Una capa puede ser una foto (`foto`) o un video (`capa` + `seg`).
  // lleno: el suelo ocupa toda la pantalla, sin arco ni cielo
  // ground / plant / cielo: { foto, x, y, zoom, giro } (x, y de 0 a 1);
  // sombra: oscurece el fondo que se ve entre las hojas
  function draw({ ground, plant = null, cielo = null, luna = -9, lleno = false, full = false, look = "natural", sky = [0, 0, 0],
    spin = 0, cell = 9, gain = 1, scan = -9999, time = 0 }) {
    const bind = (unit, sampler, size, view, layer) => {
      const photo = layer.capa ? videos[layer.capa] : photos[layer.foto];
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, photo.texture);
      if (layer.capa) showFrame(photo, layer.seg ?? 0);
      gl.uniform1i(u(sampler), unit);
      gl.uniform2f(u(size), photo.w, photo.h);
      gl.uniform4f(u(view), layer.x * photo.w, layer.y * photo.h, layer.zoom, layer.giro ?? 0);
    };
    bind(0, "uG", "uGs", "uGv", ground);
    bind(1, "uP", "uPs", "uPv", plant ?? ground);
    bind(2, "uS", "uSs", "uSv", cielo ?? ground);
    const values = { uFill: lleno ? 1 : 0, uHasS: cielo ? 1 : 0, uMoon: luna, uShade: ground.sombra ? 1 : 0, uHasP: plant ? 1 : 0, uFull: full ? 1 : 0, uSpin: spin, uLook: LOOKS[look],
      uCell: cell, uGain: gain, uTime: time, uScan: scan };
    for (const [name, value] of Object.entries(values)) gl.uniform1f(u(name), value);
    gl.uniform3f(u("uSky"), ...sky);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }

  return { canvas, draw };
}
