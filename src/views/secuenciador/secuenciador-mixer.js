/* ============================================
   Views — Secuenciador · Mixer
   ============================================ */

// Los cuatro canales juntos (planta, piedras, sustrato y Ambient), cada uno
// con su fader, el nivel que suena y mute. Es el mismo volumen que la perilla
// de cada bloque: acá se mueve más fino, de a 0,1.
//
//   const mixer = createMixer(canales, { isPlaying })
//   contenedor.append(mixer.el)
//   mixer.paint()            cambió un volumen, un mute o el play
//   mixer.setVisible(true)   los niveles se mueven solo mientras se ve
//
// Un canal: { name, level, muted, empty, setLevel(n), setMuted(sí/no), meter() → dB }

import { LEVEL_MAX } from "../../utils/sequencer.js";
import { MUTE_SVG, createIconButton } from "./secuenciador-controles.js";

const KEY_STEPS = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 };
const METER_FLOOR = 48;   // dB por debajo del máximo: el nivel vacío
const text = (level) => level.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export function createMixer(channels, { isPlaying }) {
  const el = document.createElement("div");
  el.className = "mixer";
  let visible = false;

  const strips = channels.map((channel) => {
    const strip = document.createElement("div");
    strip.className = "mixer__channel";
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", channel.name);
    strip.innerHTML = `
      <span class="mixer__name">${channel.name.toLowerCase()}</span>
      <div class="mixer__fader" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Volumen — ${channel.name}" aria-valuemin="0" aria-valuemax="${LEVEL_MAX}">
        <span class="mixer__meter" aria-hidden="true"><span></span></span>
        <span class="mixer__track" aria-hidden="true"></span>
        <span class="mixer__thumb" aria-hidden="true"></span>
      </div>
      <span class="mixer__value"></span>`;
    const fader = strip.querySelector(".mixer__fader");
    const thumb = strip.querySelector(".mixer__thumb");
    const mute = createIconButton(MUTE_SVG, `Silenciar — ${channel.name}`);
    mute.classList.add("secuenciador__mute");
    mute.addEventListener("click", () => channel.setMuted(!channel.muted));
    strip.append(mute);
    el.append(strip);

    // Se arrastra desde donde se toca, sin saltar: el botón del fader queda
    // siempre debajo del dedo
    let drag = null;
    fader.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      fader.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, level: channel.level, travel: fader.clientHeight - thumb.offsetHeight };
    });
    fader.addEventListener("pointermove", (e) => {
      if (drag) channel.setLevel(drag.level + ((drag.y - e.clientY) / drag.travel) * LEVEL_MAX);
    });
    ["pointerup", "pointercancel"].forEach((type) => fader.addEventListener(type, () => { drag = null; }));
    fader.addEventListener("keydown", (e) => {
      const step = KEY_STEPS[e.key];
      if (!step && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      channel.setLevel(e.key === "Home" ? 0 : e.key === "End" ? LEVEL_MAX : channel.level + step);
    });

    return {
      paint() {
        strip.classList.toggle("is-muted", channel.muted);
        strip.classList.toggle("is-empty", channel.empty);
        mute.setAttribute("aria-pressed", String(channel.muted));
        fader.style.setProperty("--level", channel.level / LEVEL_MAX);
        fader.setAttribute("aria-valuenow", String(channel.level));
        fader.setAttribute("aria-valuetext", text(channel.level));
        strip.querySelector(".mixer__value").textContent = channel.empty ? "Sin grabar" : text(channel.level);
      },
      paintMeter(on) {
        const db = on ? channel.meter() : -Infinity;
        fader.style.setProperty("--meter", Math.min(1, Math.max(0, (db + METER_FLOOR) / METER_FLOOR)));
      },
    };
  });

  // Los niveles se mueven mientras se ve el mixer y algo suena
  let looping = false;
  function loop() {
    looping = visible && isPlaying() && el.isConnected;
    strips.forEach((strip) => strip.paintMeter(looping));
    if (looping) requestAnimationFrame(loop);
  }

  function paint() {
    strips.forEach((strip) => strip.paint());
    if (!looping) loop();
  }
  paint();
  return {
    el,
    paint,
    setVisible(next) { visible = next; paint(); },
  };
}
