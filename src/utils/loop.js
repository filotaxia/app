/* ============================================
   Utils — Loop
   ============================================ */

// Prepara una grabación para que suene de fondo sin cortes (el grabador del
// Secuenciador). Trabaja con los números del sonido, sin Web Audio: tests en
// tests/loop.test.js.
//
//   makeLoop([canal, …], sampleRate) → { channels, peaks }
//
// - Funde el último medio segundo con el primero: al dar la vuelta, el
//   principio sigue justo donde quedó el final y no se nota.
// - Nivela: los micrófonos graban el ambiente muy bajo. Sube hasta 8 veces,
//   sin pasar de 0.8 (1 satura).
// - peaks: 60 alturas de 0 a 1, para dibujar la onda.

const CROSSFADE = 0.5;   // segundos
const PEAK = 0.8;
const MAX_GAIN = 8;
export const BARS = 60;

export function makeLoop(source, sampleRate) {
  const total = source[0].length;
  const fade = Math.floor(Math.min(CROSSFADE * sampleRate, total / 4));
  const length = total - fade;

  let max = 0;
  const channels = source.map((data) => {
    const out = data.slice(0, length);
    for (let i = 0; i < fade; i++) {
      out[i] = data[i] * Math.sqrt(i / fade) + data[length + i] * Math.sqrt(1 - i / fade);
    }
    for (const v of out) max = Math.max(max, Math.abs(v));
    return out;
  });

  const gain = max ? Math.min(MAX_GAIN, PEAK / max) : 1;
  const peaks = new Array(BARS).fill(0);
  channels.forEach((out) => {
    for (let i = 0; i < length; i++) {
      out[i] *= gain;
      const bar = Math.floor((i / length) * BARS);
      peaks[bar] = Math.max(peaks[bar], Math.abs(out[i]));
    }
  });
  return { channels, peaks };
}
