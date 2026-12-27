/* ============================================
   Components — Wave button
   ============================================ */

// El botón cuadrado ▶ / ⏸ que hace sonar la onda de una planta o de una capa
// (audio/wave-tone.js).
//
//   waveButton()                       → el HTML
//   bindWaveButton(root, getSound)     → getSound() da { wave, notes, name } de lo
//                                        que se está viendo. Devuelve:
//     refresh()  cambió lo que se ve: si estaba sonando, pasa a lo nuevo
//     stop()     frena
//     dispose()  al salir de la pantalla

import { createWaveTone } from "../../audio/wave-tone.js";
import { icon } from "../../utils/icons.js";

export function waveButton() {
  return `
    <button class="wave-btn" type="button" data-wave-play aria-pressed="false">
      ${icon("play", "wave-btn__play")}${icon("pause", "wave-btn__pause")}
    </button>
  `;
}

export function bindWaveButton(root, getSound) {
  const button = root.querySelector("[data-wave-play]");
  const tone = createWaveTone({ onStop: paint });

  function paint() {
    button.setAttribute("aria-pressed", String(tone.playing));
    button.setAttribute("aria-label", `${tone.playing ? "Pausar" : "Escuchar"} ${getSound().name}`);
  }

  button.addEventListener("click", () => {
    if (tone.playing) tone.stop();
    else tone.play(getSound());
    paint();
  });
  paint();

  return {
    refresh() {
      if (tone.playing) tone.play(getSound());
      paint();
    },
    stop: tone.stop,
    dispose: tone.dispose,
  };
}
