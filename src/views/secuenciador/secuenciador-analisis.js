/* ============================================
   Views — Secuenciador · Análisis
   ============================================ */

// Lo que está sonando, en vivo (como el ejemplo "Analysis" de Tone.js): la
// onda o el espectro; al tocar la pantalla cambia de una a otro.
//
//   const scope = createScope(Tone, "de qué es")
//   nodo.connect(scope.input); contenedor.append(scope.el)
//   scope.wake()      empieza a dibujar; para solo cuando deja de verse

const POINTS = 128;               // muestras de la onda
const BARS = 48;                  // puntos del espectro
const BINS = 2048;                // de dónde salen (hasta 22 kHz)
const RANGE = [50, 8000];         // Hz que se ven, en escala de octavas
const FLOOR = -100;               // dB: la línea de abajo
const CEIL = -20;
const GAIN = 2.5;                 // la onda suele ir bajita: se agranda

export function createScope(Tone, label) {
  const input = new Tone.Gain();
  let analyser = null;            // se arma al dibujar por primera vez
  let mode = "waveform";          // waveform · fft
  let frame = 0;

  const el = document.createElement("button");
  el.type = "button";
  el.className = "secuenciador__lfo-screen secuenciador__scope";
  el.innerHTML = `
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30H200"></path></svg>
    <span class="secuenciador__wave-name"></span>`;
  const path = el.querySelector("path");
  const name = el.querySelector("span");

  function paintName() {
    name.textContent = mode === "waveform" ? "Onda en vivo" : "Espectro en vivo";
    el.setAttribute("aria-label", `${name.textContent}: ${label}. Tocá para ver ${mode === "waveform" ? "el espectro" : "la onda"}`);
  }

  function setUp() {
    analyser?.dispose();
    analyser = new Tone.Analyser(mode, mode === "waveform" ? POINTS * 4 : BINS);
    input.connect(analyser);
  }

  // Cada punto, de 0 (abajo) a 60 (arriba del todo, en la pantalla al revés)
  function points() {
    const values = analyser.getValue();
    if (mode === "waveform") {
      return Array.from({ length: POINTS }, (_, i) => 30 - Math.max(-1, Math.min(1, values[i * 4] * GAIN)) * 28);
    }
    const hzPerBin = Tone.getContext().sampleRate / 2 / values.length;
    return Array.from({ length: BARS }, (_, i) => {
      const hz = RANGE[0] * (RANGE[1] / RANGE[0]) ** (i / (BARS - 1));
      const db = values[Math.min(values.length - 1, Math.round(hz / hzPerBin))];
      return 58 - Math.max(0, Math.min(1, (db - FLOOR) / (CEIL - FLOOR))) * 56;
    });
  }

  function draw() {
    frame = 0;
    if (!el.isConnected || el.offsetParent === null) return;   // no se ve: se frena
    const ys = points();
    path.setAttribute("d", `M${ys.map((y, i) => `${((i / (ys.length - 1)) * 200).toFixed(1)} ${y.toFixed(1)}`).join("L")}`);
    frame = requestAnimationFrame(draw);
  }

  function wake() {
    if (frame || !el.isConnected || el.offsetParent === null) return;
    if (!analyser) setUp();
    draw();
  }

  el.addEventListener("click", () => {
    mode = mode === "waveform" ? "fft" : "waveform";
    paintName();
    setUp();
    wake();
  });
  paintName();

  return {
    el,
    input,
    wake,
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      analyser?.dispose();
      analyser = null;
      input.dispose();
    },
  };
}
