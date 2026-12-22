/* ============================================
   Content — Secuenciador
   ============================================ */

// Textos y datos de la página Secuenciador (#/secuenciador), copiados tal
// cual de la página "Experimento" de filotaxia.com
// (inspo/proyecto-filotaxia/src/pages/experimento.html y
// js/pages/experimento.js). Los terrarios que se muestran son los de
// Colección (el catálogo, con su foto); acá, por código, las tres capas
// que suenan, una por secuenciador: la planta, las piedras (Pomez) y el
// sustrato (Gravas + Tierra). Las piedras y el sustrato no tienen hoja
// (leafShape: null), solo su onda. Cada una con su nota raíz y un patrón
// inicial ("seed": pares [fila, columna] de la grilla, fila 0 =
// la nota más aguda).

export const SEQUENCER_TEXT = {
  title: "Explorá cómo suena la conversación entre los elementos de un terrario.",
  // El <strong> va aparte para poder marcarlo en negrita
  leadBefore: "Cada terrario de Filotaxia genera su propia pieza a partir de microfluctuaciones eléctricas reales. Esto es una demostración: cinco notas dentro de una escala posible, para que puedas ",
  leadStrong: "tocar, combinar y escuchar",
  leadAfter: " antes de tener tu propio terrario.",
};

// Forma de la onda → oscilador de Tone.js (como el catálogo de Formas:
// Puntiaguda → Triangular, Redondeada → Sinusoidal, Dentada → Diente de
// Sierra, Recta → Cuadrada)
export const WAVE_TO_OSCILLATOR = {
  "Triangular": "triangle",
  "Sinusoidal": "sine",
  "Diente de Sierra": "sawtooth",
  "Cuadrada": "square",
};

export const SEQUENCER_TERRARIOS = {
  TR01: {
    plants: [
      { caption: "planta", name: "Haworthia Attenuata", leafShape: "Puntiaguda", waveShape: "Triangular", note: "C5", seed: [[4, 0], [4, 8], [2, 4], [0, 11], [1, 14]] },
      { caption: "piedras", name: "Pomez", leafShape: null, waveShape: "Triangular", note: "G4", seed: [[4, 2], [4, 10], [1, 6], [3, 13]] },
      { caption: "sustrato", name: "Gravas + Tierra", leafShape: null, waveShape: "Triangular", note: "D4", seed: [[4, 1], [4, 9], [0, 5], [2, 13]] },
    ],
  },
  TR02: {
    plants: [
      { caption: "planta", name: "Aloe Aristata", leafShape: "Puntiaguda", waveShape: "Triangular", note: "D5", seed: [[4, 0], [3, 4], [1, 7], [4, 11], [2, 14]] },
      { caption: "piedras", name: "Pomez", leafShape: null, waveShape: "Diente de Sierra", note: "A4", seed: [[4, 2], [2, 5], [4, 9], [1, 12]] },
      { caption: "sustrato", name: "Gravas + Tierra", leafShape: null, waveShape: "Sinusoidal", note: "E4", seed: [[3, 1], [4, 6], [0, 9], [3, 13]] },
    ],
  },
  TR03: {
    plants: [
      { caption: "planta", name: "Echeveria Elegans", leafShape: "Redondeada", waveShape: "Sinusoidal", note: "C5", seed: [[4, 0], [2, 4], [4, 8], [1, 11], [3, 14]] },
      { caption: "piedras", name: "Pomez", leafShape: null, waveShape: "Cuadrada", note: "G4", seed: [[4, 2], [3, 6], [4, 10], [0, 13]] },
      { caption: "sustrato", name: "Gravas + Tierra", leafShape: null, waveShape: "Cuadrada", note: "D4", seed: [[4, 1], [2, 5], [4, 9], [3, 13]] },
    ],
  },
  TR04: {
    plants: [
      { caption: "planta", name: "Gasteria Flow Spiky", leafShape: "Dentada", waveShape: "Diente de Sierra", note: "A4", seed: [[4, 0], [3, 4], [4, 8], [1, 11], [2, 14]] },
      { caption: "piedras", name: "Pomez", leafShape: null, waveShape: "Triangular", note: "E4", seed: [[4, 2], [2, 6], [4, 10], [0, 13]] },
      { caption: "sustrato", name: "Gravas + Tierra", leafShape: null, waveShape: "Triangular", note: "C4", seed: [[4, 1], [3, 5], [4, 9], [2, 13]] },
    ],
  },
};
