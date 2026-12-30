/* ============================================
   Audio — Synth
   ============================================ */

// El motor de sonido del Secuenciador (Tone.js): el mismo sintetizador, la
// misma envolvente y el mismo reverb para todo lo que suena a una de las
// cuatro ondas (el Secuenciador y el ▶ de plantas y capas, wave-tone.js).
// En el Secuenciador además se puede cambiar de instrumento.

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
export const createReverb = (Tone, decay = 3) => new Tone.Reverb({ decay, wet: 1 });

// --- Instrumentos: los de tonejs.github.io/examples, sección Instruments ---
// Todos responden igual (triggerAttack, triggerAttackRelease, releaseAll).
// Los que tienen oscilador lo arman con la onda que llega; MetalSynth y el
// piano tienen sonido propio. `gain`: dB para que suenen parejos (medido)
const METAL = { harmonicity: 12, resonance: 800, modulationIndex: 20, envelope: { attack: 0.001, decay: 0.4, release: 0.2 } };
const VOICES = {
  synth: { voice: "Synth", gain: 0, options: (oscillator) => ({ oscillator, envelope: ENVELOPE }) },
  mono: {
    voice: "MonoSynth", gain: 0,
    options: (oscillator) => ({ oscillator, envelope: ENVELOPE, filterEnvelope: { attack: 0.02, decay: 0.3, sustain: 0.4, release: 0.8, baseFrequency: 300, octaves: 4 } }),
  },
  fm: { voice: "FMSynth", gain: 10, options: (oscillator) => ({ oscillator, envelope: ENVELOPE, harmonicity: 3, modulationIndex: 10 }) },
  am: { voice: "AMSynth", gain: 14, options: (oscillator) => ({ oscillator, envelope: ENVELOPE, harmonicity: 2 }) },
  // El mismo Synth con tres osciladores apenas desafinados entre sí
  fat: { voice: "Synth", gain: 4, options: ({ type, partials }) => ({ oscillator: { type: `fat${type}`, ...(partials && { partials }), count: 3, spread: 30 }, envelope: ENVELOPE }) },
  metal: { voice: "MetalSynth", gain: -11, options: () => METAL },
};
export function createInstrument(Tone, instrument, oscillator) {
  if (instrument === "piano") return createPiano(Tone);
  const { voice, gain, options } = VOICES[instrument] ?? VOICES.synth;
  const synth = new Tone.PolySynth(Tone[voice], options(oscillator));
  synth.volume.value = gain;
  return synth;
}

// La envolvente ADSR de cada nota (utils/sequencer.js → envTimes). Con los
// valores de arranque cada instrumento queda como viene. MetalSynth es un golpe
// (su largo es el release) y el piano ya trae su ataque: ninguno de los dos usa
// decay ni sustain
export function shapeEnvelope(synth, instrument, { attack, decay, sustain, release }) {
  if (instrument === "piano") {
    synth.attack = Math.max(0, attack - ENVELOPE.attack);
    synth.release = release * 1.25;
  } else if (instrument === "metal") {
    synth.set({ envelope: { attack: Math.max(0.001, attack - 0.019), decay: release / 2, release: release / 4 } });
  } else synth.set({ envelope: { attack, decay, sustain, release } });
}

// El piano es el Sampler del ejemplo, con sus mismas grabaciones (Salamander
// Grand Piano, CC BY 3.0): una nota por octava, el Sampler estira el resto.
// Se bajan la primera vez que se elige: necesita conexión
const PIANO_URL = "https://tonejs.github.io/audio/salamander/";
const PIANO_NOTES = ["C1", "C2", "C3", "C4", "C5", "C6"];
const PIANO_GAIN = 10;
let pianoPromise = null;
export const loadPiano = (Tone) => (pianoPromise ??= Promise.all(PIANO_NOTES.map(async (note) => {
  const buffer = await Tone.ToneAudioBuffer.fromUrl(`${PIANO_URL}${note}.mp3`);
  return [note, buffer.get()];
})).catch((error) => {
  pianoPromise = null;   // para volver a probar la próxima vez
  throw error;
}));

function createPiano(Tone) {
  const sampler = new Tone.Sampler({ release: 1 });
  sampler.volume.value = PIANO_GAIN;
  // Hasta que llegan las grabaciones no suena (sin ellas el Sampler da error)
  let ready = false;
  ["triggerAttack", "triggerRelease", "triggerAttackRelease"].forEach((name) => {
    const trigger = sampler[name].bind(sampler);
    sampler[name] = (...args) => (ready ? trigger(...args) : sampler);
  });
  loadPiano(Tone).then((notes) => {
    if (sampler.disposed) return;
    notes.forEach(([note, buffer]) => sampler.add(note, buffer));
    ready = true;
  }).catch((error) => console.warn("[secuenciador] no se pudo cargar el piano", error));
  return sampler;
}
