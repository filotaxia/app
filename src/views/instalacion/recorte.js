/* ============================================
   Views — Instalación
   ============================================ */

// Recorta la pecera de la foto de un terrario para apoyarla en la sala.
// Las fotos tienen todas el mismo encuadre (cuadradas, fondo claro): se
// sigue el contorno del vidrio y, adentro, lo que es igual al fondo queda
// casi transparente (es vidrio: se ve la pared a través) y el resto opaco.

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

// Dónde queda el QR en el recorte, en coordenadas de textura (0 a 1, con v
// de abajo hacia arriba): para saber si un toque cayó sobre él
export function zonaQr(id) {
  const [arriba, , , izq, der, , base] = CONTORNOS_QR[id];
  const ancho = der - izq, alto = base - arriba + 8;
  const x = QR.x - izq, y = QR.y - (arriba - 8);
  return { u0: x / ancho, u1: (x + QR.lado) / ancho, v0: 1 - (y + QR.lado) / alto, v1: 1 - y / alto };
}

const VIDRIO = 0.14;                // cuánto se ve el vidrio vacío

const cargar = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";    // las fotos subidas al panel vienen de Supabase
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
  img.src = src;
});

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

  // El color del fondo se toma de una esquina de la foto
  const muestra = document.createElement("canvas").getContext("2d");
  muestra.drawImage(img, 0, 0, 800, 800, 0, 0, 40, 40);
  const [fr, fg, fb] = muestra.getImageData(1, 1, 1, 1).data;
  const luzFondo = (fr + fg + fb) / 3;

  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const px = datos.data;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const luz = (px[i] + px[i + 1] + px[i + 2]) / 3;
    const oscuro = luzFondo - luz - 7;                   // más oscuro que el fondo
    const calido = px[i] - px[i + 2] - (fr - fb) - 10;   // menos azulado: piedra, tierra
    const brillo = luz - luzFondo - 6;                   // reflejos del vidrio
    const contenido = Math.min(1, Math.max(0, oscuro / 28, calido / 22, brillo / 20));
    px[i + 3] *= VIDRIO + (1 - VIDRIO) * contenido;
  }
  ctx.putImageData(datos, 0, 0);

  // El QR va entero y opaco: su blanco se parece al fondo y, sin esto, quedaba
  // medio transparente y no se podía leer
  if (conQr) ctx.drawImage(img, ...[QR.x, QR.y, QR.lado, QR.lado].map((v) => v * (img.naturalWidth / 800)), QR.x, QR.y, QR.lado, QR.lado);
  return lienzo;
}
