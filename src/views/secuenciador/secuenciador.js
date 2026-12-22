/* ============================================
   Views — Secuenciador
   ============================================ */

// #/secuenciador: nació de la página "Experimento" de filotaxia.com, para
// probar un rato. Se llega desde "Explorar Secuenciador" en Formas.
// El diseño, con cada decisión: docs/superpowers/specs/2026-12-21-secuenciador-design.md
//
// Arriba el título y la bajada; después la foto del terrario con ‹ TR01 ›
// para recorrer los de Colección; después el transporte (Play, bpm,
// Aleatorio, Borrar, volumen Master) y las capas: la planta, las piedras y
// el sustrato (un secuenciador cada una) y Ambient (el grabador,
// secuenciador-ambient.js).
//
// Cada secuenciador: play, aleatorio, borrar, mute y volumen; la barra de
// largo (1 a 16 pasos); la grilla de 5 notas (la raíz de la planta + la
// pentatónica mayor), que en el celular se parte en dos páginas de 8; por
// paso, una perilla de volumen y un punto que lo prende o apaga; y, plegado,
// Pulse · Steps · Swing · Octave, seis efectos y un LFO.
//
// El sonido es Tone.js (desde jsDelivr, al abrir la página). Cada capa:
// sintetizador con la onda de la planta → su volumen → sus efectos → el
// volumen master; y un reverb compartido, al que cada una le manda lo que
// diga su perilla. Al salir de la página se apaga y se desarma todo.
//
// Todo queda guardado en el teléfono por terrario (store/secuenciador.js),
// 400 ms después de cada cambio y al salir.

import { SEQUENCER_TEXT, SEQUENCER_TERRARIOS, WAVE_TO_OSCILLATOR } from "../../content/secuenciador.js";
import { TERRARIOS, codeOf } from "../../content/terrarios.js";
import { getPlanta, WAVE_NAMES } from "../../content/plantas.js";
import { linkedIds } from "../../store/collection.js";
import { loadSequencer, saveSequencer } from "../../store/secuenciador.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";
import { toast } from "../../components/toast/toast.js";
import {
  MAX_STEPS, LEVEL_MAX, LEVEL_DEFAULT, OCTAVE_LIMIT, TEMPO_MIN, TEMPO_MAX, SWINGS, FX_KEYS,
  randomPattern, lfoWave, lfoOctave, lfoLevel, cleanLayer, cleanAmbient,
} from "../../utils/sequencer.js";
import {
  SHUFFLE_SVG, TRASH_SVG, PLAY_PAUSE_SVG, CONTROLS_SVG, MUTE_SVG, CHEVRON_LEFT, CHEVRON_RIGHT,
  createIconButton, createKnob, createPanelSelect,
} from "./secuenciador-controles.js";
import { createAmbient } from "./secuenciador-ambient.js";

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
const PENTATONIC_INTERVALS = [0, 2, 4, 7, 9];   // raíz + 4 grados de la pentatónica mayor
const DRAG_PIXELS_PER_BPM = 3;
const STEP_VOLUME_MIN = 1;                       // perillas por paso: 1 a 5
const STEP_VOLUME_DEFAULT = 3;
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

// Las tres capas de un terrario para el secuenciador (planta, piedras,
// sustrato): las de la web para ese código; si es un terrario nuevo que la
// web no tiene, su primera planta del catálogo (con la nota y el patrón de
// la planta de TR01) y las piedras y el sustrato de TR01
function plantsFor(terrario) {
  const code = codeOf(terrario);
  if (SEQUENCER_TERRARIOS[code]) return SEQUENCER_TERRARIOS[code].plants;
  const [basePlant, stones, substrate] = SEQUENCER_TERRARIOS.TR01.plants;
  const name = terrario.plants?.[0];
  if (!name) return [basePlant, stones, substrate];
  const planta = getPlanta(name);
  return [
    {
      ...basePlant,
      name,
      leafShape: planta.leafLabel ?? basePlant.leafShape,
      waveShape: WAVE_NAMES[planta.wave] ?? basePlant.waveShape,
      oscillator: planta.wave,   // "triangle", "sine"… (directo, sin pasar por el nombre)
    },
    stones,
    substrate,
  ];
}

export async function render(root) {
  // Los mismos terrarios que Colección: retirados solo si ya estaban conectados
  const linked = await linkedIds();
  const terrarios = TERRARIOS.filter((t) => t.status !== "retirado" || linked.includes(t.id));
  const first = terrarios[0];
  if (!first) {
    root.innerHTML = `<p class="secuenciador__error">No hay terrarios para mostrar todavía.</p>`;
    return;
  }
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
      <p class="secuenciador__lead">${escapeHTML(SEQUENCER_TEXT.leadBefore)}<strong>${escapeHTML(SEQUENCER_TEXT.leadStrong)}</strong>${escapeHTML(SEQUENCER_TEXT.leadAfter)}</p>
    </section>

    <section class="secuenciador__terrario" aria-label="Terrario">
      <div class="secuenciador__terrario-image-wrapper">
        <img class="secuenciador__terrario-image" data-image alt="Terrario ${escapeHTML(codeOf(first))}" src="${escapeHTML(first.photo ?? "")}">
      </div>
      <div class="secuenciador__terrario-slider">
        <button class="secuenciador__terrario-chevron" data-prev type="button" aria-label="Terrario anterior" title="Terrario anterior">${CHEVRON_LEFT}</button>
        <span class="secuenciador__terrario-current" data-current role="status" aria-live="polite">${escapeHTML(codeOf(first))}</span>
        <button class="secuenciador__terrario-chevron" data-next type="button" aria-label="Terrario siguiente" title="Terrario siguiente">${CHEVRON_RIGHT}</button>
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
  const terrarioImage = $("[data-image]");
  const terrarioCurrent = $("[data-current]");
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
  let ambient = null;   // el grabador del terrario
  // Todo lo que arranca y para con el play general
  const layers = () => (ambient?.recording ? [...sequencers, ambient] : sequencers);
  const openPanels = new Set();   // capas con los controles abiertos (se mantiene al cambiar de terrario)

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

  // Un aviso por vez; se va al cambiar de terrario, porque ya no aplicaría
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
  let currentIndex = -1;
  let originals = [];   // las capas como arrancan, para saber si cambió algo
  let saveTimer = 0;
  let savedJSON = "";

  function saveNow() {
    clearTimeout(saveTimer);
    if (currentIndex < 0) return;
    data.tempo = tempo;
    data.master = masterLevel;
    // Un terrario sin cambios no se guarda: así, si cambia su patrón
    // inicial en content/, se ve el nuevo
    const { id } = terrarios[currentIndex];
    const state = { layers: sequencers.map((s) => s.getState()), ambient: ambient.getState() };
    if (JSON.stringify(state) === JSON.stringify({ layers: originals, ambient: cleanAmbient(null) })) delete data.terrarios[id];
    else data.terrarios[id] = state;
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

  // Un secuenciador por planta: su grilla, sus controles y su Tone.Sequence
  function createSequencer(plant) {
    const notes = buildScale(plant.note);
    const pattern = notes.map(() => new Array(MAX_STEPS).fill(false));
    // El patrón inicial está pensado para 16 pasos: con 8 (celular) se
    // pliega en los primeros 8 (columna 8 → 0, 11 → 3…) para no perder notas
    plant.seed.forEach(([row, col]) => { pattern[row][col % DEFAULT_STEPS] = true; });
    const stepVolume = new Array(MAX_STEPS).fill(STEP_VOLUME_DEFAULT);
    const stepOn = new Array(MAX_STEPS).fill(true);   // el punto de cada paso: apagado = no suena

    // Su sintetizador (el oscilador de su onda) → su volumen → el reverb
    let plantSynth = null;
    let channelVolumeNode = null;
    let channelLevel = LEVEL_DEFAULT;
    let muted = false;
    const fxLevels = { ...FX_DEFAULTS };
    const lfo = { ...LFO_DEFAULTS };
    const oscillatorType = plant.oscillator || WAVE_TO_OSCILLATOR[plant.waveShape] || "triangle";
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
      plantSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: oscillatorType },
        envelope: { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.8 },
      }).connect(channelVolumeNode);
    }

    const seqEl = document.createElement("div");
    seqEl.className = "secuenciador__seq";

    // Encabezado: qué suena y la barra de herramientas
    const header = document.createElement("div");
    header.className = "secuenciador__seq-header";
    // Solo qué suena: "planta Haworthia Attenuata", "piedras Pomez" o
    // "sustrato Gravas + Tierra" (sin la hoja ni la forma de la web)
    const title = document.createElement("span");
    title.className = "secuenciador__seq-title";
    title.innerHTML = `<span class="secuenciador__seq-title-caption">${escapeHTML(plant.caption)}</span>${escapeHTML(plant.name)}`;

    const toolbar = document.createElement("div");
    toolbar.className = "secuenciador__seq-toolbar";
    const seqPlayBtn = createIconButton(PLAY_PAUSE_SVG, `Reproducir — ${plant.name}`);
    seqPlayBtn.classList.add("secuenciador__play", "secuenciador__seq-play");
    const randomBtn = createIconButton(SHUFFLE_SVG, `Aleatorio — ${plant.name}`);
    const clearBtn = createIconButton(TRASH_SVG, `Borrar notas — ${plant.name}`);

    const muteBtn = createIconButton(MUTE_SVG, `Silenciar — ${plant.name}`);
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
    channelVolumeGroup.setAttribute("aria-label", `Volumen — ${plant.name}`);
    const channelVolumeKnob = createKnob({
      min: 0,
      max: LEVEL_MAX,
      defaultValue: LEVEL_DEFAULT,
      ariaLabel: `Volumen — ${plant.name}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatTitle: (value) => `Volumen — ${plant.name}: ${value}/5`,
      onChange: (value) => {
        channelLevel = value;
        if (channelVolumeNode) channelVolumeNode.volume.value = channelDb();
      },
    });
    channelVolumeGroup.appendChild(channelVolumeKnob.el);
    toolbar.append(seqPlayBtn, randomBtn, clearBtn, muteBtn, channelVolumeGroup);
    header.append(title, toolbar);

    // Barra de largo: 16 segmentos, se arrastra
    const lengthBar = document.createElement("div");
    lengthBar.className = "secuenciador__length-bar";
    const lengthTrackRow = document.createElement("div");
    lengthTrackRow.className = "secuenciador__row secuenciador__length-track-row";
    lengthTrackRow.tabIndex = 0;
    lengthTrackRow.setAttribute("role", "slider");
    lengthTrackRow.setAttribute("aria-orientation", "horizontal");
    lengthTrackRow.setAttribute("aria-valuemin", "1");
    lengthTrackRow.setAttribute("aria-valuemax", String(MAX_STEPS));
    lengthTrackRow.setAttribute("aria-label", `Longitud de la secuencia — ${plant.name}`);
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
    let rows = [];         // rows[fila][columna], aunque la grilla esté partida en dos
    let volumeLeds = [];

    const seqMain = document.createElement("div");
    seqMain.className = "secuenciador__seq-main";
    const pagesEl = document.createElement("div");
    pagesEl.className = "secuenciador__pages";
    pagesEl.setAttribute("role", "group");
    pagesEl.setAttribute("aria-label", `Pasos a la vista — ${plant.name}`);
    let page = 0;
    const pageBtns = ["1 – 8", "9 – 16"].map((text, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", `Pasos ${text}`);
      btn.innerHTML = `<span class="secuenciador__page-line"></span>`;
      btn.addEventListener("click", () => showPage(i));
      pagesEl.append(btn);
      return btn;
    });
    function showPage(next) {
      page = next;
      gridEl.dataset.page = page;
      pagesEl.dataset.page = page;   // atenúa en la barra la otra página (CSS)
      pageBtns.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === page)));
    }
    seqMain.append(pagesEl, lengthBar, gridEl);

    // Panel: Pulse, Steps, Swing (desplegables) y Octave (− n +)
    const seqPanel = document.createElement("div");
    seqPanel.className = "secuenciador__seq-panel";
    const pulseField = createPanelSelect({
      label: "Pulse",
      ariaLabel: `Pulse — ${plant.name}`,
      options: PULSE_OPTIONS,
      defaultValue: "8n",
      onChange: (value) => controller.setResolution(value),
    });
    const stepsField = createPanelSelect({
      label: "Steps",
      ariaLabel: `Steps — ${plant.name}`,
      options: Array.from({ length: MAX_STEPS }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
      defaultValue: String(DEFAULT_STEPS),
      onChange: (value) => applyLength(Number(value)),
    });
    const swingField = createPanelSelect({
      label: "Swing",
      ariaLabel: `Swing — ${plant.name}`,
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
    octaveStepper.setAttribute("aria-label", `Octave — ${plant.name}`);
    const octaveDownBtn = createIconButton("−", `Bajar octava — ${plant.name}`);
    octaveDownBtn.classList.add("secuenciador__panel-stepper-btn");
    const octaveValueEl = document.createElement("span");
    octaveValueEl.className = "secuenciador__panel-stepper-value";
    octaveValueEl.textContent = "0";
    const octaveUpBtn = createIconButton("+", `Subir octava — ${plant.name}`);
    octaveUpBtn.classList.add("secuenciador__panel-stepper-btn");
    octaveStepper.append(octaveDownBtn, octaveValueEl, octaveUpBtn);
    octaveField.append(octaveCaption, octaveStepper);
    octaveDownBtn.addEventListener("click", () => applyOctave(octaveShift - 1));
    octaveUpBtn.addEventListener("click", () => applyOctave(octaveShift + 1));
    const fxGroup = document.createElement("div");
    fxGroup.className = "secuenciador__fx";
    fxGroup.setAttribute("role", "group");
    fxGroup.setAttribute("aria-label", `Efectos — ${plant.name}`);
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
        ariaLabel: `${label} — ${plant.name}`,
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
    lfoGroup.setAttribute("aria-label", `LFO — ${plant.name}`);
    lfoGroup.innerHTML = `
      <div class="secuenciador__lfo-screen">
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>
        <span class="secuenciador__lfo-dot" aria-hidden="true"></span>
        <button class="secuenciador__lfo-map" type="button"></button>
        <button class="secuenciador__lfo-unmap" type="button" aria-label="Quitar la asignación — ${escapeHTML(plant.name)}">×</button>
      </div>`;
    const wavePath = lfoGroup.querySelector("path");
    const waveDot = lfoGroup.querySelector(".secuenciador__lfo-dot");
    const mapBtn = lfoGroup.querySelector(".secuenciador__lfo-map");
    const unmapBtn = lfoGroup.querySelector(".secuenciador__lfo-unmap");

    const waveY = (turns) => 30 - lfoWave(oscillatorType, turns) * (lfo.amount / LEVEL_MAX) * 25;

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
      min: 1, max: LFO_RATES.length, defaultValue: lfo.rate, ariaLabel: `Rate del LFO — ${plant.name}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatValue: (value) => LFO_RATES[value - 1].label,
      formatTitle: (value) => `Rate: ${LFO_RATES[value - 1].title}`,
      onChange: (value) => { lfo.rate = value; drawWave(); },
    }));
    const lfoAmount = lfoField("depth", createKnob({
      min: 0, max: LEVEL_MAX, defaultValue: lfo.amount, ariaLabel: `Depth del LFO — ${plant.name}`,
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
      const wave = lfoWave(oscillatorType, beats / LFO_RATES[lfo.rate - 1].beats);

      if (lfo.target === "octave") {
        const octave = lfoOctave(octaveShift, wave, lfo.amount);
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
      const level = lfoLevel(base, wave, lfo.amount);
      if (target === "volumen") result.gain = base > 0 ? level / base : 0;
      else if (target === "reverb") reverbSend.gain.rampTo(level * REVERB_STEP, stepDuration, time);
      else {
        const fx = FX.find(({ key }) => key === target);
        if (fxNodes[target]) fx.param(fxNodes[target]).rampTo(level * fx.step, stepDuration, time);
      }
      draw.schedule(() => { if (lfo.target === target && controller.playing) modKnob().showMod(level); }, time);
      return result;
    }

    seqPanel.append(pulseField.el, stepsField.el, swingField.el, octaveField, fxGroup, lfoGroup);

    const seqBody = document.createElement("div");
    seqBody.className = "secuenciador__seq-body";
    // Pulse, Steps, Swing, Octave y los efectos se pliegan: arrancan cerrados
    const foldBtn = document.createElement("button");
    foldBtn.type = "button";
    foldBtn.className = "secuenciador__fold-btn";
    foldBtn.setAttribute("aria-label", `Controles y efectos — ${plant.name}`);
    foldBtn.innerHTML = CONTROLS_SVG + CHEVRON_RIGHT;
    foldBtn.title = "Controles y efectos";
    const fold = document.createElement("div");
    fold.className = "secuenciador__fold";
    fold.append(seqPanel);
    function setOpen(open) {
      foldBtn.setAttribute("aria-expanded", String(open));
      fold.classList.toggle("is-open", open);
      fold.inert = !open;
      if (open) openPanels.add(plant.caption);
      else openPanels.delete(plant.caption);
    }
    setOpen(openPanels.has(plant.caption));
    foldBtn.addEventListener("click", () => setOpen(!openPanels.has(plant.caption)));
    seqBody.append(seqMain, foldBtn, fold);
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
        plantSynth?.dispose();
        plantSynth = null;
        channelVolumeNode?.dispose();
        channelVolumeNode = null;
        Object.keys(fxNodes).forEach((key) => { fxNodes[key].dispose(); delete fxNodes[key]; });
        fxOut?.dispose();
        reverbSend?.dispose();
      },

      paintPlayhead(col) {
        volumeLeds.forEach((led, i) => led.classList.toggle("is-active", i === col));
        pageBtns.forEach((btn, i) => btn.classList.toggle("is-sounding", col >= 0 && Math.floor(col / MOBILE_STEPS) === i));
        rows.forEach((cells) => cells.forEach((cell, i) => cell.classList.toggle("is-sounding", i === col)));
      },

      setPattern(next) {
        next.forEach((row, i) => { pattern[i] = [...row]; });
        rows.forEach((cells, r) => cells.forEach((cell, c) => paintCell(cell, pattern[r][c])));
      },
      randomize() { this.setPattern(randomPattern(sequenceLength)); },
      clear() { this.setPattern(pattern.map((row) => row.map(() => false))); },

      getState: () => ({
        pattern: pattern.map((row) => [...row]), stepVolume: [...stepVolume], stepOn: [...stepOn], channelLevel, muted,
        resolution: controller.resolution, length: sequenceLength, swing: swingPercent, octave: octaveShift, fx: { ...fxLevels }, lfo: { ...lfo },
      }),

      setState(state) {
        state.pattern.forEach((row, i) => { pattern[i] = [...row]; });
        stepVolume.splice(0, MAX_STEPS, ...state.stepVolume);
        stepOn.splice(0, MAX_STEPS, ...state.stepOn);
        channelVolumeKnob.setValue(state.channelLevel);
        setMuted(state.muted);
        this.setResolution(state.resolution);
        swingPercent = state.swing;
        swingField.select.value = String(state.swing);
        applyOctave(state.octave);
        applyLength(state.length);
        FX_KEYS.forEach((key) => fxKnobs[key].setValue(state.fx[key]));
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
          draw.schedule(() => this.paintPlayhead(col), hitTime);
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
        seqPlayBtn.setAttribute("aria-label", `${on ? "Pausar" : "Reproducir"} — ${plant.name}`);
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

    // Rearma la barra de largo, la grilla y las perillas. Las columnas que
    // pasan del largo quedan atenuadas
    function renderGrid() {
      const groupStart = (c) => (c % 4 === 0 ? " secuenciador__cell--group-start" : "");
      const inactive = (c) => c >= sequenceLength;

      lengthTrack.innerHTML = "";
      for (let c = 0; c < MAX_STEPS; c++) {
        const seg = document.createElement("div");
        seg.className = "secuenciador__length-segment" + groupStart(c);
        seg.dataset.step = c + 1;   // el número, debajo (CSS)
        if (inactive(c)) seg.classList.add("secuenciador__cell--inactive");
        lengthTrack.appendChild(seg);
      }

      // En el celular, de a 8 columnas: con más de 8 pasos hay un segundo
      // bloque (9 a 16), la página 2
      const perBlock = DEFAULT_STEPS;
      const blocks = Math.ceil(sequenceLength / perBlock);
      gridEl.innerHTML = "";
      gridEl.classList.toggle("is-split", blocks > 1);
      pagesEl.hidden = blocks === 1;
      showPage(blocks === 1 ? 0 : page);
      rows = notes.map(() => []);
      labelEls = [];
      volumeLeds = [];

      for (let b = 0; b < blocks; b++) {
        const block = document.createElement("div");
        block.className = "secuenciador__block";
        const cols = Array.from({ length: perBlock }, (_, i) => b * perBlock + i);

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
            ariaLabel: `Volumen paso ${c + 1} — ${plant.name}`,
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
            toggle.setAttribute("aria-label", `Paso ${c + 1} ${stepOn[c] ? "prendido" : "apagado"} — ${plant.name}`);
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
      lengthTrackRow.title = `Longitud — ${plant.name}: ${sequenceLength}/${MAX_STEPS}`;
      stepsField.select.value = String(sequenceLength);
      if (controller.playing) controller.restart();
    }
    applyLength(sequenceLength);
    paintLfo();
    moveDot();

    const lengthFromPointer = (clientX) => {
      const rect = lengthTrack.getBoundingClientRect();
      return Math.ceil(((clientX - rect.left) / rect.width) * MAX_STEPS);
    };
    const dragLength = (x) => {
      const next = Math.min(MAX_STEPS, Math.max(1, Math.round(lengthFromPointer(x))));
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
      if (e.key === "ArrowRight") { e.preventDefault(); applyLength(sequenceLength + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); applyLength(sequenceLength - 1); }
    });

    // Sube o baja toda la escala una octava, sin tocar el patrón
    function applyOctave(nextShift) {
      octaveShift = Math.min(OCTAVE_LIMIT, Math.max(-OCTAVE_LIMIT, nextShift));
      const shifted = buildScale(plant.note).map((n) => Tone.Frequency(n).transpose(octaveShift * 12).toNote());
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

  // --- Terrarios: ‹ TR01 › recorre los de Colección y da la vuelta ---

  function stopEverything() {
    setPlaying(false, { stop: true });
    sequencers.forEach((s) => {
      s.pause();
      s.disposeSynth();
    });
    ambient?.dispose();
  }

  function loadTerrario(index) {
    if (index === currentIndex) return;
    const terrario = terrarios[index];
    dismissUndo();
    saveNow();
    stopEverything();
    currentIndex = index;
    sequencersEl.innerHTML = "";
    sequencers = plantsFor(terrario).map(createSequencer);
    originals = sequencers.map((s) => s.getState());
    const saved = data.terrarios[terrario.id];
    if (saved) sequencers.forEach((layer, i) => layer.setState(cleanLayer(saved.layers?.[i], originals[i])));
    ambient = createAmbient({
      ...ambientHost,
      save(state) {
        if (terrarios[currentIndex] === terrario) saveNow();
        else {   // terminó de guardarse después de pasar a otro terrario
          data.terrarios[terrario.id] = { layers: data.terrarios[terrario.id]?.layers ?? [], ambient: state };
          writeData();
        }
      },
    }, cleanAmbient(saved?.ambient));
    sequencersEl.append(ambient.el);
    ambient.paintPlay();
    ambient.restore();
    terrarioImage.src = terrario.photo ?? "";
    terrarioImage.alt = `Terrario ${codeOf(terrario)}`;
    terrarioCurrent.textContent = codeOf(terrario);
  }

  const stepTerrario = (delta) => loadTerrario((currentIndex + delta + terrarios.length) % terrarios.length);
  $("[data-prev]").addEventListener("click", () => stepTerrario(-1));
  $("[data-next]").addEventListener("click", () => stepTerrario(1));
  loadTerrario(0);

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
