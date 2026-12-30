/* ============================================
   Views — Secuenciador · Mixer
   ============================================ */

// Como el mixer de Ableton: una tira vertical por canal (las tres capas,
// Ambient y Biodata), todas a la vista sin deslizar; debajo, acostadas, las de
// los envíos (A a D) y el Master. Cada tira: envíos, pico y volumen en dB,
// fader con medidor estéreo, paneo, activador (apaga el canal) y S (solo). El
// volumen es el mismo de la perilla de cada bloque.
//
//   const mixer = createMixer({ strips, mix, buses, isPlaying, onChange })
//   contenedor.append(mixer.el)
//   mixer.paint()            cambió un volumen, un mute, el play o los envíos
//   mixer.setVisible(true)   los medidores se mueven solo mientras se ve
//
// strips(): las tiras de ahora, en orden. Cada una:
//   { kind: "channel" | "return" | "master", id, name, level, muted, empty,
//     emptyText, hidden, setLevel(n), setMuted(sí/no) }
// mix: utils/mixer.js (los paneos y envíos se cambian acá). buses: audio/buses.js

import { LEVEL_MAX } from "../../utils/sequencer.js";
import {
  DB_FLOOR, DB_MARKS, SEND_LETTERS, levelDb, dbPosition, positionLevel, formatDb, channelOf, newChannel, cleanPan,
} from "../../utils/mixer.js";

const DRAG_PIXELS = 120;       // lo que hay que arrastrar para recorrer una perilla entera
const HOLD_TIME = 1500;        // ms que queda la raya del pico
const KEY_DIRECTIONS = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Arrastrar sin saltar (hacia arriba, o a la derecha si across), flechas y
// doble toque para volver al valor de siempre. Los valores van de min a max
function bindDrag(el, { get, set, min, max, reset, step, travel, across = false }) {
  let drag = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, value: get() };
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const moved = across ? e.clientX - drag.x : drag.y - e.clientY;
    set(clamp(drag.value + (moved / travel()) * (max - min), min, max));
  });
  ["pointerup", "pointercancel"].forEach((type) => el.addEventListener(type, () => { drag = null; }));
  el.addEventListener("dblclick", () => set(reset));
  el.addEventListener("keydown", (e) => {
    const direction = KEY_DIRECTIONS[e.key];
    if (!direction && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    set(e.key === "Home" ? max : e.key === "End" ? min : clamp(get() + direction * step, min, max));
  });
}

function createDial(className, ariaLabel, options) {
  const el = document.createElement("div");
  el.className = `mixer__knob ${className}`;
  el.tabIndex = 0;
  el.setAttribute("role", "slider");
  el.setAttribute("aria-orientation", "vertical");
  el.setAttribute("aria-label", ariaLabel);
  el.setAttribute("aria-valuemin", String(options.min * 100));
  el.setAttribute("aria-valuemax", String(options.max * 100));
  el.innerHTML = `<span class="mixer__knob-ring"></span><span class="mixer__knob-pointer"></span>`;
  bindDrag(el, { ...options, travel: () => DRAG_PIXELS, step: (options.max - options.min) / 20 });
  return {
    el,
    paint(text) {
      const value = options.get();
      const at = (value - options.min) / (options.max - options.min);
      const zero = -options.min / (options.max - options.min);   // de dónde arranca el arco
      el.style.setProperty("--at", at);
      el.style.setProperty("--from", Math.min(at, zero));
      el.style.setProperty("--to", Math.max(at, zero));
      el.setAttribute("aria-valuenow", String(Math.round(value * 100)));
      el.setAttribute("aria-valuetext", text(value));
      el.title = `${el.getAttribute("aria-label")}: ${text(value)}`;
    },
  };
}

const panText = (pan) => (Math.abs(pan) < 0.005 ? "centro" : `${Math.round(Math.abs(pan) * 100)} ${pan < 0 ? "izquierda" : "derecha"}`);
const sendText = (amount) => `${Math.round(amount * 100)}%`;

export function createMixer({ strips, mix, buses, isPlaying, onChange }) {
  const el = document.createElement("div");
  el.className = "mixer";
  let visible = false;
  let built = [];
  let signature = "";

  const changed = () => {
    buses.apply();
    paint();
    onChange();
  };

  function createStrip(channel, parent) {
    const { kind, id } = channel;
    const across = kind !== "channel";   // envíos y Master, acostados
    const strip = document.createElement("div");
    strip.className = `mixer__channel mixer__channel--${across ? "row" : "column"} mixer__channel--${kind}`;
    strip.setAttribute("role", "group");
    strip.innerHTML = `
      <span class="mixer__name"></span>
      ${across ? "" : `<div class="mixer__sends"></div>`}
      <button class="mixer__peak" type="button" title="Pico. Tocalo para volver a medir"></button>
      <span class="mixer__value"></span>
      <div class="mixer__fader" tabindex="0" role="slider" aria-orientation="${across ? "horizontal" : "vertical"}" aria-valuemin="${DB_FLOOR}" aria-valuemax="0">
        <span class="mixer__meters" aria-hidden="true">${`<span class="mixer__meter"><span class="mixer__meter-peak"></span><span class="mixer__meter-rms"></span><span class="mixer__meter-hold"></span></span>`.repeat(2)}</span>
        <span class="mixer__thumb" aria-hidden="true"></span>
        ${across ? "" : `<span class="mixer__scale" aria-hidden="true">${DB_MARKS.map((db) => `<span style="bottom:${dbPosition(db) * 100}%">${-db}</span>`).join("")}</span>`}
      </div>
      <div class="mixer__foot"></div>`;
    const $ = (name) => strip.querySelector(`.mixer__${name}`);
    const fader = $("fader");
    const meters = [...strip.querySelectorAll(".mixer__meter")];

    // El fader se mueve en dB: la altura es la misma que la del medidor
    bindDrag(fader, {
      get: () => dbPosition(levelDb(channel.level)),
      set: (position) => channel.setLevel(positionLevel(position)),
      min: 0,
      max: 1,
      reset: 1,
      step: 1 / -DB_FLOOR,   // un dB por flecha
      across,
      travel: () => (across ? fader.clientWidth : fader.clientHeight),
    });

    // Los envíos y el paneo (el Master no tiene)
    const settings = () => (kind === "return" ? mix.returns[id] : mix.channels[id] ?? newChannel());
    const writable = () => (kind === "return" ? mix.returns[id] : channelOf(mix, id));
    const sends = kind === "channel" ? mix.returns.map((_, i) => {
      const box = document.createElement("div");
      box.className = "mixer__send";
      const dial = createDial("mixer__knob--send", "", {
        get: () => settings().sends[i],
        set: (value) => { writable().sends[i] = Math.round(value * 100) / 100; changed(); },
        min: 0,
        max: 1,
        reset: 0,
      });
      box.innerHTML = `<span class="mixer__send-letter" aria-hidden="true">${SEND_LETTERS[i]}</span>`;
      box.prepend(dial.el);
      $("sends").append(box);
      return dial;
    }) : [];

    let pan = null;
    let activator = null;
    let soloBtn = null;
    if (kind !== "master") {
      pan = createDial("mixer__knob--pan", "", {
        get: () => settings().pan ?? 0,
        set: (value) => { writable().pan = cleanPan(Math.abs(value) < 0.05 ? 0 : value); changed(); },
        min: -1,
        max: 1,
        reset: 0,
      });
      activator = document.createElement("button");
      activator.type = "button";
      activator.className = "mixer__activator";
      activator.addEventListener("click", () => { channel.setMuted(!channel.muted); paint(); onChange(); });
      $("foot").append(pan.el, activator);
    }
    if (kind === "channel") {
      soloBtn = document.createElement("button");
      soloBtn.type = "button";
      soloBtn.className = "mixer__solo";
      soloBtn.textContent = "S";
      soloBtn.addEventListener("click", () => { buses.toggleSolo(id); paint(); });
      $("foot").append(soloBtn);
    }

    // El pico más alto desde que se empezó a medir (se borra al tocarlo)
    let loudest = -Infinity;
    const holds = [{ db: -Infinity, until: 0 }, { db: -Infinity, until: 0 }];
    function paintPeak() {
      $("peak").textContent = formatDb(loudest);
      $("peak").classList.toggle("is-clip", loudest > 0);
    }
    $("peak").addEventListener("click", () => { loudest = -Infinity; paintPeak(); });
    paintPeak();

    parent.append(strip);
    return {
      paint(number) {
        strip.hidden = Boolean(channel.hidden);
        if (strip.hidden) return;
        // El nombre puede cambiar (Biodata → Bio 1 al conectar el segundo)
        const { name, level, muted, empty } = channel;
        strip.setAttribute("aria-label", name);
        $("name").textContent = name;
        fader.setAttribute("aria-label", `Volumen — ${name}`);
        strip.classList.toggle("is-muted", muted);
        strip.classList.toggle("is-empty", Boolean(empty));
        const db = levelDb(level);
        fader.style.setProperty("--level", dbPosition(db));
        fader.setAttribute("aria-valuenow", String(Math.max(DB_FLOOR, Math.round(db))));
        fader.setAttribute("aria-valuetext", `${formatDb(db)} dB`);
        $("value").textContent = empty ? channel.emptyText ?? "vacío" : formatDb(db);
        sends.forEach((dial, i) => {
          dial.el.setAttribute("aria-label", `Envío ${SEND_LETTERS[i]} — ${name}`);
          dial.paint(sendText);
        });
        if (pan) {
          pan.el.setAttribute("aria-label", `Paneo — ${name}`);
          pan.paint(panText);
          activator.textContent = kind === "return" ? SEND_LETTERS[id] : String(number);
          activator.setAttribute("aria-pressed", String(!muted));
          activator.setAttribute("aria-label", `Activar — ${name}`);
          activator.title = muted ? `Prender ${name}` : `Apagar ${name}`;
        }
        if (soloBtn) {
          soloBtn.setAttribute("aria-pressed", String(buses.isSolo(id)));
          soloBtn.setAttribute("aria-label", `Solo — ${name}`);
          soloBtn.title = `Solo ${name}`;
        }
      },
      paintMeter(on, now) {
        if (strip.hidden) return;
        const sides = (on && buses.read(kind, id)) || [{ peak: -Infinity, rms: -Infinity }, { peak: -Infinity, rms: -Infinity }];
        sides.forEach(({ peak, rms }, i) => {
          const hold = holds[i];
          if (!on || peak >= hold.db || now > hold.until) { hold.db = peak; hold.until = now + HOLD_TIME; }
          meters[i].style.setProperty("--peak", dbPosition(peak));
          meters[i].style.setProperty("--rms", dbPosition(rms));
          meters[i].style.setProperty("--hold", dbPosition(hold.db));
          meters[i].classList.toggle("is-silent", hold.db <= DB_FLOOR);
        });
        const top = Math.max(sides[0].peak, sides[1].peak);
        if (top > loudest && top > DB_FLOOR) { loudest = top; paintPeak(); }
      },
    };
  }

  // Los medidores se mueven mientras se ve el mixer y algo suena
  let looping = false;
  function loop() {
    looping = visible && isPlaying() && el.isConnected;
    const now = performance.now();
    built.forEach((strip) => strip.paintMeter(looping, now));
    if (looping) requestAnimationFrame(loop);
  }

  function paint() {
    const channels = strips();
    // Con otros envíos, las tiras se arman de nuevo
    const next = JSON.stringify([channels.map(({ kind, id }) => [kind, id]), mix.returns.map(({ type }) => type)]);
    if (next !== signature) {
      signature = next;
      el.replaceChildren();
      el.style.setProperty("--send-rows", Math.ceil(mix.returns.length / 2));
      const columns = document.createElement("div");
      columns.className = "mixer__columns";
      const rows = document.createElement("div");
      rows.className = "mixer__rows";
      el.append(columns, rows);
      built = channels.map((channel) => createStrip(channel, channel.kind === "channel" ? columns : rows));
    }
    let number = 0;
    built.forEach((strip, i) => {
      if (!channels[i].hidden && channels[i].kind === "channel") number += 1;
      strip.paint(number);
    });
    if (!looping) loop();
  }
  return {
    el,
    paint,
    setVisible(value) { visible = value; paint(); },
  };
}
