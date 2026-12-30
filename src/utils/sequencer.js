/* ============================================
   Utils — Sequencer
   ============================================ */

// La parte del Secuenciador que no es ni pantalla ni sonido: el patrón
// aleatorio, la onda de cada capa, la del LFO y la revisión de lo que estaba guardado en el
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
export const DIRECTIONS = ["forward", "backward", "pingpong", "random"];
// Las escalas: a cuántos semitonos de la raíz está cada una de las 5 notas.
// Mayor y Menor tienen 7: acá van las 5 primeras, que son las que entran
export const SCALES = {
  "pentatonic-major": [0, 2, 4, 7, 9],
  "pentatonic-minor": [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7],
  minor: [0, 2, 3, 5, 7],
  suspended: [0, 2, 5, 7, 10],
  hirajoshi: [0, 2, 3, 7, 8],
  insen: [0, 1, 5, 7, 10],
};
export const SWINGS = [0, 10, 20, 30, 40, 50, 60];
export const FX_KEYS = ["reverb", "eco", "filtro", "paneo", "tremolo", "tono"];
export const LFO_TARGETS = ["octave", "volumen", ...FX_KEYS];
export const LFO_RATE_COUNT = 4;
export const WAVES = ["triangle", "sine", "sawtooth", "square"];
export const NOISES = ["white", "pink", "brown"];
// Con qué instrumento suena una capa (audio/synth.js). MetalSynth y el piano
// no usan la onda de la capa: tienen la suya
export const INSTRUMENTS = ["synth", "mono", "fm", "am", "fat", "metal", "piano"];
export const usesWave = (instrument) => instrument !== "metal" && instrument !== "piano";

// La envolvente ADSR de una nota, por nivel de perilla (0 a 5): attack, decay y
// release en segundos; sustain es el volumen que queda mientras se sostiene (0
// a 1). Con los niveles de arranque suena como siempre
export const ATTACK_TIMES = [0.005, 0.02, 0.1, 0.35, 0.8, 1.5];
export const DECAY_TIMES = [0.05, 0.2, 0.4, 0.8, 1.5, 3];
export const SUSTAIN_LEVELS = [0, 0.3, 0.5, 0.7, 0.85, 1];
export const RELEASE_TIMES = [0.1, 0.35, 0.8, 1.6, 3, 5];
export const ENV_DEFAULT = { attack: 1, decay: 1, sustain: 1, release: 2 };
export const envTimes = ({ attack, decay, sustain, release }) => ({
  attack: ATTACK_TIMES[attack], decay: DECAY_TIMES[decay], sustain: SUSTAIN_LEVELS[sustain], release: RELEASE_TIMES[release],
});

// El tamaño del reverb compartido: cuánto tarda en apagarse, en segundos
export const ROOMS = { chica: 1.2, media: 3, grande: 6, enorme: 10 };

// La textura de Ambient: a qué velocidad corre (nivel 0 a 5), cuántos
// semitonos sube o baja y en qué tamaño de grano se desarma (0 = entero)
export const AMBIENT_SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2];
export const AMBIENT_PITCH = 12;
export const AMBIENT_GRAINS = [0.2, 0.15, 0.1, 0.06, 0.04, 0.02];
export const AMBIENT_TEXTURE = { speed: 3, pitch: 0, grain: 0 };
export const HARMONICS = 8;     // las barras que cambian el timbre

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
/* Dirección */
/* ---------------------------------------- */

// Los steps de una vuelta, en el orden en que suenan. Ping-pong va y vuelve
// sin repetir las puntas: 0 1 2 3 2 1
export function stepOrder(direction, length) {
  const steps = Array.from({ length }, (_, i) => i);
  if (direction === "backward") return steps.reverse();
  if (direction === "pingpong") return [...steps, ...steps.slice(1, -1).reverse()];
  return steps;
}

// El step que suena en esa posición de la vuelta. Random lo sortea cada vez
export const stepAt = (direction, order, position, random = Math.random) =>
  order[direction === "random" ? Math.floor(random() * order.length) : position];

// Lo que dura un pulso, en negras: "8n" (corchea) → 0,5
export const pulseBeats = (resolution) => 4 / parseInt(resolution, 10);

// La nota de la escala más cercana a `midi` (con la raíz en cualquier octava).
// Entre dos igual de cerca, la de abajo. intervals: una de SCALES
export function snapToScale(midi, root, intervals) {
  const fits = (note) => intervals.includes((((note - root) % 12) + 12) % 12);
  for (let distance = 0; distance < 12; distance++) {
    if (fits(midi - distance)) return midi - distance;
    if (fits(midi + distance)) return midi + distance;
  }
  return midi;
}

// Para los controles generales: el valor que comparten todas las capas, o
// vacío si alguna tiene otro
export const sharedValue = (values) => (values.every((value) => value === values[0]) ? values[0] : "");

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
/* La onda de la capa */
/* ---------------------------------------- */

// Toda onda es una suma de armónicos (senos 1, 2, 3… veces más rápidos). Lo
// que vale cada uno en las básicas; el signo solo cambia el dibujo
const HARMONIC_OF = {
  sine: (n) => (n === 1 ? 1 : 0),
  triangle: (n) => (n % 2 === 0 ? 0 : (n % 4 === 1 ? 1 : -1) / n ** 2),
  sawtooth: (n) => 1 / n,
  square: (n) => (n % 2 === 0 ? 0 : 1 / n),
};
const eachHarmonic = (fn) => Array.from({ length: HARMONICS }, (_, i) => fn(i + 1));

// El nivel de las barras (0 a 100) es la raíz del valor real: si no, los
// armónicos agudos, muy chicos, no se verían ni se podrían tocar
export const harmonicsOf = (base) => eachHarmonic((n) => Math.round(Math.sqrt(Math.abs(HARMONIC_OF[base](n))) * 100));

// Las barras → los "partials" de Tone.js
export const partialsOf = ({ base, harmonics }) => harmonics.map((level, i) => {
  const sign = HARMONIC_OF[base](i + 1) < 0 ? -1 : 1;
  return level ? sign * (level / 100) ** 2 : 0;
});

// Una vuelta de la onda en `count` puntos, de -1 a 1, para dibujarla
export function wavePoints(wave, count) {
  const times = Array.from({ length: count }, (_, i) => i / count);
  if (!wave.harmonics) return times.map(LFO_SHAPES[wave.base]);
  const partials = partialsOf(wave);
  const points = times.map((t) => partials.reduce((sum, p, i) => sum + p * Math.sin(2 * Math.PI * (i + 1) * t), 0));
  const peak = Math.max(...points.map(Math.abs));
  return peak ? points.map((y) => y / peak) : points;
}

/* ---------------------------------------- */
/* Lo guardado */
/* ---------------------------------------- */

// Lo que sirve se usa; lo que falta o está roto vuelve al valor original
const int = (value, min, max, fallback) => (Number.isInteger(value) && value >= min && value <= max ? value : fallback);
// El volumen de un canal: con dos decimales, así el fader en dB del mixer
// llega fino hasta abajo
export const roundLevel = (value) => Math.round(clamp(value, 0, LEVEL_MAX) * 100) / 100;
const level = (value, fallback) => (Number.isFinite(value) && value >= 0 && value <= LEVEL_MAX ? roundLevel(value) : fallback);
const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);
const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback);
const list = (value, length, valid, fallback) =>
  (Array.isArray(value) && value.length === length && value.every(valid) ? [...value] : [...fallback]);
const isBool = (value) => typeof value === "boolean";

function cleanWave(saved, original) {
  if (!WAVES.includes(saved?.base)) return structuredClone(original);
  const good = Array.isArray(saved.harmonics) && saved.harmonics.length === HARMONICS
    && saved.harmonics.every((v) => Number.isInteger(v) && v >= 0 && v <= 100);
  return { base: saved.base, harmonics: good ? [...saved.harmonics] : null };
}

// plants: los nombres de las plantas que se pueden elegir. La onda básica
// de la capa de la planta es la de su hoja: la vista descarta otra guardada
export function cleanLayer(saved, original, plants = []) {
  const s = saved && typeof saved === "object" ? saved : {};
  const goodPattern = Array.isArray(s.pattern) && s.pattern.length === ROWS
    && s.pattern.every((row) => Array.isArray(row) && row.length === MAX_STEPS && row.every(isBool));
  return {
    pattern: (goodPattern ? s.pattern : original.pattern).map((row) => [...row]),
    stepVolume: list(s.stepVolume, MAX_STEPS, (v) => Number.isInteger(v) && v >= 1 && v <= LEVEL_MAX, original.stepVolume),
    stepOn: list(s.stepOn, MAX_STEPS, isBool, original.stepOn),
    channelLevel: level(s.channelLevel, original.channelLevel),
    muted: bool(s.muted, original.muted),
    follow: bool(s.follow, original.follow),
    resolution: oneOf(s.resolution, PULSES, original.resolution),
    length: int(s.length, 1, MAX_STEPS, original.length),
    direction: oneOf(s.direction, DIRECTIONS, original.direction),
    scale: oneOf(s.scale, Object.keys(SCALES), original.scale),
    swing: oneOf(s.swing, SWINGS, original.swing),
    octave: int(s.octave, -OCTAVE_LIMIT, OCTAVE_LIMIT, original.octave),
    fx: Object.fromEntries(FX_KEYS.map((key) => [key, int(s.fx?.[key], 0, LEVEL_MAX, original.fx[key])])),
    plant: original.plant && oneOf(s.plant, plants, original.plant),
    instrument: oneOf(s.instrument, INSTRUMENTS, original.instrument),
    env: {
      attack: int(s.env?.attack, 0, LEVEL_MAX, original.env.attack),
      decay: int(s.env?.decay, 0, LEVEL_MAX, original.env.decay),
      sustain: int(s.env?.sustain, 0, LEVEL_MAX, original.env.sustain),
      release: int(s.env?.release, 0, LEVEL_MAX, original.env.release),
    },
    wave: cleanWave(s.wave, original.wave),
    noise: {
      type: oneOf(s.noise?.type, NOISES, original.noise.type),
      amount: int(s.noise?.amount, 0, LEVEL_MAX, original.noise.amount),
    },
    lfo: {
      target: oneOf(s.lfo?.target, ["", ...LFO_TARGETS], original.lfo.target),
      rate: int(s.lfo?.rate, 1, LFO_RATE_COUNT, original.lfo.rate),
      amount: int(s.lfo?.amount, 0, LEVEL_MAX, original.lfo.amount),
    },
  };
}

// La voz del Biodata es una capa sin grilla y con tres opciones más: Pulse
// libre (""), Steps libre (0) y Escala "como llegan" ("")
export const liveDefaults = (layer) => ({ ...layer, resolution: "", length: 0, scale: "" });

export function cleanLive(saved, original, plants = []) {
  return {
    ...cleanLayer(saved, original, plants),
    resolution: oneOf(saved?.resolution, ["", ...PULSES], original.resolution),
    length: int(saved?.length, 0, MAX_STEPS, original.length),
    scale: oneOf(saved?.scale, ["", ...Object.keys(SCALES)], original.scale),
  };
}

// Las voces de los dos Biodata (0 planta, 1 piedras, 2 sustrato), siempre
// distintas. Sin nada guardado: plantas y sustrato, como en el terrario
export function cleanVoices(saved) {
  const valid = (v) => [0, 1, 2].includes(v);
  const first = valid(saved?.voice) ? saved.voice : 0;
  const second = valid(saved?.voice2) && saved.voice2 !== first ? saved.voice2 : first === 2 ? 0 : 2;
  return [first, second];
}

// Un Biodata cambia de voz: si el otro ya la tenía, se las intercambian
export const chooseVoice = (chosen, slot, voice) =>
  chosen.map((other, i) => (i === slot ? voice : other === voice ? chosen[slot] : other));

export const cleanAmbient = (saved) => ({
  level: level(saved?.level, LEVEL_DEFAULT),
  muted: bool(saved?.muted, false),
  recording_id: typeof saved?.recording_id === "string" ? saved.recording_id : null,
  speed: int(saved?.speed, 0, LEVEL_MAX, AMBIENT_TEXTURE.speed),
  pitch: int(saved?.pitch, -AMBIENT_PITCH, AMBIENT_PITCH, AMBIENT_TEXTURE.pitch),
  grain: int(saved?.grain, 0, LEVEL_MAX, AMBIENT_TEXTURE.grain),
});

export const cleanGlobals = (saved) => ({
  tempo: int(saved?.tempo, TEMPO_MIN, TEMPO_MAX, TEMPO_DEFAULT),
  master: level(saved?.master, LEVEL_DEFAULT),
  // La sala solo se guarda si no es la de siempre
  ...(saved?.room !== "media" && Object.keys(ROOMS).includes(saved?.room) && { room: saved.room }),
});
