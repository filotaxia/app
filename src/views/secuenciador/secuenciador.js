/* ============================================
   Views — Secuenciador
   ============================================ */

// #/secuenciador: la página "Experimento" de filotaxia.com, tal cual
// (inspo/proyecto-filotaxia/src/pages/experimento.html + js/pages/
// experimento.js). Se llega desde "Explorar Secuenciador" en Formas.
//
// Arriba el título y la bajada; después la foto del terrario con ‹ TR01 ›
// para recorrer los terrarios de Colección (el catálogo, con su foto);
// después el transporte (Play, bpm, Aleatorio, Borrar, volumen Master) y
// tres secuenciadores: la planta, las piedras y el sustrato, cada uno con
// su nombre; su propio play, aleatorio, borrar y volumen; la barra de largo
// (1 a 32 pasos, arrastrable), la grilla de 5 notas (la raíz de la planta +
// la pentatónica mayor) y una perilla de volumen por paso con su luz; y el
// panel Pulse · Steps · Swing · Octave. (La nota de la escala y el botón
// "Compartir" de la web no van.)
//
// El sonido es el mismo de la web: Tone.js (cargado desde jsDelivr cuando
// se abre la página, como GSAP o Three.js en otras pantallas). Cada planta
// tiene su sintetizador con el oscilador de su onda → su volumen → un
// reverb compartido → el volumen master. Al salir de la página se apaga y
// se desarma todo.

import { SEQUENCER_TEXT, SEQUENCER_TERRARIOS, WAVE_TO_OSCILLATOR } from "../../content/secuenciador.js";
import { TERRARIOS, codeOf } from "../../content/terrarios.js";
import { getPlanta, WAVE_NAMES } from "../../content/plantas.js";
import { linkedIds } from "../../store/collection.js";
import { escapeHTML } from "../../utils/html.js";
import { arrow } from "../../utils/icons.js";
import { settingsLink } from "../../components/settings-link/settings-link.js";

const TONE_URL = "https://cdn.jsdelivr.net/npm/tone@15.1.22/+esm";
let tonePromise = null;
const loadTone = () => (tonePromise ??= import(TONE_URL));

export const title = "Secuenciador";
export const header = false;

// --- Íconos (los mismos SVG de la web) ---
const SHUFFLE_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="16 3 21 3 21 8"></polyline>
    <line x1="4" y1="20" x2="21" y2="3"></line>
    <polyline points="21 16 21 21 16 21"></polyline>
    <line x1="15" y1="15" x2="21" y2="21"></line>
    <line x1="4" y1="4" x2="9" y2="9"></line>
  </svg>`;

const TRASH_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
    <path d="M10 11v6"></path>
    <path d="M14 11v6"></path>
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
  </svg>`;

const PLAY_PAUSE_SVG = `
  <svg class="secuenciador__icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <polygon points="6 4 20 12 6 20"></polygon>
  </svg>
  <svg class="secuenciador__icon-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="5" y="4" width="4" height="16"></rect>
    <rect x="15" y="4" width="4" height="16"></rect>
  </svg>`;

const CHEVRON_LEFT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
const CHEVRON_RIGHT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`;

// --- Valores de la web ---
const OCTAVE_MIN = -4;
const OCTAVE_MAX = 4;
const PULSE_OPTIONS = [
  { value: "2n", label: "1/2" },
  { value: "4n", label: "1/4" },
  { value: "8n", label: "1/8" },
  { value: "16n", label: "1/16" },
  { value: "32n", label: "1/32" },
];
const SWING_OPTIONS = [0, 10, 20, 30, 40, 50, 60];
// Pasos de arranque: 16 como en la web; en el celular 8, para que cada
// celda sea más grande y fácil de tocar (se elige al abrir la página)
const DESKTOP_STEPS = 16;
const MOBILE_STEPS = 8;
const MAX_STEPS = 32;
const PENTATONIC_INTERVALS = [0, 2, 4, 7, 9];   // raíz + 4 grados de la pentatónica mayor
const TEMPO_MIN = 60;
const TEMPO_MAX = 180;
const TEMPO_STEP = 10;
const DRAG_PIXELS_PER_STEP = 18;                 // px de arrastre por cada salto de 10 bpm
const CHANNEL_VOLUME_MAX = 5;
const CHANNEL_VOLUME_DEFAULT = 4;
const MASTER_VOLUME_MAX = 5;
const MASTER_VOLUME_DEFAULT = 4;
const VOLUME_MIN = 1;                            // perillas por paso: 1 a 5
const VOLUME_MAX = 5;
const VOLUME_DEFAULT = 3;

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
          aria-valuemin="${TEMPO_MIN}" aria-valuemax="${TEMPO_MAX}" aria-valuenow="150" aria-valuetext="150 bpm"
          title="Arrastrá hacia arriba o abajo, o usá las flechas"><span class="secuenciador__tempo-value">150</span>bpm</div>
        <button class="secuenciador__global-random" data-random-all type="button" aria-label="Aleatorio para las 3 plantas" title="Aleatorio para las 3 plantas">
          ${SHUFFLE_SVG}<span>Aleatorio</span>
        </button>
        <button class="secuenciador__global-random" data-clear-all type="button" aria-label="Borrar todo para las 3 plantas" title="Borrar todo para las 3 plantas">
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

  let tempo = 150;
  let playing = false;

  function setPlayBtnState(isPlaying) {
    playBtn.classList.toggle("is-playing", isPlaying);
    playBtn.setAttribute("aria-label", isPlaying ? "Pausar" : "Reproducir");
    playBtn.title = isPlaying ? "Pausar" : "Reproducir";
    playLabel.textContent = isPlaying ? "Pause" : "Play";
  }

  // Volumen master: el reverb compartido pasa por acá antes de los parlantes
  let masterVolumeNode = null;
  let masterLevel = MASTER_VOLUME_DEFAULT;
  function ensureMasterVolume() {
    masterVolumeNode ??= new Tone.Volume(levelToDb(masterLevel, MASTER_VOLUME_MAX)).toDestination();
    return masterVolumeNode;
  }

  let reverb = null;
  function ensureReverb() {
    reverb ??= new Tone.Reverb({ decay: 3, wet: 0.25 }).connect(ensureMasterVolume());
    return reverb;
  }

  function createIconButton(svgMarkup, label) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "secuenciador__icon-btn";
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.innerHTML = svgMarkup;
    return btn;
  }

  // Perilla: un arco que se llena según el valor; se arrastra en vertical o
  // con las flechas del teclado
  function createKnob({ min, max, defaultValue, ariaLabel, extraClass, formatTitle, onChange }) {
    const knob = document.createElement("div");
    knob.className = "secuenciador__volume-knob" + (extraClass ? ` ${extraClass}` : "");
    knob.tabIndex = 0;
    knob.setAttribute("role", "slider");
    knob.setAttribute("aria-orientation", "vertical");
    knob.setAttribute("aria-valuemin", String(min));
    knob.setAttribute("aria-valuemax", String(max));
    knob.setAttribute("aria-label", ariaLabel);

    const dial = document.createElement("div");
    dial.className = "secuenciador__volume-knob-dial";
    const valueEl = document.createElement("span");
    valueEl.className = "secuenciador__volume-knob-value";
    knob.append(dial, valueEl);

    let value = defaultValue;
    function apply(next) {
      value = Math.min(max, Math.max(min, Math.round(next)));
      knob.style.setProperty("--volume-pct", (value - min) / (max - min));
      valueEl.textContent = String(value);
      knob.setAttribute("aria-valuenow", String(value));
      if (formatTitle) knob.title = formatTitle(value);
      onChange(value);
    }
    const fromPointer = (clientY) => {
      const rect = knob.getBoundingClientRect();
      return min + ((rect.bottom - clientY) / rect.height) * (max - min);
    };

    let dragging = false;
    knob.addEventListener("pointerdown", (e) => {
      dragging = true;
      knob.setPointerCapture(e.pointerId);
      apply(fromPointer(e.clientY));
    });
    knob.addEventListener("pointermove", (e) => { if (dragging) apply(fromPointer(e.clientY)); });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try { knob.releasePointerCapture(e.pointerId); } catch { /* ya liberado */ }
    };
    knob.addEventListener("pointerup", endDrag);
    knob.addEventListener("pointercancel", endDrag);
    knob.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") { e.preventDefault(); apply(value + 1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); apply(value - 1); }
    });

    apply(defaultValue);
    return { el: knob, setValue: apply };
  }

  // Campo del panel: etiqueta + desplegable nativo
  function createPanelSelect({ label, ariaLabel, options, defaultValue, onChange }) {
    const field = document.createElement("div");
    field.className = "secuenciador__panel-field";
    const caption = document.createElement("span");
    caption.className = "secuenciador__panel-label";
    caption.textContent = label;
    const select = document.createElement("select");
    select.className = "secuenciador__panel-select";
    select.setAttribute("aria-label", ariaLabel);
    options.forEach(({ value, label: optionLabel }) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = optionLabel;
      select.appendChild(opt);
    });
    select.value = defaultValue;
    field.append(caption, select);
    select.addEventListener("change", () => onChange(select.value));
    return { el: field, select };
  }

  let sequencers = [];

  // Un secuenciador por planta: su grilla, sus controles y su Tone.Sequence
  function createSequencer(plant) {
    const notes = buildScale(plant.note);
    const pattern = notes.map(() => new Array(MAX_STEPS).fill(false));
    // El patrón inicial está pensado para 16 pasos: con 8 (celular) se
    // pliega en los primeros 8 (columna 8 → 0, 11 → 3…) para no perder notas
    plant.seed.forEach(([row, col]) => { pattern[row][col % DEFAULT_STEPS] = true; });
    const stepVolume = new Array(MAX_STEPS).fill(VOLUME_DEFAULT);

    // Su sintetizador (el oscilador de su onda) → su volumen → el reverb
    let plantSynth = null;
    let channelVolumeNode = null;
    let channelLevel = CHANNEL_VOLUME_DEFAULT;
    function ensureSynth() {
      if (plantSynth) return;
      channelVolumeNode = new Tone.Volume(levelToDb(channelLevel, CHANNEL_VOLUME_MAX)).connect(ensureReverb());
      plantSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: plant.oscillator || WAVE_TO_OSCILLATOR[plant.waveShape] || "triangle" },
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
    const clearBtn = createIconButton(TRASH_SVG, `Reiniciar — ${plant.name}`);

    const channelVolumeGroup = document.createElement("div");
    channelVolumeGroup.className = "secuenciador__channel-volume";
    channelVolumeGroup.setAttribute("role", "group");
    channelVolumeGroup.setAttribute("aria-label", `Volumen — ${plant.name}`);
    const channelVolumeKnob = createKnob({
      min: 0,
      max: CHANNEL_VOLUME_MAX,
      defaultValue: CHANNEL_VOLUME_DEFAULT,
      ariaLabel: `Volumen — ${plant.name}`,
      extraClass: "secuenciador__volume-knob--lg",
      formatTitle: (value) => `Volumen — ${plant.name}: ${value}/5`,
      onChange: (value) => {
        channelLevel = value;
        if (channelVolumeNode) channelVolumeNode.volume.value = levelToDb(value, CHANNEL_VOLUME_MAX);
      },
    });
    channelVolumeGroup.appendChild(channelVolumeKnob.el);
    toolbar.append(seqPlayBtn, randomBtn, clearBtn, channelVolumeGroup);
    header.append(title, toolbar);

    // Barra de largo: "1 … N" arriba y un track arrastrable alineado con
    // las columnas de la grilla
    const lengthBar = document.createElement("div");
    lengthBar.className = "secuenciador__length-bar";
    const lengthLabelsRow = document.createElement("div");
    lengthLabelsRow.className = "secuenciador__row";
    const lengthLabelsSpacer = document.createElement("div");
    lengthLabelsSpacer.className = "secuenciador__row-label";
    const lengthLabelsTrack = document.createElement("div");
    lengthLabelsTrack.className = "secuenciador__length-labels-track";
    const lengthStartLabel = document.createElement("span");
    lengthStartLabel.className = "secuenciador__length-bar-label";
    lengthStartLabel.textContent = "1";
    const lengthEndLabel = document.createElement("span");
    lengthEndLabel.className = "secuenciador__length-bar-label";
    lengthLabelsTrack.append(lengthStartLabel, lengthEndLabel);
    lengthLabelsRow.append(lengthLabelsSpacer, lengthLabelsTrack);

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
    lengthBar.append(lengthLabelsRow, lengthTrackRow);

    // La grilla: una fila por nota; las celdas se arman en renderGrid()
    const gridEl = document.createElement("div");
    gridEl.className = "secuenciador__grid";
    const labelEls = [];
    const cellsWraps = notes.map((note) => {
      const row = document.createElement("div");
      row.className = "secuenciador__row";
      const label = document.createElement("div");
      label.className = "secuenciador__row-label";
      label.textContent = note;
      labelEls.push(label);
      const cellsWrap = document.createElement("div");
      cellsWrap.className = "secuenciador__cells";
      row.append(label, cellsWrap);
      gridEl.appendChild(row);
      return cellsWrap;
    });
    let rows = [];

    // Fila de perillas de volumen por paso (dentro de la grilla, alineada)
    const volumeRow = document.createElement("div");
    volumeRow.className = "secuenciador__row secuenciador__volume-row";
    const volumeSpacer = document.createElement("div");
    volumeSpacer.className = "secuenciador__row-label";
    const volumeCells = document.createElement("div");
    volumeCells.className = "secuenciador__volume-cells";
    volumeRow.append(volumeSpacer, volumeCells);
    gridEl.appendChild(volumeRow);
    let volumeLeds = [];

    const seqMain = document.createElement("div");
    seqMain.className = "secuenciador__seq-main";
    seqMain.append(lengthBar, gridEl);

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
      options: SWING_OPTIONS.map((pct) => ({ value: String(pct), label: `${pct}%` })),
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
    seqPanel.append(pulseField.el, stepsField.el, swingField.el, octaveField);

    const seqBody = document.createElement("div");
    seqBody.className = "secuenciador__seq-body";
    seqBody.append(seqMain, seqPanel);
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

      disposeSynth() {
        plantSynth?.dispose();
        plantSynth = null;
        channelVolumeNode?.dispose();
        channelVolumeNode = null;
      },

      paintPlayhead(col) {
        volumeLeds.forEach((led, i) => led.classList.toggle("is-active", i === col));
      },

      randomize() {
        pattern.forEach((row) => row.fill(false));
        const cols = Array.from({ length: sequenceLength }, (_, i) => i);
        for (let i = cols.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [cols[i], cols[j]] = [cols[j], cols[i]];
        }
        const activeCount = 5 + Math.floor(Math.random() * 5);   // 5 a 9 pasos
        cols.slice(0, activeCount).forEach((c) => {
          pattern[Math.floor(Math.random() * notes.length)][c] = true;
        });
        rows.forEach((cellEls, r) => {
          cellEls.forEach((cell, c) => cell.classList.toggle("secuenciador__cell--active", pattern[r][c]));
        });
      },

      clear() {
        pattern.forEach((row) => row.fill(false));
        rows.forEach((cellEls) => cellEls.forEach((cell) => cell.classList.remove("secuenciador__cell--active")));
      },

      // Vuelve la planta a como arranca (sin notas): patrón, volúmenes,
      // octava, largo, pulso y swing
      resetAll() {
        this.clear();
        stepVolume.fill(VOLUME_DEFAULT);
        channelVolumeKnob.setValue(CHANNEL_VOLUME_DEFAULT);
        applyOctave(0);
        applyLength(DEFAULT_STEPS);
        this.setResolution("8n");
        swingPercent = 0;
        swingField.select.value = "0";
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
          const velocity = stepVolume[col] / VOLUME_MAX;
          notes.forEach((note, rowIdx) => {
            if (pattern[rowIdx][col]) plantSynth.triggerAttackRelease(note, this.resolution, hitTime, velocity);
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
        seqPlayBtn.classList.add("is-playing");
        seqPlayBtn.setAttribute("aria-label", `Pausar — ${plant.name}`);
        seqPlayBtn.title = "Pausar";
      },

      pause() {
        if (!this.playing) return;
        this.stop();
        this.playing = false;
        seqPlayBtn.classList.remove("is-playing");
        seqPlayBtn.setAttribute("aria-label", `Reproducir — ${plant.name}`);
        seqPlayBtn.title = "Reproducir";
      },
    };

    // Rearma la barra de largo, la grilla y las perillas: siempre se ven
    // al menos 16 columnas; las que pasan del largo quedan atenuadas
    function renderGrid() {
      lengthEndLabel.textContent = String(sequenceLength);
      const visibleSteps = Math.max(DEFAULT_STEPS, sequenceLength);
      const groupStart = (c) => (c % 4 === 0 ? " secuenciador__cell--group-start" : "");
      const inactive = (c) => c >= sequenceLength;

      lengthTrack.innerHTML = "";
      for (let c = 0; c < visibleSteps; c++) {
        const seg = document.createElement("div");
        seg.className = "secuenciador__length-segment" + groupStart(c);
        if (inactive(c)) seg.classList.add("secuenciador__cell--inactive");
        lengthTrack.appendChild(seg);
      }

      rows = cellsWraps.map((cellsWrap, rowIdx) => {
        cellsWrap.innerHTML = "";
        const cellEls = [];
        for (let c = 0; c < visibleSteps; c++) {
          const cell = document.createElement("div");
          cell.className = "secuenciador__cell" + groupStart(c);
          if (pattern[rowIdx][c]) cell.classList.add("secuenciador__cell--active");
          if (inactive(c)) {
            cell.classList.add("secuenciador__cell--inactive");
          } else {
            cell.addEventListener("click", () => {
              pattern[rowIdx][c] = !pattern[rowIdx][c];
              cell.classList.toggle("secuenciador__cell--active", pattern[rowIdx][c]);
            });
          }
          cellEls.push(cell);
          cellsWrap.appendChild(cell);
        }
        return cellEls;
      });

      volumeCells.innerHTML = "";
      volumeLeds = [];
      for (let c = 0; c < visibleSteps; c++) {
        const cell = document.createElement("div");
        cell.className = "secuenciador__volume-cell" + groupStart(c);
        if (inactive(c)) cell.classList.add("secuenciador__cell--inactive");
        const stepKnob = createKnob({
          min: VOLUME_MIN,
          max: VOLUME_MAX,
          defaultValue: stepVolume[c],
          ariaLabel: `Volumen paso ${c + 1} — ${plant.name}`,
          formatTitle: (value) => `Volumen paso ${c + 1}: ${value}/5`,
          onChange: (value) => { stepVolume[c] = value; },
        });
        if (inactive(c)) stepKnob.el.tabIndex = -1;
        const led = document.createElement("span");
        led.className = "secuenciador__volume-led";
        cell.append(stepKnob.el, led);
        volumeLeds.push(led);
        volumeCells.appendChild(cell);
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

    const lengthFromPointer = (clientX) => {
      const rect = lengthTrack.getBoundingClientRect();
      return ((clientX - rect.left) / rect.width) * Math.max(DEFAULT_STEPS, sequenceLength);
    };
    let draggingLength = false;
    lengthTrackRow.addEventListener("pointerdown", (e) => {
      draggingLength = true;
      lengthTrackRow.setPointerCapture(e.pointerId);
      applyLength(lengthFromPointer(e.clientX));
    });
    lengthTrackRow.addEventListener("pointermove", (e) => {
      if (draggingLength) applyLength(lengthFromPointer(e.clientX));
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
      octaveShift = Math.min(OCTAVE_MAX, Math.max(OCTAVE_MIN, nextShift));
      const shifted = buildScale(plant.note).map((n) => Tone.Frequency(n).transpose(octaveShift * 12).toNote());
      notes.splice(0, notes.length, ...shifted);
      labelEls.forEach((label, i) => { label.textContent = notes[i]; });
      octaveValueEl.textContent = octaveShift > 0 ? `+${octaveShift}` : String(octaveShift);
      octaveDownBtn.disabled = octaveShift <= OCTAVE_MIN;
      octaveUpBtn.disabled = octaveShift >= OCTAVE_MAX;
      if (controller.playing) controller.restart();
    }

    seqPlayBtn.addEventListener("click", async () => {
      await Tone.start();
      ensureSynth();
      if (controller.playing) {
        controller.pause();
        if (sequencers.every((s) => !s.playing)) {
          transport.stop();
          playing = false;
          setPlayBtnState(false);
        }
        return;
      }
      if (!playing) {
        transport.bpm.value = tempo;
        transport.start();
        playing = true;
        setPlayBtnState(true);
      }
      controller.play();
    });
    randomBtn.addEventListener("click", () => controller.randomize());
    clearBtn.addEventListener("click", () => controller.resetAll());

    return controller;
  }

  // --- Terrarios: ‹ TR01 › recorre los de Colección y da la vuelta ---
  let currentIndex = -1;

  function stopEverything() {
    if (playing) {
      transport.stop();
      playing = false;
      setPlayBtnState(false);
    }
    sequencers.forEach((s) => {
      s.pause();
      s.disposeSynth();
    });
  }

  function loadTerrario(index) {
    if (index === currentIndex) return;
    const terrario = terrarios[index];
    stopEverything();
    currentIndex = index;
    sequencersEl.innerHTML = "";
    sequencers = plantsFor(terrario).map(createSequencer);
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
    max: MASTER_VOLUME_MAX,
    defaultValue: MASTER_VOLUME_DEFAULT,
    ariaLabel: "Volumen master",
    extraClass: "secuenciador__volume-knob--lg",
    formatTitle: (value) => `Volumen master: ${value}/5`,
    onChange: (value) => {
      masterLevel = value;
      if (masterVolumeNode) masterVolumeNode.volume.value = levelToDb(value, MASTER_VOLUME_MAX);
    },
  });
  masterVolumeEl.prepend(masterVolumeKnob.el);

  // --- Play general: arranca o para las tres plantas ---
  playBtn.addEventListener("click", async () => {
    await Tone.start();
    sequencers.forEach((s) => s.ensureSynth());
    if (playing) {
      transport.stop();
      sequencers.forEach((s) => s.pause());
      playing = false;
      setPlayBtnState(false);
      return;
    }
    transport.bpm.value = tempo;
    sequencers.forEach((s) => s.play());
    transport.start();
    playing = true;
    setPlayBtnState(true);
  });

  // --- Tempo: arrastrar arriba/abajo o flechas, de a 10 bpm ---
  function setTempo(value) {
    const snapped = Math.round(value / TEMPO_STEP) * TEMPO_STEP;
    tempo = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, snapped));
    tempoEl.innerHTML = `<span class="secuenciador__tempo-value">${tempo}</span>bpm`;
    tempoEl.setAttribute("aria-valuenow", String(tempo));
    tempoEl.setAttribute("aria-valuetext", `${tempo} bpm`);
    if (playing) transport.bpm.value = tempo;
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
    setTempo(dragStartTempo + Math.round((dragStartY - e.clientY) / DRAG_PIXELS_PER_STEP) * TEMPO_STEP);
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
    if (e.key === "ArrowUp") { e.preventDefault(); setTempo(tempo + TEMPO_STEP); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setTempo(tempo - TEMPO_STEP); }
  });

  $("[data-random-all]").addEventListener("click", () => sequencers.forEach((s) => s.randomize()));
  $("[data-clear-all]").addEventListener("click", () => sequencers.forEach((s) => s.resetAll()));

  // Al salir: para el sonido y desarma todo lo de Tone.js
  return () => {
    stopEverything();
    transport.cancel();
    reverb?.dispose();
    masterVolumeNode?.dispose();
  };
}
