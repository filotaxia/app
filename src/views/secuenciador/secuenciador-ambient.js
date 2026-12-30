/* ============================================
   Views — Secuenciador · Ambient
   ============================================ */

// El bloque "recipiente Ambient": graba con el micrófono un sonido del lugar
// (agua, lluvia, hojas; hasta 30 s) y lo deja de fondo, en loop, como una
// capa más del terrario. Se guarda en el teléfono (store/secuenciador.js).
// Se le puede cambiar la textura: velocidad, tono y grano (como los ejemplos
// "Playback Rate" y "Granular Synthesis" de Tone.js).
//
//   const ambient = createAmbient(host, estadoGuardado)
//   contenedor.append(ambient.el); ambient.restore();
//
// host es lo que le presta el Secuenciador:
//   Tone, levelToDb(nivel, max), master() → el volumen general · padSounding()
//   isPlaying()        si está sonando el play general
//   hasActiveLayers()  si hay alguna capa prendida (sonando o en pausa)
//   hush()             pausa todo, antes de grabar
//   toggle(capa)       el play de una capa
//   refresh()          repinta los play (y para, si no quedó ninguna capa)
//   undo(texto, fn)    el aviso con "Deshacer"
//   save(estado)       guarda el estado
//   onChannel()        cambió el volumen, el mute o la grabación (para el mixer)

import { saveRecording, recordingBlob, deleteRecording } from "../../store/secuenciador.js";
import { LEVEL_MAX, roundLevel, AMBIENT_SPEEDS, AMBIENT_PITCH, AMBIENT_GRAINS, AMBIENT_TEXTURE } from "../../utils/sequencer.js";
import { makeLoop, BARS } from "../../utils/loop.js";
import { PLAY_PAUSE_SVG, TRASH_SVG, MUTE_SVG, createIconButton, createKnob, makeCollapsible } from "./secuenciador-controles.js";

const REC_MAX = 30;   // segundos
const REC_MIN = 1;
// Sin las mejoras para llamadas: borrarían justo el agua o el viento
const REC_CONSTRAINTS = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
const clock = (seconds) => `0:${String(Math.floor(seconds)).padStart(2, "0")}`;

export function createAmbient(host, saved) {
  const { Tone } = host;
  const el = document.createElement("div");
  el.className = "secuenciador__seq secuenciador__ambient";
  el.innerHTML = `
    <div class="secuenciador__seq-header">
      <span class="secuenciador__seq-title"><span class="secuenciador__seq-title-caption">recipiente</span>Ambient</span>
      <div class="secuenciador__seq-toolbar"></div>
    </div>
    <div class="secuenciador__seq-body secuenciador__ambient-body">
      <div class="secuenciador__ambient-wave" aria-hidden="true">${"<span></span>".repeat(BARS)}</div>
      <p class="secuenciador__ambient-hint" role="status"></p>
      <div class="secuenciador__knob-row" data-texture></div>
      <div class="secuenciador__ambient-actions">
        <span class="secuenciador__ambient-time"></span>
        <button class="secuenciador__ambient-rec" type="button"></button>
      </div>
    </div>`;
  const toolbar = el.querySelector(".secuenciador__seq-toolbar");
  const bars = [...el.querySelectorAll(".secuenciador__ambient-wave span")];
  const hint = el.querySelector(".secuenciador__ambient-hint");
  const time = el.querySelector(".secuenciador__ambient-time");
  const recBtn = el.querySelector(".secuenciador__ambient-rec");

  let { level, muted, recording_id: savedId } = saved;
  const texture = { speed: saved.speed, pitch: saved.pitch, grain: saved.grain };
  let recording = null;   // { blob, id, buffer, peaks }
  let mode = "idle";      // idle · loading · asking · recording · saving
  let message = "";
  let capture = null;     // lo que hay abierto mientras graba
  let player = null;
  let volumeNode = null;
  let startedAt = null;   // null = no está sonando
  let offset = 0;         // por dónde iba al pausar
  let rate = 1;           // a qué velocidad va lo que suena
  const db = () => (muted ? -Infinity : host.levelToDb(level, LEVEL_MAX));

  const playLayerBtn = createIconButton(PLAY_PAUSE_SVG, "Reproducir — Ambient");
  playLayerBtn.classList.add("secuenciador__play", "secuenciador__seq-play");
  const clearBtn = createIconButton(TRASH_SVG, "Borrar la grabación");
  const muteBtn = createIconButton(MUTE_SVG, "Silenciar — Ambient");
  muteBtn.classList.add("secuenciador__mute");
  const volumeGroup = document.createElement("div");
  volumeGroup.className = "secuenciador__channel-volume";
  const volumeKnob = createKnob({
    min: 0, max: LEVEL_MAX, defaultValue: level, ariaLabel: "Volumen — Ambient",
    extraClass: "secuenciador__volume-knob--lg",
    formatTitle: (value) => `Volumen — Ambient: ${Math.round(value * 10) / 10}/5`,
    onChange: (value) => { level = value; applyChannel(); },
  });
  volumeGroup.append(volumeKnob.el);
  function applyChannel() {
    if (volumeNode) volumeNode.volume.value = db();
    host.onChannel();
  }
  // Por si había bajado al final de la pieza
  function restoreVolume(time) {
    volumeNode.volume.cancelScheduledValues(time);
    volumeNode.volume.setValueAtTime(db(), time);
  }
  function setMuted(next) {
    muted = next;
    applyChannel();
    paint();
  }
  toolbar.append(playLayerBtn, clearBtn, muteBtn, volumeGroup);
  clearBtn.classList.add("secuenciador__when-open");
  makeCollapsible(el, el.querySelector(".secuenciador__seq-title"), "Ambient");

  const position = (time = Tone.now()) => (startedAt === null ? offset
    : Math.max(0, offset + (time - startedAt) * rate) % recording.buffer.duration);

  // Sin tocar nada, el loop entero de siempre; con cualquier cambio, en granos
  // (así la velocidad no cambia el tono)
  const isGrainy = () => Object.entries(AMBIENT_TEXTURE).some(([key, value]) => texture[key] !== value);
  function applyTexture() {
    if (!player) return;
    rate = AMBIENT_SPEEDS[texture.speed];
    if (!isGrainy()) return;
    const grain = AMBIENT_GRAINS[texture.grain];
    player.playbackRate = rate;
    player.detune = texture.pitch * 100;
    player.grainSize = grain;
    player.overlap = grain / 2;
  }
  function changeTexture(key, value) {
    if (texture[key] === value) return;
    const wasGrainy = isGrainy();
    if (startedAt !== null) {   // la posición se cuenta con la velocidad de antes
      offset = position();
      startedAt = Tone.now();
    }
    texture[key] = value;
    if (isGrainy() === wasGrainy) { applyTexture(); return; }
    // Cambia de reproductor: sigue por donde iba
    const at = position();
    silence();
    offset = at;
    player?.dispose();
    player = null;
    self.sync();
  }

  const textureEl = el.querySelector("[data-texture]");
  [
    { key: "speed", label: "velocidad", min: 0, max: AMBIENT_SPEEDS.length - 1, format: (v) => `×${String(AMBIENT_SPEEDS[v]).replace(".", ",")}` },
    { key: "pitch", label: "tono", min: -AMBIENT_PITCH, max: AMBIENT_PITCH, format: (v) => (v > 0 ? `+${v}` : String(v)) },
    { key: "grain", label: "grano", min: 0, max: AMBIENT_GRAINS.length - 1, format: String },
  ].forEach(({ key, label, min, max, format }) => {
    const field = document.createElement("div");
    field.className = "secuenciador__panel-field secuenciador__fx-field";
    field.innerHTML = `<span class="secuenciador__panel-label">${label}</span>`;
    const knob = createKnob({
      min, max, defaultValue: texture[key], ariaLabel: `${label} — Ambient`,
      extraClass: "secuenciador__volume-knob--lg",
      formatValue: format,
      formatTitle: (value) => `${label}: ${format(value)}`,
      onChange: (value) => changeTexture(key, value),
    });
    field.append(knob.el);
    textureEl.append(field);
  });

  function paint() {
    const busy = mode !== "idle";
    el.classList.toggle("is-recording", mode === "recording");
    el.classList.toggle("is-empty", !recording && mode !== "recording");
    el.classList.toggle("is-muted", muted);
    muteBtn.setAttribute("aria-pressed", String(muted));
    [playLayerBtn, clearBtn].forEach((btn) => { btn.disabled = !recording || busy; });
    const sounding = host.isPlaying() && self.playing;
    playLayerBtn.classList.toggle("is-playing", sounding);
    playLayerBtn.setAttribute("aria-label", sounding ? "Pausar — Ambient" : "Reproducir — Ambient");
    recBtn.disabled = busy && mode !== "recording";
    recBtn.textContent = { loading: "Cargando", asking: "Esperando permiso", recording: "Detener", saving: "Guardando" }[mode] ?? (recording ? "Grabar de nuevo" : "Grabar");
    hint.textContent = message || (recording || busy ? "" : "Grabá el sonido de tu lugar: agua, lluvia, hojas. Queda de fondo, en loop.");
    hint.hidden = !hint.textContent;
    textureEl.hidden = !recording || mode === "recording";
    if (mode !== "recording") {
      time.textContent = recording ? clock(recording.buffer.duration) : `Hasta ${REC_MAX} segundos`;
      bars.forEach((bar, i) => { bar.style.height = `${Math.max(4, (recording?.peaks[i] ?? 0) * 100)}%`; bar.classList.remove("is-past"); });
    }
  }

  // Las barras se van llenando por donde va el sonido
  function moveHead() {
    if (startedAt === null || !el.isConnected) return;
    const now = position();
    bars.forEach((bar, i) => bar.classList.toggle("is-past", i / BARS <= now / recording.buffer.duration));
    time.textContent = `${clock(now)} / ${clock(recording.buffer.duration)}`;
    requestAnimationFrame(moveHead);
  }

  // time: cuándo, en el reloj del audio (el cambio de escena lo avisa antes)
  function silence(time = Tone.now()) {
    if (startedAt === null) return;
    offset = position(time);
    startedAt = null;
    player.stop(time);
  }
  function dropPlayer() {
    silence();
    offset = 0;
    player?.dispose();
    player = null;
  }

  // Del archivo grabado al sonido listo para el loop (utils/loop.js)
  async function decode(blob) {
    const raw = await Tone.getContext().decodeAudioData(await blob.arrayBuffer());
    if (raw.duration < REC_MIN) return null;
    const { channels, peaks } = makeLoop(
      Array.from({ length: raw.numberOfChannels }, (_, c) => raw.getChannelData(c)),
      raw.sampleRate,
    );
    const buffer = Tone.getContext().createBuffer(channels.length, channels[0].length, raw.sampleRate);
    channels.forEach((data, c) => buffer.getChannelData(c).set(data));
    return { blob, buffer, peaks };
  }

  function closeCapture() {
    clearInterval(capture.timer);
    capture.source.disconnect();
    capture.stream.getTracks().forEach((track) => track.stop());
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    capture = null;
  }

  function fail(text) {
    mode = "idle";
    message = text;
    paint();
  }

  async function record() {
    message = "";
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      fail("Acá no se puede usar el micrófono. Abrí la app con https y un navegador actualizado.");
      return;
    }
    host.hush();   // lo demás se calla, para que no entre en la grabación
    mode = "asking";
    paint();
    let stream;
    try {
      await Tone.start();
      if (navigator.audioSession) navigator.audioSession.type = "play-and-record";   // iPhone
      stream = await navigator.mediaDevices.getUserMedia(REC_CONSTRAINTS);
    } catch (error) {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      fail(error.name === "NotAllowedError" ? "Falta el permiso del micrófono. Activalo en los ajustes del navegador y volvé a tocar Grabar."
        : error.name === "NotFoundError" ? "No encontramos un micrófono."
        : "No se pudo abrir el micrófono. Probá de nuevo.");
      return;
    }
    if (!el.isConnected) {   // se fue mientras pedía permiso
      stream.getTracks().forEach((track) => track.stop());
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      return;
    }

    const recorder = new MediaRecorder(stream);
    const chunks = [];
    const analyser = Tone.getContext().createAnalyser();
    const source = Tone.getContext().createMediaStreamSource(stream);
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const began = performance.now();
    bars.forEach((bar) => { bar.style.height = "4%"; bar.classList.remove("is-past"); });
    capture = { stream, source, recorder, cancelled: false };
    capture.timer = setInterval(() => {
      const seconds = (performance.now() - began) / 1000;
      analyser.getFloatTimeDomainData(samples);
      const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const bar = bars[Math.min(BARS - 1, Math.floor((seconds / REC_MAX) * BARS))];
      bar.style.height = `${Math.max(4, parseFloat(bar.style.height), Math.min(100, Math.sqrt(peak) * 100))}%`;
      bar.classList.add("is-past");
      time.textContent = `${clock(Math.min(seconds, REC_MAX))} / ${clock(REC_MAX)}`;
      if (seconds >= REC_MAX) self.finishRecording();
    }, 100);
    recorder.addEventListener("dataavailable", (e) => chunks.push(e.data));
    recorder.addEventListener("stop", async () => {
      const { cancelled } = capture;
      closeCapture();
      if (cancelled) return;
      mode = "saving";
      paint();
      try {
        const next = await decode(new Blob(chunks, { type: recorder.mimeType }));
        if (!next) { fail("Quedó muy corta. Grabá al menos un segundo."); return; }
        const before = recording;
        replaceRecording(next);
        if (before) host.undo("Grabación nueva.", () => replaceRecording(before));
      } catch {
        fail("No se pudo guardar la grabación. Probá de nuevo.");
      }
    });
    // Si el teléfono corta el micrófono (una llamada, por ejemplo), queda lo grabado
    stream.getTracks()[0].addEventListener("ended", () => self.finishRecording());
    recorder.start();
    mode = "recording";
    paint();
  }

  function setRecording(next) {
    dropPlayer();
    recording = next;
    mode = "idle";
    message = "";
    self.playing = Boolean(next) && host.hasActiveLayers();   // se suma a lo que suena o está en pausa
    self.sync();
    paint();
    host.onChannel();
  }

  // Cambia la grabación y la guarda en el teléfono. De a una por vez: la
  // nueva entra antes de borrar la anterior
  let saving = Promise.resolve();
  function replaceRecording(next) {
    const previous = recording;
    setRecording(next);
    saving = saving.then(async () => {
      try {
        if (next) next.id = await saveRecording(next.blob);
        savedId = next?.id ?? null;
        host.save(self.getState());
        if (previous?.id) await deleteRecording(previous.id);
      } catch {
        message = "Se puede escuchar, pero no se pudo guardar en este teléfono.";
        paint();
      }
    });
  }

  // La que quedó guardada de la última vez
  async function restore() {
    if (!savedId) return;
    mode = "loading";
    paint();
    let next = null;
    try {
      const blob = await recordingBlob(savedId);
      next = blob && await decode(blob);
    } catch { /* no se pudo leer: el bloque queda vacío */ }
    if (!el.isConnected) return;
    if (next) next.id = savedId;
    else savedId = null;
    setRecording(next);
  }

  recBtn.addEventListener("click", () => (mode === "recording" ? self.finishRecording() : record()));
  muteBtn.addEventListener("click", () => setMuted(!muted));
  clearBtn.addEventListener("click", () => {
    const before = recording;
    replaceRecording(null);
    host.refresh();
    host.undo("Grabación borrada.", () => replaceRecording(before));
  });
  playLayerBtn.addEventListener("click", () => host.toggle(self));

  const self = {
    el,
    playing: false,
    get recording() { return recording; },
    getState: () => ({ level, muted, recording_id: savedId, ...texture }),
    restore,
    play() { this.playing = true; this.sync(); },
    pause() { this.playing = false; this.sync(); },
    paintPlay: paint,
    // Lo prende o apaga una escena, justo en ese momento
    setOn(on, time) {
      this.playing = on && Boolean(recording);
      this.sync(time);
      if (startedAt !== null) restoreVolume(time);
    },
    // El final de la pieza: baja de a poco
    fade(seconds, time) { if (startedAt !== null) volumeNode.volume.rampTo(-60, seconds, time); },
    channel: {
      kind: "channel",
      id: "ambient",
      name: "Ambient",
      get level() { return level; },
      get muted() { return muted; },
      // Sin grabación, la tira igual sirve mientras suena el loop de su pad
      get empty() { return !recording && !host.padSounding(); },
      setLevel(value) { level = roundLevel(value); volumeKnob.show(level); applyChannel(); },
      setMuted,
    },
    // Suena solo si está prendida la capa y el play general
    sync(time = Tone.now()) {
      const should = Boolean(recording) && host.isPlaying() && this.playing;
      if (!should) { silence(time); return; }
      if (startedAt !== null) return;
      if (!volumeNode) {
        volumeNode = new Tone.Volume(db()).connect(host.output());
      }
      restoreVolume(time);
      if (!player) {
        player = isGrainy()
          ? new Tone.GrainPlayer({ url: recording.buffer, loop: true })
          : new Tone.Player({ url: recording.buffer, loop: true, fadeIn: 0.2, fadeOut: 0.2 });
        player.connect(volumeNode);
      }
      applyTexture();
      startedAt = time;
      player.start(startedAt, offset);
      requestAnimationFrame(moveHead);
    },
    finishRecording() { if (mode === "recording" && capture.recorder.state !== "inactive") capture.recorder.stop(); },
    dispose() {
      if (capture) { capture.cancelled = true; if (capture.recorder.state !== "inactive") capture.recorder.stop(); }
      dropPlayer();
      volumeNode?.dispose();
      volumeNode = null;
    },
  };
  return self;
}
