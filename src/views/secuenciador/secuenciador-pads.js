/* ============================================
   Views — Secuenciador · Pads
   ============================================ */

// Un pad por cada tira del Mixer, arriba de ella (planta, piedras, sustrato,
// Ambient y Biodata; con dos Biodata, uno más). Como el looper de una caja de
// pads:
//
//   vacío      se toca y graba lo que suena en ese canal; se toca de nuevo y
//              frena al terminar el compás
//   grabado    suena en loop, en lugar del canal en vivo; se toca para
//              apagarlo (vuelve el vivo) o prenderlo
//
// El loop pasa por el canal del mixer (volumen, paneo, envíos, solo y mute) y
// queda guardado en el teléfono.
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
// name(pad) · shown(pad) si su tira está en el Mixer ·
// start(pad) prende el play y ese canal · changed() · save() · undo() · notify()

import { PAD_KEYS, MAX_BARS, PAD_STEPS, barsFor, stepIn, barIn, loopPosition } from "../../utils/pads.js";
import { createTake } from "../../audio/take.js";
import { saveRecording, recordingBlob, deleteRecording } from "../../store/secuenciador.js";

// Qué dice un pad sin nada para grabar, y por qué
const MISSING = {
  ambient: { state: "vacío", help: "Grabá algo en el bloque Ambient (Capas) para usar su pad." },
  biodata: { state: "sin cable", help: "Conectá el Biodata en Capas para grabarlo." },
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

  // take: el loop · on: prendido · rec: grabando · source: lo que suena
  const pads = PAD_KEYS.map((key) => ({ key, take: null, on: false, rec: null, source: null, gain: null, send: null, muted: [] }));

  let erasing = false;
  let disposed = false;

  const el = document.createElement("section");
  el.className = "secuenciador__card pads";
  el.setAttribute("aria-label", "Pads");
  el.innerHTML = `
    <h2 class="secuenciador__card-title">Pads</h2>
    <div class="pads__grid">
      ${PAD_KEYS.map((key) => `
        <button class="pads__pad" type="button" data-pad="${key}">
          <span class="pads__name"></span>
          <span class="pads__mark" aria-hidden="true"></span>
          <span class="pads__state"></span>
          <span class="pads__steps" aria-hidden="true">${"<i></i>".repeat(PAD_STEPS)}</span>
        </button>`).join("")}
    </div>
    <button class="pads__tool" type="button" data-erase aria-pressed="false">Borrar pad</button>
    <p class="pads__hint" role="status"></p>`;
  const buttons = [...el.querySelectorAll("[data-pad]")];
  const eraseBtn = el.querySelector("[data-erase]");
  const hintEl = el.querySelector(".pads__hint");

  /* ---------------------------------------- */
  /* Sonar */
  /* ---------------------------------------- */

  // El volumen del loop sigue al fader: al grabar ya venía con el de entonces
  function loopGain({ take }) {
    const { channel } = host.channel(take.key);
    return channel.muted ? 0 : channel.level / take.level;
  }

  function play(pad, time = Tone.now()) {
    silence(pad);
    const { take } = pad;
    const bus = buses.channel(take.key);
    pad.gain = new Tone.Gain(loopGain(pad)).connect(bus.loopInput);
    pad.send = new Tone.Gain(take.reverb).connect(bus.loopReverb);
    pad.gain.connect(pad.send);
    pad.source = new Tone.ToneBufferSource({ url: take.buffer, loop: true, playbackRate: host.tempo() / take.tempo }).connect(pad.gain);
    const offset = loopPosition(ticksAt(time), take.anchor, take.bars * bar) * take.buffer.duration;
    pad.source.start(time, offset);
    muteLive(pad, time);
  }

  // El loop reemplaza al vivo (con dos Biodata, a las dos voces)
  function muteLive(pad, time) {
    host.keys(pad.key).concat(pad.take.key).forEach((key) => {
      if (pad.muted.includes(key)) return;
      pad.muted.push(key);
      buses.setLive(key, false, time);
    });
  }

  function silence(pad) {
    if (!pad.source) return;
    const nodes = [pad.source, pad.gain, pad.send];
    pad.source.stop(Tone.now());
    pad.source = null;
    setTimeout(() => nodes.forEach((node) => node.dispose()), 300);
    // Vuelve el vivo, salvo que otro pad lo tenga reemplazado
    pad.muted.filter((key) => !pads.some((other) => other !== pad && other.muted.includes(key)))
      .forEach((key) => buses.setLive(key, true));
    pad.muted = [];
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
      // Desde parado, graba desde el arranque; sonando, desde el paso que viene
      const wasPlaying = host.isPlaying();
      const from = transport.ticks;
      await host.wake();
      rec.take = await createTake(Tone, keys.map((key) => buses.channel(key).tap));
      if (pad.rec !== rec || disposed) { rec.take.cancel(); return; }
      host.start(pad.key);
      const step = bar / PAD_STEPS;
      rec.startTicks = wasPlaying ? Math.ceil((ticksAt(Tone.now()) + 1) / step) * step : from;
      const at = wasPlaying ? timeAt(rec.startTicks) : Tone.now();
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
      host.notify("No se escuchó nada: el pad quedó vacío.");
      paint();
      return;
    }
    const loopTicks = rec.bars * bar;
    put(pad, {
      buffer: toBuffer(data, sampleRate),
      bars: rec.bars,
      tempo: rec.tempo,
      anchor: rec.startTicks % loopTicks,
      level: rec.level,
      reverb: rec.reverb,
      key: rec.key,
      sampleRate,
    });
    pad.on = true;
    if (host.isPlaying()) play(pad, Math.max(Tone.now(), timeAt(rec.startTicks + loopTicks)));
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

  // El loop entra en el pad y se guarda en el teléfono
  async function put(pad, take) {
    pad.take = take;
    take.id = null;
    try {
      take.id = await saveRecording(new Blob([0, 1].map((c) => take.buffer.getChannelData(c).slice())));
      if (pad.take !== take) await deleteRecording(take.id);   // lo borraron mientras se guardaba
      host.save();
    } catch {
      host.notify("El pad suena, pero no se pudo guardar en este teléfono.");
    }
  }

  async function restore() {
    await Promise.all(pads.map(async (pad) => {
      const stored = saved[pad.key];
      if (!stored) return;
      try {
        const blob = await recordingBlob(stored.id);
        if (!blob) return;
        const samples = new Float32Array(await blob.arrayBuffer());
        const half = samples.length / 2;
        if (disposed || pad.take || pad.rec) return;
        pad.take = { ...stored, buffer: toBuffer([samples.subarray(0, half), samples.subarray(half)], stored.sampleRate) };
      } catch { /* no se pudo leer: el pad queda vacío */ }
    }));
    if (!disposed) paint();
  }

  function erase(pad) {
    const { take, on } = pad;
    silence(pad);
    pad.take = null;
    pad.on = false;
    if (take.id) deleteRecording(take.id).catch(() => {});
    host.save();
    host.undo(`Pad ${host.name(pad.key)} borrado.`, () => {
      cancel(pad);
      silence(pad);
      put(pad, take);
      pad.on = on;
      if (on && host.isPlaying()) play(pad);
      paint();
    });
  }

  /* ---------------------------------------- */
  /* Pantalla */
  /* ---------------------------------------- */

  async function press(pad) {
    if (erasing) {
      erasing = false;
      if (pad.rec) cancel(pad);
      else if (pad.take) erase(pad);
    } else if (pad.rec) {
      stopRecording(pad);
    } else if (!pad.take) {
      await record(pad);
      return;
    } else if (pad.on && host.isPlaying()) {
      pad.on = false;
      silence(pad);
    } else {
      pad.on = true;
      if (host.isPlaying()) play(pad);
      else {
        await host.wake();
        host.start(pad.key);   // al arrancar, sync() lo hace sonar
      }
    }
    paint();
  }

  function message() {
    if (host.isBusy()) return "Suena la pieza: los pads vuelven cuando termina.";
    if (erasing) return "Tocá el pad que querés borrar.";
    if (pads.some((pad) => pad.rec?.stopping)) return "Termina al cerrar el compás.";
    if (pads.some((pad) => pad.rec)) return "Grabando. Tocá el pad de nuevo para frenar.";
    if (pads.some((pad) => pad.source)) return "El pad que suena reemplaza al canal en vivo. Tocalo para volver.";
    if (pads.some((pad) => pad.take)) return "Tocá un pad grabado para escucharlo en loop.";
    return "Tocá un pad para grabar lo que suena en ese canal.";
  }

  function paint() {
    const busy = host.isBusy();
    pads.forEach((pad, i) => {
      const btn = buttons[i];
      const { rec, take } = pad;
      const sounding = Boolean(pad.source);
      const missing = !take && !rec && !host.keys(pad.key).length;
      const name = host.name(pad.key);
      const state = rec ? (rec.stopping ? "cerrando" : rec.started ? "" : "…") : take ? `${take.bars} comp.` : missing ? MISSING[pad.key].state : "grabar";
      btn.hidden = !host.shown(pad.key) && !sounding;
      btn.querySelector(".pads__name").textContent = name;
      btn.classList.toggle("is-empty", !take && !rec);
      btn.classList.toggle("is-recording", Boolean(rec));
      btn.classList.toggle("is-sounding", sounding);
      btn.classList.toggle("is-missing", missing);
      btn.disabled = busy;
      if (!rec?.started || rec.stopping) btn.querySelector(".pads__state").textContent = state;
      btn.setAttribute("aria-label", erasing && take ? `Borrar el pad ${name}`
        : rec ? `Frenar la grabación de ${name}`
        : take ? `${name}: loop de ${take.bars} ${take.bars === 1 ? "compás" : "compases"}, ${sounding ? "sonando" : "apagado"}`
        : missing ? `${name}: ${MISSING[pad.key].state}`
        : `Grabar ${name}`);
    });
    eraseBtn.setAttribute("aria-pressed", String(erasing));
    eraseBtn.disabled = busy || !pads.some((pad) => pad.take);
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
      const { rec, take } = pad;
      const cells = buttons[i].querySelectorAll(".pads__steps i");
      let step = -1;
      let filled = false;   // grabando se van llenando; sonando, se mueve uno
      if (rec?.started) {
        moving = true;
        const elapsed = now - rec.startTicks;
        if (elapsed >= 0) {
          step = stepIn(elapsed, bar);
          filled = true;
          if (!rec.stopping) buttons[i].querySelector(".pads__state").textContent = `comp. ${Math.min(MAX_BARS, barIn(elapsed, bar))}`;
        }
      } else if (pad.source) {
        moving = true;
        pad.gain.gain.value = loopGain(pad);
        step = stepIn(loopPosition(now, take.anchor, take.bars * bar) * take.bars * bar, bar);
      }
      cells.forEach((cell, c) => cell.classList.toggle("is-on", filled ? c <= step : c === step));
    });
    if (moving) frame = requestAnimationFrame(loop);
  }

  buttons.forEach((btn, i) => btn.addEventListener("click", () => press(pads[i])));
  eraseBtn.addEventListener("click", () => {
    erasing = !erasing;
    paint();
  });

  function sync() {
    pads.forEach((pad) => {
      // Al pausar en medio de una grabación, esa toma se descarta
      if (pad.rec?.started && !host.isPlaying()) cancel(pad);
      else if (pad.rec?.started && host.tempo() !== pad.rec.tempo) {
        cancel(pad);
        host.notify("Cambió el tempo: la grabación se descartó.");
      }
      if (!pad.on || !host.isPlaying()) silence(pad);
      else if (!pad.source) play(pad);
      else {
        pad.source.playbackRate.value = host.tempo() / pad.take.tempo;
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
    // El canal en el que está sonando el loop de un pad, o null
    soundingKey(key) {
      const pad = pads.find((p) => p.key === key);
      return pad?.source ? pad.take.key : null;
    },
    stop() {
      pads.forEach((pad) => {
        cancel(pad);
        pad.on = false;
        silence(pad);
      });
      paint();
    },
    getState: () => Object.fromEntries(pads.filter(({ take }) => take?.id).map(({ key, take }) => {
      const { buffer, ...data } = take;
      return [key, data];
    })),
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      pads.forEach((pad) => {
        pad.rec?.take?.cancel();
        silence(pad);
      });
    },
  };
}
