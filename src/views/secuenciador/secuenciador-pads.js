/* ============================================
   Views — Secuenciador · Pads
   ============================================ */

// Un pad por cada tira del Mixer (planta, piedras, sustrato, Ambient y
// Biodata; con dos Biodata, uno más) y, arriba de cada pad, las escenas que
// grabó. Como la vista Session de Ableton:
//
//   pad       se toca y graba lo que suena en ese canal; se toca de nuevo y
//             frena al terminar el compás. La grabación queda arriba, como escena
//   escena    se toca y suena en loop en lugar del canal en vivo; se toca de
//             nuevo y vuelve el vivo. Entra y sale al empezar un compás
//   borrar    la última escena tocada queda marcada: "Borrar escena" la borra
//
// Suena una escena por canal, por la tira del mixer (volumen, paneo, envíos,
// solo y mute). Las escenas quedan guardadas en el teléfono.
//
//   const pads = createPads(host, guardados)
//   contenedor.append(pads.el) · pads.restore()
//   pads.sync()     arrancó o paró el play, o cambió el tempo
//   pads.stop()     apaga todo (antes de tocar la pieza)
//   pads.getState() lo que se guarda
//
// host (secuenciador.js): Tone · transport · buses · tempo() · isPlaying() ·
// isBusy() (suena la pieza) · channel(clave del bus) → { channel, reverb() } ·
// keys(pad) → las claves de sus canales ([] si no hay qué grabar) ·
// name(pad) · shown(pad) si su tira está en el Mixer · wake() ·
// start(pad) prende el play y ese canal · changed() · save() · undo() · notify()

import { PAD_KEYS, MAX_BARS, MAX_CLIPS, PAD_STEPS, barsFor, stepIn, barIn, loopPosition } from "../../utils/pads.js";
import { createTake } from "../../audio/take.js";
import { saveRecording, recordingBlob, deleteRecording } from "../../store/secuenciador.js";
import { PLAY_PAUSE_SVG } from "./secuenciador-controles.js";

// Qué dice un pad sin nada para grabar, y por qué
const MISSING = {
  ambient: { state: "vacío", help: "Su pad necesita una grabación en el bloque Ambient (Capas)." },
  biodata: { state: "sin cable", help: "Su pad necesita el Biodata conectado (pestaña Biodata)." },
};
MISSING.biodata2 = MISSING.biodata;
const EDGE = 0.005;      // segundos de fundido en las puntas del loop, para que no haga "clic"
const SILENCE = 0.0005;  // por debajo de esto, no se grabó nada

export function createPads(host, saved) {
  const { Tone, transport, buses } = host;
  const bar = transport.PPQ * 4;   // ticks de un compás (4/4)
  const secondsPerTick = () => 60 / (host.tempo() * transport.PPQ);
  const ticksAt = (time) => transport.getTicksAtTime(time);
  const timeAt = (ticks) => {
    const now = Tone.now();
    return now + (ticks - ticksAt(now)) * secondsPerTick();
  };

  // clips: sus escenas · clip: la que está puesta · anchor: el tick en que
  // entró · queued: lo que entra al empezar el próximo compás ({ clip } o, con
  // clip null, la vuelta al vivo) · rec: grabando · source: lo que suena
  const pads = PAD_KEYS.map((key) => ({
    key,
    clips: (saved[key] ?? []).map((clip) => ({ ...clip, buffer: null })),
    clip: null, anchor: 0, queued: null, rec: null, source: null, gain: null, send: null, muted: [],
  }));

  let selected = null;   // { pad, clip }: la última escena tocada, la que se borra
  let disposed = false;

  const el = document.createElement("section");
  el.className = "secuenciador__card pads";
  el.setAttribute("aria-label", "Pads");
  el.innerHTML = `
    <h2 class="secuenciador__card-title">Pads</h2>
    <div class="pads__grid">
      ${PAD_KEYS.map((key) => `
        <div class="pads__column">
          <div class="pads__clips"></div>
          <button class="pads__pad" type="button" data-pad="${key}">
            <span class="pads__name"></span>
            <span class="pads__mark" aria-hidden="true"></span>
            <span class="pads__state"></span>
            <span class="pads__steps" aria-hidden="true">${"<i></i>".repeat(PAD_STEPS)}</span>
          </button>
        </div>`).join("")}
    </div>
    <button class="pads__tool" type="button" data-erase>Borrar escena</button>
    <p class="pads__hint" role="status"></p>`;
  const buttons = [...el.querySelectorAll("[data-pad]")];
  const columns = [...el.querySelectorAll(".pads__column")];
  const eraseBtn = el.querySelector("[data-erase]");
  const hintEl = el.querySelector(".pads__hint");

  /* ---------------------------------------- */
  /* Sonar */
  /* ---------------------------------------- */

  // El volumen del loop sigue al fader: al grabar ya venía con el de entonces
  function loopGain({ clip }) {
    const { channel } = host.channel(clip.key);
    return channel.muted ? 0 : channel.level / clip.level;
  }

  // ticks: en qué punto de la línea de tiempo está el transporte en `time`
  function play(pad, time = Tone.now(), ticks = ticksAt(time)) {
    silence(pad, time);
    const { clip } = pad;
    if (!clip?.buffer) return;
    const bus = buses.channel(clip.key);
    pad.gain = new Tone.Gain(loopGain(pad)).connect(bus.loopInput);
    pad.send = new Tone.Gain(clip.reverb).connect(bus.loopReverb);
    pad.gain.connect(pad.send);
    pad.source = new Tone.ToneBufferSource({ url: clip.buffer, loop: true, playbackRate: host.tempo() / clip.tempo }).connect(pad.gain);
    pad.source.start(time, loopPosition(ticks, pad.anchor, clip.bars * bar) * clip.buffer.duration);
    muteLive(pad, time);
  }

  // El loop reemplaza al vivo (con dos Biodata, a las dos voces)
  function muteLive(pad, time) {
    host.keys(pad.key).concat(pad.clip.key).forEach((key) => {
      if (pad.muted.includes(key)) return;
      pad.muted.push(key);
      buses.setLive(key, false, time);
    });
  }

  function silence(pad, time = Tone.now()) {
    if (!pad.source) return;
    const nodes = [pad.source, pad.gain, pad.send];
    pad.source.stop(time);
    pad.source = null;
    setTimeout(() => nodes.forEach((node) => node.dispose()), Math.max(0, time - Tone.now()) * 1000 + 300);
    // Vuelve el vivo, salvo que otro pad lo tenga reemplazado
    pad.muted.filter((key) => !pads.some((other) => other !== pad && other.muted.includes(key)))
      .forEach((key) => buses.setLive(key, true, time));
    pad.muted = [];
  }

  // Cuadratura: todo entra y sale al empezar un compás
  const nextBar = () => Math.ceil((ticksAt(Tone.now()) + 1) / bar) * bar;

  function cancelQueue(pad) {
    if (!pad.queued) return;
    transport.clear(pad.queued.id);
    pad.queued = null;
  }

  function queue(pad, clip, at = nextBar()) {
    cancelQueue(pad);
    const queued = { clip };
    queued.id = transport.scheduleOnce((time) => {
      if (pad.queued !== queued || disposed) return;
      pad.queued = null;
      silence(pad, time);
      pad.clip = clip;
      pad.anchor = at;
      if (clip) play(pad, time, at);
      paint();
    }, `${at}i`);
    pad.queued = queued;
  }

  async function launch(pad, clip) {
    selected = { pad, clip };
    if (!host.isPlaying()) {
      // Desde parado entra ya, alineada al compás en que quedó el transporte
      cancelQueue(pad);
      pad.clip = clip;
      pad.anchor = Math.floor(transport.ticks / bar) * bar;
      paint();
      await host.wake();
      host.start(pad.key);   // al arrancar, sync() la hace sonar
    } else if (pad.queued && (pad.queued.clip === clip || (!pad.queued.clip && pad.clip === clip))) {
      cancelQueue(pad);      // se arrepintió antes de que entrara
    } else {
      queue(pad, pad.clip === clip ? null : clip);
    }
    paint();
  }

  /* ---------------------------------------- */
  /* Grabar */
  /* ---------------------------------------- */

  async function record(pad) {
    const keys = host.keys(pad.key);
    if (!keys.length) { host.notify(MISSING[pad.key].help); return; }
    if (keys.every((key) => host.channel(key).channel.muted || !host.channel(key).channel.level)) {
      host.notify("Ese canal está apagado en el Mixer.");
      return;
    }
    const rec = { take: null, startTicks: 0, started: false, stopping: false };
    pad.rec = rec;
    paint();
    try {
      // Siempre desde el comienzo de un compás, así la escena queda en cuadratura
      const wasPlaying = host.isPlaying();
      const from = transport.ticks;
      await host.wake();
      rec.take = await createTake(Tone, keys.map((key) => buses.channel(key).tap));
      if (pad.rec !== rec || disposed) { rec.take.cancel(); return; }
      // Lo que estaba puesto en este canal deja lugar al vivo, que es lo que se graba
      if (!wasPlaying) {
        cancelQueue(pad);
        pad.clip = null;
      }
      host.start(pad.key);
      rec.startTicks = wasPlaying ? nextBar() : Math.ceil(from / bar) * bar;
      if (wasPlaying && (pad.source || pad.queued)) queue(pad, null, rec.startTicks);
      const at = !wasPlaying && rec.startTicks === from ? Tone.now() : timeAt(rec.startTicks);
      rec.take.start(at);
      rec.take.end(at + MAX_BARS * bar * secondsPerTick());
      rec.bars = MAX_BARS;
      rec.tempo = host.tempo();
      rec.key = keys[0];
      rec.level = host.channel(keys[0]).channel.level;
      rec.reverb = host.channel(keys[0]).reverb();
      rec.started = true;
      paint();
      const channels = await rec.take.done;
      if (pad.rec !== rec || disposed) return;
      pad.rec = null;
      finish(pad, rec, channels);
    } catch (error) {
      console.warn("[secuenciador] no se pudo grabar el pad", error);
      cancel(pad);
      host.notify("Este navegador no dejó grabar el pad.");
    }
  }

  // El segundo toque: se redondea a compases enteros
  function stopRecording(pad) {
    const { rec } = pad;
    if (!rec.started) { cancel(pad); return; }
    if (rec.stopping) return;
    const elapsed = ticksAt(Tone.now()) - rec.startTicks;
    if (elapsed <= 0) { cancel(pad); return; }
    rec.bars = barsFor(elapsed, bar);
    rec.stopping = true;
    rec.take.end(timeAt(rec.startTicks + rec.bars * bar));
    paint();
  }

  function cancel(pad) {
    pad.rec?.take?.cancel();
    pad.rec = null;
    paint();
  }

  function finish(pad, rec, channels) {
    const { sampleRate } = Tone.getContext().rawContext;
    const length = Math.round(rec.bars * 4 * (60 / rec.tempo) * sampleRate);
    const data = channels.map((channel) => {
      const out = new Float32Array(length);
      out.set(channel.subarray(0, length));
      const edge = Math.round(EDGE * sampleRate);
      for (let i = 0; i < edge; i++) {
        out[i] *= i / edge;
        out[length - 1 - i] *= i / edge;
      }
      return out;
    });
    if (!data.some((channel) => channel.some((value) => Math.abs(value) > SILENCE))) {
      host.notify("No se escuchó nada: la escena no se guardó.");
      paint();
      return;
    }
    const clip = {
      buffer: toBuffer(data, sampleRate),
      bars: rec.bars,
      tempo: rec.tempo,
      level: rec.level,
      reverb: rec.reverb,
      key: rec.key,
      sampleRate,
    };
    pad.clips.push(clip);
    store(clip);
    paint();
  }

  /* ---------------------------------------- */
  /* Guardar */
  /* ---------------------------------------- */

  function toBuffer(data, sampleRate) {
    const buffer = Tone.getContext().createBuffer(2, data[0].length, sampleRate);
    data.forEach((channel, c) => buffer.getChannelData(c).set(channel));
    return buffer;
  }

  // La escena se guarda en el teléfono
  async function store(clip) {
    clip.id = null;
    try {
      clip.id = await saveRecording(new Blob([0, 1].map((c) => clip.buffer.getChannelData(c).slice())));
      // La borraron mientras se guardaba
      if (!pads.some((pad) => pad.clips.includes(clip))) await deleteRecording(clip.id);
      host.save();
    } catch {
      host.notify("La escena suena, pero no se pudo guardar en este teléfono.");
    }
  }

  async function restore() {
    await Promise.all(pads.flatMap((pad) => pad.clips.map(async (clip) => {
      try {
        const blob = await recordingBlob(clip.id);
        if (!blob) {
          pad.clips = pad.clips.filter((other) => other !== clip);
          return;
        }
        const samples = new Float32Array(await blob.arrayBuffer());
        const half = samples.length / 2;
        if (!disposed) clip.buffer = toBuffer([samples.subarray(0, half), samples.subarray(half)], clip.sampleRate);
      } catch { /* no se pudo leer: la escena queda apagada */ }
    })));
    if (!disposed) paint();
  }

  function erase({ pad, clip }) {
    const index = pad.clips.indexOf(clip);
    if (index < 0) return;
    pad.clips.splice(index, 1);
    if (pad.queued?.clip === clip) cancelQueue(pad);
    if (pad.clip === clip) {
      cancelQueue(pad);
      silence(pad);
      pad.clip = null;
    }
    if (clip.id) deleteRecording(clip.id).catch(() => {});
    selected = null;
    host.save();
    paint();
    host.undo(`Escena de ${host.name(pad.key)} borrada.`, () => {
      pad.clips.splice(index, 0, clip);
      store(clip);
      paint();
    });
  }

  /* ---------------------------------------- */
  /* Pantalla */
  /* ---------------------------------------- */

  async function press(pad) {
    if (pad.rec) stopRecording(pad);
    else if (pad.clips.length >= MAX_CLIPS) host.notify("Ese canal ya tiene todas sus escenas. Borrar una libera lugar.");
    else await record(pad);
  }

  function message() {
    if (host.isBusy()) return "Suena la pieza: los pads vuelven cuando termina.";
    if (pads.some((pad) => pad.rec?.stopping)) return "Termina al cerrar el compás.";
    if (pads.some((pad) => pad.rec)) return "Grabando. Otro toque en el pad frena al cerrar el compás.";
    if (pads.some((pad) => pad.queued)) return "Entra en el próximo compás.";
    if (pads.some((pad) => pad.source)) return "La escena reemplaza al canal en vivo. Otro toque vuelve al vivo.";
    if (pads.some((pad) => pad.clips.length)) return "Cada escena suena en su canal, en lugar del vivo.";
    return "Cada pad graba lo que suena en su canal.";
  }

  // El botón de una escena: se arma una vez y se vuelve a usar (no pierde el foco)
  const elements = new WeakMap();
  function clipButton(pad, clip) {
    let btn = elements.get(clip);
    if (btn) return btn;
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pads__clip secuenciador__play";
    btn.innerHTML = `${PLAY_PAUSE_SVG}<span class="pads__progress" aria-hidden="true"></span>`;
    btn.addEventListener("click", () => launch(pad, clip));
    elements.set(clip, btn);
    return btn;
  }

  const visible = (pad) => host.shown(pad.key) || pad.clips.length > 0;

  // Las escenas de cada columna, en filas que se alinean entre sí
  function paintClips() {
    const rows = Math.max(0, ...pads.filter(visible).map((pad) => pad.clips.length));
    pads.forEach((pad, i) => {
      const list = columns[i].querySelector(".pads__clips");
      const cells = Array.from({ length: rows }, (_, r) => {
        if (pad.clips[r]) return clipButton(pad, pad.clips[r]);
        const current = list.children[r];
        if (current?.className === "pads__slot") return current;
        const slot = document.createElement("span");
        slot.className = "pads__slot";
        return slot;
      });
      if (list.children.length !== rows || cells.some((cell, r) => list.children[r] !== cell)) list.replaceChildren(...cells);
      pad.clips.forEach((clip, r) => {
        const btn = cells[r];
        const sounding = pad.clip === clip && Boolean(pad.source);
        const waiting = pad.queued ? pad.queued.clip === clip || (!pad.queued.clip && pad.clip === clip) : false;
        btn.classList.toggle("is-playing", sounding);
        btn.classList.toggle("is-queued", waiting);
        btn.classList.toggle("is-selected", selected?.clip === clip);
        if (!sounding) btn.style.removeProperty("--at");
        btn.disabled = host.isBusy() || !clip.buffer;
        btn.setAttribute("aria-label", `${host.name(pad.key)}, escena ${r + 1}: ${clip.bars} ${clip.bars === 1 ? "compás" : "compases"}, ${waiting ? "por cambiar" : sounding ? "sonando" : "apagada"}`);
      });
    });
  }

  function paint() {
    const busy = host.isBusy();
    pads.forEach((pad, i) => {
      const btn = buttons[i];
      const { rec } = pad;
      const full = !rec && pad.clips.length >= MAX_CLIPS;
      const missing = !rec && !host.keys(pad.key).length;
      const name = host.name(pad.key);
      const state = rec ? (rec.stopping ? "cerrando" : rec.started ? "" : "…") : missing ? MISSING[pad.key].state : full ? "lleno" : "grabar";
      columns[i].hidden = !visible(pad);
      btn.querySelector(".pads__name").textContent = name;
      btn.classList.toggle("is-recording", Boolean(rec));
      btn.classList.toggle("is-missing", missing || full);
      btn.disabled = busy;
      if (!rec?.started || rec.stopping) btn.querySelector(".pads__state").textContent = state;
      btn.setAttribute("aria-label", rec ? `Frenar la grabación de ${name}`
        : missing ? `${name}: ${MISSING[pad.key].state}`
        : full ? `${name}: sin lugar para más escenas`
        : `Grabar una escena de ${name}`);
    });
    paintClips();
    eraseBtn.disabled = busy || !selected;
    hintEl.textContent = message();
    loop();
    host.changed();
  }

  // Los pasos que se van marcando, mientras algo graba o suena
  let frame = 0;
  function loop() {
    cancelAnimationFrame(frame);
    if (disposed) return;
    let moving = false;
    const now = transport.state === "started" ? ticksAt(Tone.immediate()) : 0;
    pads.forEach((pad, i) => {
      const { rec, clip } = pad;
      const cells = buttons[i].querySelectorAll(".pads__steps i");
      let step = -1;
      if (rec?.started) {
        moving = true;
        const elapsed = now - rec.startTicks;
        if (elapsed >= 0) step = stepIn(elapsed, bar);
        if (!rec.stopping) {
          buttons[i].querySelector(".pads__state").textContent = elapsed < 0 ? "espera" : `comp. ${Math.min(MAX_BARS, barIn(elapsed, bar))}`;
        }
      }
      cells.forEach((cell, c) => cell.classList.toggle("is-on", c <= step));
      if (pad.source) {
        moving = true;
        pad.gain.gain.value = loopGain(pad);
        elements.get(clip)?.style.setProperty("--at", loopPosition(now, pad.anchor, clip.bars * bar));
      }
    });
    if (moving) frame = requestAnimationFrame(loop);
  }

  buttons.forEach((btn, i) => btn.addEventListener("click", () => press(pads[i])));
  eraseBtn.addEventListener("click", () => { if (selected) erase(selected); });

  function sync() {
    pads.forEach((pad) => {
      // Al pausar en medio de una grabación, esa toma se descarta
      if (pad.rec?.started && !host.isPlaying()) cancel(pad);
      else if (pad.rec?.started && host.tempo() !== pad.rec.tempo) {
        cancel(pad);
        host.notify("Cambió el tempo: la grabación se descartó.");
      }
      if (!host.isPlaying()) {
        cancelQueue(pad);
        silence(pad);
        if (transport.state === "stopped") pad.anchor = 0;
      } else if (!pad.clip) silence(pad);
      else if (!pad.source) play(pad);
      else {
        pad.source.playbackRate.value = host.tempo() / pad.clip.tempo;
        muteLive(pad);   // por si se conectó otro Biodata
      }
    });
    paint();
  }

  paint();
  return {
    el,
    restore,
    sync,
    paint,
    // El canal en el que está sonando la escena de un pad, o null
    soundingKey(key) {
      const pad = pads.find((p) => p.key === key);
      return pad?.source ? pad.clip.key : null;
    },
    stop() {
      pads.forEach((pad) => {
        cancel(pad);
        cancelQueue(pad);
        pad.clip = null;
        silence(pad);
      });
      paint();
    },
    getState: () => Object.fromEntries(pads
      .map(({ key, clips }) => [key, clips.filter((clip) => clip.id).map(({ buffer, ...data }) => data)])
      .filter(([, clips]) => clips.length)),
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      pads.forEach((pad) => {
        pad.rec?.take?.cancel();
        cancelQueue(pad);
        silence(pad);
      });
    },
  };
}
