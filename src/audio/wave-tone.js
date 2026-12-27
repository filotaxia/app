/* ============================================
   Audio — Wave tone
   ============================================ */

// El sonido corto de una planta o de una capa: un oscilador de Web Audio con
// su forma de onda. Con una sola nota queda sonando; con varias, las va
// repitiendo. Suena hasta que se frena, se sale de la app o empieza otro
// audio (aviso "filotaxia:audio", como el reproductor y el Secuenciador).
//
//   const tone = createWaveTone({ onStop })
//   tone.play({ wave: "sine", notes: [261.63] })
//   tone.stop()      tone.playing      tone.dispose()

// Volumen por onda: la cuadrada y la diente de sierra se oyen mucho más fuerte
const LEVEL = { sine: 0.3, triangle: 0.3, square: 0.1, sawtooth: 0.12 };
const NOTE_MS = 450;
const FADE = 0.05;   // segundos: entra y sale sin "clic"

export function createWaveTone({ onStop } = {}) {
  let ctx = null;
  let voice = null;   // { osc, gain, timer }

  function silence() {
    if (!voice) return false;
    const { osc, gain, timer } = voice;
    voice = null;
    clearInterval(timer);
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
    osc.stop(ctx.currentTime + FADE);
    return true;
  }

  function stop() {
    if (silence()) onStop?.();
  }

  function play({ wave, notes }) {
    silence();
    // iPhone: que suene aunque esté la tecla de silencio (ver audio/player.js)
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    ctx ??= new AudioContext();
    ctx.resume();
    window.dispatchEvent(new CustomEvent("filotaxia:audio", { detail: { from: "onda" } }));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = notes[0];
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(LEVEL[wave] ?? 0.2, ctx.currentTime + FADE);
    osc.connect(gain).connect(ctx.destination);
    osc.start();

    let i = 0;
    const timer = notes.length > 1
      ? setInterval(() => {
        i = (i + 1) % notes.length;
        osc.frequency.setTargetAtTime(notes[i], ctx.currentTime, 0.02);
      }, NOTE_MS)
      : 0;
    voice = { osc, gain, timer };
  }

  const onOtherAudio = ({ detail }) => detail.from !== "onda" && stop();
  const onHidden = () => document.hidden && stop();
  window.addEventListener("filotaxia:audio", onOtherAudio);
  document.addEventListener("visibilitychange", onHidden);

  return {
    play,
    stop,
    get playing() {
      return !!voice;
    },
    dispose() {
      silence();
      window.removeEventListener("filotaxia:audio", onOtherAudio);
      document.removeEventListener("visibilitychange", onHidden);
      ctx?.close();
      ctx = null;
    },
  };
}
