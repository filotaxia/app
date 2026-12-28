/* ============================================
   Audio — Synth
   ============================================ */

// El motor de sonido del Secuenciador (Tone.js): el mismo sintetizador, la
// misma envolvente y el mismo reverb para todo lo que suena a una de las
// cuatro ondas (el Secuenciador y el ▶ de plantas y capas, wave-tone.js).

// El archivo es el que publica Tone.js en npm (no es un módulo: deja window.Tone)
const TONE_URL = "src/assets/vendor/tone-15.1.22.js";
let tonePromise = null;
export const loadTone = () => (tonePromise ??= new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = TONE_URL;
  script.onload = () => resolve(window.Tone);
  script.onerror = () => {
    tonePromise = null;   // para volver a probar la próxima vez
    script.remove();
    reject(new Error("No se pudo cargar Tone.js"));
  };
  document.head.append(script);
}));

export const ENVELOPE = { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.8 };   // la de las notas y la del ruido
export const REVERB_STEP = 0.19;   // 2 × 0.19 ≈ el reverb de hoy (wet 0.25)
export const OUT_GAIN = 0.92;

// `oscillator`: { type: "sine" | "triangle" | "square" | "sawtooth" }, o
// { type: "custom", partials } si la persona dibujó su propia onda
export const createSynth = (Tone, oscillator) => new Tone.PolySynth(Tone.Synth, { oscillator, envelope: ENVELOPE });
export const createReverb = (Tone) => new Tone.Reverb({ decay: 3, wet: 1 });
