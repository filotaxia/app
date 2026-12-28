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

const VIDRIO = 0.14;                // cuánto se ve el vidrio vacío

const cargar = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";    // las fotos subidas al panel vienen de Supabase
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
  img.src = src;
});

// → canvas con la pecera sola, ajustado a su contorno
export async function recortar(id, foto) {
  const img = await cargar(foto);
  const [arriba, bi, bd, izq, der, medio, base, pi, pd] = CONTORNOS[id] ?? CONTORNO;

  const lienzo = document.createElement("canvas");
  lienzo.width = der - izq;
  lienzo.height = base - arriba + 8;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.translate(-izq, -(arriba - 8));

  ctx.beginPath();
  ctx.moveTo(bi, arriba);
  ctx.quadraticCurveTo(400, arriba - 14, bd, arriba);                    // boca
  ctx.bezierCurveTo(bd + 60, arriba + 70, der, medio - 110, der, medio);
  ctx.bezierCurveTo(der, medio + 170, pd + 100, base, pd, base);
  ctx.lineTo(pi, base);
  ctx.bezierCurveTo(pi - 100, base, izq, medio + 170, izq, medio);
  ctx.bezierCurveTo(izq, medio - 110, bi - 60, arriba + 70, bi, arriba);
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
  return lienzo;
}
