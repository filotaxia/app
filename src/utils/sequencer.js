/* ============================================
   Utils — Sequencer
   ============================================ */

// La parte del Secuenciador que no es ni pantalla ni sonido: el patrón
// aleatorio, la onda del LFO y la revisión de lo que estaba guardado en el
// teléfono. Funciones puras, con tests (tests/sequencer.test.js).

export const ROWS = 5;          // notas por capa
export const MAX_STEPS = 16;
export const LEVEL_MAX = 5;     // perillas de volumen, efectos y depth: 0 a 5
export const LEVEL_DEFAULT = 4;
export const OCTAVE_LIMIT = 2;  // de -2 a +2
export const TEMPO_MIN = 60;
export const TEMPO_MAX = 180;
export const TEMPO_DEFAULT = 150;
export const PULSES = ["2n", "4n", "8n", "16n", "32n"];
export const SWINGS = [0, 10, 20, 30, 40, 50, 60];
export const FX_KEYS = ["reverb", "eco", "filtro", "paneo", "tremolo", "tono"];
export const LFO_TARGETS = ["octave", "volumen", ...FX_KEYS];
export const LFO_RATE_COUNT = 4;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* ---------------------------------------- */
/* Aleatorio */
/* ---------------------------------------- */

// Más notas en los tiempos fuertes, y cada una cerca de la anterior (hasta
// dos filas de distancia), para que suene a melodía y no a saltos
export function randomPattern(length, random = Math.random) {
  const pattern = Array.from({ length: ROWS }, () => new Array(MAX_STEPS).fill(false));
  let row = Math.floor(random() * ROWS);
  let empty = true;
  for (let step = 0; step < length; step++) {
    const chance = step % 4 === 0 ? 0.9 : step % 2 === 0 ? 0.5 : 0.22;
    if (random() > chance) continue;
    row = clamp(row + Math.floor(random() * 5) - 2, 0, ROWS - 1);
    pattern[row][step] = true;
    empty = false;
  }
  if (empty) pattern[row][0] = true;
  return pattern;
}

/* ---------------------------------------- */
/* LFO */
/* ---------------------------------------- */

const LFO_PHASE = 0.2;   // corrida, para que los pasos no caigan siempre en el cero de la onda
const LFO_SHAPES = {     // t de 0 a 1 → de -1 a 1
  sine: (t) => Math.sin(t * 2 * Math.PI),
  triangle: (t) => 4 * Math.abs(((t + 0.75) % 1) - 0.5) - 1,
  sawtooth: (t) => 1 - 2 * t,
  square: (t) => (t < 0.5 ? 1 : -1),
};

// turns: cuántas vueltas dio (1.5 = una y media)
export const lfoWave = (shape, turns) => LFO_SHAPES[shape]((turns + LFO_PHASE) % 1);

// En Octave se mueve de a octavas enteras, para no desafinar: con depth de
// 1 a 3, una; con 4 y 5, dos
export const lfoOctave = (base, wave, amount) =>
  clamp(base + Math.round(wave * (amount <= 3 ? 1 : 2)), -OCTAVE_LIMIT, OCTAVE_LIMIT);

export const lfoLevel = (base, wave, amount) => clamp(base + wave * amount, 0, LEVEL_MAX);

/* ---------------------------------------- */
/* Lo guardado */
/* ---------------------------------------- */

// Lo que sirve se usa; lo que falta o está roto vuelve al valor original
const int = (value, min, max, fallback) => (Number.isInteger(value) && value >= min && value <= max ? value : fallback);
const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);
const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback);
const list = (value, length, valid, fallback) =>
  (Array.isArray(value) && value.length === length && value.every(valid) ? [...value] : [...fallback]);
const isBool = (value) => typeof value === "boolean";

export function cleanLayer(saved, original) {
  const s = saved && typeof saved === "object" ? saved : {};
  const goodPattern = Array.isArray(s.pattern) && s.pattern.length === ROWS
    && s.pattern.every((row) => Array.isArray(row) && row.length === MAX_STEPS && row.every(isBool));
  return {
    pattern: (goodPattern ? s.pattern : original.pattern).map((row) => [...row]),
    stepVolume: list(s.stepVolume, MAX_STEPS, (v) => Number.isInteger(v) && v >= 1 && v <= LEVEL_MAX, original.stepVolume),
    stepOn: list(s.stepOn, MAX_STEPS, isBool, original.stepOn),
    channelLevel: int(s.channelLevel, 0, LEVEL_MAX, original.channelLevel),
    muted: bool(s.muted, original.muted),
    resolution: oneOf(s.resolution, PULSES, original.resolution),
    length: int(s.length, 1, MAX_STEPS, original.length),
    swing: oneOf(s.swing, SWINGS, original.swing),
    octave: int(s.octave, -OCTAVE_LIMIT, OCTAVE_LIMIT, original.octave),
    fx: Object.fromEntries(FX_KEYS.map((key) => [key, int(s.fx?.[key], 0, LEVEL_MAX, original.fx[key])])),
    lfo: {
      target: oneOf(s.lfo?.target, ["", ...LFO_TARGETS], original.lfo.target),
      rate: int(s.lfo?.rate, 1, LFO_RATE_COUNT, original.lfo.rate),
      amount: int(s.lfo?.amount, 0, LEVEL_MAX, original.lfo.amount),
    },
  };
}

export const cleanAmbient = (saved) => ({
  level: int(saved?.level, 0, LEVEL_MAX, LEVEL_DEFAULT),
  muted: bool(saved?.muted, false),
  recording_id: typeof saved?.recording_id === "string" ? saved.recording_id : null,
});

export const cleanGlobals = (saved) => ({
  tempo: int(saved?.tempo, TEMPO_MIN, TEMPO_MAX, TEMPO_DEFAULT),
  master: int(saved?.master, 0, LEVEL_MAX, LEVEL_DEFAULT),
});
