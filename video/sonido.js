/* ============================================
   Video — Sonido
   ============================================ */

// La banda sonora, sintetizada con lo mismo que suena el TR01 en la app: su
// nota raíz (audio/score.js), la pentatónica menor y el eco. Cada corte
// dispara una nota; las cuatro ondas suenan con su propia forma. Se rinden
// dos vueltas y se usa la segunda, así el eco del final pasa al principio
// y el loop no se nota.

import { buildScore, seedFrom } from "../src/audio/score.js";
import { random } from "../src/utils/random.js";

const RATE = 48000;
const SCALE = [0, 3, 5, 7, 10];
const LEVEL = { sine: 1, triangle: 0.9, square: 0.28, sawtooth: 0.34 };

export const TIP_STEP = 0.0625;       // cada cuánto se marca una punta en el montaje
export const TIP_STEP_END = 0.125;    // y en el final, más lento

// La altura de la hoja (0 = arriba de la foto) → qué tan aguda es su nota
const tipNote = (y) => Math.round(21 - y * 16);

export async function renderAudio(cuts, duration, scans) {
  const ctx = new OfflineAudioContext(2, RATE * duration * 2, RATE);
  const { root } = buildScore({ seed: seedFrom("01"), duration: 251 });
  const rand = random(seedFrom("01"));
  const step = (n) => root * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12);

  const master = ctx.createGain();
  master.gain.value = 0.8;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 6;
  master.connect(limiter).connect(ctx.destination);

  const send = ctx.createGain();
  send.gain.value = 0.5;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = 0.375;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.5;
  const tone = ctx.createBiquadFilter();
  tone.frequency.value = 2200;
  send.connect(delay);
  delay.connect(tone).connect(feedback).connect(delay);
  tone.connect(master);

  function note(when, freq, { type = "triangle", length = 1.6, gain = 0.2, pan = 0, attack = 0.008 } = {}) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.exponentialRampToValueAtTime(gain * LEVEL[type], when + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + length);
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    osc.connect(amp).connect(side);
    side.connect(master);
    side.connect(send);
    osc.start(when);
    osc.stop(when + length + 0.05);
  }

  // Granitos: ruido muy corto y filtrado, como grava que cae
  const noise = ctx.createBuffer(1, RATE, RATE);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = rand() * 2 - 1;
  function grain(when, freq, gain) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = freq;
    band.Q.value = 9;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    const side = ctx.createStereoPanner();
    side.pan.value = rand() * 1.6 - 0.8;
    source.connect(band).connect(amp).connect(side).connect(master);
    source.start(when, rand() * 0.8, 0.07);
  }

  // Drone: raíz + quinta, dos octavas, para que se oiga en un teléfono
  for (const [k, g] of [[1, 0.10], [2, 0.09], [3, 0.045], [4.01, 0.02]]) {
    const osc = ctx.createOscillator();
    osc.frequency.value = root * k;
    const amp = ctx.createGain();
    amp.gain.value = g;
    osc.connect(amp).connect(master);
    osc.start();
  }

  // Pulso grave que empuja el montaje
  function thump(when, gain) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(130, when);
    osc.frequency.exponentialRampToValueAtTime(root, when + 0.09);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.28);
    osc.connect(amp).connect(master);
    osc.start(when);
    osc.stop(when + 0.3);
  }

  // Ruido que pasa, como agua o viento: de `from` a `to` Hz
  function sweep(when, length, from, to, gain) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 2.5;
    band.frequency.setValueAtTime(from, when);
    band.frequency.exponentialRampToValueAtTime(to, when + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.linearRampToValueAtTime(gain, when + length * 0.5);
    amp.gain.linearRampToValueAtTime(0.0001, when + length);
    source.connect(band).connect(amp);
    amp.connect(master);
    amp.connect(send);
    source.start(when);
    source.stop(when + length);
  }

  const LEAVES = [10, 12, 13, 15, 14, 17];
  for (let turn = 0; turn < 2; turn++) {
    let leaf = 0, stone = 0;
    for (let b = 1; b < cuts.at(-1)[0]; b += 0.5) thump(b + turn * duration, b < 6 ? 0.22 : 0.38);
    cuts.forEach(([start, , sound, tips]) => {
      const t = start + turn * duration;
      if (sound === "grava") {
        note(t, step(5), { type: "sine", length: 1.2, gain: 0.3 });
        for (let i = 0; i < 16; i++) grain(t + rand() ** 1.6 * 0.42, 1800 + rand() * 5000, 1.1 * (0.4 + rand()));
      } else if (sound === "piedra") {
        note(t, step([7, 5, 8][stone % 3]), { type: "sine", length: 1.6, gain: 0.34 });
        note(t, step([12, 10, 13][stone++ % 3]), { length: 0.5, gain: 0.09 });
        grain(t, 500, 2.4);
      } else if (sound === "hoja") {
        const n = LEAVES[leaf++ % LEAVES.length];
        note(t, step(n), { gain: 0.24, pan: leaf % 2 ? -0.3 : 0.3 });
        note(t + 0.25, step(n + 3), { gain: 0.12, length: 1.1, pan: leaf % 2 ? 0.4 : -0.4 });
      } else if (sound === "luna") {
        note(t, step(0), { type: "sine", length: 2.4, gain: 0.36, attack: 0.1 });
        note(t + 0.1, step(12), { length: 1.6, gain: 0.1, attack: 0.25 });
      } else if (sound === "agua") {
        sweep(t, 0.85, 350, 2600, 0.5);
        note(t, step(5), { type: "sine", length: 1.4, gain: 0.3 });
      } else if (sound === "crece") {
        for (let i = 0; i < 10; i++) note(t + 1.2 * (i / 10) ** 0.85, step(5 + i), { type: i % 2 ? "sine" : "triangle", length: 1, gain: 0.12 + i * 0.012, pan: Math.sin(i * 2) * 0.5 });
      } else if (sound === "puntas") {
        note(t, step(LEAVES[leaf++ % LEAVES.length] - 5), { type: "sine", length: 1.2, gain: 0.26 });
        tips.forEach(([x, y], i) => note(t + i * TIP_STEP, step(tipNote(y)), { length: 0.6, gain: 0.17, pan: i / tips.length * 1.4 - 0.7 }));
      } else if (sound === "metal") {
        for (let i = 0; i < 6; i++) for (const k of [1, 2.76]) note(t + i * 0.125, step(15 + ((i * 3) % 7)) * k, { type: "sine", length: 0.7, gain: 0.13 / k, pan: i % 2 ? 0.6 : -0.6 });
      } else if (sound === "filotaxis") {
        [0, 1, 1, 2, 3, 5, 8, 5, 3, 2].forEach((n, i) => note(t + i * 0.125, step(10 + n), { length: 0.8, gain: 0.19, pan: Math.cos(i * 2.4) * 0.7 }));
      } else if (sound === "vinilo") {
        for (const n of [5, 8, 10, 12]) note(t, step(n), { type: "sawtooth", length: 0.9, gain: 0.2, attack: 0.03 });
        for (let i = 0; i < 26; i++) grain(t + rand() * 0.75, 2500 + rand() * 4000, 0.5 * rand());
      } else if (sound === "corona") {
        for (let i = 0; i < 4; i++) for (const n of [5, 10, 13 + (i % 2) * 2, 17]) note(t + i * 0.25, step(n), { length: 0.45, gain: 0.17, pan: (n % 3 - 1) * 0.4 });
      } else if (sound === "rafaga") {
        for (let i = 0; i < 8; i++) { note(t + i * 0.125, step(10 + i), { type: "square", length: 0.2, gain: 0.26 }); grain(t + i * 0.125, 900 + i * 500, 1.8); }
        sweep(t, 1, 500, 6000, 0.3);
      } else if (sound === "senal") {
        for (let i = 0; i < 4; i++) note(t + i * 0.125, step(15 + ((i * 2) % 5)), { type: "square", length: 0.16, gain: 0.2, pan: i % 2 ? 0.5 : -0.5 });
      } else if (sound === "subida") {
        for (let i = 0; i < 16; i++) note(t + i / 16, step(8 + i), { length: 0.7, gain: 0.08 + i * 0.006, pan: Math.sin(i) * 0.7 });
      } else if (sound in LEVEL) {
        note(t, step(10), { type: sound, length: 0.32, gain: 0.34 });
        note(t, step(5), { type: sound, length: 0.32, gain: 0.26 });
      } else if (sound === "partitura") {
        [15, 12, 17, 14, 19].forEach((n, i) => note(t + i * 0.22, step(n), { gain: 0.2, length: 1.4, pan: (i % 3 - 1) * 0.4 }));
      } else if (sound === "final") {
        for (const n of [0, 5, 8, 10, 12, 15]) note(t, step(n), { type: n < 9 ? "sine" : "triangle", length: 4.6, gain: 0.17, attack: 0.02, pan: (n % 3 - 1) * 0.3 });
        // cada barrido trae otro terrario, y cada uno suena distinto
        const TYPES = ["sawtooth", "sine", "triangle"];
        scans.forEach(([at, points], i) => {
          sweep(t + at, 0.8, 4000, 500, 0.12);
          points.forEach(([x, y], k) => note(t + at + 0.1 + k * TIP_STEP_END, step(tipNote(y) - 3), { type: TYPES[i], length: 1.2, gain: 0.24, pan: k / points.length * 1.2 - 0.6 }));
        });
      } else note(t, step(5), { type: "sine", length: 1.6, gain: 0.3 });
    });
  }

  const buffer = await ctx.startRendering();
  // Segunda vuelta → WAV de 16 bits
  const from = RATE * duration, count = RATE * duration;
  const wav = new DataView(new ArrayBuffer(44 + count * 4));
  const text = (at, s) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); wav.setUint32(4, 36 + count * 4, true); text(8, "WAVEfmt ");
  wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
  wav.setUint32(24, RATE, true); wav.setUint32(28, RATE * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true);
  text(36, "data"); wav.setUint32(40, count * 4, true);
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  for (let i = 0; i < count; i++) channels.forEach((data, c) =>
    wav.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, data[from + i])) * 32767, true));
  return wav.buffer;
}
