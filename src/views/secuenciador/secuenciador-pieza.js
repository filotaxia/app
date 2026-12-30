/* ============================================
   Views — Secuenciador · Pieza
   ============================================ */

// La pestaña Pieza: se guardan momentos del Secuenciador como escenas (hasta
// 8) y con ellas se arma la pieza del terrario, de unos minutos. De dos
// formas, que terminan en la misma lista de bloques (escena + duración):
//
//   Ordenando   el + de una escena la suma al final; cada bloque se alarga,
//               se acorta, se mueve o se saca.
//   En vivo     "Grabar en vivo" y se van tocando las escenas; queda anotado
//               cuál y cuánto duró cada una.
//
// Las cuentas están en utils/pieza.js. Acá no hay sonido: lo hace host, que
// es lo que le presta secuenciador.js:
//   tempo()                      bpm
//   capture() → { layers, on }   cómo suenan ahora las capas
//   isOriginal(layers)           son las del arranque, sin tocar
//   start(escena)                la toca desde el principio
//   queue(escena, compás, fn)    entra justo en ese compás; fn, al entrar
//   end(compás, fn)              termina ahí; fn, cuando se apagó
//   nextBar() · position()       el próximo compás libre · por dónde va
//   isPlaying() · setPlaying(sí/no)
//   hold() · release()           aparta lo que hay en Capas · para y lo devuelve
//   load(escena)                 la pone en Capas, sin tocarla
//   undo(texto, fn) · dismissUndo() · notify(texto) · save()
//   recorder                     graba el audio (secuenciador-grabadora.js)

import {
  MAX_SCENES, MAX_SECONDS, barSeconds, barsIn, totalBars, placeAt, fitPiece, takeToPiece, sameLayers, freeId,
} from "../../utils/pieza.js";
import { formatTime } from "../../utils/format.js";
import { PLAY_PAUSE_SVG } from "./secuenciador-controles.js";

const NEW_BARS = 16;    // lo que dura un bloque recién sumado
const BAR_STEP = 4;     // de a cuántos compases cambian − y +
const TARGETS = [60, 120, 180, 300];   // "Ajustar a", en segundos

const icon = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"></path></svg>`;
const UP = icon("M12 19V5M6 11l6-6 6 6");
const DOWN = icon("M12 5v14M6 13l6 6 6-6");
const CROSS = icon("M6 6l12 12M18 6L6 18");

// El dibujo de una escena: sus tres grillas, una debajo de la otra. Las capas
// que no suenan van apagadas
function drawScene({ layers, on }) {
  const cells = layers.map((layer, l) => layer.pattern.map((row, r) => row.map((note, c) => (
    note && c < layer.length ? `<rect x="${c * 4}" y="${l * 13 + r * 2}" width="3" height="2"></rect>` : "")).join("")).join(""));
  return `<svg class="pieza__drawing" viewBox="0 0 63 36" aria-hidden="true">${cells.map((cell, l) =>
    `<g${on[l] ? "" : ' class="is-off"'}><path d="M0 ${l * 13 + 10.75}H63"></path>${cell}</g>`).join("")}</svg>`;
}

const NAMES = ["planta", "piedras", "sustrato", "Ambient"];
const sounding = ({ on }) => NAMES.filter((_, i) => on[i]).join(", ") || "silencio";

export function createPieza(host, saved) {
  let { scenes, piece } = saved;
  let mode = "idle";      // idle · piece (suena la pieza) · armed (espera la primera escena) · live (grabando)
  let current = null;     // el número de la última escena guardada o lanzada
  let waiting = null;     // la que entra en el próximo compás
  let place = null;       // en qué va la pieza: { block, index, start } (start: el compás en que entró)
  let take = [];          // lo grabado en vivo: [{ scene, bar }]
  let visible = false;

  const el = document.createElement("div");
  el.className = "pieza";
  el.innerHTML = `
    <section class="secuenciador__card" aria-label="Escenas">
      <h2 class="secuenciador__card-title">Escenas</h2>
      <p class="pieza__hint" data-hint role="status"></p>
      <div class="pieza__scenes" data-scenes></div>
      <div class="pieza__row" data-edit>
        <button class="btn btn--ghost" type="button" data-update></button>
        <button class="btn btn--ghost" type="button" data-delete></button>
      </div>
      <div data-save></div>
    </section>
    <section class="secuenciador__card pieza__piece" aria-label="Pieza">
      <h2 class="secuenciador__card-title">Tu pieza</h2>
      <div class="pieza__head">
        <button class="secuenciador__icon-btn secuenciador__play" type="button" data-listen>${PLAY_PAUSE_SVG}<span class="secuenciador__play-label"></span></button>
        <button class="pieza__stop" type="button" data-stop>Detener</button>
        <span class="pieza__time" data-time></span>
      </div>
      <div class="pieza__line" data-line></div>
      <ol class="pieza__blocks" data-blocks></ol>
      <div class="pieza__fit" data-fit role="group" aria-label="Ajustar la duración de la pieza">
        <span class="secuenciador__panel-label">ajustar a</span>
        ${TARGETS.map((seconds) => `<button type="button" data-seconds="${seconds}">${formatTime(seconds)}</button>`).join("")}
      </div>
      <button class="btn btn--primary btn--block pieza__live" type="button" data-live></button>
      <div data-export></div>
    </section>`;
  const $ = (name) => el.querySelector(`[data-${name}]`);

  const sceneOf = (id) => scenes.find((scene) => scene.id === id);
  const seconds = (bars) => bars * barSeconds(host.tempo());
  const maxBars = () => Math.floor(MAX_SECONDS / barSeconds(host.tempo()));

  /* ---------------------------------------- */
  /* Escenas */
  /* ---------------------------------------- */

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn btn--ghost btn--block";
  saveBtn.addEventListener("click", saveScene);
  $("save").append(saveBtn);

  // Bajar la pieza: la toca entera desde el principio y la va grabando
  const exportView = host.recorder.view({
    name: "pieza",
    label: "Bajar la pieza en audio",
    async onStart() {
      stop();
      if (!(await host.recorder.start("pieza"))) return;
      await playFrom(0);
    },
    onStop: () => stop(),
  });
  $("export").append(exportView);

  function saveScene() {
    const id = freeId(scenes);
    if (!id) return;
    scenes = [...scenes, { id, ...host.capture() }].sort((a, b) => a.id - b.id);
    if (mode === "idle") current = id;
    host.notify(`Escena ${id} guardada.`);
    paint();
  }

  // Cambia escenas o pieza con "Deshacer"
  function change(message, apply) {
    const before = { scenes, piece, current };
    apply();
    paint();
    host.undo(message, () => {
      ({ scenes, piece, current } = before);
      paint();
    });
  }

  function updateScene() {
    const id = current;
    change(`Escena ${id} actualizada.`, () => { scenes = scenes.map((scene) => (scene.id === id ? { id, ...host.capture() } : scene)); });
  }

  function deleteScene() {
    const id = current;
    change(`Escena ${id} borrada.`, () => {
      scenes = scenes.filter((scene) => scene.id !== id);
      piece = piece.filter((block) => block.scene !== id);
      current = null;
    });
  }

  // Tocar una escena la lanza: ya mismo, o en el próximo compás si algo suena
  async function launch(id) {
    if (mode === "piece") stop();
    const scene = sceneOf(id);
    if (mode === "armed") {
      mode = "live";
      take = [{ scene: id, bar: 0 }];
      current = id;
      await host.start(scene);
      paint();
      return;
    }
    host.dismissUndo();   // lo de deshacer era de lo que había antes
    const before = mode === "idle" ? host.capture() : null;
    if (mode === "live" && !host.isPlaying()) host.setPlaying(true);   // estaba en pausa: sigue
    if (host.isPlaying()) {
      waiting = id;
      host.queue(scene, host.nextBar(), (bar) => {
        waiting = null;
        current = id;
        if (mode === "live") take.push({ scene: id, bar });
      });
    } else {
      current = id;
      await host.start(scene);
    }
    paint();
    // Lo que había en Capas y no estaba en ninguna escena, no se pierde
    if (before && !host.isOriginal(before.layers) && !scenes.some(({ layers }) => sameLayers(layers, before.layers))) {
      host.undo(`Escena ${id}. Lo anterior no estaba guardado.`, () => {
        waiting = null;
        current = null;
        if (host.isPlaying()) host.queue(before, host.nextBar());
        else host.load(before);
        paint();
      });
    }
  }

  /* ---------------------------------------- */
  /* Escuchar la pieza */
  /* ---------------------------------------- */

  async function playFrom(index) {
    if (!piece[index]) return;
    host.hold();
    mode = "piece";
    place = { block: piece[index], index, start: 0 };
    await host.start(sceneOf(place.block.scene));
    if (mode !== "piece") return;
    follow();
    paint();
  }

  // Deja lista la escena que viene después del bloque que suena. Se vuelve a
  // llamar si la lista cambia mientras tanto. Si sacaron el bloque que suena,
  // el que quedó en su lugar entra en el próximo compás
  function follow() {
    const index = piece.indexOf(place.block);
    if (index >= 0) place.index = index;
    const nextIndex = index >= 0 ? index + 1 : place.index;
    const next = piece[nextIndex];
    const bar = Math.max(index >= 0 ? place.start + place.block.bars : 0, host.nextBar());
    if (!next) { host.end(bar, ended); return; }
    host.queue(sceneOf(next.scene), bar, () => {
      place = { block: next, index: nextIndex, start: bar };
      follow();
    });
  }

  // La pieza llegó al final: si se estaba grabando, queda el archivo
  function ended() {
    host.recorder.finish("pieza");
    stop();
  }

  // Para la pieza o la grabación y devuelve lo que había en Capas
  function stop() {
    host.recorder.cancel("pieza");   // detenida a mitad de camino, no se guarda
    if (mode === "idle") return;
    mode = "idle";
    place = null;
    waiting = null;
    current = null;
    host.release();
    paint();
  }

  function elapsed() {
    if (mode === "piece") return placeAt(piece, place.index) + Math.min(place.block.bars, Math.max(0, host.position() - place.start));
    return mode === "live" ? host.position() : 0;
  }

  /* ---------------------------------------- */
  /* En vivo */
  /* ---------------------------------------- */

  function arm() {
    stop();
    host.hold();
    host.setPlaying(false);
    take = [];
    mode = "armed";
    paint();
  }

  function finishLive() {
    if (mode !== "live") { stop(); return; }
    const before = piece;
    piece = takeToPiece(take, Math.min(maxBars(), Math.max(1, Math.round(host.position()))));
    stop();
    if (before.length) host.undo("Pieza grabada.", () => { piece = before; paint(); });
    else host.notify("Pieza grabada.");
    host.save();
  }

  /* ---------------------------------------- */
  /* Ordenar */
  /* ---------------------------------------- */

  // Un cambio en la lista. Si la pieza suena, reprograma lo que sigue
  function edit(next) {
    piece = next;
    if (mode === "piece") follow();
    paint();
  }

  function addBlock(id) {
    const bars = Math.min(NEW_BARS, maxBars() - totalBars(piece));
    if (bars < 1) { host.notify("La pieza dura hasta 10 minutos."); return; }
    edit([...piece, { scene: id, bars }]);
  }

  // Los bloques se cambian en el lugar: follow() reconoce por el objeto cuál
  // es el que suena
  function resize(index, direction) {
    const block = piece[index];
    const next = direction > 0
      ? Math.floor(block.bars / BAR_STEP) * BAR_STEP + BAR_STEP
      : Math.ceil(block.bars / BAR_STEP) * BAR_STEP - BAR_STEP;
    const room = maxBars() - totalBars(piece) + block.bars;
    block.bars = Math.max(1, direction > 0 ? Math.max(block.bars, Math.min(room, next)) : next);
    edit(piece);
  }

  function move(index, delta) {
    const next = [...piece];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    edit(next);
  }

  function fit(target) {
    fitPiece(piece, barsIn(target, host.tempo())).forEach(({ bars }, i) => { piece[i].bars = bars; });
    edit(piece);
  }

  /* ---------------------------------------- */
  /* Pantalla */
  /* ---------------------------------------- */

  function hint() {
    if (mode === "armed") return "Tocá una escena para empezar a grabar.";
    if (mode === "live") return "Grabando. Tocá otra escena: entra en el próximo compás.";
    if (!scenes.length) return "Una escena guarda cómo suena todo en este momento. Armá algo en Capas y guardalo.";
    return "Tocá una escena para escucharla. Con + la sumás a la pieza.";
  }

  function paint() {
    const id = freeId(scenes);
    saveBtn.textContent = id ? `Guardar escena ${id}` : `Ya hay ${MAX_SCENES} escenas`;
    saveBtn.disabled = !id;
    if (visible) keepFocus(paintTab);
    tick();
  }

  // La lista se arma de nuevo en cada cambio: el foco vuelve al mismo botón
  function keepFocus(draw) {
    const key = el.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    draw();
    if (key) el.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function paintTab() {
    const playing = host.isPlaying();
    const recording = mode === "armed" || mode === "live";
    const shown = mode === "piece" ? place.block.scene : current;
    $("hint").textContent = hint();
    $("scenes").innerHTML = scenes.map((scene) => `
      <div class="pieza__scene${scene.id === shown ? " is-current" : ""}${scene.id === waiting ? " is-waiting" : ""}">
        <button class="pieza__pad" type="button" data-launch="${scene.id}" data-key="launch-${scene.id}" aria-pressed="${scene.id === shown}" aria-label="Escena ${scene.id}: ${sounding(scene)}">
          <span>${scene.id}</span>${drawScene(scene)}
        </button>
        <button class="pieza__add" type="button" data-add="${scene.id}" data-key="add-${scene.id}" aria-label="Sumar la escena ${scene.id} a la pieza"${recording ? " disabled" : ""}>+</button>
      </div>`).join("");
    $("edit").hidden = !sceneOf(current) || mode !== "idle";
    $("update").textContent = `Actualizar la ${current}`;
    $("delete").textContent = `Borrar la ${current}`;

    const listening = mode === "piece" && playing;
    $("listen").classList.toggle("is-playing", listening);
    $("listen").querySelector("span").textContent = listening ? "Pausar" : "Escuchar la pieza";
    $("listen").disabled = !piece.length || recording;
    $("stop").hidden = mode !== "piece";

    $("line").innerHTML = recording ? "" : piece.map((block, i) => `
      <button type="button" data-from="${i}" data-key="from-${i}" style="flex-grow: ${block.bars}" aria-label="Escuchar desde el bloque ${i + 1}, escena ${block.scene}"><span></span></button>`).join("");
    $("blocks").innerHTML = recording ? "" : piece.map((block, i) => {
      const name = `el bloque ${i + 1}`;
      const button = (action, label, content, disabled = false) =>
        `<button type="button" data-${action}="${i}" data-key="${action}-${i}" aria-label="${label} ${name}"${disabled ? " disabled" : ""}>${content}</button>`;
      return `
        <li class="pieza__block${mode === "piece" && i === place.index ? " is-current" : ""}">
          <span class="pieza__block-name">Escena ${block.scene}</span>
          ${button("shorter", "Acortar", "−", block.bars <= 1)}
          <span class="pieza__block-time" title="${block.bars} compases">${formatTime(seconds(block.bars))}</span>
          ${button("longer", "Alargar", "+", totalBars(piece) >= maxBars())}
          ${button("up", "Subir", UP, i === 0)}
          ${button("down", "Bajar", DOWN, i === piece.length - 1)}
          ${button("remove", "Sacar", CROSS)}
        </li>`;
    }).join("");
    $("fit").hidden = !piece.length || recording;
    $("export").hidden = !piece.length || recording;
    $("live").textContent = mode === "live" ? "Terminar la grabación" : mode === "armed" ? "Cancelar" : "Grabar en vivo";
    $("live").disabled = !scenes.length;
    el.classList.toggle("is-recording", mode === "live");
  }

  // El tiempo y la línea, mientras suena
  let frame = 0;
  let painted = null;   // lo último pintado: escena y espera, para repintar cuando entra otra
  function tick() {
    cancelAnimationFrame(frame);
    if (!el.isConnected) return;
    if (mode === "live" && host.position() >= maxBars()) { finishLive(); return; }
    const state = `${place?.index} ${current} ${waiting}`;
    if (visible && state !== painted) { painted = state; keepFocus(paintTab); }
    if (visible) {
      const now = elapsed();
      const total = formatTime(seconds(totalBars(piece)));
      $("time").textContent = mode === "live" || mode === "armed" ? formatTime(seconds(now)) : mode === "piece" ? `${formatTime(seconds(now))} / ${total}` : total;
      [...$("line").children].forEach((line, i) => {
        line.style.setProperty("--fill", Math.min(1, Math.max(0, (now - placeAt(piece, i)) / piece[i].bars)));
      });
    }
    if (host.isPlaying()) frame = requestAnimationFrame(tick);
  }

  $("update").addEventListener("click", updateScene);
  $("delete").addEventListener("click", deleteScene);
  $("listen").addEventListener("click", () => {
    if (mode !== "piece") { playFrom(0); return; }
    host.setPlaying(!host.isPlaying());
    host.recorder.pause("pieza", !host.isPlaying());   // en pausa, tampoco graba
  });
  $("stop").addEventListener("click", stop);
  $("live").addEventListener("click", () => (mode === "live" ? finishLive() : mode === "armed" ? stop() : arm()));
  const actions = {
    launch, add: addBlock, from: playFrom, seconds: fit,
    shorter: (i) => resize(i, -1), longer: (i) => resize(i, 1), up: (i) => move(i, -1), down: (i) => move(i, 1),
    remove: (i) => edit(piece.filter((_, k) => k !== i)),
  };
  el.addEventListener("click", (e) => {
    const data = e.target.closest("button")?.dataset ?? {};
    const action = Object.keys(actions).find((name) => name in data);
    if (action) actions[action](Number(data[action]));
  });

  return {
    el,
    paint,
    getState: () => ({ scenes, piece }),
    setVisible(next) { visible = next; paint(); },
    // Se apagó todo: la escena que esperaba ya no entra
    cancelWaiting() { waiting = null; },
  };
}
