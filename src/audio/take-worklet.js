/* ============================================
   Audio — Grabador de loops (AudioWorklet)
   ============================================ */

// Corre en el hilo de audio: copia lo que le entra entre `start` y `end`
// (segundos del reloj de audio), al sample, y al terminar lo devuelve. Lo usa
// audio/take.js. Mensajes que recibe: { start }, { end } y { cancel }

class Take extends AudioWorkletProcessor {
  constructor() {
    super();
    this.start = Infinity;
    this.end = Infinity;
    this.done = false;
    this.chunks = [[], []];   // izquierda y derecha
    this.port.onmessage = ({ data }) => {
      if (data.start !== undefined) this.start = Math.round(data.start * sampleRate);
      if (data.end !== undefined) this.end = Math.round(data.end * sampleRate);
      if (data.cancel) this.done = true;
    };
  }

  process(inputs) {
    if (this.done) return false;
    const input = inputs[0];
    const size = 128;
    const from = Math.max(0, this.start - currentFrame);
    const to = Math.min(size, this.end - currentFrame);
    if (to > from) {
      this.chunks.forEach((list, c) => {
        const data = input[c] ?? input[0];
        list.push(data ? data.slice(from, to) : new Float32Array(to - from));
      });
    }
    if (currentFrame + size < this.end) return true;
    this.done = true;
    const channels = this.chunks.map((list) => {
      const all = new Float32Array(list.reduce((sum, chunk) => sum + chunk.length, 0));
      let at = 0;
      list.forEach((chunk) => { all.set(chunk, at); at += chunk.length; });
      return all;
    });
    this.port.postMessage(channels, channels.map(({ buffer }) => buffer));
    return false;
  }
}

registerProcessor("filotaxia-take", Take);
