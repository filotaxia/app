/* ============================================
   Audio — Buses del mixer
   ============================================ */

// El recorrido de cada canal después de su volumen, como en Ableton:
//
//   canal → solo → paneo → master
//                    ├→ envío A, B, C, D → efecto → volumen → paneo → master
//                    └→ medidor
//
// Los envíos salen después del fader, así que bajan con el canal. Todo se arma
// recién cuando se usa.
//
//   const buses = createBuses(Tone, { master, reverb, mix, tempo })
//   const { input, reverb } = buses.channel("planta")   // ahí se conecta el canal
//   buses.setLive("planta", false, hora)                // calla el vivo (suena un pad)
//   const { tap, loopInput, loopReverb } = buses.channel("planta")   // de dónde graba
//                                                       // un pad y por dónde suena
//   buses.apply()                                       // cambió algo de `mix`
//   buses.read("channel", "planta")                     // [izquierda, derecha]: { peak, rms } en dB
//
// mix: lo de utils/mixer.js (cleanMix). master y reverb: () => nodo

import { levelDb, measure, newChannel, DELAY_BEATS, SENDS_MAX } from "../utils/mixer.js";

const METER_SIZE = 1024;
const RATES = [0.2, 0.5, 1, 2, 4, 8];                  // Hz: chorus, phaser y auto filtro
const REVERB_SECONDS = [0.6, 1.2, 2.5, 4, 7, 10];
const PRE_DELAYS = [0.001, 0.01, 0.02, 0.05, 0.1, 0.2];
const FEEDBACKS = [0, 0.15, 0.3, 0.45, 0.6, 0.75];
const DELAY_MAX = 2;                                   // segundos: una blanca a 60 bpm
const RAMP = 0.05;

// Por tipo: cómo se crea y cómo se le pasan sus perillas
const EFFECT_NODES = {
  reverb: {
    make: (Tone, [size, pre]) => new Tone.Reverb({ decay: REVERB_SECONDS[size], preDelay: PRE_DELAYS[pre], wet: 1 }),
    set(node, [size, pre]) {
      // Cambiar el tamaño arma otra vez el reverb: solo si hace falta
      if (node.decay !== REVERB_SECONDS[size]) node.decay = REVERB_SECONDS[size];
      if (node.preDelay !== PRE_DELAYS[pre]) node.preDelay = PRE_DELAYS[pre];
    },
  },
  delay: {
    make: (Tone) => new Tone.PingPongDelay({ maxDelay: DELAY_MAX, wet: 1 }),
    set(node, [time, repeat], tempo) {
      node.delayTime.rampTo(Math.min(DELAY_MAX, DELAY_BEATS[time] * (60 / tempo)), RAMP);
      node.feedback.rampTo(FEEDBACKS[repeat], RAMP);
    },
  },
  chorus: {
    make: (Tone) => new Tone.Chorus({ delayTime: 3.5, wet: 1 }).start(),
    set(node, [rate, depth]) {
      node.frequency.value = RATES[rate];
      node.depth = depth / 5;
    },
  },
  phaser: {
    make: (Tone) => new Tone.Phaser({ baseFrequency: 350, wet: 1 }),
    set(node, [rate, range]) {
      node.frequency.value = RATES[rate];
      node.octaves = range + 1;
    },
  },
  filter: {
    make: (Tone) => new Tone.AutoFilter({ baseFrequency: 200, depth: 1, wet: 1 }).start(),
    set(node, [rate, range]) {
      node.frequency.value = RATES[rate];
      node.octaves = range + 1;
    },
  },
  distortion: {
    make: (Tone) => new Tone.Distortion({ oversample: "2x", wet: 1 }),
    set(node, [drive]) { node.distortion = drive / 5; },
  },
};

export function createBuses(Tone, { master, reverb, mix, tempo }) {
  const channels = new Map();
  const solo = new Set();
  let returns = null;            // los 4 buses de envío
  let masterMeter = null;

  // Medidor de izquierda y derecha
  function createMeter(source) {
    const split = new Tone.Split(2);
    const waves = [new Tone.Waveform(METER_SIZE), new Tone.Waveform(METER_SIZE)];
    source.connect(split);
    waves.forEach((wave, i) => split.connect(wave, i, 0));
    return {
      read: () => waves.map((wave) => measure(wave.getValue())),
      dispose: () => [split, ...waves].forEach((node) => node.dispose()),
    };
  }

  // channelCount 2: si no, Tone lo pasa a mono
  const createPanner = () => new Tone.Panner({ pan: 0, channelCount: 2 });

  function ensureReturns() {
    returns ??= Array.from({ length: SENDS_MAX }, () => {
      const input = new Tone.Gain(1);
      const volume = new Tone.Volume(-Infinity);
      const panner = createPanner();
      volume.chain(panner, master());
      return { input, volume, panner, meter: createMeter(panner), effect: null, type: null };
    });
    return returns;
  }

  function applyReturns() {
    ensureReturns().forEach((bus, i) => {
      const settings = mix.returns[i];
      // El efecto se arma recién cuando algún canal le manda algo: en un
      // teléfono cada efecto de más pesa
      const used = Object.values(mix.channels).some(({ sends }) => sends[i] > 0);
      const type = settings && (used || bus.type === settings.type) ? settings.type : null;
      if (bus.type !== type) {
        bus.input.disconnect();
        bus.effect?.dispose();
        bus.effect = null;
        bus.type = type;
        if (type) {
          bus.effect = EFFECT_NODES[settings.type].make(Tone, settings.params);
          bus.input.connect(bus.effect);
          bus.effect.connect(bus.volume);
        }
      }
      if (!settings) return;
      if (bus.effect) EFFECT_NODES[settings.type].set(bus.effect, settings.params, tempo());
      bus.volume.volume.rampTo(settings.muted ? -Infinity : levelDb(settings.level), RAMP);
      bus.panner.pan.rampTo(settings.pan ?? 0, RAMP);
    });
  }

  function applyChannel(key, bus) {
    const { pan, sends } = mix.channels[key] ?? newChannel();
    const heard = !solo.size || solo.has(key) ? 1 : 0;
    bus.gain.gain.rampTo(heard, RAMP);
    bus.gate.gain.rampTo(heard, RAMP);
    bus.panner.pan.rampTo(pan, RAMP);
    bus.sends.forEach((send, i) => send.gain.rampTo(mix.returns[i] ? sends[i] : 0, RAMP));
  }

  function channel(key) {
    let bus = channels.get(key);
    if (bus) return bus;
    const input = new Tone.Gain(1);
    const panner = createPanner();
    // El reverb de la perilla de la capa también se calla con el solo
    const gate = new Tone.Gain(1).connect(reverb());
    input.chain(panner, master());
    // Lo que llega en vivo (el dry y su reverb) pasa por una llave
    const source = new Tone.Gain(1);
    const live = new Tone.Gain(1).connect(input);
    const sourceReverb = new Tone.Gain(1);
    const liveReverb = new Tone.Gain(1).connect(gate);
    source.connect(live);
    sourceReverb.connect(liveReverb);
    const sends = ensureReturns().map((target) => {
      const send = new Tone.Gain(0);
      panner.connect(send);
      send.connect(target.input);
      return send;
    });
    bus = {
      input: source, reverb: sourceReverb, tap: source, loopInput: input, loopReverb: gate,
      live, liveReverb, gain: input, gate, panner, sends, meter: createMeter(panner),
    };
    channels.set(key, bus);
    applyReturns();
    applyChannel(key, bus);
    return bus;
  }

  return {
    channel,
    apply() {
      if (returns) applyReturns();
      channels.forEach((bus, key) => applyChannel(key, bus));
    },
    setLive(key, on, time) {
      const bus = channel(key);
      [bus.live, bus.liveReverb].forEach((node) => node.gain.setValueAtTime(on ? 1 : 0, time ?? Tone.now()));
    },
    isSolo: (key) => solo.has(key),
    toggleSolo(key) {
      if (!solo.delete(key)) solo.add(key);
      channels.forEach((bus, other) => applyChannel(other, bus));
    },
    // kind: "channel" (id = su nombre), "return" (id = posición) o "master".
    // null si todavía no sonó
    read(kind, id) {
      if (kind === "channel") return channels.get(id)?.meter.read() ?? null;
      if (kind === "return") return returns?.[id].meter.read() ?? null;
      return masterMeter?.read() ?? null;
    },
    meterMaster(node) { masterMeter ??= createMeter(node); },
    dispose() {
      channels.forEach((bus) => {
        bus.meter.dispose();
        [bus.input, bus.reverb, bus.live, bus.liveReverb, bus.gain, bus.gate, bus.panner, ...bus.sends].forEach((node) => node.dispose());
      });
      channels.clear();
      returns?.forEach((bus) => {
        bus.meter.dispose();
        [bus.input, bus.effect, bus.volume, bus.panner].forEach((node) => node?.dispose());
      });
      returns = null;
      masterMeter?.dispose();
      masterMeter = null;
    },
  };
}
