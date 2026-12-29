/* ============================================
   Views — Instalación
   ============================================ */

// Recorta la pecera de la foto de un terrario para apoyarla en la sala.
// Las fotos tienen todas el mismo encuadre (cuadradas, fondo claro): se
// sigue el contorno del vidrio y, adentro, lo que es igual al fondo queda
// casi transparente (es vidrio: se ve la pared a través) y el resto opaco.
// El filo claro que rodea a piedras y plantas (mezcla con el fondo de la
// foto) se saca: sobre la sala de noche se veía como un borde blanco.

// El contorno de cada pecera, en px de una foto de 800×800:
// [borde arriba, borde izq, borde der, lo más ancho: izq, der y altura,
//  base: altura, izq, der]
const CONTORNOS = {
  "01": [133, 160, 630, 57, 737, 385, 692, 290, 500],
  "02": [122, 162, 632, 50, 748, 395, 708, 300, 500],
  "03": [114, 150, 642, 40, 741, 375, 703, 285, 505],
  "04": [112, 158, 634, 46, 746, 370, 698, 290, 500],
};
const CONTORNO = CONTORNOS["04"];   // uno nuevo sin el suyo

// Las fotos con QR (assets/images/instalacion/) tienen otro encuadre, el de
// la foto de Conectar: la pecera más chica dentro del cuadro
const CONTORNOS_QR = {
  "01": [167, 194, 597, 101, 690, 380, 638, 300, 495],
  "02": [156, 200, 590, 101, 690, 380, 638, 300, 495],
  "03": [173, 195, 593, 101, 690, 385, 638, 300, 495],
  "04": [153, 200, 593, 102, 688, 380, 638, 300, 495],
};
// El cuadrado del QR en esas fotos, en px de una foto de 800×800
const QR = { x: 365, y: 550, lado: 62 };

const VIDRIO = 0.14;                // cuánto se ve el vidrio vacío

const cargar = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";    // las fotos subidas al panel vienen de Supabase
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
  img.src = src;
});

// Cada valor pasa a ser el menor (o el mayor) de los que tiene a `r` px:
// primero por filas y después por columnas
function filtrar(valores, ancho, alto, r, elegir) {
  const pasada = (desde, largo, paso, lineas, salto) => {
    const salida = new Float32Array(desde.length);
    for (let l = 0; l < lineas; l++) {
      for (let k = 0; k < largo; k++) {
        let v = desde[l * salto + k * paso];
        for (let d = Math.max(0, k - r); d <= Math.min(largo - 1, k + r); d++) v = elegir(v, desde[l * salto + d * paso]);
        salida[l * salto + k * paso] = v;
      }
    }
    return salida;
  };
  return pasada(pasada(valores, ancho, 1, alto, ancho), alto, ancho, ancho, 1);
}

// → canvas con la pecera sola, ajustado a su contorno
export async function recortar(id, foto, conQr = false) {
  const img = await cargar(foto);
  const [arriba, bi, bd, izq, der, medio, base, pi, pd] = (conQr ? CONTORNOS_QR : CONTORNOS)[id] ?? CONTORNO;
  // Las fotos más grandes se recortan con su detalle (si no, el QR no se lee)
  const escala = Math.min(2, Math.max(1, img.naturalWidth / 800));

  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round((der - izq) * escala);
  lienzo.height = Math.round((base - arriba + 8) * escala);
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.scale(escala, escala);
  ctx.translate(-izq, -(arriba - 8));

  // Cuánto se curva el contorno: ancho de los tiradores de la boca, los
  // hombros, la panza y el pie (la pecera de las fotos con QR es más chica)
  const [boca, cuello, hombro, panza, pie] = conQr ? [42, 50, 84, 105, 50] : [60, 70, 110, 170, 100];

  ctx.beginPath();
  ctx.moveTo(bi, arriba);
  ctx.quadraticCurveTo(400, arriba - 14, bd, arriba);                    // boca
  ctx.bezierCurveTo(bd + boca, arriba + cuello, der, medio - hombro, der, medio);
  ctx.bezierCurveTo(der, medio + panza, pd + pie, base, pd, base);
  ctx.lineTo(pi, base);
  ctx.bezierCurveTo(pi - pie, base, izq, medio + panza, izq, medio);
  ctx.bezierCurveTo(izq, medio - hombro, bi - boca, arriba + cuello, bi, arriba);
  ctx.clip();
  ctx.drawImage(img, 0, 0, 800, 800);

  // El fondo cambia de arriba a abajo: se lee en cada fila, a los dos costados
  const fondo = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  fondo.canvas.width = fondo.canvas.height = 800;
  fondo.drawImage(img, 0, 0, 800, 800);
  const costados = fondo.getImageData(0, 0, 800, 800).data;
  const colorEn = (x, y) => [0, 1, 2].map((c) => costados[(y * 800 + x) * 4 + c]);

  const { width: ancho, height: alto } = lienzo;
  const datos = ctx.getImageData(0, 0, ancho, alto);
  const px = datos.data;
  const solido = new Float32Array(ancho * alto);     // piedra, tierra, planta
  const reflejo = new Float32Array(ancho * alto);    // brillos del vidrio
  const claro = new Uint8Array(ancho * alto);        // parecido al fondo o más claro
  for (let j = 0; j < alto; j++) {
    const y = Math.min(799, Math.max(0, Math.round(arriba - 8 + j / escala)));
    const a = colorEn(12, y), b = colorEn(787, y);
    for (let k = 0; k < ancho; k++) {
      const n = j * ancho + k, i = n * 4;
      if (!px[i + 3]) continue;
      const t = (izq + k / escala) / 800;
      const [fr, fg, fb] = a.map((v, c) => v + (b[c] - v) * t);
      const luzFondo = (fr + fg + fb) / 3;
      const luz = (px[i] + px[i + 1] + px[i + 2]) / 3;
      const oscuro = luzFondo - luz - 7;                   // más oscuro que el fondo
      const calido = px[i] - px[i + 2] - (fr - fb) - 10;   // menos azulado: piedra, tierra
      solido[n] = Math.min(1, Math.max(0, oscuro / 28, calido / 22));
      reflejo[n] = Math.min(1, Math.max(0, (luz - luzFondo - 12) / 26));
      claro[n] = luz > luzFondo - 100 ? 1 : 0;
    }
  }

  // El filo: lo claro que toca el vidrio vacío pasa a ser vidrio. Lo oscuro
  // (puntas de las plantas, líneas del vidrio) queda como está
  const r = Math.round(2 * escala);
  const adentro = filtrar(solido, ancho, alto, r, Math.min);
  const cerca = filtrar(solido, ancho, alto, r + 1, Math.max);
  for (let n = 0; n < solido.length; n++) {
    const contenido = Math.max(
      claro[n] ? adentro[n] : solido[n],
      cerca[n] > 0.5 ? 0 : reflejo[n],       // un brillo pegado a algo es halo
    );
    px[n * 4 + 3] *= VIDRIO + (1 - VIDRIO) * contenido;
  }
  ctx.putImageData(datos, 0, 0);

  // El QR va entero y opaco: su blanco se parece al fondo y, sin esto, quedaba
  // medio transparente y no se podía leer
  if (conQr) ctx.drawImage(img, ...[QR.x, QR.y, QR.lado, QR.lado].map((v) => v * (img.naturalWidth / 800)), QR.x, QR.y, QR.lado, QR.lado);
  return lienzo;
}
