/* ============================================
   Views — Secuenciador
   ============================================ */

// #/secuenciador: nació de la página "Experimento" de filotaxia.com, para
// probar un rato. Se llega desde "Explorar" en Formas.
// El diseño, con cada decisión: docs/superpowers/specs/2026-12-21-secuenciador-design.md
//
// Cada persona arma su propio terrario (no los de Colección, que ya tienen su
// pieza). Arriba el título, la bajada y una imagen; después el transporte
// (Play, bpm, Aleatorio, Borrar, volumen Master) y las capas, siempre las
// mismas: la planta, las piedras y el sustrato (un secuenciador cada una) y
// Ambient (el grabador, secuenciador-ambient.js). La planta se elige
// (secuenciador-plantas.js) y trae su onda: la de su hoja, que no se cambia.
//
// Cada secuenciador: play, aleatorio, borrar, mute y volumen; la barra de
// largo (1 a 16 pasos); la grilla de 5 notas (la raíz de la planta + la
// pentatónica mayor), siempre con 8 pasos a la vista (dos páginas); por
// paso, una perilla de volumen y un punto que lo prende o apaga; y, plegado,
// la onda (secuenciador-onda.js), el ruido, Pulse · Steps · Swing · Octave, seis
// efectos y un LFO.
//
// El sonido es Tone.js (desde jsDelivr, al abrir la página). Cada capa:
// sintetizador con la onda de la planta → su volumen → sus efectos → el
// volumen master; y un reverb compartido, al que cada una le manda lo que
// diga su perilla. Al salir de la página se apaga y se desarma todo.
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
  MAX_STEPS, LEVEL_MAX, LEVEL_DEFAULT, OCTAVE_LIMIT, TEMPO_MIN, TEMPO_MAX, SWINGS, FX_KEYS,
  randomPattern, partialsOf, lfoWave, lfoOctave, lfoLevel, cleanLayer, cleanAmbient,
} from "../../utils/sequencer.js";
import {
  SHUFFLE_SVG, TRASH_SVG, PLAY_PAUSE_SVG, CONTROLS_SVG, MUTE_SVG, FOLLOW_SVG, CHEVRON_LEFT, CHEVRON_RIGHT,
  createIconButton, createKnob, createPanelSelect,
} from "./secuenciador-controles.js";
import { createAmbient } from "./secuenciador-ambient.js";
import { createWaveEditor, waveIcon } from "./secuenciador-onda.js";
import { createPlantPicker, plantBeside } from "./secuenciador-plantas.js";

const TONE_URL = "https://cdn.jsdelivr.net/npm/tone@15.1.22/+esm";
let tonePromise = null;
const loadTone = () => (tonePromise ??= import(TONE_URL));

export const title = "Secuenciador";
export const header = false;

const PULSE_OPTIONS = [
  { value: "2n", label: "1/2" },
  { value: "4n", label: "1/4" },
  { value: "8n", label: "1/8" },
  { value: "16n", label: "1/16" },
  { value: "32n", label: "1/32" },
];
// Pasos de arranque: 16 como en la web; en el celular 8, para que cada
// celda sea más grande y fácil de tocar (se elige al abrir la página)
const DESKTOP_STEPS = 16;
const MOBILE_STEPS = 8;
const PAGE_STEPS = 8;                             // pasos a la vista: siempre 8, en dos páginas (1/2 y 2/2)
const PENTATONIC_INTERVALS = [0, 2, 4, 7, 9];   // raíz + 4 grados de la pentatónica mayor
const DRAG_PIXELS_PER_BPM = 3;
const STEP_VOLUME_MIN = 1;                       // perillas por paso: 1 a 5
const STEP_VOLUME_DEFAULT = 3;
const WAVE_DELAY = 80;                           // ms entre un cambio de la onda y el sonido nuevo
const SHOW_PLANT_PICKER = false;                 // la fila de fotos para elegir la planta: oculta por ahora (están las flechas)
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
// Cuánto sube cada tipo para que los tres suenen parejos y, en 5, se note
// bien sin tapar la nota ni saturar (medido). La curva arranca de a poco
const NOISE_BOOST = { white: 0.55, pink: 1.3, brown: 1.4 };
const noiseGain = ({ type, amount }) => (amount / LEVEL_MAX) ** 1.2 * NOISE_BOOST[type];
const ENVELOPE = { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.8 };   // la de las notas y la del ruido
const FX_DEFAULTS = { reverb: 2, eco: 0, filtro: 0, paneo: 0, tremolo: 0, tono: 0 };
const REVERB_STEP = 0.19;   // 2 × 0.19 ≈ el reverb de hoy (wet 0.25)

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

    <section class="secuenciador__sequencer" aria-label="Secuenciador">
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
          <span class="secuenciador__master-volume-label">Master</span>
        </div>
      </div>

      <div class="secuenciador__sequencers" data-sequencers></div>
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

  // --- Escala de cada planta: 5 notas, de la más aguda (arriba) a la más grave ---
  const buildScale = (rootNote) =>
    Tone.Frequency(rootNote).harmonize(PENTATONIC_INTERVALS).map((f) => f.toNote()).reverse();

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

  // Volumen master: el reverb compartido pasa por acá antes de los parlantes
  let masterVolumeNode = null;
  let masterLevel = data.master;
  function ensureMasterVolume() {
    masterVolumeNode ??= new Tone.Volume(levelToDb(masterLevel, LEVEL_MAX)).toDestination();
    return masterVolumeNode;
  }

  let reverb = null;
  function ensureReverb() {
    reverb ??= new Tone.Reverb({ decay: 3, wet: 1 }).connect(ensureMasterVolume());
    return reverb;
  }

  let sequencers = [];
  let ambient = null;   // el grabador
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
    if (next) { transport.bpm.value = tempo; transport.start(); }
    else if (stop) transport.stop();
    else transport.pause();
    if (next) {
      ambient?.finishRecording();
      announceAudio();
    }
    ambient?.sync();
    setPlayBtnState(next);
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
  let saveTimer = 0;
  let savedJSON = "";

  function saveNow() {
    clearTimeout(saveTimer);
    if (!ambient) return;   // todavía se está armando
    data.tempo = tempo;
    data.master = masterLevel;
    // Sin cambios no se guardan las capas: así, si cambia el patrón inicial
    // en content/, se ve el nuevo
    const state = { layers: sequencers.map((s) => s.getState()), ambient: ambient.getState() };
    const untouched = JSON.stringify(state) === JSON.stringify({ layers: originals, ambient: cleanAmbient(null) });
    Object.assign(data, untouched ? { layers: null, ambient: null } : state);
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

  // Un secuenciador por capa: su grilla, sus controles y su Tone.Sequence
  function createSequencer(layer) {
    const notes = buildScale(layer.note);
    const pattern = notes.map(() => new Array(MAX_STEPS).fill(false));
    // El patrón inicial está pensado para 16 pasos: con 8 (celular) se
    // pliega en los primeros 8 (columna 8 → 0, 11 → 3…) para no perder notas
    layer.seed.forEach(([row, col]) => { pattern[row][col % DEFAULT_STEPS] = true; });
    const stepVolume = new Array(MAX_STEPS).fill(STEP_VOLUME_DEFAULT);
    const stepOn = new Array(MAX_STEPS).fill(true);   // el punto de cada paso: apagado = no suena

    // Su sintetizador (el oscilador de su onda) → su volumen → el reverb
    let plantSynth = null;
    let channelVolumeNode = null;
    let channelLevel = LEVEL_DEFAULT;
    let muted = false;
    const fxLevels = { ...FX_DEFAULTS };
    const lfo = { ...LFO_DEFAULTS };
    // Su onda: la de la hoja de la planta, o la que elija la persona
    let plant = layer.plant ?? null;
    let wave = { base: plant ? getPlanta(plant).wave : layer.wave, harmonics: null };
    const noise = { ...NOISE_DEFAULTS };
    let noiseNodes = null;   // { source, envelope, gain }: se crean al subir la cantidad
    const fxNodes = {};
    let fxOut = null;
    let reverbSend = null;
    const channelDb = () => (muted ? -Infinity : levelToDb(channelLevel, LEVEL_MAX));

    // Crea los efectos prendidos, saca los apagados y rearma la cadena
    function applyFx() {
      if (!channelVolumeNode) return;
      reverbSend.gain.rampTo(fxLevels.reverb * REVERB_STEP, 0.05);
      let changed = false;
      const removed = [];
      FX.forEach(({ key, make, param, step }) => {
        const level = fxLevels[key];
        const used = level > 0 || lfo.target === key;   // el LFO puede mover un efecto en 0
        if (used && !fxNodes[key]) { fxNodes[key] = make(Tone); changed = true; }
        if (!used && fxNodes[key]) { removed.push(fxNodes[key]); delete fxNodes[key]; changed = true; }
        if (fxNodes[key]) param(fxNodes[key]).rampTo(level * step, 0.05);
      });
      if (!changed) return;
      const active = FX.map(({ key }) => fxNodes[key]).filter(Boolean);
      [channelVolumeNode, ...active].forEach((node) => node.disconnect());
      channelVolumeNode.chain(...active, fxOut);
      removed.forEach((node) => node.dispose());
    }
    function ensureSynth() {
      if (plantSynth) return;
      channelVolumeNode = new Tone.Volume(channelDb());
      fxOut = new Tone.Gain(0.92).connect(ensureMasterVolume());
      reverbSend = new Tone.Gain(fxLevels.reverb * REVERB_STEP).connect(ensureReverb());
      fxOut.connect(reverbSend);
      channelVolumeNode.connect(fxOut);
      applyFx();
      plantSynth = createSynth();
      applyNoise();
    }
    const createSynth = () => new Tone.PolySynth(Tone.Synth, {
      oscillator: wave.harmonics ? { type: "custom", partials: partialsOf(wave) } : { type: wave.base },
      envelope: ENVELOPE,
    }).connect(channelVolumeNode);

    // El ruido está siempre andando, y su envolvente lo abre en cada nota
    function applyNoise() {
      if (!channelVolumeNode) return;
      if (!noiseNodes) {
        if (!noise.amount) return;
        noiseNodes = {
          source: new Tone.Noise(noise.type).start(),
          envelope: new Tone.AmplitudeEnvelope(ENVELOPE),
          gain: new Tone.Gain(0),
        };
        noiseNodes.source.chain(noiseNodes.envelope, noiseNodes.gain, channelVolumeNode);
      }
      noiseNodes.source.type = noise.type;
      noiseNodes.gain.gain.rampTo(noiseGain(noise), 0.05);
    }

    // Otra onda: un sintetizador nuevo. El viejo termina las notas que tenía
    // y después se desarma
    let waveTimer = 0;
    function renewSynth() {
      clearTimeout(waveTimer);
      waveTimer = 0;
      if (!plantSynth) return;
      const old = plantSynth;
      plantSynth = createSynth();
      setTimeout(() => old.dispose(), 5000);
    }
    // Una nota para escuchar el cambio, si la capa no está sonando
    async function trySound() {
      if ((controller.playing && playing) || seqEl.parentElement?.querySelector(".is-recording")) return;
      announceAudio();
      await startAudio();
      if (!seqEl.isConnected) return;
      ensureSynth();
      if (waveTimer) renewSynth();
      plantSynth.triggerAttackRelease(notes[notes.length - 1], "8n");
      noiseNodes?.envelope.triggerAttackRelease("8n");
    }

    const seqEl = document.createElement("div");
    seqEl.className = "secuenciador__seq";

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
    const seqPlayBtn = createIconButton(PLAY_PAUSE_SVG, `Reproducir — ${layer.caption}`);
    seqPlayBtn.classList.add("secuenciador__play", "secuenciador__seq-play");
    const randomBtn = createIconButton(SHUFFLE_SVG, `Aleatorio — ${layer.caption}`);
    const clearBtn = createIconButton(TRASH_SVG, `Borrar notas — ${layer.caption}`);

    const muteBtn = createIconButton(MUTE_SVG, `Silenciar — ${layer.caption}`);
    muteBtn.classList.add("secuenciador__mute");
    function setMuted(next) {
      muted = next;
      muteBtn.setAttribute("aria-pressed", String(muted));
      seqEl.classList.toggle("is-muted", muted);
      if (channelVolumeNode) channelVolumeNode.volume.value = channelDb();
    }
    setMuted(false);
    muteBtn.addEventListener("click", () => setMuted(!muted));

    const channelVolumeGroup = document.createElement("div");
    channelVolumeGroup.className = "secuenciador__channel-volume";
    channelVolumeGroup.setAttribute("role", "group");
    channelVolumeGroup.setAttribute("aria-label", `Volumen — ${layer.caption}`);
    const channelVolumeKnob = createKnob({
      min: 0,
      max: LEVEL_MAX,
      defaultValue: LEVEL_DEFAULT,
      ariaLabel: `Volumen — ${layer.caption}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatTitle: (value) => `Volumen — ${layer.caption}: ${value}/5`,
      onChange: (value) => {
        channelLevel = value;
        if (channelVolumeNode) channelVolumeNode.volume.value = channelDb();
      },
    });
    channelVolumeGroup.appendChild(channelVolumeKnob.el);
    // "1/2" o "2/2": qué página de pasos se ve (solo referencia, no se toca)
    const pageLabel = document.createElement("span");
    pageLabel.className = "secuenciador__page-label";
    pageLabel.setAttribute("aria-hidden", "true");   // ya lo dicen las líneas
    // Follow: prendido, la página sigue al play; apagado, la cambia la persona
    let follow = false;
    const followBtn = createIconButton(FOLLOW_SVG, `Follow: la página sigue al play — ${layer.caption}`);
    followBtn.classList.add("secuenciador__follow");
    followBtn.title = "Follow: la página sigue al play";
    function setFollow(next) {
      follow = next;
      followBtn.setAttribute("aria-pressed", String(follow));
    }
    setFollow(false);
    followBtn.addEventListener("click", () => setFollow(!follow));
    toolbar.append(seqPlayBtn, randomBtn, clearBtn, muteBtn, pageLabel, followBtn, channelVolumeGroup);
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
    lengthTrackRow.setAttribute("aria-label", `Longitud de la secuencia — ${layer.caption}`);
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
    pagesEl.setAttribute("aria-label", `Pasos a la vista — ${layer.caption}`);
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

    // Panel: Pulse, Steps, Swing (desplegables) y Octave (− n +)
    const seqPanel = document.createElement("div");
    seqPanel.className = "secuenciador__seq-panel";
    const pulseField = createPanelSelect({
      label: "Pulse",
      ariaLabel: `Pulse — ${layer.caption}`,
      options: PULSE_OPTIONS,
      defaultValue: "8n",
      onChange: (value) => controller.setResolution(value),
    });
    const stepsField = createPanelSelect({
      label: "Steps",
      ariaLabel: `Steps — ${layer.caption}`,
      options: Array.from({ length: MAX_STEPS }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
      defaultValue: String(DEFAULT_STEPS),
      onChange: (value) => changeLength(Number(value)),
    });
    const swingField = createPanelSelect({
      label: "Swing",
      ariaLabel: `Swing — ${layer.caption}`,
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
    octaveStepper.setAttribute("aria-label", `Octave — ${layer.caption}`);
    const octaveDownBtn = createIconButton("−", `Bajar octava — ${layer.caption}`);
    octaveDownBtn.classList.add("secuenciador__panel-stepper-btn");
    const octaveValueEl = document.createElement("span");
    octaveValueEl.className = "secuenciador__panel-stepper-value";
    octaveValueEl.textContent = "0";
    const octaveUpBtn = createIconButton("+", `Subir octava — ${layer.caption}`);
    octaveUpBtn.classList.add("secuenciador__panel-stepper-btn");
    octaveStepper.append(octaveDownBtn, octaveValueEl, octaveUpBtn);
    octaveField.append(octaveCaption, octaveStepper);
    octaveDownBtn.addEventListener("click", () => applyOctave(octaveShift - 1));
    octaveUpBtn.addEventListener("click", () => applyOctave(octaveShift + 1));
    const fxGroup = document.createElement("div");
    fxGroup.className = "secuenciador__fx";
    fxGroup.setAttribute("role", "group");
    fxGroup.setAttribute("aria-label", `Efectos — ${layer.caption}`);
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
        ariaLabel: `${label} — ${layer.caption}`,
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
    lfoGroup.setAttribute("aria-label", `LFO — ${layer.caption}`);
    lfoGroup.innerHTML = `
      <div class="secuenciador__lfo-screen">
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>
        <span class="secuenciador__lfo-dot" aria-hidden="true"></span>
        <button class="secuenciador__lfo-map" type="button"></button>
        <button class="secuenciador__lfo-unmap" type="button" aria-label="Quitar la asignación — ${layer.caption}">×</button>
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
      const on = controller.playing && playing && Boolean(lfo.target);
      waveDot.hidden = !on;
      if (!controller.playing || !seqEl.isConnected) return;
      const turns = (transport.ticks / transport.PPQ / LFO_RATES[lfo.rate - 1].beats) % 2;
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
      min: 1, max: LFO_RATES.length, defaultValue: lfo.rate, ariaLabel: `Rate del LFO — ${layer.caption}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatValue: (value) => LFO_RATES[value - 1].label,
      formatTitle: (value) => `Rate: ${LFO_RATES[value - 1].title}`,
      onChange: (value) => { lfo.rate = value; drawWave(); },
    }));
    const lfoAmount = lfoField("depth", createKnob({
      min: 0, max: LEVEL_MAX, defaultValue: lfo.amount, ariaLabel: `Depth del LFO — ${layer.caption}`,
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

    // El LFO en este paso: mueve el efecto, y devuelve lo que cambia en las
    // notas (octavas de más y volumen)
    function modulate(time, stepDuration) {
      const result = { octaves: 0, gain: 1 };
      if (!lfo.target || !lfo.amount) return result;
      const beats = transport.getTicksAtTime(time) / transport.PPQ;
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
      else if (target === "reverb") reverbSend.gain.rampTo(level * REVERB_STEP, stepDuration, time);
      else {
        const fx = FX.find(({ key }) => key === target);
        if (fxNodes[target]) fx.param(fxNodes[target]).rampTo(level * fx.step, stepDuration, time);
      }
      draw.schedule(() => { if (lfo.target === target && controller.playing) modKnob().showMod(level); }, time);
      return result;
    }

    function setWave(next) {
      wave = next;
      paintTitleWave();
      drawWave();   // el LFO tiene la misma forma
      waveTimer ||= setTimeout(renewSynth, WAVE_DELAY);
    }
    const waveEditor = createWaveEditor({
      caption: layer.caption,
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
      ariaLabel: `Tipo de ruido — ${layer.caption}`,
      options: NOISE_OPTIONS,
      defaultValue: noise.type,
      onChange: (value) => { noise.type = value; applyNoise(); trySound(); },
    });
    const noiseAmount = document.createElement("div");
    noiseAmount.className = "secuenciador__panel-field secuenciador__fx-field";
    noiseAmount.innerHTML = `<span class="secuenciador__panel-label">cantidad</span>`;
    const noiseKnob = createKnob({
      min: 0, max: LEVEL_MAX, defaultValue: noise.amount, ariaLabel: `Cantidad de ruido — ${layer.caption}`,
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

    seqPanel.append(waveEditor.el, noiseGroup, pulseField.el, stepsField.el, swingField.el, octaveField, fxGroup, lfoGroup);

    const seqBody = document.createElement("div");
    seqBody.className = "secuenciador__seq-body";
    // Pulse, Steps, Swing, Octave y los efectos se pliegan: arrancan cerrados
    const foldBtn = document.createElement("button");
    foldBtn.type = "button";
    foldBtn.className = "secuenciador__fold-btn";
    foldBtn.setAttribute("aria-label", `Controles y efectos — ${layer.caption}`);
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
    seqBody.append(seqMain, foldBtn, fold);
    if (picker) {
      picker.el.hidden = !SHOW_PLANT_PICKER;
      seqEl.append(picker.el);
    }
    seqEl.append(header, seqBody);
    sequencersEl.appendChild(seqEl);

    let swingPercent = 0;          // 0–60 %: atrasa los pasos impares
    let sequenceLength = DEFAULT_STEPS;
    let octaveShift = 0;

    const controller = {
      resolution: "8n",
      seq: null,
      playing: false,
      ensureSynth,
      syncEcho() { if (fxNodes.eco) fxNodes.eco.delayTime.value = (60 / tempo) * 0.75; },

      disposeSynth() {
        clearTimeout(waveTimer);
        waveTimer = 0;
        plantSynth?.dispose();
        plantSynth = null;
        Object.values(noiseNodes ?? {}).forEach((node) => node.dispose());
        noiseNodes = null;
        channelVolumeNode?.dispose();
        channelVolumeNode = null;
        Object.keys(fxNodes).forEach((key) => { fxNodes[key].dispose(); delete fxNodes[key]; });
        fxOut?.dispose();
        reverbSend?.dispose();
      },

      paintPlayhead(col) {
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

      getState: () => ({
        pattern: pattern.map((row) => [...row]), stepVolume: [...stepVolume], stepOn: [...stepOn], channelLevel, muted, follow,
        resolution: controller.resolution, length: sequenceLength, swing: swingPercent, octave: octaveShift, fx: { ...fxLevels }, plant, wave: structuredClone(wave), noise: { ...noise }, lfo: { ...lfo },
      }),

      setState(state) {
        state.pattern.forEach((row, i) => { pattern[i] = [...row]; });
        stepVolume.splice(0, MAX_STEPS, ...state.stepVolume);
        stepOn.splice(0, MAX_STEPS, ...state.stepOn);
        channelVolumeKnob.setValue(state.channelLevel);
        setMuted(state.muted);
        setFollow(state.follow);
        this.setResolution(state.resolution);
        swingPercent = state.swing;
        swingField.select.value = String(state.swing);
        applyOctave(state.octave);
        applyLength(state.length);
        FX_KEYS.forEach((key) => fxKnobs[key].setValue(state.fx[key]));
        if (plant) setPlant(state.plant, state.wave);
        else waveEditor.setValue(state.wave);
        noise.type = state.noise.type;
        noiseField.select.value = noise.type;
        noiseKnob.setValue(state.noise.amount);
        clearMod();
        lfo.target = state.lfo.target;
        lfoRate.setValue(state.lfo.rate);
        lfoAmount.setValue(state.lfo.amount);
        paintLfo();
        applyFx();
      },

      setResolution(value) {
        pulseField.select.value = value;
        if (this.resolution === value) return;
        this.resolution = value;
        if (this.playing) this.restart();
      },

      buildSeq() {
        const stepDuration = Tone.Time(this.resolution).toSeconds();
        return new Tone.Sequence((time, col) => {
          const swingDelay = col % 2 === 1 ? (swingPercent / 100) * stepDuration * 0.5 : 0;
          const hitTime = time + swingDelay;
          const mod = modulate(time, stepDuration);
          const velocity = Math.min(1, (stepVolume[col] / LEVEL_MAX) * mod.gain);
          notes.forEach((note, rowIdx) => {
            if (!stepOn[col] || !pattern[rowIdx][col]) return;
            const pitch = mod.octaves ? Tone.Frequency(note).transpose(mod.octaves * 12).toNote() : note;
            plantSynth.triggerAttackRelease(pitch, this.resolution, hitTime, velocity);
          });
          // El ruido, una vez por paso aunque suenen varias notas juntas
          if (noise.amount && stepOn[col] && pattern.some((row) => row[col])) {
            noiseNodes?.envelope.triggerAttackRelease(this.resolution, hitTime, velocity);
          }
          // Si se pausó mientras tanto (seq en null), no pinta: quedaría prendido
          draw.schedule(() => { if (this.seq) this.paintPlayhead(col); }, hitTime);
        }, Array.from({ length: sequenceLength }, (_, i) => i), this.resolution).start(0);
      },

      restart() {
        this.seq?.dispose();
        this.seq = this.buildSeq();
      },

      stop() {
        this.seq?.dispose();
        this.seq = null;
        this.paintPlayhead(-1);
      },

      play() {
        if (this.playing) return;
        this.seq = this.buildSeq();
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
        seqPlayBtn.setAttribute("aria-label", `${on ? "Pausar" : "Reproducir"} — ${layer.caption}`);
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
            cell.setAttribute("aria-label", `${note}, paso ${c + 1}`);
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
            ariaLabel: `Volumen paso ${c + 1} — ${layer.caption}`,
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
            toggle.setAttribute("aria-label", `Paso ${c + 1} ${stepOn[c] ? "prendido" : "apagado"} — ${layer.caption}`);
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
      sequenceLength = Math.min(MAX_STEPS, Math.max(1, Math.round(nextLength)));
      renderGrid();
      lengthTrackRow.setAttribute("aria-valuenow", String(sequenceLength));
      lengthTrackRow.title = `Longitud — ${layer.caption}: ${sequenceLength}/${MAX_STEPS}`;
      stepsField.select.value = String(sequenceLength);
      if (controller.playing) controller.restart();
    }
    // Desde el desplegable o el teclado: además muestra la página del último paso
    function changeLength(nextLength) {
      applyLength(nextLength);
      showPage(Math.floor((sequenceLength - 1) / PAGE_STEPS));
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

    // Sube o baja toda la escala una octava, sin tocar el patrón
    function applyOctave(nextShift) {
      octaveShift = Math.min(OCTAVE_LIMIT, Math.max(-OCTAVE_LIMIT, nextShift));
      const shifted = buildScale(layer.note).map((n) => Tone.Frequency(n).transpose(octaveShift * 12).toNote());
      notes.splice(0, notes.length, ...shifted);
      labelEls.forEach((label, i) => { label.textContent = notes[i % notes.length]; });
      octaveValueEl.textContent = octaveShift > 0 ? `+${octaveShift}` : String(octaveShift);
      octaveDownBtn.disabled = octaveShift <= -OCTAVE_LIMIT;
      octaveUpBtn.disabled = octaveShift >= OCTAVE_LIMIT;
      if (controller.playing) controller.restart();
    }

    seqPlayBtn.addEventListener("click", () => toggleLayer(controller));
    randomBtn.addEventListener("click", () => withUndo("Notas nuevas.", [controller], (s) => s.randomize()));
    clearBtn.addEventListener("click", () => withUndo("Notas borradas.", [controller], (s) => s.clear()));

    return controller;
  }

  // El play de una capa: la suma o la saca; en pausa, arranca solo esa
  async function toggleLayer(layer) {
    await startAudio();
    layer.ensureSynth?.();
    if (playing && layer.playing) {
      layer.pause();
      if (layers().every((s) => !s.playing)) setPlaying(false, { stop: true });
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
    master: ensureMasterVolume,
    isPlaying: () => playing,
    hasActiveLayers: () => playing || sequencers.some((s) => s.playing),
    hush() { pauseAll(); announceAudio(); },
    toggle: (layer) => toggleLayer(layer),
    refresh() {
      if (playing && layers().every((s) => !s.playing)) setPlaying(false, { stop: true });
      layers().forEach((s) => s.paintPlay());
    },
    undo,
  };

  function stopEverything() {
    setPlaying(false, { stop: true });
    sequencers.forEach((s) => {
      s.pause();
      s.disposeSynth();
    });
    ambient?.dispose();
  }

  // --- Las capas, como quedaron la última vez ---
  const plantNames = PLANTAS.map(({ name }) => name);
  sequencers = SEQUENCER_LAYERS.map(createSequencer);
  originals = sequencers.map((s) => s.getState());
  if (data.layers) sequencers.forEach((s, i) => s.setState(cleanLayer(data.layers[i], originals[i], plantNames)));
  ambient = createAmbient({ ...ambientHost, save: saveNow }, cleanAmbient(data.ambient));
  sequencersEl.append(ambient.el);
  ambient.paintPlay();
  ambient.restore();

  const masterVolumeKnob = createKnob({
    min: 0,
    max: LEVEL_MAX,
    defaultValue: masterLevel,
    ariaLabel: "Volumen master",
    extraClass: "secuenciador__volume-knob--lg",
    formatTitle: (value) => `Volumen master: ${value}/5`,
    onChange: (value) => {
      masterLevel = value;
      if (masterVolumeNode) masterVolumeNode.volume.value = levelToDb(value, LEVEL_MAX);
    },
  });
  masterVolumeEl.prepend(masterVolumeKnob.el);

  // --- Play general: arranca o para las tres plantas ---
  playBtn.addEventListener("click", async () => {
    await startAudio();
    sequencers.forEach((s) => s.ensureSynth());
    if (playing) setPlaying(false);
    else {
      if (layers().every((s) => !s.playing)) layers().forEach((s) => s.play());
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
    sequencers.forEach((s) => s.syncEcho());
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
