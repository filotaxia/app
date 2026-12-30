/* ============================================
   Views — Secuenciador
   ============================================ */

// #/secuenciador: nació de la página "Experimento" de filotaxia.com, para
// probar un rato. Se llega desde "Explorar" en Formas.
// El diseño, con cada decisión: docs/superpowers/specs/2026-12-21-secuenciador-design.md
//
// Cada persona arma su propio terrario (no los de Colección, que ya tienen su
// pieza). Arriba el título, la bajada y una imagen; después el transporte
// (Play, bpm, Aleatorio, Borrar, volumen Master), Direction y Escala para las
// tres capas a la vez, y las capas, siempre las
// mismas: la planta, las piedras y el sustrato (un secuenciador cada una) y
// Ambient (el grabador, secuenciador-ambient.js). La planta se elige
// (secuenciador-plantas.js) y trae su onda: la de su hoja, que no se cambia.
//
// Cada secuenciador: play, aleatorio, borrar, mute y volumen; la barra de
// largo (1 a 16 pasos); la grilla de 5 notas (la raíz de la capa + su
// escala), siempre con 8 pasos a la vista (dos páginas); por
// paso, una perilla de volumen y un punto que lo prende o apaga; y, plegado,
// la onda (secuenciador-onda.js), el ruido, Direction · Escala · Pulse ·
// Steps · Swing · Octave, seis efectos y un LFO.
//
// El sonido es Tone.js (una copia en src/assets/vendor, así anda sin señal;
// se carga al abrir la página). Cada capa:
// sintetizador con la onda de la planta → su volumen → sus efectos → el
// volumen master; y un reverb compartido, al que cada una le manda lo que
// diga su perilla. Al salir de la página se apaga y se desarma todo.
//
// En la pestaña Biodata se conecta (secuenciador-biodata.js) y, conectado,
// aparece su bloque arriba de las capas: las notas que
// llegan por cable (de uno o dos aparatos) suenan cada uno con su propia voz,
// que se configura con el mismo panel que las capas (una "capa en vivo": sin
// grilla, y sus notas las hace sonar audio/live-notes.js).
//
// Debajo del transporte, tres pestañas: Capas (todo lo de arriba), Mixer
// (secuenciador-mixer.js) y Pieza (secuenciador-pieza.js): escenas guardadas
// que, en orden, arman la pieza del terrario. Cómo entra una escena justo en
// su compás está en "Escenas", más abajo
// (docs/superpowers/specs/2026-12-26-mixer-pieza-design.md).
//
// Todo queda guardado en el teléfono (store/secuenciador.js),
// 400 ms después de cada cambio y al salir.

import { SEQUENCER_TEXT, SEQUENCER_IMAGE, SEQUENCER_LAYERS } from "../../content/secuenciador.js";
import { PLANTAS, WAVE_NAMES, getPlanta } from "../../content/plantas.js";
import { loadSequencer, saveSequencer } from "../../store/secuenciador.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { toast } from "../../components/toast/toast.js";
import {
  MAX_STEPS, LEVEL_MAX, LEVEL_DEFAULT, OCTAVE_LIMIT, TEMPO_MIN, TEMPO_MAX, SWINGS, SCALES, FX_KEYS,
  randomPattern, stepOrder, stepAt, sharedValue, partialsOf, lfoWave, lfoOctave, lfoLevel, roundLevel, cleanLayer, cleanAmbient,
  snapToScale, liveDefaults, cleanLive, cleanVoices, usesWave, envTimes, ENV_DEFAULT, ROOMS,
} from "../../utils/sequencer.js";
import { sceneLayer, sameLayers, cleanScenes, cleanPiece } from "../../utils/pieza.js";
import {
  SHUFFLE_SVG, TRASH_SVG, PLAY_PAUSE_SVG, CONTROLS_SVG, MUTE_SVG, FOLLOW_SVG, CHEVRON_LEFT, CHEVRON_RIGHT,
  createIconButton, makeCollapsible, createKnob, createPanelSelect,
} from "./secuenciador-controles.js";
import { createAmbient } from "./secuenciador-ambient.js";
import { createBiodata } from "./secuenciador-biodata.js";
import { createLiveNotes } from "../../audio/live-notes.js";
import { createMixer } from "./secuenciador-mixer.js";
import { createEffects } from "./secuenciador-efectos.js";
import { createPads } from "./secuenciador-pads.js";
import { cleanPads } from "../../utils/pads.js";
import { createBuses } from "../../audio/buses.js";
import { cleanMix, EFFECTS, SEND_LETTERS } from "../../utils/mixer.js";
import { createPieza } from "./secuenciador-pieza.js";
import { createWaveEditor, waveIcon } from "./secuenciador-onda.js";
import { createPlantPicker, plantBeside } from "./secuenciador-plantas.js";
import { createScope } from "./secuenciador-analisis.js";
import { createRecorder } from "./secuenciador-grabadora.js";
import { loadTone, loadPiano, createInstrument, shapeEnvelope, createReverb, ENVELOPE, REVERB_STEP, OUT_GAIN } from "../../audio/synth.js";

export const title = "Secuenciador";
export const header = false;

const PULSE_OPTIONS = [
  { value: "2n", label: "1/2" },
  { value: "4n", label: "1/4" },
  { value: "8n", label: "1/8" },
  { value: "16n", label: "1/16" },
  { value: "32n", label: "1/32" },
];
// Hacia dónde se recorren los steps (utils/sequencer.js → stepOrder)
const DIRECTION_OPTIONS = [
  { value: "forward", label: "Forward" },
  { value: "backward", label: "Backward" },
  { value: "pingpong", label: "Ping-pong" },
  { value: "random", label: "Random" },
];
// Las notas de cada una están en utils/sequencer.js → SCALES
const SCALE_OPTIONS = [
  { value: "pentatonic-major", label: "Pentatónica mayor" },
  { value: "pentatonic-minor", label: "Pentatónica menor" },
  { value: "major", label: "Mayor" },
  { value: "minor", label: "Menor" },
  { value: "suspended", label: "Suspendida" },
  { value: "hirajoshi", label: "Hirajoshi" },
  { value: "insen", label: "Insen" },
];
// Pasos de arranque: 16 como en la web; en el celular 8, para que cada
// celda sea más grande y fácil de tocar (se elige al abrir la página)
const DESKTOP_STEPS = 16;
const MOBILE_STEPS = 8;
const PAGE_STEPS = 8;                             // pasos a la vista: siempre 8, en dos páginas (1/2 y 2/2)
const DRAG_PIXELS_PER_BPM = 3;
const STEP_VOLUME_MIN = 1;                       // perillas por paso: 1 a 5
const STEP_VOLUME_DEFAULT = 3;
const WAVE_DELAY = 80;                           // ms entre un cambio de la onda y el sonido nuevo
const SHOW_PLANT_PICKER = false;                 // la fila de fotos para elegir la planta: oculta por ahora (están las flechas)
const RING_TIME = 6500;                          // ms que sigue sonando lo de la escena anterior (ecos y finales de nota)
const SCENE_MARGIN = 0.25;                       // segundos: con menos que esto hasta el compás, la escena espera al otro
const LOOK_AHEAD = 0.1;                          // segundos de anticipación con que se programa el sonido (lo normal de Tone.js)…
const PIECE_LOOK_AHEAD = 0.2;                    // …y en la pieza: más, para que un teléfono lento llegue a cada cambio
const PIECE_FADE = 2;                            // segundos en que baja Ambient al final de la pieza
const TABS = [{ key: "capas", label: "Capas" }, { key: "mixer", label: "Mixer" }, { key: "efectos", label: "Efectos" }, { key: "pieza", label: "Pieza" }, { key: "biodata", label: "Biodata" }];
const SAVE_DELAY = 400;                          // ms sin cambios antes de guardar

// Efectos por capa: perilla de 0 (apagado) a 5. El orden es el de la cadena;
// Eco al final, porque Paneo pasa el sonido a mono.
const FX = [
  { key: "tono", label: "tono", make: (T) => new T.PitchShift({ pitch: 7 }), param: (n) => n.wet, step: 0.12 },
  { key: "filtro", label: "filtro", make: (T) => new T.AutoFilter({ frequency: 0.8, baseFrequency: 180, octaves: 4, depth: 1 }).start(), param: (n) => n.wet, step: 1 / LEVEL_MAX },
  { key: "tremolo", label: "trémolo", make: (T) => new T.Tremolo({ frequency: 6, spread: 0 }).start(), param: (n) => n.depth, step: 1 / LEVEL_MAX },
  { key: "paneo", label: "paneo", make: (T) => new T.AutoPanner({ frequency: 1 }).start(), param: (n) => n.depth, step: 1 / LEVEL_MAX },
  { key: "eco", label: "eco", make: (T) => new T.PingPongDelay({ delayTime: (60 / T.getTransport().bpm.value) * 0.75, feedback: 0.4 }), param: (n) => n.wet, step: 0.11 },
];
// Ruido: se suma a cada nota, con su misma duración y volumen. Del más agudo
// al más grave, como en tonejs.github.io/examples/noises
const NOISE_OPTIONS = [
  { value: "white", label: "Blanco" },
  { value: "pink", label: "Rosa" },
  { value: "brown", label: "Marrón" },
];
const NOISE_DEFAULTS = { type: "white", amount: 0 };
// El tamaño del reverb (utils/sequencer.js → ROOMS)
const ROOM_OPTIONS = [
  { value: "chica", label: "Sala chica" },
  { value: "media", label: "Sala media" },
  { value: "grande", label: "Sala grande" },
  { value: "enorme", label: "Sala enorme" },
];
// Los instrumentos de tonejs.github.io/examples (utils/sequencer.js → INSTRUMENTS)
const INSTRUMENT_OPTIONS = [
  { value: "synth", label: "Synth" },
  { value: "mono", label: "MonoSynth" },
  { value: "fm", label: "FMSynth" },
  { value: "am", label: "AMSynth" },
  { value: "fat", label: "FatOscillator" },
  { value: "metal", label: "MetalSynth" },
  { value: "piano", label: "Piano (Sampler)" },
];
// Cuánto sube cada tipo para que los tres suenen parejos y, en 5, se note
// bien sin tapar la nota ni saturar (medido). La curva arranca de a poco
const NOISE_BOOST = { white: 0.55, pink: 1.3, brown: 1.4 };
const noiseGain = ({ type, amount }) => (amount / LEVEL_MAX) ** 1.2 * NOISE_BOOST[type];
const FX_DEFAULTS = { reverb: 2, eco: 0, filtro: 0, paneo: 0, tremolo: 0, tono: 0 };

// LFO por capa: va y viene a tempo y mueve el control elegido. Su forma es la
// onda de la planta (utils/sequencer.js). Se calcula en cada paso.
const LFO_NAMES = { octave: "Octave", volumen: "Volumen", reverb: "Reverb", eco: "Eco", filtro: "Filtro", paneo: "Paneo", tremolo: "Trémolo", tono: "Tono" };
const LFO_RATES = [   // perilla rate, de lento a rápido: lo que dura una vuelta
  { beats: 16, label: "4", title: "una vuelta cada 4 compases" },
  { beats: 8, label: "2", title: "una vuelta cada 2 compases" },
  { beats: 4, label: "1", title: "una vuelta por compás" },
  { beats: 2, label: "1/2", title: "dos vueltas por compás" },
];
const LFO_DEFAULTS = { target: "", rate: 2, amount: 3 };

export async function render(root) {
  const DEFAULT_STEPS = window.matchMedia("(min-width: 768px)").matches ? DESKTOP_STEPS : MOBILE_STEPS;

  const data = await loadSequencer();   // cómo quedó la última vez

  root.innerHTML = `
    <header class="care-head secuenciador__head">
      <div class="care-head__top">
        <a class="back-link" href="#/formas-ondas">${arrow("left")} Formas</a>
        ${settingsLink()}
      </div>
    </header>

    <div class="secuenciador">
    <section class="secuenciador__hero">
      <h1 class="secuenciador__title" id="secuenciador-title" tabindex="-1">${escapeHTML(SEQUENCER_TEXT.title)}</h1>
      <p class="secuenciador__lead">${escapeHTML(SEQUENCER_TEXT.lead)}</p>
    </section>

    <section class="secuenciador__terrario" aria-label="Terrario">
      <div class="secuenciador__terrario-image-wrapper">
        <img class="secuenciador__terrario-image" src="${SEQUENCER_IMAGE.src}" alt="${escapeHTML(SEQUENCER_IMAGE.alt)}">
      </div>
    </section>

    <section class="secuenciador__sequencer" aria-label="Secuenciador" data-tab="capas">
      <div class="secuenciador__bar">
      <div class="secuenciador__tabs" role="tablist" aria-label="Vistas del secuenciador">
        ${TABS.map(({ key, label }, i) => `<button type="button" role="tab" id="tab-${key}" data-tab="${key}" aria-controls="panel-${key}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${label}</button>`).join("")}
      </div>
      </div>

      <!-- La tarjeta Master: el transporte queda a la vista en todas las
           pestañas; en Capas sigue abajo con lo que es de las tres capas -->
      <div class="secuenciador__deck">
      <section class="secuenciador__card secuenciador__deck-card">
        <h2 class="secuenciador__card-title">Master</h2>
        <div class="secuenciador__transport">
          <button class="secuenciador__icon-btn secuenciador__play" data-play type="button" aria-label="Reproducir" title="Reproducir">
            ${PLAY_PAUSE_SVG}
            <span class="secuenciador__play-label" data-play-label>Play</span>
          </button>
          <div class="secuenciador__tempo" data-tempo tabindex="0" role="slider" aria-label="Tempo"
            aria-valuemin="${TEMPO_MIN}" aria-valuemax="${TEMPO_MAX}" aria-valuenow="${data.tempo}" aria-valuetext="${data.tempo} bpm"
            title="Arrastrá hacia arriba o abajo, o usá las flechas"><span class="secuenciador__tempo-value">${data.tempo}</span>bpm</div>
          <button class="secuenciador__global-random" data-random-all type="button" aria-label="Aleatorio para las 3 capas" title="Aleatorio para las 3 capas">
            ${SHUFFLE_SVG}<span>Aleatorio</span>
          </button>
          <button class="secuenciador__global-random" data-clear-all type="button" aria-label="Borrar las notas de las 3 capas" title="Borrar las notas de las 3 capas">
            ${TRASH_SVG}<span>Borrar</span>
          </button>
          <div class="secuenciador__master-volume" data-master role="group" aria-label="Volumen master">
          </div>
        </div>
      </section>
      </div>

      <div role="tabpanel" id="panel-capas" aria-labelledby="tab-capas">
        <div class="secuenciador__card secuenciador__general">
          <div class="secuenciador__tuning secuenciador__tuning--global" data-tuning role="group" aria-label="Direction y escala de las 3 capas"></div>
        </div>
        <div data-biodata></div>
        <div class="secuenciador__sequencers" data-sequencers></div>
      </div>
      <div role="tabpanel" id="panel-mixer" aria-labelledby="tab-mixer" hidden></div>
      <div role="tabpanel" id="panel-efectos" aria-labelledby="tab-efectos" hidden></div>
      <div role="tabpanel" id="panel-pieza" aria-labelledby="tab-pieza" hidden></div>
      <div role="tabpanel" id="panel-biodata" aria-labelledby="tab-biodata" hidden></div>
    </section>
    </div>
  `;

  const $ = (sel) => root.querySelector(sel);
  const sequencersEl = $("[data-sequencers]");
  const playBtn = $("[data-play]");
  const playLabel = $("[data-play-label]");
  const tempoEl = $("[data-tempo]");
  const masterVolumeEl = $("[data-master]");

  // Mientras carga Tone.js los controles no hacen nada; si no carga (sin
  // conexión), se avisa con palabras
  let Tone;
  try {
    Tone = await loadTone();
  } catch {
    sequencersEl.innerHTML = `<p class="secuenciador__error">No se pudo cargar el secuenciador. Revisá la conexión y volvé a intentar.</p>`;
    return;
  }

  const transport = Tone.getTransport();
  const draw = Tone.getDraw();

  // --- Las 5 notas de una capa, de la más aguda (arriba) a la más grave ---
  const buildScale = (rootNote, scale) =>
    Tone.Frequency(rootNote).harmonize(SCALES[scale]).map((f) => f.toNote()).reverse();

  const levelToDb = (level, max) => (level <= 0 ? -Infinity : Tone.gainToDb(level / max));

  let tempo = data.tempo;
  let playing = false;
  transport.bpm.value = tempo;

  function setPlayBtnState(isPlaying) {
    playBtn.classList.toggle("is-playing", isPlaying);
    playBtn.setAttribute("aria-label", isPlaying ? "Pausar" : "Reproducir");
    playBtn.title = isPlaying ? "Pausar" : "Reproducir";
    playLabel.textContent = isPlaying ? "Pause" : "Play";
  }

  // Los envíos, los paneos y el solo del mixer (audio/buses.js)
  const mix = cleanMix(data.mix);
  const buses = createBuses(Tone, { master: () => ensureMasterVolume(), reverb: () => ensureReverb(), mix, tempo: () => tempo });

  // Volumen master: todo pasa por acá antes de los parlantes
  let masterVolumeNode = null;
  let masterLevel = data.master;
  // Todo lo que suena, a la vista (debajo de las tiras del Mixer)
  const masterScope = createScope(Tone, "todo lo que suena");
  function ensureMasterVolume() {
    if (!masterVolumeNode) {
      masterVolumeNode = new Tone.Volume(levelToDb(masterLevel, LEVEL_MAX)).toDestination();
      masterVolumeNode.connect(masterScope.input);
      buses.meterMaster(masterVolumeNode);
    }
    return masterVolumeNode;
  }

  let reverb = null;
  function ensureReverb() {
    reverb ??= createReverb(Tone, ROOMS[data.room ?? "media"]).connect(ensureMasterVolume());
    return reverb;
  }

  let sequencers = [];
  let ambient = null;   // el grabador
  let mixer = null;
  let pieza = null;
  let biodata = null;
  let pads = null;      // los que graban loops
  let voices = [];      // las del Biodata: una por cada capa con la que puede sonar
  let tab = "capas";
  const layersVisible = () => tab === "capas";

  // --- Direction y Escala generales: cambian las tres capas a la vez. No se
  // guardan aparte: muestran lo que comparten las capas, o "Varias" ---
  function createGlobalSelect({ label, options, change }) {
    const { el, select } = createPanelSelect({
      label,
      ariaLabel: `${label} de las 3 capas`,
      options: [{ value: "", label: "Varias" }, ...options],
      defaultValue: "",
      onChange: (value) => sequencers.forEach((s) => change(s, value)),
    });
    select.options[0].disabled = select.options[0].hidden = true;   // solo informa: no se elige
    $("[data-tuning]").append(el);
    return select;
  }
  const globalDirection = createGlobalSelect({ label: "Direction", options: DIRECTION_OPTIONS, change: (s, value) => s.setDirection(value) });
  const globalScale = createGlobalSelect({ label: "Escala", options: SCALE_OPTIONS, change: (s, value) => s.setScale(value) });
  // El tamaño del reverb de las capas (va en la pestaña Efectos)
  const room = createPanelSelect({
    label: "tamaño",
    ariaLabel: "Tamaño del reverb",
    options: ROOM_OPTIONS,
    defaultValue: data.room ?? "media",
    onChange: (value) => {
      if (value === "media") delete data.room;
      else data.room = value;
      if (reverb) reverb.decay = ROOMS[value];
    },
  });
  function paintGlobals() {
    if (!sequencers.length) return;   // todavía se están armando
    globalDirection.value = sharedValue(sequencers.map((s) => s.direction));
    globalScale.value = sharedValue(sequencers.map((s) => s.scale));
  }

  // Todo lo que arranca y para con el play general
  const layers = () => (ambient?.recording ? [...sequencers, ambient] : sequencers);

  // Un solo audio a la vez: avisa que va a sonar (o a grabar) y se pausa el
  // reproductor de abajo; si arranca ese, se pausa esto (layout/player-dock)
  const announceAudio = () => window.dispatchEvent(new CustomEvent("filotaxia:audio", { detail: { from: "secuenciador" } }));

  // El navegador deja sonar recién después de un toque
  async function startAudio() {
    if (navigator.audioSession) navigator.audioSession.type = "playback";   // iPhone: suena aunque esté en silencio
    await Tone.start();
  }

  function setPlaying(next, { stop = false } = {}) {
    playing = next;
    if (next) {
      transport.bpm.value = tempo;
      transport.start();
      voices.forEach((voice) => voice.restart());   // el Biodata, al compás
    }
    else if (stop) {
      transport.stop();
      clearQueue();
      origin = 0;
      pieza?.cancelWaiting();
    } else transport.pause();
    if (next) {
      ambient?.finishRecording();
      announceAudio();
    }
    ambient?.sync();
    pads?.sync();
    setPlayBtnState(next);
    mixer?.paint();
    pieza?.paint();
  }

  function pauseAll() {
    if (playing) setPlaying(false);
    layers().forEach((s) => s.paintPlay());
  }

  // Un aviso por vez; se va al salir de la página
  let dismissUndo = () => {};
  function undo(message, onUndo) {
    dismissUndo();
    dismissUndo = toast(message, { action: "Deshacer", onAction: () => { onUndo(); scheduleSave(); } });
  }

  function withUndo(message, targets, change) {
    const before = targets.map((s) => s.getState());
    targets.forEach(change);
    undo(message, () => targets.forEach((s, i) => s.setState(before[i])));
  }

  // --- Guardado ---
  let originals = [];   // las capas como arrancan, para saber si cambió algo
  let liveOriginal = "";   // lo mismo, las voces del Biodata
  function biodataState() {
    const [voice, voice2] = biodata.chosen();
    return { voice, voice2, voices: voices.map((v) => v.getState()) };
  }
  let saveTimer = 0;
  let savedJSON = "";

  function saveNow() {
    clearTimeout(saveTimer);
    if (!biodata) return;   // todavía se está armando
    data.tempo = tempo;
    data.master = masterLevel;
    const { scenes, piece } = pieza.getState();
    if (scenes.length) Object.assign(data, { scenes, piece });
    else { delete data.scenes; delete data.piece; }
    // Sin cambios no se guardan las capas: así, si cambia el patrón inicial
    // en content/, se ve el nuevo
    const state = { layers: workspace(), ambient: ambient.getState() };
    const untouched = JSON.stringify(state) === JSON.stringify({ layers: originals, ambient: cleanAmbient(null) });
    Object.assign(data, untouched ? { layers: null, ambient: null } : state);
    const live = biodataState();
    if (JSON.stringify(live) === liveOriginal) delete data.biodata;
    else data.biodata = live;
    const loops = pads.getState();
    if (Object.keys(loops).length) data.pads = loops;
    else delete data.pads;
    const mixed = cleanMix(mix);
    if (JSON.stringify(mixed) === JSON.stringify(cleanMix(null))) delete data.mix;
    else data.mix = mixed;
    writeData();
  }
  function writeData() {
    const json = JSON.stringify(data);
    if (json === savedJSON) return;
    savedJSON = json;
    saveSequencer(data).catch((error) => console.warn("[secuenciador] no se pudo guardar", error));
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, SAVE_DELAY);
  }
  // Todo cambio llega por un toque, una tecla o un desplegable
  ["pointerup", "click", "keyup", "change"].forEach((type) => $(".secuenciador").addEventListener(type, scheduleSave));

  // --- Escenas ---
  // Una escena entra justo al empezar un compás. Durante el compás anterior
  // se prepara, una capa por tiempo para no trabar el teléfono: su sonido y
  // su secuencia, que ya queda programada. Un tick antes se cambian los datos
  // (enterScene) y las secuencias viejas dejan de tocar; no se frenan, porque
  // frenarlas se come alguna nota. La pantalla se pinta después.
  const BAR = transport.PPQ * 4;
  let origin = 0;        // el tick donde empiezan las secuencias que suenan
  let coming = null;     // la que entra: { scene, bar, onEnter }
  let events = [];       // lo programado para eso en el transporte
  let endTimer = 0;
  const at = (tick, fn) => events.push(transport.schedule(fn, `${Math.round(tick)}i`));

  function clearQueue() {
    events.forEach((id) => transport.clear(id));
    events = [];
    clearTimeout(endTimer);
    coming = null;
    sequencers.forEach((s) => { s.unqueue(); s.endAt(Infinity); });
  }

  // El próximo compás al que se llega con tiempo
  const nextBar = () => Math.floor((transport.ticks + SCENE_MARGIN * (tempo / 60) * transport.PPQ) / BAR) + 1;

  function queueScene(scene, bar, onEnter = () => {}) {
    clearQueue();
    coming = { scene, bar, onEnter };
    const end = bar * BAR;
    sequencers.forEach((s) => s.endAt(end));
    const from = Math.max(end - BAR + transport.PPQ / 32, transport.ticks + transport.PPQ / 8);   // apenas después de las notas del tiempo
    const gap = Math.min(transport.PPQ, (end - from) / 4);
    sequencers.forEach((s, i) => at(from + gap * i, () => s.queue(scene.layers[i], scene.on[i], end)));
    at(end - 1, enterScene);
  }

  // La llama el aviso de un tick antes o, si llega primero, la primera nota
  // de la escena nueva (el orden entre los dos no está asegurado)
  function enterScene(time) {
    if (!coming) return;
    const { scene, bar, onEnter } = coming;
    coming = null;
    origin = bar * BAR;
    sequencers.forEach((s, i) => {
      if (!s.isQueued()) s.queue(scene.layers[i], scene.on[i], origin);
      s.enter();
    });
    ambient.setOn(scene.on[3], time);
    // No con Tone.Draw: con la app en segundo plano lo descarta, y al volver
    // se vería la escena anterior
    setTimeout(paintScene, Math.max(0, time - Tone.immediate()) * 1000);
    onEnter(bar);
    scheduleSave();
  }
  function paintScene() {
    sequencers.forEach((s, i) => setTimeout(() => {
      s.paintScene();
      s.paintPlay();
      if (i === sequencers.length - 1) paintGlobals();
    }, i * 40));
    ambient.paintPlay();
  }

  // Todo termina en ese compás; las colas suenan un rato más
  function endPiece(bar, onEnd) {
    clearQueue();
    const end = bar * BAR;
    sequencers.forEach((s) => s.endAt(end));
    at(end - 1, (time) => {
      ambient.fade(PIECE_FADE, time);
      endTimer = setTimeout(onEnd, (PIECE_FADE + 1) * 1000);
    });
  }

  // Cómo suenan las capas ahora. Si nada suena ni sonó, cuentan las que tienen notas
  function captureScene() {
    const used = layers().some((s) => s.playing);
    return {
      layers: sequencers.map((s) => sceneLayer(s.getState())),
      on: [
        ...sequencers.map((s) => !s.channel.muted && (used ? s.playing : s.hasNotes())),
        !ambient.channel.muted && Boolean(ambient.recording) && (used ? ambient.playing : true),
      ],
    };
  }

  // Mientras suena la pieza o se graba en vivo, lo que había en Capas espera acá
  let held = null;   // { layers, playing: [3], ambient }
  // Lo de Capas para guardar: si está apartado, con el volumen, el mute y
  // Follow de ahora
  function workspace() {
    const now = sequencers.map((s) => s.getState());
    if (!held) return now;
    return held.layers.map((layer, i) => ({ ...layer, channelLevel: now[i].channelLevel, muted: now[i].muted, follow: now[i].follow }));
  }

  // Bajar el audio: graba lo que sale por el master (secuenciador-grabadora.js)
  const recorder = createRecorder({ Tone, source: ensureMasterVolume, start: startAudio });

  // Lo que la pestaña Pieza necesita de esta página (ver secuenciador-pieza.js)
  const piezaHost = {
    tempo: () => tempo,
    capture: captureScene,
    isOriginal: (states) => sameLayers(states, originals),
    async start(scene) {
      await startAudio();
      setPlaying(false, { stop: true });
      Tone.getContext().lookAhead = held ? PIECE_LOOK_AHEAD : LOOK_AHEAD;
      sequencers.forEach((s, i) => {
        s.pause();
        s.setState(scene.layers[i]);
        if (scene.on[i]) { s.ensureSynth(); s.play(); }
      });
      ambient.setOn(scene.on[3]);
      setPlaying(true);
      layers().forEach((s) => s.paintPlay());
    },
    queue: queueScene,
    end: endPiece,
    nextBar,
    position: () => (transport.state === "stopped" ? 0 : Math.max(0, transport.getTicksAtTime(Tone.immediate())) / BAR),
    isPlaying: () => playing,
    setPlaying(next) {
      setPlaying(next);
      layers().forEach((s) => s.paintPlay());
    },
    hold() {
      dismissUndo();
      pads.stop();   // los loops taparían las escenas
      held ??= { layers: sequencers.map((s) => s.getState()), playing: sequencers.map((s) => s.playing), ambient: ambient.playing };
    },
    release() {
      dismissUndo();
      setPlaying(false, { stop: true });
      Tone.getContext().lookAhead = LOOK_AHEAD;
      if (!held) return;
      const { layers: before, playing: were, ambient: ambientWas } = held;
      held = null;
      sequencers.forEach((s, i) => {
        s.pause();
        s.setState(sceneLayer(before[i]));
        if (were[i]) { s.ensureSynth(); s.play(); }
      });
      ambient.setOn(ambientWas);
      layers().forEach((s) => s.paintPlay());
    },
    load(scene) { sequencers.forEach((s, i) => { s.pause(); s.setState(scene.layers[i]); }); },
    undo,
    dismissUndo: () => dismissUndo(),
    notify: (message) => toast(message),
    save: () => scheduleSave(),
    recorder,
  };

  // --- Pestañas: cambiar de una a otra no corta el sonido ---
  // Solo los botones: la sección también lleva data-tab (para el CSS), y si se
  // la toma como pestaña, cada toque adentro vuelve a subir la pantalla
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  function showTab(key) {
    tab = key;
    $(".secuenciador__sequencer").dataset.tab = key;
    tabs.forEach((btn) => {
      const on = btn.dataset.tab === key;
      btn.setAttribute("aria-selected", String(on));
      btn.tabIndex = on ? 0 : -1;
      $(`#panel-${btn.dataset.tab}`).hidden = !on;
    });
    if (layersVisible()) {
      [...sequencers, ...voices].forEach((s) => s.flushPaint());
      paintGlobals();
    }
    mixer?.setVisible(key === "mixer");
    if (key === "mixer") masterScope.wake();
    if (key === "capas") voices.forEach((voice) => voice.wakeScope());
    pieza?.setVisible(key === "pieza");
    // Si la barra estaba pegada arriba, la vista nueva arranca desde su principio
    const section = $(".secuenciador__sequencer");
    if (section.getBoundingClientRect().top < 0) section.scrollIntoView({ block: "start" });
  }
  tabs.forEach((btn, i) => {
    btn.addEventListener("click", () => showTab(btn.dataset.tab));
    btn.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      showTab(next.dataset.tab);
      next.focus();
    });
  });

  // Un secuenciador por capa: su grilla, sus controles y su Tone.Sequence.
  // Con layer.live es la voz del Biodata: el mismo panel, sin grilla
  function createSequencer(layer) {
    const live = Boolean(layer.live);
    const who = live ? `Biodata ${layer.caption}` : layer.caption;   // para las etiquetas
    const busKey = live ? `biodata-${layer.caption}` : layer.caption;   // su canal en el mixer
    const notes = buildScale(layer.note, "pentatonic-major");
    const pattern = notes.map(() => new Array(MAX_STEPS).fill(false));
    // El patrón inicial está pensado para 16 pasos: con 8 (celular) se
    // pliega en los primeros 8 (columna 8 → 0, 11 → 3…) para no perder notas
    if (!live) layer.seed.forEach(([row, col]) => { pattern[row][col % DEFAULT_STEPS] = true; });
    const stepVolume = new Array(MAX_STEPS).fill(STEP_VOLUME_DEFAULT);
    const stepOn = new Array(MAX_STEPS).fill(true);   // el punto de cada paso: apagado = no suena

    // Su sonido, armado (createStrip): null hasta el primer Play
    let strip = null;
    const ringing = new Set();   // los de antes, que están terminando de sonar
    let queued = null;           // la escena que entra en un próximo compás: { state, on, at, strip, run }
    let channelLevel = LEVEL_DEFAULT;
    let muted = false;
    const fxLevels = { ...FX_DEFAULTS };
    const lfo = { ...LFO_DEFAULTS };
    // Su onda: la de la hoja de la planta, o la que elija la persona
    let plant = layer.plant ?? null;
    let wave = { base: plant ? getPlanta(plant).wave : layer.wave, harmonics: null };
    const noise = { ...NOISE_DEFAULTS };
    let instrument = "synth";
    const env = { ...ENV_DEFAULT };   // la envolvente ADSR de cada nota
    const channelDb = () => (muted ? -Infinity : levelToDb(channelLevel, LEVEL_MAX));

    const currentSound = () => ({ instrument, env, wave, noise, fx: fxLevels, lfo });
    // Lo que obliga a armar otra tira al cambiar de escena
    const soundKey = ({ instrument, env, wave, noise, fx, lfo }) => JSON.stringify([instrument, env.attack, env.decay, env.sustain, env.release, wave.base, wave.harmonics, noise.type, noise.amount, FX_KEYS.map((key) => fx[key]), lfo.target]);

    // La "tira" de la capa: instrumento (con el oscilador de su onda) y ruido →
    // volumen → efectos → la salida, y de ahí a su canal del mixer y al reverb
    function createStrip(sound) {
      const next = { volume: new Tone.Volume(channelDb()), fx: {}, noise: null, synth: null };
      const bus = buses.channel(busKey);
      next.out = new Tone.Gain(OUT_GAIN).connect(bus.input);
      next.reverb = new Tone.Gain(sound.fx.reverb * REVERB_STEP).connect(bus.reverb);
      next.out.connect(next.reverb);
      next.volume.connect(next.out);
      applyFx(next, sound);
      next.synth = createStripSynth(next, sound);
      applyNoise(next, sound.noise);
      next.noise?.envelope.set(envTimes(sound.env));
      if (scope) next.out.connect(scope.input);
      return next;
    }
    function disposeStrip(old) {
      ringing.delete(old);
      [old.synth, ...Object.values(old.noise ?? {}), old.volume, ...Object.values(old.fx), old.out, old.reverb].forEach((node) => node?.dispose());
    }
    // La tira que se va termina sus notas y sus ecos, y después se desarma
    function retireStrip(old) {
      if (!old) return;
      ringing.add(old);
      setTimeout(() => { if (ringing.has(old)) disposeStrip(old); }, RING_TIME);
    }

    // Crea los efectos prendidos, saca los apagados y rearma la cadena
    function applyFx(target = strip, sound = currentSound()) {
      if (!target) return;
      target.reverb.gain.rampTo(sound.fx.reverb * REVERB_STEP, 0.05);
      let changed = false;
      const removed = [];
      FX.forEach(({ key, make, param, step }) => {
        const level = sound.fx[key];
        const used = level > 0 || sound.lfo.target === key;   // el LFO puede mover un efecto en 0
        if (used && !target.fx[key]) { target.fx[key] = make(Tone); changed = true; }
        if (!used && target.fx[key]) { removed.push(target.fx[key]); delete target.fx[key]; changed = true; }
        if (target.fx[key]) param(target.fx[key]).rampTo(level * step, 0.05);
      });
      if (!changed) return;
      const active = FX.map(({ key }) => target.fx[key]).filter(Boolean);
      [target.volume, ...active].forEach((node) => node.disconnect());
      target.volume.chain(...active, target.out);
      removed.forEach((node) => node.dispose());
    }
    function ensureSynth() { strip ??= createStrip(currentSound()); }
    function createStripSynth(target, { instrument, wave, env }) {
      const synth = createInstrument(Tone, instrument,
        wave.harmonics ? { type: "custom", partials: partialsOf(wave) } : { type: wave.base },
      );
      shapeEnvelope(synth, instrument, envTimes(env));
      return synth.connect(target.volume);
    }
    // La envolvente de ahora, también para el ruido
    function applyEnvelope(target = strip, sound = currentSound()) {
      if (!target) return;
      const times = envTimes(sound.env);
      shapeEnvelope(target.synth, sound.instrument, times);
      target.noise?.envelope.set(times);
    }

    // El ruido está siempre andando, y su envolvente lo abre en cada nota. Se
    // arma recién al subir la cantidad
    function applyNoise(target = strip, sound = noise) {
      if (!target) return;
      if (!target.noise) {
        if (!sound.amount) return;
        target.noise = {
          source: new Tone.Noise(sound.type).start(),
          envelope: new Tone.AmplitudeEnvelope(ENVELOPE),
          gain: new Tone.Gain(0),
        };
        target.noise.source.chain(target.noise.envelope, target.noise.gain, target.volume);
        target.noise.envelope.set(envTimes(env));
      }
      target.noise.source.type = sound.type;
      target.noise.gain.gain.rampTo(noiseGain(sound), 0.05);
    }

    // Otra onda u otro instrumento: un sintetizador nuevo. El viejo termina las notas que tenía
    // y después se desarma
    let waveTimer = 0;
    function renewSynth() {
      clearTimeout(waveTimer);
      waveTimer = 0;
      if (!strip) return;
      const old = strip.synth;
      strip.synth = createStripSynth(strip, currentSound());
      if (live) old.releaseAll();   // las del Biodata, sostenidas, no se apagarían solas
      setTimeout(() => old.dispose(), 8000);
    }
    // Una nota para escuchar el cambio, si la capa no está sonando
    async function trySound() {
      if ((controller.playing && playing && !live) || seqEl.parentElement?.querySelector(".is-recording")) return;
      announceAudio();
      await startAudio();
      if (!seqEl.isConnected) return;
      ensureSynth();
      if (waveTimer) renewSynth();
      // La primera vez el piano tarda en bajar: se espera para que se escuche
      if (instrument === "piano") {
        try {
          await loadPiano(Tone);
          await new Promise(requestAnimationFrame);   // que el Sampler ya las tenga
        } catch {
          toast("No se pudo cargar el piano. Revisá la conexión.");
          return;
        }
        if (!seqEl.isConnected || !strip) return;
      }
      strip.synth.triggerAttackRelease(notes[notes.length - 1], "8n");
      strip.noise?.envelope.triggerAttackRelease("8n");
    }

    const seqEl = document.createElement("div");
    seqEl.className = "secuenciador__seq";
    // Lo que suena la voz del Biodata, en vivo (las capas se ven en el Mixer)
    const scope = live ? createScope(Tone, `Biodata ${layer.caption}`) : null;

    // Encabezado: qué suena y la barra de herramientas
    const header = document.createElement("div");
    header.className = "secuenciador__seq-header";
    // Qué suena: "planta Haworthia Attenuata", "piedras Pomez" o "sustrato
    // Gravas + Tierra", y al lado el dibujo de su onda (lo pone setWave)
    const title = document.createElement("span");
    title.className = "secuenciador__seq-title";
    title.innerHTML = `<span class="secuenciador__seq-title-caption">${escapeHTML(layer.caption)}</span><span class="secuenciador__seq-name">${escapeHTML(plant ?? layer.name)}</span><span class="secuenciador__seq-wave" role="img"></span>`;
    const titleWave = title.querySelector(".secuenciador__seq-wave");
    function paintTitleWave() {
      titleWave.innerHTML = waveIcon(wave.base);
      titleWave.setAttribute("aria-label", `onda ${WAVE_NAMES[wave.base]}`);
      titleWave.title = `Onda ${WAVE_NAMES[wave.base]}`;
    }
    paintTitleWave();

    const toolbar = document.createElement("div");
    toolbar.className = "secuenciador__seq-toolbar";
    const seqPlayBtn = createIconButton(PLAY_PAUSE_SVG, `Reproducir — ${who}`);
    seqPlayBtn.classList.add("secuenciador__play", "secuenciador__seq-play");
    const randomBtn = createIconButton(SHUFFLE_SVG, `Aleatorio — ${who}`);
    const clearBtn = createIconButton(TRASH_SVG, `Borrar notas — ${who}`);

    const muteBtn = createIconButton(MUTE_SVG, `Silenciar — ${who}`);
    muteBtn.classList.add("secuenciador__mute");
    function setMuted(next) {
      muted = next;
      muteBtn.setAttribute("aria-pressed", String(muted));
      seqEl.classList.toggle("is-muted", muted);
      applyChannel();
    }
    // El volumen y el mute del canal, también para lo que está terminando de sonar
    function applyChannel() {
      [strip, queued?.strip, ...ringing].forEach((target) => { if (target) target.volume.volume.value = channelDb(); });
      mixer?.paint();
    }
    setMuted(false);
    muteBtn.addEventListener("click", () => setMuted(!muted));

    const channelVolumeGroup = document.createElement("div");
    channelVolumeGroup.className = "secuenciador__channel-volume";
    channelVolumeGroup.setAttribute("role", "group");
    channelVolumeGroup.setAttribute("aria-label", `Volumen — ${who}`);
    const channelVolumeKnob = createKnob({
      min: 0,
      max: LEVEL_MAX,
      defaultValue: LEVEL_DEFAULT,
      ariaLabel: `Volumen — ${who}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatTitle: (value) => `Volumen — ${who}: ${Math.round(value * 10) / 10}/5`,
      onChange: (value) => {
        channelLevel = value;
        applyChannel();
      },
    });
    // Desde el fader del mixer: de a 0,1
    function setChannelLevel(value) {
      channelLevel = roundLevel(value);
      channelVolumeKnob.show(channelLevel);
      applyChannel();
    }
    channelVolumeGroup.appendChild(channelVolumeKnob.el);
    // "1/2" o "2/2": qué página de pasos se ve (solo referencia, no se toca)
    const pageLabel = document.createElement("span");
    pageLabel.className = "secuenciador__page-label";
    pageLabel.setAttribute("aria-hidden", "true");   // ya lo dicen las líneas
    // Follow: prendido, la página sigue al play; apagado, la cambia la persona
    let follow = false;
    const followBtn = createIconButton(FOLLOW_SVG, `Follow: la página sigue al play — ${who}`);
    followBtn.classList.add("secuenciador__follow");
    followBtn.title = "Follow: la página sigue al play";
    function setFollow(next) {
      follow = next;
      followBtn.setAttribute("aria-pressed", String(follow));
    }
    setFollow(false);
    followBtn.addEventListener("click", () => setFollow(!follow));
    // El Biodata no tiene notas que tocar ni play: suena mientras está conectado
    toolbar.append(...(live ? [] : [seqPlayBtn, randomBtn, clearBtn]), muteBtn, ...(live ? [] : [pageLabel, followBtn]), channelVolumeGroup);
    header.append(title, toolbar);

    // Barra de largo: los 8 segmentos de la página que se ve, se arrastra
    const lengthBar = document.createElement("div");
    lengthBar.className = "secuenciador__length-bar";
    const lengthTrackRow = document.createElement("div");
    lengthTrackRow.className = "secuenciador__row secuenciador__length-track-row";
    lengthTrackRow.tabIndex = 0;
    lengthTrackRow.setAttribute("role", "slider");
    lengthTrackRow.setAttribute("aria-orientation", "horizontal");
    lengthTrackRow.setAttribute("aria-valuemin", "1");
    lengthTrackRow.setAttribute("aria-valuemax", String(MAX_STEPS));
    lengthTrackRow.setAttribute("aria-label", `Longitud de la secuencia — ${who}`);
    const lengthTrackSpacer = document.createElement("div");
    lengthTrackSpacer.className = "secuenciador__row-label";
    const lengthTrack = document.createElement("div");
    lengthTrack.className = "secuenciador__length-track";
    lengthTrackRow.append(lengthTrackSpacer, lengthTrack);
    lengthBar.append(lengthTrackRow);

    // La grilla: una fila por nota; las celdas se arman en renderGrid()
    const gridEl = document.createElement("div");
    gridEl.className = "secuenciador__grid";
    let labelEls = [];
    let rows = [];         // rows[fila][columna], con las dos páginas juntas
    let volumeLeds = [];

    const seqMain = document.createElement("div");
    seqMain.className = "secuenciador__seq-main";
    // Las dos páginas: dos líneas finas; tocar una muestra sus 8 pasos
    const pagesEl = document.createElement("div");
    pagesEl.className = "secuenciador__pages";
    pagesEl.setAttribute("role", "group");
    pagesEl.setAttribute("aria-label", `Pasos a la vista — ${who}`);
    let page = 0;
    const pageBtns = ["1 a 8", "9 a 16"].map((text, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", `Pasos ${text}`);
      btn.innerHTML = `<span class="secuenciador__page-line"></span>`;
      btn.addEventListener("click", () => {
        // Cambiarla a mano mientras suena apaga Follow: si no, volvería sola
        if (controller.playing) setFollow(false);
        showPage(i);
      });
      pagesEl.append(btn);
      return btn;
    });
    function showPage(next) {
      page = next;
      gridEl.dataset.page = page;   // qué bloque de la grilla se ve (CSS)
      pageBtns.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === page)));
      pageLabel.textContent = `${page + 1}/${pageBtns.length}`;
      renderLengthBar();
    }
    seqMain.append(pagesEl, lengthBar, gridEl);

    // Panel: Direction, Escala, Pulse, Steps, Swing (desplegables) y Octave (− n +)
    const seqPanel = document.createElement("div");
    seqPanel.className = "secuenciador__seq-panel";
    const pulseField = createPanelSelect({
      label: "Pulse",
      ariaLabel: `Pulse — ${who}`,
      options: live ? [{ value: "", label: "Libre" }, ...PULSE_OPTIONS] : PULSE_OPTIONS,
      defaultValue: live ? "" : "8n",
      onChange: (value) => controller.setResolution(value),
    });
    const stepsField = createPanelSelect({
      label: "Steps",
      ariaLabel: `Steps — ${who}`,
      options: [
        ...(live ? [{ value: "0", label: "Libre" }] : []),
        ...Array.from({ length: MAX_STEPS }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
      ],
      defaultValue: String(live ? 0 : DEFAULT_STEPS),
      onChange: (value) => changeLength(Number(value)),
    });
    const directionField = createPanelSelect({
      label: "Direction",
      ariaLabel: `Direction — ${who}`,
      options: DIRECTION_OPTIONS,
      defaultValue: "forward",
      onChange: (value) => controller.setDirection(value),
    });
    const scaleField = createPanelSelect({
      label: "Escala",
      ariaLabel: `Escala — ${who}`,
      options: live ? [{ value: "", label: "Como llegan" }, ...SCALE_OPTIONS] : SCALE_OPTIONS,
      defaultValue: live ? "" : "pentatonic-major",
      onChange: (value) => controller.setScale(value),
    });
    const tuning = document.createElement("div");
    tuning.className = "secuenciador__tuning";
    tuning.append(directionField.el, scaleField.el);
    const swingField = createPanelSelect({
      label: "Swing",
      ariaLabel: `Swing — ${who}`,
      options: SWINGS.map((pct) => ({ value: String(pct), label: `${pct}%` })),
      defaultValue: "0",
      onChange: (value) => { swingPercent = Number(value); },
    });

    const octaveField = document.createElement("div");
    octaveField.className = "secuenciador__panel-field";
    const octaveCaption = document.createElement("span");
    octaveCaption.className = "secuenciador__panel-label";
    octaveCaption.textContent = "Octave";
    const octaveStepper = document.createElement("div");
    octaveStepper.className = "secuenciador__panel-stepper";
    octaveStepper.setAttribute("role", "group");
    octaveStepper.setAttribute("aria-label", `Octave — ${who}`);
    const octaveDownBtn = createIconButton("−", `Bajar octava — ${who}`);
    octaveDownBtn.classList.add("secuenciador__panel-stepper-btn");
    const octaveValueEl = document.createElement("span");
    octaveValueEl.className = "secuenciador__panel-stepper-value";
    octaveValueEl.textContent = "0";
    const octaveUpBtn = createIconButton("+", `Subir octava — ${who}`);
    octaveUpBtn.classList.add("secuenciador__panel-stepper-btn");
    octaveStepper.append(octaveDownBtn, octaveValueEl, octaveUpBtn);
    octaveField.append(octaveCaption, octaveStepper);
    octaveDownBtn.addEventListener("click", () => applyOctave(octaveShift - 1));
    octaveUpBtn.addEventListener("click", () => applyOctave(octaveShift + 1));
    const fxGroup = document.createElement("div");
    fxGroup.className = "secuenciador__fx";
    fxGroup.setAttribute("role", "group");
    fxGroup.setAttribute("aria-label", `Efectos — ${who}`);
    const fxKnobs = {};
    FX_KEYS.forEach((key) => {
      const label = FX.find((fx) => fx.key === key)?.label ?? "reverb";
      const field = document.createElement("div");
      field.className = "secuenciador__panel-field secuenciador__fx-field";
      const caption = document.createElement("span");
      caption.className = "secuenciador__panel-label";
      caption.textContent = label;
      fxKnobs[key] = createKnob({
        min: 0,
        max: LEVEL_MAX,
        defaultValue: FX_DEFAULTS[key],
        ariaLabel: `${label} — ${who}`,
        extraClass: "secuenciador__volume-knob--lg",
        onChange: (value) => {
          fxLevels[key] = value;
          field.classList.toggle("is-off", value === 0);
          applyFx();
        },
      });
      field.append(caption, fxKnobs[key].el);
      fxGroup.append(field);
    });
    const lfoGroup = document.createElement("div");
    lfoGroup.className = "secuenciador__lfo";
    lfoGroup.setAttribute("role", "group");
    lfoGroup.setAttribute("aria-label", `LFO — ${who}`);
    lfoGroup.innerHTML = `
      <div class="secuenciador__lfo-screen">
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>
        <span class="secuenciador__lfo-dot" aria-hidden="true"></span>
        <button class="secuenciador__lfo-map" type="button"></button>
        <button class="secuenciador__lfo-unmap" type="button" aria-label="Quitar la asignación — ${who}">×</button>
      </div>`;
    const wavePath = lfoGroup.querySelector("path");
    const waveDot = lfoGroup.querySelector(".secuenciador__lfo-dot");
    const mapBtn = lfoGroup.querySelector(".secuenciador__lfo-map");
    const unmapBtn = lfoGroup.querySelector(".secuenciador__lfo-unmap");

    const waveY = (turns) => 30 - lfoWave(wave.base, turns) * (lfo.amount / LEVEL_MAX) * 25;

    // Dos vueltas de la onda; su alto es el depth
    function drawWave() {
      const points = Array.from({ length: 201 }, (_, x) => `${x} ${waveY(x / 100).toFixed(1)}`);
      wavePath.setAttribute("d", `M${points.join("L")}`);
    }

    // El punto recorre la onda mientras suena
    function moveDot() {
      const on = controller.playing && (playing || live) && Boolean(lfo.target);
      waveDot.hidden = !on;
      if (!controller.playing || !seqEl.isConnected) return;
      const turns = (beatsAt(Tone.immediate()) / LFO_RATES[lfo.rate - 1].beats) % 2;
      waveDot.style.left = `${turns * 50}%`;
      waveDot.style.top = `${40 + (waveY(turns) / 60) * 48}px`;
      requestAnimationFrame(moveDot);
    }

    const lfoField = (label, knob) => {
      const field = document.createElement("div");
      field.className = "secuenciador__panel-field secuenciador__fx-field";
      field.innerHTML = `<span class="secuenciador__panel-label">${label}</span>`;
      field.append(knob.el);
      lfoGroup.append(field);
      return knob;
    };
    const lfoRate = lfoField("rate", createKnob({
      min: 1, max: LFO_RATES.length, defaultValue: lfo.rate, ariaLabel: `Rate del LFO — ${who}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatValue: (value) => LFO_RATES[value - 1].label,
      formatTitle: (value) => `Rate: ${LFO_RATES[value - 1].title}`,
      onChange: (value) => { lfo.rate = value; drawWave(); },
    }));
    const lfoAmount = lfoField("depth", createKnob({
      min: 0, max: LEVEL_MAX, defaultValue: lfo.amount, ariaLabel: `Depth del LFO — ${who}`,
      extraClass: "secuenciador__volume-knob--lg",
      onChange: (value) => { lfo.amount = value; drawWave(); },
    }));

    // Map: se toca el botón, los controles que se pueden mover quedan
    // marcados, y el que se toque queda asignado
    const mappable = { octave: octaveField, volumen: channelVolumeGroup };
    FX_KEYS.forEach((key) => { mappable[key] = fxKnobs[key].el.parentElement; });
    Object.entries(mappable).forEach(([key, el]) => { el.dataset.map = key; });
    let mapping = false;

    function paintLfo() {
      seqEl.classList.toggle("is-mapping", mapping);
      mapBtn.textContent = mapping ? "Tocá un control" : LFO_NAMES[lfo.target] ?? "Map";
      mapBtn.setAttribute("aria-pressed", String(mapping));
      mapBtn.setAttribute("aria-label", mapping ? "Tocá un control para asignarle el LFO, o acá para cancelar" : lfo.target ? `El LFO mueve ${LFO_NAMES[lfo.target]}. Tocá para cambiarlo` : "Asignar el LFO a un control");
      unmapBtn.hidden = !lfo.target || mapping;
      lfoGroup.classList.toggle("is-off", !lfo.target);
      Object.entries(mappable).forEach(([key, el]) => el.classList.toggle("is-mapped", key === lfo.target));
    }

    function mapTo(target) {
      clearMod();
      lfo.target = target;
      mapping = false;
      applyFx();
      paintLfo();
    }

    mapBtn.addEventListener("click", () => { mapping = !mapping; paintLfo(); });
    unmapBtn.addEventListener("click", () => mapTo(""));
    // En captura: mientras se mapea, tocar un control lo elige y no lo mueve
    ["pointerdown", "click", "keydown"].forEach((type) => seqEl.addEventListener(type, (e) => {
      if (!mapping) return;
      if (e.key === "Escape") { mapping = false; paintLfo(); return; }
      const control = e.target.closest("[data-map]");
      if (!control || (type === "keydown" && e.key !== "Enter" && e.key !== " ")) return;
      e.stopPropagation();
      if (type === "pointerdown") return;
      e.preventDefault();
      mapTo(control.dataset.map);
    }, { capture: true }));

    const modKnob = () => (lfo.target === "volumen" ? channelVolumeKnob : fxKnobs[lfo.target]);
    const octaveText = (n) => (n > 0 ? `+${n}` : String(n));

    function clearMod() {
      if (lfo.target === "octave") {
        octaveValueEl.classList.remove("is-mod");
        octaveValueEl.textContent = octaveText(octaveShift);
      } else modKnob()?.clearMod();
    }

    // Por qué negra va. El Biodata suena aunque el secuenciador esté parado:
    // entonces cuenta con el reloj del audio
    const beatsAt = (time) => (live && !playing ? (time * tempo) / 60 : transport.getTicksAtTime(time) / transport.PPQ);

    // El LFO en este paso: mueve el efecto, y devuelve lo que cambia en las
    // notas (octavas de más y volumen)
    function modulate(time, stepDuration) {
      const result = { octaves: 0, gain: 1 };
      if (!lfo.target || !lfo.amount) return result;
      const beats = beatsAt(time);
      const swing = lfoWave(wave.base, beats / LFO_RATES[lfo.rate - 1].beats);

      if (lfo.target === "octave") {
        const octave = lfoOctave(octaveShift, swing, lfo.amount);
        result.octaves = octave - octaveShift;
        draw.schedule(() => {
          if (lfo.target !== "octave" || !controller.playing) return;
          octaveValueEl.classList.add("is-mod");
          octaveValueEl.textContent = octaveText(octave);
        }, time);
        return result;
      }

      const target = lfo.target;
      const base = target === "volumen" ? channelLevel : fxLevels[target];
      const level = lfoLevel(base, swing, lfo.amount);
      if (target === "volumen") result.gain = base > 0 ? level / base : 0;
      else if (target === "reverb") strip.reverb.gain.rampTo(level * REVERB_STEP, stepDuration, time);
      else {
        const fx = FX.find(({ key }) => key === target);
        if (strip.fx[target]) fx.param(strip.fx[target]).rampTo(level * fx.step, stepDuration, time);
      }
      draw.schedule(() => { if (lfo.target === target && controller.playing) modKnob().showMod(level); }, time);
      return result;
    }

    function setWave(next) {
      const same = next.base === wave.base && String(next.harmonics) === String(wave.harmonics);
      wave = next;
      paintTitleWave();
      drawWave();   // el LFO tiene la misma forma
      if (!same) waveTimer ||= setTimeout(renewSynth, WAVE_DELAY);
    }
    const waveEditor = createWaveEditor({
      caption: who,
      original: wave.base,
      fixed: Boolean(plant),   // la de la planta se modula, pero no se cambia por otra
      onChange: setWave,
      onTry: trySound,
    });

    // La capa de la planta: se elige cuál, y con ella viene su onda
    // (con las flechas ‹ › a la derecha del nombre, o en la fila de fotos)
    const pickPlant = (name) => { setPlant(name); trySound(); };
    const picker = plant && createPlantPicker({ onPick: pickPlant });
    if (plant) {
      const arrows = document.createElement("span");
      arrows.className = "secuenciador__plant-arrows";
      [[CHEVRON_LEFT, "Planta anterior", -1], [CHEVRON_RIGHT, "Planta siguiente", 1]].forEach(([icon, label, delta]) => {
        const btn = createIconButton(icon, label);
        btn.addEventListener("click", () => pickPlant(plantBeside(plant, delta)));
        arrows.append(btn);
      });
      title.append(arrows);
      title.querySelector(".secuenciador__seq-name").setAttribute("role", "status");   // se lee al cambiar
    }
    makeCollapsible(seqEl, title, who);
    // Con el bloque cerrado no se ve la grilla: estos se esconden con ella
    [randomBtn, clearBtn, pageLabel, followBtn].forEach((el) => el.classList.add("secuenciador__when-open"));
    function setPlant(name, saved = null) {   // saved: la onda guardada, si era la de esta hoja
      plant = name;
      const planta = getPlanta(name);
      title.querySelector(".secuenciador__seq-name").textContent = name;
      picker.select(name);
      waveEditor.setPlant(planta, saved?.base === planta.wave ? saved.harmonics : null);
    }
    if (plant) setPlant(plant);

    // El ruido: qué tipo y cuánto. Se escucha al elegirlo o al soltar la perilla
    const noiseField = createPanelSelect({
      label: "Ruido",
      ariaLabel: `Tipo de ruido — ${who}`,
      options: NOISE_OPTIONS,
      defaultValue: noise.type,
      onChange: (value) => { noise.type = value; applyNoise(); trySound(); },
    });
    const noiseAmount = document.createElement("div");
    noiseAmount.className = "secuenciador__panel-field secuenciador__fx-field";
    noiseAmount.innerHTML = `<span class="secuenciador__panel-label">cantidad</span>`;
    const noiseKnob = createKnob({
      min: 0, max: LEVEL_MAX, defaultValue: noise.amount, ariaLabel: `Cantidad de ruido — ${who}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatTitle: (value) => `Cantidad de ruido: ${value}/5`,
      onChange: (value) => {
        noise.amount = value;
        noiseAmount.classList.toggle("is-off", value === 0);
        applyNoise();
      },
    });
    noiseAmount.append(noiseKnob.el);
    noiseKnob.el.addEventListener("pointerup", trySound);
    noiseKnob.el.addEventListener("keyup", (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") trySound(); });
    const noiseGroup = document.createElement("div");
    noiseGroup.className = "secuenciador__noise";
    noiseGroup.append(noiseField.el, noiseAmount);

    // Con qué instrumento suena. Se escucha al elegirlo
    const instrumentField = createPanelSelect({
      label: "Instrumento",
      ariaLabel: `Instrumento — ${who}`,
      options: INSTRUMENT_OPTIONS,
      defaultValue: instrument,
      onChange: (value) => {
        instrument = value;
        paintDepends();
        waveTimer ||= setTimeout(renewSynth, WAVE_DELAY);
        trySound();
      },
    });
    instrumentField.el.classList.add("secuenciador__instrument");

    // ADSR: cómo entra, cae, se sostiene y se apaga cada nota. Se escucha al soltar
    const envelopeGroup = document.createElement("div");
    envelopeGroup.className = "secuenciador__knob-row";
    const envelopeFields = {};
    const envelopeKnobs = Object.fromEntries(Object.keys(ENV_DEFAULT).map((key) => {
      const label = key;
      const field = document.createElement("div");
      field.className = "secuenciador__panel-field secuenciador__fx-field";
      field.innerHTML = `<span class="secuenciador__panel-label">${label}</span>`;
      const knob = createKnob({
        min: 0, max: LEVEL_MAX, defaultValue: env[key], ariaLabel: `${label} — ${who}`,
        extraClass: "secuenciador__volume-knob--lg",
        formatTitle: (value) => `${label}: ${value}/5`,
        onChange: (value) => { env[key] = value; applyEnvelope(); },
      });
      knob.el.addEventListener("pointerup", trySound);
      knob.el.addEventListener("keyup", (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") trySound(); });
      field.append(knob.el);
      envelopeGroup.append(field);
      envelopeFields[key] = field;
      return [key, knob];
    }));

    seqPanel.append(instrumentField.el, waveEditor.el, envelopeGroup, noiseGroup, tuning, pulseField.el, stepsField.el, swingField.el, octaveField, fxGroup, lfoGroup);

    const seqBody = document.createElement("div");
    seqBody.className = "secuenciador__seq-body";
    // Direction, Escala, Pulse, Steps, Swing, Octave y los efectos se pliegan: arrancan cerrados
    const foldBtn = document.createElement("button");
    foldBtn.type = "button";
    foldBtn.className = "secuenciador__fold-btn";
    foldBtn.setAttribute("aria-label", `Controles y efectos — ${who}`);
    foldBtn.innerHTML = CONTROLS_SVG + CHEVRON_RIGHT;
    foldBtn.title = "Controles y efectos";
    const fold = document.createElement("div");
    fold.className = "secuenciador__fold";
    fold.append(seqPanel);
    function setOpen(open) {
      foldBtn.setAttribute("aria-expanded", String(open));
      fold.classList.toggle("is-open", open);
      fold.inert = !open;
    }
    setOpen(false);
    foldBtn.addEventListener("click", () => setOpen(!fold.classList.contains("is-open")));
    seqBody.append(...(live ? [] : [seqMain]), foldBtn, fold);
    if (picker) {
      picker.el.hidden = !SHOW_PLANT_PICKER;
      seqEl.append(picker.el);
    }
    seqEl.append(header, ...(scope ? [scope.el] : []), seqBody);
    if (!live) sequencersEl.appendChild(seqEl);

    let swingPercent = 0;          // 0–60 %: atrasa un pulso de cada dos
    let sequenceLength = live ? 0 : DEFAULT_STEPS;   // 0 = Steps libre (solo el Biodata)
    let octaveShift = 0;

    // La onda de un estado guardado: la de la planta es siempre la de su hoja
    const waveOf = (state) => {
      if (!plant) return structuredClone(state.wave);
      const { wave: base } = getPlanta(state.plant);
      return { base, harmonics: state.wave?.base === base ? structuredClone(state.wave.harmonics) : null };
    };

    // Carga los datos de un estado, sin tocar el sonido ni la pantalla
    function loadData(state) {
      clearMod();
      state.pattern.forEach((row, i) => { pattern[i] = [...row]; });
      stepVolume.splice(0, MAX_STEPS, ...state.stepVolume);
      stepOn.splice(0, MAX_STEPS, ...state.stepOn);
      controller.resolution = state.resolution;
      controller.direction = state.direction;
      controller.scale = state.scale;
      swingPercent = state.swing;
      octaveShift = state.octave;
      sequenceLength = state.length;
      Object.assign(fxLevels, state.fx);
      wave = waveOf(state);
      instrument = state.instrument;
      Object.assign(env, state.env);
      if (plant) plant = state.plant;
      Object.assign(noise, state.noise);
      Object.assign(lfo, state.lfo);
      tuneNotes();
    }

    // Pinta todo lo cargado. Con la capa oculta (en Mixer o Pieza) espera a
    // que se vuelva a ver: armar la grilla es lo que más cuesta
    let stale = false;
    function paintAll() {
      stale = !layersVisible();
      if (stale) return;
      pulseField.select.value = controller.resolution;
      directionField.select.value = controller.direction;
      scaleField.select.value = controller.scale;
      swingField.select.value = String(swingPercent);
      paintOctave();
      paintLength();
      FX_KEYS.forEach((key) => fxKnobs[key].setValue(fxLevels[key]));
      if (plant) setPlant(plant, wave);
      else waveEditor.setValue(wave);
      noiseField.select.value = noise.type;
      instrumentField.select.value = instrument;
      Object.entries(envelopeKnobs).forEach(([key, knob]) => knob.setValue(env[key]));
      paintDepends();
      noiseKnob.setValue(noise.amount);
      lfoRate.setValue(lfo.rate);
      lfoAmount.setValue(lfo.amount);
      paintLfo();
    }

    // Cambia el sonido por el de los datos cargados, si no es el mismo.
    // ready: la tira ya preparada. La anterior termina de sonar
    function swapSound(before, ready = null) {
      clearTimeout(waveTimer);
      waveTimer = 0;
      if (!ready && soundKey(currentSound()) === before) { applyFx(); return; }
      const old = strip;
      strip = ready ?? (old && createStrip(currentSound()));
      retireStrip(old);
    }

    // Una secuencia andando: desde el tick `from` del transporte hasta `until`
    // (cuando entra otra escena). Lee las notas en vivo, así que tocarlas se
    // escucha al momento
    function buildRun({ resolution, direction, length }, from, until = Infinity) {
      const run = { until };
      const stepDuration = Tone.Time(resolution).toSeconds();
      const order = stepOrder(direction, length);
      run.seq = new Tone.Sequence((time, position) => {
        if (queued?.run === run) enterScene(time);
        if (transport.getTicksAtTime(time) > run.until - 2) return;   // ya es de la que sigue
        const col = stepAt(direction, order, position);
        // El swing atrasa un pulso de cada dos, vaya para donde vaya
        const swingDelay = position % 2 === 1 ? (swingPercent / 100) * stepDuration * 0.5 : 0;
        const hitTime = time + swingDelay;
        const mod = modulate(time, stepDuration);
        const velocity = Math.min(1, (stepVolume[col] / LEVEL_MAX) * mod.gain);
        notes.forEach((note, rowIdx) => {
          if (!stepOn[col] || !pattern[rowIdx][col]) return;
          const pitch = mod.octaves ? Tone.Frequency(note).transpose(mod.octaves * 12).toNote() : note;
          strip.synth.triggerAttackRelease(pitch, resolution, hitTime, velocity);
        });
        // El ruido, una vez por paso aunque suenen varias notas juntas
        if (noise.amount && stepOn[col] && pattern.some((row) => row[col])) {
          strip.noise?.envelope.triggerAttackRelease(resolution, hitTime, velocity);
        }
        // Si se pausó mientras tanto, no pinta: quedaría prendido
        draw.schedule(() => { if (controller.run === run) controller.paintPlayhead(col); }, hitTime);
      }, order.map((_, i) => i), resolution).start(`${from}i`);
      return run;
    }

    const controller = {
      resolution: live ? "" : "8n",
      direction: "forward",
      scale: live ? "" : "pentatonic-major",
      run: null,
      playing: false,
      ensureSynth,
      syncEcho() {
        [strip, queued?.strip].forEach((target) => { if (target?.fx.eco) target.fx.eco.delayTime.value = (60 / tempo) * 0.75; });
      },

      disposeSynth() {
        clearTimeout(waveTimer);
        waveTimer = 0;
        this.unqueue();
        [strip, ...ringing].forEach((old) => { if (old) disposeStrip(old); });
        strip = null;
        scope?.dispose();
      },

      paintPlayhead(col) {
        if (!layersVisible()) return;
        // Con Follow, la página del paso que suena (no mientras se está
        // pintando o arrastrando el largo: se movería debajo del dedo)
        const playingPage = Math.floor(col / PAGE_STEPS);
        if (follow && col >= 0 && playingPage !== page && !stroke && !draggingLength) showPage(playingPage);
        volumeLeds.forEach((led, i) => led.classList.toggle("is-active", i === col));
        pageBtns.forEach((btn, i) => btn.classList.toggle("is-sounding", col >= 0 && playingPage === i));
        rows.forEach((cells) => cells.forEach((cell, i) => cell.classList.toggle("is-sounding", i === col)));
      },

      setPattern(next) {
        next.forEach((row, i) => { pattern[i] = [...row]; });
        rows.forEach((cells, r) => cells.forEach((cell, c) => paintCell(cell, pattern[r][c])));
      },
      randomize() { this.setPattern(randomPattern(sequenceLength)); },
      clear() { this.setPattern(pattern.map((row) => row.map(() => false))); },
      hasNotes: () => pattern.some((row) => row.slice(0, sequenceLength).includes(true)),

      getState: () => ({
        pattern: pattern.map((row) => [...row]), stepVolume: [...stepVolume], stepOn: [...stepOn], channelLevel, muted, follow,
        resolution: controller.resolution, length: sequenceLength, direction: controller.direction, scale: controller.scale, swing: swingPercent, octave: octaveShift, fx: { ...fxLevels }, instrument, env: { ...env }, plant, wave: structuredClone(wave), noise: { ...noise }, lfo: { ...lfo },
      }),

      // Un estado entero, o el de una escena (que no trae volumen, mute ni Follow)
      setState(state) {
        if ("channelLevel" in state) {
          setChannelLevel(state.channelLevel);
          setMuted(state.muted);
          setFollow(state.follow);
        }
        const before = soundKey(currentSound());
        loadData(state);
        swapSound(before);
        if (this.playing) this.restart();
        paintAll();
        paintGlobals();
      },
      flushPaint() { if (stale) paintAll(); },

      // --- Cambio de escena (ver "Escenas", abajo) ---
      // Prepara la que sigue: su sonido y su secuencia, que arranca sola en `at`
      queue(state, on, at) {
        this.unqueue();
        const sound = { instrument: state.instrument, env: state.env, wave: waveOf(state), noise: state.noise, fx: state.fx, lfo: state.lfo };
        const renew = !strip || soundKey(sound) !== soundKey(currentSound());
        queued = { state, on, at, strip: on && renew ? createStrip(sound) : null, run: on ? buildRun(state, at) : null };
        if (this.run) this.run.until = at;
      },
      unqueue() {
        if (!queued) return;
        queued.run?.seq.dispose();
        if (queued.strip) disposeStrip(queued.strip);
        queued = null;
        if (this.run) this.run.until = Infinity;
      },
      // Entra la preparada. Solo datos y sonido: se pinta después
      enter() {
        const { state, on, strip: ready, run } = queued;
        queued = null;
        const old = this.run;
        const was = this.playing;
        const before = soundKey(currentSound());
        loadData(state);
        if (on || soundKey(currentSound()) === before) swapSound(before, ready);
        else { retireStrip(strip); strip = null; }   // apagada: su sonido se arma si se la prende
        if (on) ensureSynth();
        this.run = run;
        this.playing = on;
        if (on && !was) requestAnimationFrame(moveDot);
        setTimeout(() => old?.seq.dispose(), 500);
      },
      isQueued: () => Boolean(queued),
      paintScene() {
        paintAll();
        if (!this.playing) this.paintPlayhead(-1);
      },
      endAt(at) { if (this.run) this.run.until = at; },

      // --- Canal del mixer ---
      channel: {
        kind: "channel",
        id: busKey,
        name: layer.caption[0].toUpperCase() + layer.caption.slice(1),
        get level() { return channelLevel; },
        get muted() { return muted; },
        get empty() { return false; },
        setLevel: setChannelLevel,
        setMuted,
      },

      setResolution(value) {
        pulseField.select.value = value;
        if (this.resolution === value) return;
        this.resolution = value;
        paintDepends();
        if (this.playing) this.restart();
      },

      setDirection(value) {
        directionField.select.value = value;
        if (this.direction === value) return;
        this.direction = value;
        paintGlobals();
        if (this.playing) this.restart();
      },

      // Cambia las notas de las filas, no el patrón. Si está sonando, se
      // escucha desde el paso siguiente
      setScale(value) {
        scaleField.select.value = value;
        this.scale = value;
        tuneNotes();
        paintNotes();
        paintGlobals();
      },

      shape: () => ({ resolution: controller.resolution, direction: controller.direction, length: sequenceLength }),

      restart() {
        const until = this.run?.until;
        this.run?.seq.dispose();
        this.run = buildRun(this.shape(), origin, until);
      },

      stop() {
        this.run?.seq.dispose();
        this.run = null;
        this.paintPlayhead(-1);
      },

      play() {
        if (this.playing) return;
        this.run = buildRun(this.shape(), origin, queued?.at);
        this.playing = true;
        requestAnimationFrame(moveDot);
      },

      pause() {
        if (!this.playing) return;
        this.stop();
        this.playing = false;
        clearMod();
        applyFx();
      },

      paintPlay() {
        const on = this.playing && playing;
        seqPlayBtn.classList.toggle("is-playing", on);
        seqPlayBtn.setAttribute("aria-label", `${on ? "Pausar" : "Reproducir"} — ${who}`);
        seqPlayBtn.title = on ? "Pausar" : "Reproducir";
      },
    };

    function paintCell(cell, on) {
      pattern[cell.dataset.row][cell.dataset.col] = on;
      cell.classList.toggle("secuenciador__cell--active", on);
      cell.setAttribute("aria-pressed", String(on));
    }

    // Tocar cambia una celda; arrastrar de costado pinta (o borra, si se
    // arranca en una nota). Hacia arriba o abajo el navegador mueve la página
    let stroke = null;
    const cellAt = (x, y) => {
      const cell = document.elementFromPoint(x, y)?.closest(".secuenciador__cell:not(.secuenciador__cell--inactive)");
      return cell && gridEl.contains(cell) ? cell : null;
    };
    gridEl.addEventListener("pointerdown", (e) => {
      const cell = cellAt(e.clientX, e.clientY);
      if (!cell || e.button !== 0) return;
      stroke = { cell, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, painting: false, on: !pattern[cell.dataset.row][cell.dataset.col] };
      gridEl.setPointerCapture(e.pointerId);
    });
    gridEl.addEventListener("pointermove", (e) => {
      if (!stroke) return;
      if (!stroke.painting) {
        if (Math.hypot(e.clientX - stroke.startX, e.clientY - stroke.startY) < 8) return;
        stroke.painting = true;
        paintCell(stroke.cell, stroke.on);
      }
      const points = Math.ceil(Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) / 6);
      for (let i = 1; i <= points; i++) {
        const cell = cellAt(stroke.x + ((e.clientX - stroke.x) * i) / points, stroke.y + ((e.clientY - stroke.y) * i) / points);
        if (cell) paintCell(cell, stroke.on);
      }
      stroke.x = e.clientX;
      stroke.y = e.clientY;
    });
    gridEl.addEventListener("pointerup", () => {
      if (stroke && !stroke.painting) paintCell(stroke.cell, stroke.on);
      stroke = null;
    });
    gridEl.addEventListener("pointercancel", () => { stroke = null; });

    // Una fila de la grilla: la etiqueta (o su hueco) + el lugar de las celdas
    function createRow(cellsClass, extraClass = "") {
      const row = document.createElement("div");
      row.className = `secuenciador__row ${extraClass}`;
      const label = document.createElement("div");
      label.className = "secuenciador__row-label";
      const wrap = document.createElement("div");
      wrap.className = cellsClass;
      row.append(label, wrap);
      return { row, label, wrap };
    }

    const groupStart = (c) => (c % 4 === 0 ? " secuenciador__cell--group-start" : "");
    const inactive = (c) => c >= sequenceLength;

    // La barra de largo: solo los 8 pasos de la página que se ve
    function renderLengthBar() {
      lengthTrack.innerHTML = "";
      for (let c = page * PAGE_STEPS; c < (page + 1) * PAGE_STEPS; c++) {
        const seg = document.createElement("div");
        seg.className = "secuenciador__length-segment" + groupStart(c);
        seg.dataset.step = c + 1;   // el número, debajo (CSS)
        if (inactive(c)) seg.classList.add("secuenciador__cell--inactive");
        lengthTrack.appendChild(seg);
      }
    }

    const cellLabel = (row, col) => `${notes[row]}, paso ${col + 1}`;

    // Rearma la barra de largo, la grilla y las perillas: dos bloques de 8
    // columnas, uno por página. Las que pasan del largo quedan atenuadas
    function renderGrid() {
      gridEl.innerHTML = "";
      showPage(page);
      rows = notes.map(() => []);
      labelEls = [];
      volumeLeds = [];

      for (let b = 0; b < MAX_STEPS / PAGE_STEPS; b++) {
        const block = document.createElement("div");
        block.className = "secuenciador__block";
        const cols = Array.from({ length: PAGE_STEPS }, (_, i) => b * PAGE_STEPS + i);

        notes.forEach((note, rowIdx) => {
          const { row, label, wrap } = createRow("secuenciador__cells");
          label.textContent = note;
          labelEls.push(label);
          cols.forEach((c) => {
            const cell = document.createElement("button");
            cell.type = "button";
            cell.dataset.row = rowIdx;
            cell.dataset.col = c;
            cell.className = "secuenciador__cell" + groupStart(c);
            cell.setAttribute("aria-label", cellLabel(rowIdx, c));
            cell.setAttribute("aria-pressed", String(pattern[rowIdx][c]));
            cell.classList.toggle("secuenciador__cell--active", pattern[rowIdx][c]);
            cell.classList.toggle("secuenciador__cell--inactive", inactive(c));
            cell.disabled = inactive(c);
            // Teclado (detail 0); con el dedo o el mouse lo maneja gridEl
            cell.addEventListener("click", (e) => { if (e.detail === 0) paintCell(cell, !pattern[rowIdx][c]); });
            rows[rowIdx].push(cell);
            wrap.append(cell);
          });
          block.append(row);
        });

        const { row, wrap } = createRow("secuenciador__volume-cells", "secuenciador__volume-row");
        cols.forEach((c) => {
          const cell = document.createElement("div");
          cell.className = "secuenciador__volume-cell" + groupStart(c);
          cell.classList.toggle("secuenciador__cell--inactive", inactive(c));
          const stepKnob = createKnob({
            min: STEP_VOLUME_MIN,
            max: LEVEL_MAX,
            defaultValue: stepVolume[c],
            ariaLabel: `Volumen paso ${c + 1} — ${who}`,
            formatTitle: (value) => `Volumen paso ${c + 1}: ${value}/5`,
            onChange: (value) => { stepVolume[c] = value; },
          });
          if (inactive(c)) stepKnob.el.tabIndex = -1;
          const led = document.createElement("span");
          led.className = "secuenciador__volume-led";
          const toggle = document.createElement("button");
          toggle.type = "button";
          toggle.className = "secuenciador__step-toggle";
          toggle.disabled = inactive(c);
          toggle.append(led);
          const paintStep = () => {
            toggle.setAttribute("aria-pressed", String(stepOn[c]));
            toggle.setAttribute("aria-label", `Paso ${c + 1} ${stepOn[c] ? "prendido" : "apagado"} — ${who}`);
            cell.classList.toggle("is-step-off", !stepOn[c]);
            rows.forEach((cells) => cells[c].classList.toggle("is-step-off", !stepOn[c]));
          };
          toggle.addEventListener("click", () => { stepOn[c] = !stepOn[c]; paintStep(); });
          paintStep();
          cell.append(stepKnob.el, toggle);
          volumeLeds.push(led);
          wrap.append(cell);
        });
        block.append(row);
        gridEl.append(block);
      }
    }

    function applyLength(nextLength) {
      const before = sequenceLength;
      sequenceLength = Math.min(MAX_STEPS, Math.max(live ? 0 : 1, Math.round(nextLength)));
      paintLength();
      if (controller.playing && sequenceLength !== before) controller.restart();
    }
    function paintLength() {
      stepsField.select.value = String(sequenceLength);
      if (live) { paintDepends(); return; }
      renderGrid();
      lengthTrackRow.setAttribute("aria-valuenow", String(sequenceLength));
      lengthTrackRow.title = `Longitud — ${who}: ${sequenceLength}/${MAX_STEPS}`;
    }
    // En el Biodata, Steps y Swing necesitan un Pulse, y Direction además Steps
    function paintDepends() {
      // Con MetalSynth o el piano la onda, decay y sustain no se usan: apagados
      [waveEditor.el, envelopeFields.decay, envelopeFields.sustain].forEach((el) => {
        el.inert = !usesWave(instrument);
        el.classList.toggle("is-off", !usesWave(instrument));
      });
      if (!live) return;
      stepsField.select.disabled = swingField.select.disabled = !controller.resolution;
      directionField.select.disabled = !controller.resolution || !sequenceLength;
    }
    // Desde el desplegable o el teclado: además muestra la página del último paso
    function changeLength(nextLength) {
      applyLength(nextLength);
      if (!live) showPage(Math.floor((sequenceLength - 1) / PAGE_STEPS));
    }
    applyLength(sequenceLength);
    paintLfo();
    moveDot();

    // El paso que está debajo del dedo, dentro de la página que se ve
    const lengthFromPointer = (clientX) => {
      const rect = lengthTrack.getBoundingClientRect();
      const step = Math.ceil(((clientX - rect.left) / rect.width) * PAGE_STEPS);
      return page * PAGE_STEPS + Math.min(PAGE_STEPS, Math.max(1, step));
    };
    const dragLength = (x) => {
      const next = lengthFromPointer(x);
      if (next !== sequenceLength) applyLength(next);
    };
    let draggingLength = false;
    lengthTrackRow.addEventListener("pointerdown", (e) => {
      draggingLength = true;
      lengthTrackRow.setPointerCapture(e.pointerId);
      dragLength(e.clientX);
    });
    lengthTrackRow.addEventListener("pointermove", (e) => {
      if (draggingLength) dragLength(e.clientX);
    });
    const endLengthDrag = (e) => {
      if (!draggingLength) return;
      draggingLength = false;
      try { lengthTrackRow.releasePointerCapture(e.pointerId); } catch { /* ya liberado */ }
    };
    lengthTrackRow.addEventListener("pointerup", endLengthDrag);
    lengthTrackRow.addEventListener("pointercancel", endLengthDrag);
    lengthTrackRow.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); changeLength(sequenceLength + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); changeLength(sequenceLength - 1); }
    });

    // Las notas de cada fila, según la escala y la octava…
    function tuneNotes() {
      const shifted = buildScale(layer.note, controller.scale || "pentatonic-major").map((n) => Tone.Frequency(n).transpose(octaveShift * 12).toNote());
      notes.splice(0, notes.length, ...shifted);
    }
    // …y sus nombres
    function paintNotes() {
      labelEls.forEach((label, i) => { label.textContent = notes[i % notes.length]; });
      rows.forEach((cells, r) => cells.forEach((cell, c) => cell.setAttribute("aria-label", cellLabel(r, c))));
    }

    // Sube o baja toda la escala una octava, sin tocar el patrón
    function applyOctave(nextShift) {
      octaveShift = Math.min(OCTAVE_LIMIT, Math.max(-OCTAVE_LIMIT, nextShift));
      tuneNotes();
      paintNotes();
      paintOctave();
    }
    function paintOctave() {
      octaveValueEl.textContent = octaveText(octaveShift);
      octaveDownBtn.disabled = octaveShift <= -OCTAVE_LIMIT;
      octaveUpBtn.disabled = octaveShift >= OCTAVE_LIMIT;
    }

    seqPlayBtn.addEventListener("click", () => toggleLayer(controller));
    randomBtn.addEventListener("click", () => withUndo("Notas nuevas.", [controller], (s) => s.randomize()));
    clearBtn.addEventListener("click", () => withUndo("Notas borradas.", [controller], (s) => s.clear()));

    if (live) makeLive();
    return controller;

    // La voz del Biodata: en vez de una secuencia, las notas que llegan
    // (audio/live-notes.js). playing = conectado y sonando con esta voz
    function makeLive() {
      const root = Tone.Frequency(layer.note).toMidi();
      // La nota que llega, llevada a la escala elegida y a la octava
      const pitchOf = (midi, mod) => {
        const note = controller.scale ? snapToScale(midi, root, SCALES[controller.scale]) : midi;
        return Tone.Frequency(note + (octaveShift + mod.octaves) * 12, "midi").toNote();
      };
      const gainOf = (velocity, mod) => Math.min(1, (velocity / 127) * mod.gain);
      const hitNoise = (duration, time, gain) => {
        if (noise.amount) strip.noise?.envelope.triggerAttackRelease(duration, time, gain);
      };
      const engine = createLiveNotes({
        Clock: Tone.Clock,
        now: () => Tone.immediate(),   // sin la anticipación de la secuencia: que responda ya
        startAt: () => Tone.now(),     // el reloj arranca junto con el transporte
        beatsAt,
        tempo: () => tempo,
        settings: () => ({ resolution: controller.resolution, length: sequenceLength, direction: controller.direction, swing: swingPercent }),
        modulate,
        attack(midi, time, velocity, mod) {
          const { synth } = strip;
          const pitch = pitchOf(midi, mod);
          synth.triggerAttack(pitch, time, gainOf(velocity, mod));
          hitNoise("8n", time, gainOf(velocity, mod));
          return () => { if (!synth.disposed) synth.triggerRelease(pitch, Tone.immediate()); };
        },
        hit(midi, duration, time, velocity, mod) {
          strip.synth.triggerAttackRelease(pitchOf(midi, mod), duration, time, gainOf(velocity, mod));
          hitNoise(duration, time, gainOf(velocity, mod));
        },
      });
      const { syncEcho } = controller;
      Object.assign(controller, {
        el: seqEl,
        wakeScope: () => scope.wake(),
        note(midi, velocity) {
          ensureSynth();
          if (waveTimer) renewSynth();
          return engine.note(midi, velocity);
        },
        play() {
          if (this.playing) return;
          ensureSynth();
          this.playing = true;
          engine.start();
          requestAnimationFrame(moveDot);
          requestAnimationFrame(() => scope.wake());
        },
        stop() {
          engine.stop();
          strip?.synth.releaseAll();
        },
        restart() { if (this.playing) engine.restart(); },
        syncEcho() {
          syncEcho();
          engine.retime();
        },
      });
    }
  }

  // El play de una capa: la suma o la saca; en pausa, arranca solo esa
  async function toggleLayer(layer) {
    await startAudio();
    layer.ensureSynth?.();
    if (playing && layer.playing) {
      layer.pause();
      if (layers().every((s) => !s.playing)) setPlaying(false, { stop: !held });   // en medio de la pieza, solo pausa
    } else {
      if (!playing) layers().forEach((s) => s !== layer && s.pause());
      layer.play();
      if (!playing) setPlaying(true);
    }
    layers().forEach((s) => s.paintPlay());
  }

  // Lo que el grabador necesita de esta página (ver secuenciador-ambient.js)
  const ambientHost = {
    Tone,
    levelToDb,
    output: () => buses.channel("ambient").input,
    isPlaying: () => playing,
    hasActiveLayers: () => playing || sequencers.some((s) => s.playing),
    hush() { pauseAll(); announceAudio(); },
    toggle: (layer) => toggleLayer(layer),
    refresh() {
      if (playing && layers().every((s) => !s.playing)) setPlaying(false, { stop: !held });
      layers().forEach((s) => s.paintPlay());
    },
    onChannel: () => { mixer?.paint(); pads?.paint(); },
    padSounding: () => Boolean(pads?.soundingKey("ambient")),
    undo,
  };

  function stopEverything() {
    biodata?.dispose();
    setPlaying(false, { stop: true });
    Tone.getContext().lookAhead = LOOK_AHEAD;
    [...sequencers, ...voices].forEach((s) => {
      s.pause();
      s.disposeSynth();
    });
    ambient?.dispose();
    pads?.dispose();
    buses.dispose();
    recorder.dispose();
    masterScope.dispose();
  }

  // --- Las capas, como quedaron la última vez ---
  const plantNames = PLANTAS.map(({ name }) => name);
  sequencers = SEQUENCER_LAYERS.map(createSequencer);
  originals = sequencers.map((s) => s.getState());
  if (data.layers) sequencers.forEach((s, i) => s.setState(cleanLayer(data.layers[i], originals[i], plantNames)));
  paintGlobals();
  ambient = createAmbient({ ...ambientHost, save: saveNow }, cleanAmbient(data.ambient));
  sequencersEl.append(ambient.el);
  ambient.paintPlay();
  const scenes = cleanScenes(data.scenes, originals, plantNames);
  pieza = createPieza(piezaHost, { scenes, piece: cleanPiece(data.piece, scenes) });
  $("#panel-pieza").append(pieza.el);
  pieza.paint();
  ambient.restore();
  // Las voces del Biodata: arrancan como su capa (planta y onda), sin grilla
  voices = SEQUENCER_LAYERS.map((layer) => createSequencer({ ...layer, live: true }));
  voices.forEach((voice, i) => {
    const original = liveDefaults(originals[i]);
    voice.setState(original);
    const saved = data.biodata?.voices?.[i];
    if (saved) voice.setState(cleanLive(saved, original, plantNames));
  });
  const [voice, voice2] = cleanVoices(null);
  liveOriginal = JSON.stringify({ voice, voice2, voices: originals.map(liveDefaults) });
  biodata = createBiodata({
    names: SEQUENCER_LAYERS.map(({ caption }) => caption),
    voices,
    chosen: cleanVoices(data.biodata),
    async start() { announceAudio(); await startAudio(); },
    resume() { Tone.getContext().resume(); },
    onChange: () => { mixer?.paint(); pads?.sync(); },
  });
  $("[data-biodata]").append(biodata.el);
  $("#panel-biodata").append(biodata.setup);

  // Un canal del mixer por Biodata: el de la voz elegida en su "Suena como".
  // El segundo aparece recién al conectar otro aparato
  const BIODATA_PADS = ["biodata", "biodata2"];
  const biodataChannel = (slot) => {
    // Si suena el loop de su pad, la tira muestra el canal del loop
    const loop = () => voices.find((v) => v.channel.id === pads?.soundingKey(BIODATA_PADS[slot]))?.channel;
    const voiceChannel = () => loop() ?? voices[biodata.chosen()[slot]].channel;
    return {
      kind: "channel",
      get id() { return voiceChannel().id; },
      get name() { return biodata.used().length > 1 ? `Bio ${slot + 1}` : "Biodata"; },
      emptyText: "Sin cable",
      get level() { return voiceChannel().level; },
      get muted() { return voiceChannel().muted; },
      get empty() { return !biodata.connected() && !loop(); },
      get hidden() { return !biodata.used().includes(slot) && !loop(); },
      setLevel: (value) => voiceChannel().setLevel(value),
      setMuted: (next) => voiceChannel().setMuted(next),
    };
  };
  // La tira de un envío (A a D)
  const returnChannel = (index) => ({
    kind: "return",
    id: index,
    get name() { return `${SEND_LETTERS[index]} ${EFFECTS[mix.returns[index].type].label}`; },
    get level() { return mix.returns[index].level; },
    get muted() { return mix.returns[index].muted; },
    setLevel(value) { mix.returns[index].level = roundLevel(value); mixChanged(); },
    setMuted(next) { mix.returns[index].muted = next; mixChanged(); },
  });
  const masterChannel = {
    kind: "master",
    id: "master",
    name: "Master",
    muted: false,
    get level() { return masterLevel; },
    setLevel(value) {
      masterLevel = roundLevel(value);
      if (masterVolumeNode) masterVolumeNode.volume.value = levelToDb(masterLevel, LEVEL_MAX);
      masterVolumeKnob.show(masterLevel);
      mixer.paint();
    },
  };
  function mixChanged() {
    buses.apply();
    mixer.paint();
    scheduleSave();
  }
  // Los niveles se mueven con el play y también con el Biodata conectado, que
  // suena sin él
  mixer = createMixer({
    strips: () => [
      ...sequencers.map((s) => s.channel), ambient.channel, biodataChannel(0), biodataChannel(1),
      ...mix.returns.map((_, i) => returnChannel(i)), masterChannel,
    ],
    mix,
    buses,
    isPlaying: () => playing || biodata.connected(),
    onChange: scheduleSave,
  });

  // La perilla del master, arriba: la misma que su fader en el mixer
  const savedMaster = masterLevel;
  const masterVolumeKnob = createKnob({
    min: 0,
    max: LEVEL_MAX,
    defaultValue: masterLevel,
    ariaLabel: "Volumen master",
    extraClass: "secuenciador__volume-knob--lg",
    formatTitle: (value) => `Volumen master: ${Math.round(value * 10) / 10}/5`,
    onChange: (value) => {
      masterLevel = value;
      if (masterVolumeNode) masterVolumeNode.volume.value = levelToDb(value, LEVEL_MAX);
      mixer.paint();
    },
  });
  masterLevel = savedMaster;   // la perilla redondea al entero; lo guardado puede ser fino
  masterVolumeKnob.show(savedMaster);
  masterVolumeEl.prepend(masterVolumeKnob.el);

  // El canal (y lo que manda al reverb) de cada bus, para los pads
  const busSource = (key) => [...sequencers, ...voices].find((s) => s.channel.id === key);
  pads = createPads({
    Tone,
    transport,
    buses,
    tempo: () => tempo,
    isPlaying: () => playing,
    isBusy: () => held !== null,
    // Ambient no tiene perilla de reverb
    channel: (key) => (key === "ambient" ? { channel: ambient.channel, reverb: () => 0 }
      : { channel: busSource(key).channel, reverb: () => busSource(key).getState().fx.reverb * REVERB_STEP }),
    keys(pad) {
      if (pad === "ambient") return ambient.recording ? [pad] : [];
      const slot = BIODATA_PADS.indexOf(pad);
      if (slot < 0) return [pad];
      return biodata.connected() && biodata.used().includes(slot) ? [voices[biodata.chosen()[slot]].channel.id] : [];
    },
    // El mismo nombre que su tira, y visible cuando ella lo está
    name(pad) {
      const slot = BIODATA_PADS.indexOf(pad);
      return slot < 0 ? [...sequencers.map((s) => s.channel), ambient.channel].find((c) => c.id === pad).name : biodataChannel(slot).name;
    },
    shown: (pad) => pad !== "biodata2" || biodata.used().includes(1),
    async wake() { announceAudio(); await startAudio(); },
    // El play y, si es una capa, esa capa
    start(pad) {
      const layer = sequencers.find((s) => s.channel.id === pad);
      layer?.ensureSynth();
      layer?.play();
      if (pad === "ambient") ambient.play();
      if (!playing) setPlaying(true);
      layers().forEach((s) => s.paintPlay());
    },
    changed: () => mixer?.paint(),
    save: () => scheduleSave(),
    undo,
    notify: (message) => toast(message),
  }, cleanPads(data.pads));
  pads.restore();

  $("#panel-mixer").append(pads.el, mixer.el, masterScope.el, recorder.view({ name: "mezcla", label: "Grabar audio" }));
  const effects = createEffects({
    mix,
    room: room.el,
    undo,
    onChange: mixChanged,
  });
  $("#panel-efectos").append(effects.el);

  // --- Play general: arranca o para las tres plantas ---
  playBtn.addEventListener("click", async () => {
    await startAudio();
    sequencers.forEach((s) => s.ensureSynth());
    if (playing) setPlaying(false);
    else {
      // En medio de la pieza sigue la escena como estaba, aunque sea un silencio
      if (!held && layers().every((s) => !s.playing)) layers().forEach((s) => s.play());
      setPlaying(true);
    }
    layers().forEach((s) => s.paintPlay());
  });

  // --- Tempo: arrastrar arriba/abajo o flechas, de a 1 bpm ---
  function setTempo(value) {
    tempo = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(value)));
    tempoEl.innerHTML = `<span class="secuenciador__tempo-value">${tempo}</span>bpm`;
    tempoEl.setAttribute("aria-valuenow", String(tempo));
    tempoEl.setAttribute("aria-valuetext", `${tempo} bpm`);
    transport.bpm.value = tempo;
    [...sequencers, ...voices].forEach((s) => s.syncEcho());
    buses.apply();   // el delay de los envíos va a tempo
    pads?.sync();
    pieza?.paint();
  }
  let dragStartY = null;
  let dragStartTempo = tempo;
  tempoEl.addEventListener("pointerdown", (e) => {
    dragStartY = e.clientY;
    dragStartTempo = tempo;
    tempoEl.setPointerCapture(e.pointerId);
    tempoEl.classList.add("is-dragging");
  });
  tempoEl.addEventListener("pointermove", (e) => {
    if (dragStartY === null) return;
    setTempo(dragStartTempo + (dragStartY - e.clientY) / DRAG_PIXELS_PER_BPM);
  });
  const endTempoDrag = (e) => {
    if (dragStartY === null) return;
    dragStartY = null;
    tempoEl.classList.remove("is-dragging");
    try { tempoEl.releasePointerCapture(e.pointerId); } catch { /* ya liberado */ }
  };
  tempoEl.addEventListener("pointerup", endTempoDrag);
  tempoEl.addEventListener("pointercancel", endTempoDrag);
  tempoEl.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); setTempo(tempo + 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setTempo(tempo - 1); }
  });

  $("[data-random-all]").addEventListener("click", () => withUndo("Notas nuevas en las tres capas.", sequencers, (s) => s.randomize()));
  $("[data-clear-all]").addEventListener("click", () => withUndo("Notas borradas en las tres capas.", sequencers, (s) => s.clear()));
  const onOtherAudio = ({ detail }) => {
    if (detail.from === "secuenciador") return;
    ambient.finishRecording();
    biodata.stop();
    pauseAll();
  };
  window.addEventListener("filotaxia:audio", onOtherAudio);
  window.addEventListener("pagehide", saveNow);

  // Al salir: guarda, para el sonido y desarma todo lo de Tone.js
  return () => {
    window.removeEventListener("filotaxia:audio", onOtherAudio);
    window.removeEventListener("pagehide", saveNow);
    dismissUndo();
    saveNow();
    stopEverything();
    transport.cancel();
    reverb?.dispose();
    masterVolumeNode?.dispose();
  };
}
