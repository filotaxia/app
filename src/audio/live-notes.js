/* ============================================
   Audio — Live notes
   ============================================ */

// Cuándo suena cada nota que llega del Biodata, según los controles de su panel:
//
//   Pulse libre        suena al llegar y dura lo que la mantenga el Biodata
//   Pulse (1/8…)       espera al próximo pulso del tempo
//   Pulse + Steps      las últimas N notas quedan dando vueltas, una por pulso,
//                      en el orden de Direction; cada nota nueva saca la más vieja
//
// Swing atrasa un pulso de cada dos. El reloj anda siempre que está conectado,
// aun con Pulse libre: es el que mueve el LFO.
//
// No sabe de sintetizadores: recibe el reloj y cómo hacer sonar (tests con un
// reloj de mentira en tests/live-notes.test.js).

import { pulseBeats, stepOrder, stepAt } from "../utils/sequencer.js";

const LIBRE_PULSE = "8n";   // el paso del reloj con Pulse libre

// Clock: el de Tone.js (callback, veces por segundo)
// now() → segundos · startAt() → desde cuándo puede arrancar el reloj
// beatsAt(time) → negras hasta ahí · tempo() → bpm
// settings() → { resolution: "" | "8n"…, length: 0 (libre) a 16, direction, swing }
// modulate(time, segundos) → lo que hace el LFO en ese paso
// attack(midi, time, velocity, mod) → cómo apagarla
// hit(midi, segundos, time, velocity, mod)
export function createLiveNotes({ Clock, now, startAt = now, beatsAt, tempo, settings, modulate, attack, hit, random = Math.random }) {
  let clock = null;
  let step = 0;        // el pulso que viene, contado desde el principio (para el swing)
  let position = 0;    // por dónde va la vuelta de Steps
  let waiting = [];    // esperan al próximo pulso
  let memory = [];     // las que dan vueltas (Steps)

  const beats = () => pulseBeats(settings().resolution || LIBRE_PULSE);
  const seconds = () => (beats() * 60) / tempo();

  function tick(time) {
    const { resolution, length, direction, swing } = settings();
    const duration = seconds();
    const mod = modulate(time, duration);
    const at = time + (step++ % 2 === 1 ? (swing / 100) * duration * 0.5 : 0);
    if (!resolution || !length) memory = [];   // sin vuelta, se olvida
    if (!resolution) { waiting = []; return; }

    if (length) {
      if (memory.length > length) memory = memory.slice(-length);
      if (!memory.length) return;
      const order = stepOrder(direction, memory.length);
      const note = memory[stepAt(direction, order, position++ % order.length, random)];
      hit(note.midi, duration, at, note.velocity, mod);
    } else {
      waiting.forEach((note) => hit(note.midi, duration, at, note.velocity, mod));
      waiting = [];
    }
  }

  // El primer pulso cae sobre la grilla del tempo
  function startClock() {
    clock = new Clock(tick, 1 / seconds());
    const time = startAt();
    const current = beatsAt(time);
    step = Math.ceil(current / beats() - 1e-6);
    clock.start(time + Math.max(0, ((step * beats() - current) * 60) / tempo()));
  }
  function stopClock() {
    clock?.stop();
    clock?.dispose();
    clock = null;
  }

  return {
    start() { if (!clock) startClock(); },
    stop() {
      stopClock();
      waiting = [];
      memory = [];
      position = 0;
    },
    // Cambió el pulso o arrancó el secuenciador: se vuelve a alinear
    restart() {
      if (!clock) return;
      stopClock();
      startClock();
    },
    // Cambió el tempo
    retime() { if (clock) clock.frequency.value = 1 / seconds(); },
    // Una nota que llega. Devuelve qué hacer cuando el Biodata la apaga
    note(midi, velocity) {
      const { resolution, length } = settings();
      if (!resolution) {
        const time = now();
        return attack(midi, time, velocity, modulate(time, seconds()));
      }
      if (length) memory = [...memory, { midi, velocity }].slice(-length);
      else waiting.push({ midi, velocity });
      return () => {};
    },
  };
}
