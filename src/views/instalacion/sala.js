/* ============================================
   Views — Instalación
   ============================================ */

// Arma la sala: paredes, techo, piso, luces y una escultura de bloques con su
// pecera por terrario. La cámara y el recorrido están en escena.js.
//
// Para que se vea real y ande bien en el celular:
//   · paredes y techo no reciben luces: su luz y sus sombras están pintadas
//   · el piso y los bloques sí: un foco con sombra por escultura (las sombras
//     se calculan una sola vez, porque nada se mueve)
//   · el reflejo del piso es una copia de todo, dada vuelta, debajo de un piso
//     apenas transparente
//   · de noche se apaga todo lo pintado y la luz ambiente, y queda cada foco
//     sobre su pecera, con su haz (ambiente)

import { recortar } from "./recorte.js";

const ALTO = 3.4;
const PECERA = 0.66;      // ancho de cada pecera
// Cuánta luz queda de noche (en color lineal: 0.009 se ve como un 9%)
const PENUMBRA = 0.009;   // lo pintado: paredes, techo, zócalos, cuadros
const PISO_NOCHE = 0.11;  // la madera bajo los focos
const PISO_PAREJO = 0.035; // y lo poco que se ve fuera de ellos
// El foco de cada escultura: cuánto abre y a qué altura apunta. De noche se
// cierra sobre la pecera
const FOCO_DIA = { angulo: 0.52, penumbra: 0.75, mira: 0.8 };
const FOCO_NOCHE = { angulo: 0.27, penumbra: 0.65, mira: 1.25 };

// Los colores de la sala (son parte de la escena, no de la interfaz: no
// cambian con el tema)
const PARED = "#b9b1a7", TECHO = "#bfb8ad", ZOCALO = 0xe9e5dd, BLOQUE = 0xf6f5f2,
  RIEL = 0xe9e6df, LUZ = 0xffeeda, FONDO = 0x8d8479, FONDO_NOCHE = 0x070606;

// El haz de un foco: un cono suave, más denso al centro y junto a la lámpara
const HAZ_VERTICE = `
  varying vec2 vUv; varying vec3 vNormal2; varying vec3 vVista;
  void main() {
    vUv = uv;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vNormal2 = normalMatrix * normal;
    vVista = -p.xyz;
    gl_Position = projectionMatrix * p;
  }`;
const HAZ_FRAGMENTO = `
  uniform float fuerza;
  varying vec2 vUv; varying vec3 vNormal2; varying vec3 vVista;
  void main() {
    float centro = pow(abs(dot(normalize(vNormal2), normalize(vVista))), 2.5);
    gl_FragColor = vec4(vec3(1.0, 0.9, 0.74), centro * smoothstep(0.0, 1.0, vUv.y) * fuerza);
  }`;

// Las esculturas, copiadas de la instalación. Cada bloque:
// [ancho, alto, profundo, x, y de su base, esquina rota]
const ESCULTURAS = [
  [[0.48, 1.05, 0.42, 0, 0, "arriba-der"]],
  [[0.2, 0.78, 0.34, -0.115, 0], [0.2, 0.78, 0.34, 0.115, 0], [0.44, 0.44, 0.36, 0, 0.78, "arriba-izq"]],
  [[0.46, 0.68, 0.4, 0, 0, "arriba-izq"], [0.36, 0.34, 0.34, 0.02, 0.68]],
  [[0.15, 0.85, 0.3, -0.14, 0], [0.15, 0.85, 0.3, 0.14, 0], [0.42, 0.36, 0.34, 0, 0.85, "abajo-der"]],
];

// Un lienzo pintado al vuelo, para las texturas
function lienzo(ancho, alto, pintar) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(ancho);
  canvas.height = Math.round(alto);
  pintar(canvas.getContext("2d"), canvas.width, canvas.height);
  return canvas;
}

// Números "al azar" pero siempre iguales: la sala no cambia entre visitas
function azar(semilla) {
  return () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
}

// Mancha ovalada que se desvanece (luz o sombra)
function ovalo(c, x, y, rx, ry, color, fuerza) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const degrade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  degrade.addColorStop(0, `rgba(${color},${fuerza})`);
  degrade.addColorStop(0.55, `rgba(${color},${fuerza * 0.45})`);
  degrade.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = degrade;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Sombra que entra desde un borde del lienzo
function borde(c, w, h, lado, largo, fuerza) {
  const [x0, y0, x1, y1] = {
    izq: [0, 0, largo, 0], der: [w, 0, w - largo, 0], arriba: [0, 0, 0, largo], abajo: [0, h, 0, h - largo],
  }[lado];
  const degrade = c.createLinearGradient(x0, y0, x1, y1);
  degrade.addColorStop(0, `rgba(45,34,24,${fuerza})`);
  degrade.addColorStop(0.35, `rgba(45,34,24,${fuerza * 0.35})`);
  degrade.addColorStop(1, "rgba(45,34,24,0)");
  c.fillStyle = degrade;
  c.fillRect(0, 0, w, h);
}

export function armarSala({ THREE, renderer, scene, terrarios, cuadros, alCargar }) {
  const anisotropia = renderer.capabilities.getMaxAnisotropy();
  const textura = (fuente, repetir) => {
    const t = new THREE.CanvasTexture(fuente);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropia;
    if (repetir) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repetir);
    }
    return t;
  };

  // ---- Dónde va cada cosa ----
  const n = terrarios.length;
  const ronda = 2.2 + Math.max(0, n - 4) * 0.25;
  const medio = ronda + 2.3;              // media sala, a lo ancho
  const atras = -(ronda + 2.1);
  const frente = 13;                      // detrás de la vista general
  const fondo = frente - atras, centroZ = (frente + atras) / 2;

  // La primera al frente (mirando a la entrada) y las demás en ronda
  const angulo = (i) => -(2 * Math.PI * i) / n;
  const lugar = (i) => new THREE.Vector3(Math.sin(angulo(i)) * ronda, 0, Math.cos(angulo(i)) * ronda);

  // Algo pintado, sin luces y con el color tal cual
  const pintado = (opciones) => new THREE.MeshBasicMaterial({ toneMapped: false, ...opciones });
  const velo = (map, opciones) => pintado({ map, transparent: true, depthWrite: false, ...opciones });

  function malla(geometry, material, x = 0, y = 0, z = 0, padre = scene) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    padre.add(mesh);
    return mesh;
  }
  const caja = (w, h, d, material, x, y, z, padre) => malla(new THREE.BoxGeometry(w, h, d), material, x, y, z, padre);
  function plano(w, h, material, x, y, z, rx = 0, ry = 0, padre = scene) {
    const mesh = malla(new THREE.PlaneGeometry(w, h), material, x, y, z, padre);
    mesh.rotation.set(rx, ry, 0);
    return mesh;
  }
  // La copia dada vuelta, para el reflejo del piso
  function reflejar(mesh) {
    const copia = mesh.clone();
    copia.position.y *= -1;
    copia.scale.y = -1;
    scene.add(copia);
    return copia;
  }

  // ---- Paredes: color, luz de los focos, rincones y grano del revoque ----
  const grano = azar(3);
  const ruido = lienzo(256, 256, (c) => {
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = grano() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(40,30,20,0.035)";
      c.fillRect(grano() * 256, grano() * 256, 1.5, 1.5);
    }
  });
  const PX = 110;   // px de textura por metro
  function pared(ancho, luces) {
    const t = textura(lienzo(ancho * PX, ALTO * PX, (c, w, h) => {
      c.fillStyle = PARED;
      c.fillRect(0, 0, w, h);
      // x: metros desde el centro de la pared
      for (const [x, fuerza] of luces) {
        ovalo(c, w / 2 + x * PX, h * 0.34, 1.9 * PX, 2.3 * PX, "255,236,204", fuerza);
        ovalo(c, w / 2 + x * PX, h * 0.2, 0.75 * PX, 1.1 * PX, "255,240,214", fuerza * 0.6);
      }
      borde(c, w, h, "arriba", h * 0.3, 0.34);
      borde(c, w, h, "abajo", h * 0.42, 0.22);
      borde(c, w, h, "izq", 1.6 * PX, 0.38);
      borde(c, w, h, "der", 1.6 * PX, 0.38);
      c.fillStyle = c.createPattern(ruido, "repeat");
      c.fillRect(0, 0, w, h);
    }));
    return pintado({ map: t });
  }
  // En las paredes de los costados la x de la textura es la z de la sala
  const zLocal = (z, s) => (z - centroZ) * s;
  const paredes = [
    plano(medio * 2, ALTO, pared(medio * 2, [[0, 0.7], [-medio * 0.62, 0.45], [medio * 0.62, 0.45]]), 0, ALTO / 2, atras),
    plano(fondo, ALTO, pared(fondo, [[zLocal(-1.5, 1), 0.75], [zLocal(1.4, 1), 0.5], [zLocal(5, 1), 0.35]]),
      -medio, ALTO / 2, centroZ, 0, Math.PI / 2),
    plano(fondo, ALTO, pared(fondo, [[zLocal(-1, -1), 0.65], [zLocal(2.5, -1), 0.45]]),
      medio, ALTO / 2, centroZ, 0, -Math.PI / 2),
  ];
  paredes.forEach(reflejar);

  // ---- Techo ----
  plano(medio * 2, fondo, pintado({
    map: textura(lienzo(512, 1024, (c, w, h) => {
      c.fillStyle = TECHO;
      c.fillRect(0, 0, w, h);
      const fila = h * ((0 - atras) / fondo);     // donde cuelgan los rieles
      ovalo(c, w / 2, h - fila, w * 0.55, h * 0.2, "255,238,208", 0.75);
      borde(c, w, h, "izq", w * 0.16, 0.34);
      borde(c, w, h, "der", w * 0.16, 0.34);
      borde(c, w, h, "abajo", h * 0.12, 0.34);
    })),
  }), 0, ALTO, centroZ, Math.PI / 2);

  // ---- Zócalo, moldura y el enchufe del rincón ----
  const blanco = pintado({ color: 0xcfcac0 });
  const sombraZocalo = pintado({ color: 0x8b8379 });
  for (const s of [-1, 1]) {
    reflejar(caja(0.035, 0.12, fondo, blanco, s * (medio - 0.017), 0.06, centroZ));
    caja(0.02, 0.035, fondo, sombraZocalo, s * (medio - 0.01), ALTO - 0.018, centroZ);
  }
  reflejar(caja(medio * 2, 0.12, 0.035, pintado({ color: ZOCALO }), 0, 0.06, atras + 0.017));
  caja(medio * 2, 0.035, 0.02, sombraZocalo, 0, ALTO - 0.018, atras + 0.01);
  caja(0.13, 0.13, 0.014, pintado({ color: 0xc9c2b7 }), -medio + 0.55, 0.42, atras + 0.008);
  for (const dx of [-0.02, 0.02]) caja(0.012, 0.03, 0.004, sombraZocalo, -medio + 0.55 + dx, 0.42, atras + 0.017);

  // ---- Los dos cuadros chicos de la pared izquierda ----
  const cargador = new THREE.TextureLoader();
  cuadros.slice(0, 2).forEach((foto, i) => {
    const x = -medio, z = -1.15 - i * 0.68, y = 1.92;
    plano(0.8, 0.95, velo(textura(lienzo(128, 160, (c) => ovalo(c, 64, 86, 52, 66, "35,26,18", 0.7)))),
      x + 0.008, y - 0.04, z, 0, Math.PI / 2);
    caja(0.035, 0.66, 0.54, pintado({ color: 0x191512 }), x + 0.022, y, z);
    plano(0.49, 0.61, pintado({ color: 0xe9e3d8 }), x + 0.041, y, z, 0, Math.PI / 2);
    const lamina = plano(0.4, 0.4, pintado({ color: 0xe4ded2 }), x + 0.043, y + 0.03, z, 0, Math.PI / 2);
    cargador.load(foto, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = anisotropia;
      lamina.material.map = t;
      lamina.material.needsUpdate = true;
      alCargar();
    });
  });

  // ---- Piso de roble: tablas angostas a lo ancho, lustrado ----
  const tonos = ["#aa8054", "#b78d5f", "#9f774d", "#ae8457", "#c09769", "#a57b50"];
  const tablas = azar(7);
  const vetas = lienzo(1024, 1024, (c, lado) => {
    for (let y = 0; y < lado; y += 64) {
      for (let x = -tablas() * 500; x < lado;) {
        const ancho = 300 + tablas() * 520;
        c.fillStyle = tonos[Math.floor(tablas() * tonos.length)];
        c.fillRect(x, y, ancho, 64);
        for (let v = 0; v < 14; v++) {
          const veta = y + 4 + tablas() * 56;
          c.strokeStyle = tablas() < 0.7 ? "rgba(65,34,12,0.2)" : "rgba(255,214,160,0.13)";
          c.lineWidth = 0.6 + tablas() * 1.8;
          c.beginPath();
          c.moveTo(x, veta);
          c.bezierCurveTo(x + ancho * 0.3, veta - 8 + tablas() * 16, x + ancho * 0.65, veta - 8 + tablas() * 16, x + ancho, veta);
          c.stroke();
        }
        c.fillStyle = "rgba(40,20,6,0.55)";       // las juntas
        c.fillRect(x, y, 2.5, 64);
        x += ancho;
      }
      c.fillStyle = "rgba(40,20,6,0.5)";
      c.fillRect(0, y, lado, 2);
    }
  });
  const vueltas = [(medio * 2) / 1.7, fondo / 1.7];
  const piso = plano(medio * 2, fondo, new THREE.MeshStandardMaterial({
    map: textura(vetas, vueltas), roughness: 0.34, transparent: true, opacity: 0.79,
  }), 0, 0, centroZ, -Math.PI / 2);
  piso.material.emissive.set(0x000000);
  piso.material.emissiveMap = piso.material.map;
  piso.receiveShadow = true;
  piso.renderOrder = -2;

  // La sombra suave donde el piso se junta con las paredes
  const rincon = textura(lienzo(16, 128, (c, w, h) => borde(c, w, h, "arriba", h, 0.6)));
  const contraPared = (largo, x, z, giro) => {
    const tira = plano(largo, 0.7, velo(rincon), x, 0.003, z, -Math.PI / 2);
    tira.rotation.z = giro;
    tira.renderOrder = -1;
  };
  contraPared(medio * 2, 0, atras + 0.35, 0);
  contraPared(fondo, -medio + 0.35, centroZ, Math.PI / 2);
  contraPared(fondo, medio - 0.35, centroZ, -Math.PI / 2);

  // ---- Luces: ambiente tenue y un foco por escultura ----
  const cielo = new THREE.HemisphereLight(0xfff4e4, 0x8d745a, 1.35);
  scene.add(cielo);
  const relleno = new THREE.DirectionalLight(0xdfe6ff, 0.35);   // un toque frío, del otro lado
  relleno.position.set(-3, 3, 4);
  scene.add(relleno);

  const riel = pintado({ color: RIEL });
  const carcasa = new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: 0.55 });
  const lente = pintado({ color: 0xfff3dc });
  lente.userData.propio = true;            // la lámpara no se apaga de noche
  const focos = [];
  const haces = [];
  const haz = new THREE.ShaderMaterial({
    uniforms: { fuerza: { value: 0 } }, vertexShader: HAZ_VERTICE, fragmentShader: HAZ_FRAGMENTO,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const resplandor = new THREE.SpriteMaterial({
    map: textura(lienzo(128, 128, (c) => ovalo(c, 64, 64, 64, 64, "255,228,184", 1))),
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.28, toneMapped: false,
  });
  caja(ronda * 2.3, 0.04, 0.07, riel, 0, ALTO - 0.025, 0);
  caja(0.07, 0.04, ronda * 2 + 1.6, riel, 0, ALTO - 0.025, 0.55);

  // Una lata de foco, colgada en `desde` y apuntando a `hacia`
  function lata(desde, hacia) {
    const foco = new THREE.Group();
    foco.position.copy(desde);
    foco.lookAt(hacia);
    const cuerpo = malla(new THREE.CylinderGeometry(0.065, 0.055, 0.17, 20), carcasa, 0, 0, 0, foco);
    cuerpo.rotation.x = Math.PI / 2;
    malla(new THREE.CircleGeometry(0.05, 20), lente, 0, 0, 0.087, foco);
    const brillo = new THREE.Sprite(resplandor);
    brillo.scale.set(0.32, 0.32, 1);
    brillo.position.z = 0.1;
    foco.add(brillo);
    scene.add(foco);
    caja(0.025, ALTO - desde.y, 0.025, riel, desde.x, (ALTO + desde.y) / 2, desde.z);
  }

  for (let i = 0; i < n; i++) {
    const donde = lugar(i);
    // El foco cuelga del lado desde donde se mira (la primera, desde afuera)
    const haciaAfuera = donde.clone().normalize().multiplyScalar(i === 0 ? 1.15 : -1.15);
    const desde = donde.clone().add(haciaAfuera).setY(ALTO - 0.24);
    const hacia = donde.clone().setY(FOCO_DIA.mira);
    lata(desde, hacia);

    const spot = new THREE.SpotLight(LUZ, 17, 9, FOCO_DIA.angulo, FOCO_DIA.penumbra, 1.7);
    spot.position.copy(desde);
    spot.target.position.copy(hacia);
    spot.castShadow = i < 8;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.camera.near = 0.6;
    spot.shadow.camera.far = 8;
    spot.shadow.radius = 5;
    spot.shadow.bias = -0.0004;
    scene.add(spot, spot.target);
    focos.push(spot);

    // El haz va de la lámpara a la pecera
    const punta = donde.clone().setY(FOCO_NOCHE.mira - 0.15);
    const largo = desde.distanceTo(punta);
    const cono = malla(new THREE.CylinderGeometry(0.045, 0.34, largo, 32, 1, true), haz);
    cono.position.copy(desde).add(punta).multiplyScalar(0.5);
    cono.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), desde.clone().sub(punta).normalize());
    cono.visible = false;
    haces.push(cono);
  }
  // Focos apagados hacia el fondo, como en la sala real
  lata(new THREE.Vector3(-ronda * 0.9, ALTO - 0.24, 0), new THREE.Vector3(-medio, 1.4, -1.6));
  lata(new THREE.Vector3(ronda * 0.9, ALTO - 0.24, 0), new THREE.Vector3(medio, 1.4, -0.6));

  // ---- Bloques de hormigón liviano: blancos, porosos, con marcas de sierra ----
  const poros = azar(11);
  const superficie = lienzo(512, 512, (c, lado) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, lado, lado);
    for (let y = 0; y < lado; y += 5) {           // las marcas de la sierra
      c.fillStyle = `rgba(100,94,84,${poros() * 0.06})`;
      c.fillRect(0, y, lado, 1 + poros() * 2.5);
    }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = `rgba(90,84,74,${0.04 + poros() * 0.14})`;
      const r = poros() < 0.985 ? 0.6 + poros() * 1.1 : 2 + poros() * 2.5;
      c.beginPath();
      c.arc(poros() * lado, poros() * lado, r, 0, 2 * Math.PI);
      c.fill();
    }
  });
  const hormigon = new THREE.MeshStandardMaterial({
    color: BLOQUE, map: textura(superficie, [1.6, 1.6]), bumpMap: textura(superficie, [1.6, 1.6]),
    bumpScale: 0.6, roughness: 0.95,
  });
  const hormigonReflejo = pintado({ color: 0xd8d2c6, map: hormigon.map });

  function bloque([w, h, d, x, y, rota], padre) {
    const m = w / 2, c = Math.min(w, h) * 0.3;
    // El frente del bloque, con una esquina cortada si está rota
    const puntos = [[-m, 0], [m, 0], [m, h], [-m, h]];
    if (rota === "arriba-der") puntos.splice(2, 1, [m, h - c * 1.6], [m - c * 0.45, h - c * 0.55], [m - c, h]);
    if (rota === "arriba-izq") puntos.splice(3, 1, [-m + c, h], [-m + c * 0.4, h - c * 0.6], [-m, h - c * 1.4]);
    if (rota === "abajo-der") puntos.splice(1, 1, [m - c, 0], [m - c * 0.35, c * 0.3], [m, c * 0.8]);
    const forma = new THREE.Shape(puntos.map(([px, py]) => new THREE.Vector2(px, py)));
    const canto = 0.009;
    const geometry = new THREE.ExtrudeGeometry(forma, {
      depth: d - canto * 2, bevelThickness: canto, bevelSize: canto, bevelOffset: -canto, bevelSegments: 2,
    });
    geometry.translate(0, 0, -d / 2 + canto);
    const mesh = malla(geometry, hormigon, x, y, 0, padre);
    mesh.castShadow = mesh.receiveShadow = true;
  }

  // La sombra apretada justo donde un bloque toca el piso
  const contacto = textura(lienzo(128, 128, (c) => {
    c.shadowColor = "rgba(30,18,6,0.95)";
    c.shadowBlur = 22;
    c.shadowOffsetX = 200;
    c.fillRect(32 - 200, 32, 64, 64);
  }));
  const apoyo = velo(textura(lienzo(128, 128, (c) => ovalo(c, 64, 64, 64, 64, "40,28,18", 0.85))));

  // ---- Esculturas y peceras ----
  const peceras = [];
  const reflejos = [];

  // ---- Día o noche: 0 es de día, 1 de noche (lo del medio es el fundido) ----
  let noche = 0;
  const mezcla = (dia, deNoche) => new THREE.Color(dia).lerp(new THREE.Color(deNoche), noche);
  const tonoPeceras = () => {             // bajo su foco siguen iluminadas; el reflejo, apenas
    for (const mesh of peceras) if (mesh.material.map) mesh.material.color.copy(mezcla(0xfff6ea, 0xfff0d6));
    for (const mesh of reflejos) if (mesh.material.map) mesh.material.color.copy(mezcla(0xbcae9c, 0x2a251e));
  };
  function ambiente(valor) {
    noche = valor;
    scene.background = mezcla(FONDO, FONDO_NOCHE);
    cielo.intensity = 1.35 - 1.29 * noche;
    relleno.intensity = 0.35 * (1 - noche);
    const entre = (campo) => FOCO_DIA[campo] + (FOCO_NOCHE[campo] - FOCO_DIA[campo]) * noche;
    for (const foco of focos) {
      foco.intensity = 17 + 13 * noche;
      foco.angle = entre("angulo");
      foco.penumbra = entre("penumbra");
      foco.target.position.y = entre("mira");
      // La sombra ya calculada sigue abarcando lo mismo aunque el foco se cierre
      foco.shadow.focus = FOCO_DIA.angulo / foco.angle;
    }
    resplandor.opacity = 0.28 + 0.45 * noche;
    haz.uniforms.fuerza.value = 0.26 * noche;
    for (const cono of haces) cono.visible = noche > 0;
    // Lo pintado no recibe luces: se apaga bajando su color
    scene.traverse(({ material }) => {
      if (!material?.isMeshBasicMaterial || material.userData.propio) return;
      material.userData.dia ??= material.color.clone();
      material.color.copy(material.userData.dia).multiplyScalar(1 - (1 - PENUMBRA) * noche);
    });
    piso.material.color.setScalar(1 - (1 - PISO_NOCHE) * noche);
    piso.material.emissive.setScalar(PISO_PAREJO * noche);
    tonoPeceras();
  }
  // Para la sombra de la pecera: una esfera que no se ve, solo tapa la luz
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  let terminado = false;

  const pendientes = terrarios.map(({ id, foto, conQr }, i) => {
    const bloques = ESCULTURAS[i % ESCULTURAS.length];
    const donde = lugar(i);
    const escultura = new THREE.Group();
    escultura.position.copy(donde);
    escultura.rotation.y = angulo(i) + (i % 2 ? 0.3 : -0.3);   // de tres cuartos
    bloques.forEach((b) => bloque(b, escultura));
    scene.add(escultura);

    const reflejo = escultura.clone();
    reflejo.scale.y = -1;
    reflejo.traverse((parte) => {
      if (!parte.isMesh) return;
      parte.material = hormigonReflejo;
      parte.castShadow = parte.receiveShadow = false;
    });
    scene.add(reflejo);

    for (const [w, , d, x, y] of bloques) {
      if (y) continue;
      const sombra = plano(w * 2, d * 2, velo(contacto), x, 0.004, 0, -Math.PI / 2, 0, escultura);
      sombra.renderOrder = -1;
    }

    const tope = Math.max(...bloques.map(([, h, , , y]) => y + h));
    plano(PECERA * 0.82, PECERA * 0.52, apoyo, donde.x, tope + 0.002, donde.z, -Math.PI / 2);
    const tapa = malla(new THREE.SphereGeometry(PECERA * 0.36, 16, 12), invisible,
      donde.x, tope + PECERA * 0.36, donde.z);
    tapa.castShadow = true;

    const vacia = () => {
      const material = pintado({ transparent: true, depthWrite: false, opacity: 0 });
      material.userData.propio = true;     // su tono lo pone tonoPeceras
      return material;
    };
    const pecera = malla(new THREE.PlaneGeometry(1, 1), vacia(), donde.x, tope + PECERA * 0.4, donde.z);
    const espejo = malla(new THREE.PlaneGeometry(1, 1), vacia(), donde.x, -pecera.position.y, donde.z);
    espejo.renderOrder = -3;          // se dibuja antes que el piso: queda debajo
    peceras.push(pecera);
    reflejos.push(espejo);

    return recortar(id, foto, conQr).then((recorte) => {
      if (terminado) return;
      const alto = PECERA * (recorte.height / recorte.width);
      const map = textura(recorte);
      for (const mesh of [pecera, espejo]) {
        mesh.geometry.dispose();
        mesh.geometry = new THREE.PlaneGeometry(PECERA, alto);
        mesh.material.map = map;
        mesh.material.opacity = 1;
        mesh.material.needsUpdate = true;
      }
      pecera.position.y = tope + alto / 2 - 0.004;
      espejo.position.y = -pecera.position.y;
      espejo.scale.y = -1;
      tonoPeceras();                       // la luz cálida de la sala
      alCargar();
    });
  });
  Promise.all(pendientes).catch((error) => console.warn("[instalacion] foto", error));

  return {
    peceras, reflejos, angulo, ronda, frente, ambiente, pecera: PECERA,
    fotos: pendientes,      // una promesa por pecera: se cumple cuando ya se ve
    soltar() {
      terminado = true;
      scene.traverse((objeto) => {
        objeto.geometry?.dispose();
        objeto.material?.map?.dispose();
        objeto.material?.bumpMap?.dispose();
        objeto.material?.dispose();
        objeto.shadow?.dispose();
      });
    },
  };
}
