/* ============================================
   Content — Secuenciador
   ============================================ */

// Textos y datos de la página Secuenciador (#/secuenciador), donde cada
// persona arma su propio terrario. No usa los terrarios de Colección: esos
// ya tienen su pieza.

export const SEQUENCER_TEXT = {
  title: "Simular la conversación entre los elementos de un terrario.",
  lead: "Planta, piedras y sustrato forman, juntos, un sistema vivo armónico. Esta demostración permite tocar y combinar cinco notas de una escala posible.",
};

// La imagen de arriba (por ahora, una fija)
export const SEQUENCER_IMAGE = {
  src: "src/assets/images/terrarios/finales/TR01/tr01-2.webp",
  alt: "Terrario de vidrio con piedras y sustrato, y una planta dibujada en malla",
};

// Las tres capas, siempre las mismas: la planta, las piedras y el sustrato
// (la cuarta, Ambient, es el grabador). La planta la elige la persona entre
// las de content/plantas.js y su onda es siempre la de la forma de su
// hoja, como en toda la app (se modula, pero no se cambia por otra). Las piedras y el sustrato no tienen hoja: su
// onda (`wave`) es solo la de arranque.
//   note  la nota raíz
//   seed  el patrón inicial: pares [fila, columna] de la grilla, fila 0 = la
//         nota más aguda (de la página "Experimento" de filotaxia.com)
export const SEQUENCER_LAYERS = [
  { caption: "planta", plant: "Haworthia Attenuata", note: "C5", seed: [[4, 0], [4, 8], [2, 4], [0, 11], [1, 14]] },
  { caption: "piedras", name: "Pomez", wave: "triangle", note: "G4", seed: [[4, 2], [4, 10], [1, 6], [3, 13]] },
  { caption: "sustrato", name: "Gravas + Tierra", wave: "triangle", note: "D4", seed: [[4, 1], [4, 9], [0, 5], [2, 13]] },
];
