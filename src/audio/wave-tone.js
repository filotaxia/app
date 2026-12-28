/* ============================================
   Audio — Wave tone
   ============================================ */

// El sonido corto de una planta o de una capa, con el motor del Secuenciador
// (synth.js): su onda, tocando sus notas en loop. Suena hasta que se frena,
// se sale de la app o empieza otro audio (aviso "filotaxia:audio", como el
// reproductor y el Secuenciador).
//
//   const tone = createWaveTone({ onStop })
//   tone.play({ wave: "sine", notes: ["C5", "E5"] })
//   tone.stop()      tone.playing      tone.dispose()

import { loadTone, createSynth, createReverb, REVERB_STEP, OUT_GAIN } from "./synth.js";

const LEVEL = 4 / 5;     // volumen y master como vienen en el Secuenciador (4 de 5)
const REVERB = 2;        // y su reverb
const PER_SECOND = 2.5;  // notas por segundo
const NOTE_S = 0.2;      // cuánto dura cada una
const TAIL_MS = 4000;    // lo que se espera al eco antes de desarmar

export function createWaveTone({ onStop } = {}) {
  let Tone = null;
  let wanted = null;   // lo que tiene que estar sonando
  let voice = null;    // { clock, synth, nodes }
  // Se carga de entrada: así el primer toque ya puede prender el audio
  const ready = loadTone().then((loaded) => (Tone = loaded));
  ready.catch(() => {});

  function silence() {
    if (!voice) return;
    const { clock, synth, nodes } = voice;
    voice = null;
    clock.stop();
    clock.dispose();
    synth.releaseAll();
    setTimeout(() => [synth, ...nodes].forEach((node) => node.dispose()), TAIL_MS);
  }

  function stop() {
    if (!wanted) return;
    wanted = null;
    silence();
    onStop?.();
  }

  function start({ wave, notes }) {
    silence();
    Tone.start();
    const master = new Tone.Volume(Tone.gainToDb(LEVEL)).toDestination();
    const reverb = createReverb(Tone).connect(master);
    const send = new Tone.Gain(REVERB * REVERB_STEP).connect(reverb);
    const out = new Tone.Gain(OUT_GAIN).fan(master, send);
    const volume = new Tone.Volume(Tone.gainToDb(LEVEL)).connect(out);
    const synth = createSynth(Tone, { type: wave }).connect(volume);
    let i = 0;
    const clock = new Tone.Clock((time) => synth.triggerAttackRelease(notes[i++ % notes.length], NOTE_S, time), PER_SECOND);
    clock.start();
    voice = { clock, synth, nodes: [volume, out, send, reverb, master] };
  }

  function play(sound) {
    wanted = sound;
    // iPhone: que suene aunque esté la tecla de silencio (ver audio/player.js)
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    window.dispatchEvent(new CustomEvent("filotaxia:audio", { detail: { from: "onda" } }));
    if (Tone) start(sound);
    else ready.then(() => wanted === sound && start(sound), stop);
  }

  const onOtherAudio = ({ detail }) => detail.from !== "onda" && stop();
  const onHidden = () => document.hidden && stop();
  window.addEventListener("filotaxia:audio", onOtherAudio);
  document.addEventListener("visibilitychange", onHidden);

  return {
    play,
    stop,
    get playing() {
      return !!wanted;
    },
    dispose() {
      wanted = null;
      silence();
      window.removeEventListener("filotaxia:audio", onOtherAudio);
      document.removeEventListener("visibilitychange", onHidden);
    },
  };
}
