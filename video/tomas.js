/* ============================================
   Video — Elegir las tomas
   ============================================ */

// Página interna (video/tomas.html): muestra todas las tomas del video,
// dibujadas en vivo con el mismo código, para elegir cuáles van. La selección
// queda en la dirección (#fuera=3,24), así no se pierde al recargar. No
// cambia ningún archivo: "Copiar selección" da el texto para pedir el cambio
// (o para cambiar los números de ORDEN, en video.js).

import { TOMAS, ORDEN, makeFilm } from "./video.js";

const $ = (selector) => document.querySelector(selector);
const screen = $("#video");
const list = $("#tomas");
const play = $("#play");
const seconds = (n) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })} s`;

const saved = location.hash.match(/^#fuera=([\d,]*)$/);
const out = new Set(saved ? saved[1].split(",").filter(Boolean).map(Number) : TOMAS.map((_, i) => i + 1).filter((n) => !ORDEN.includes(n)));

// En el orden del video; las que hoy no van, al final
const order = [...ORDEN, ...TOMAS.map((_, i) => i + 1).filter((n) => !ORDEN.includes(n))];
const selection = () => order.filter((n) => !out.has(n));

// --- Las miniaturas ---
const cards = order.map((number) => {
  const [length, name, paint] = TOMAS[number - 1];
  const item = document.createElement("li");
  item.innerHTML = `
    <button class="toma" type="button">
      <canvas width="270" height="480" aria-hidden="true"></canvas>
      <span class="toma__name">${number}. ${name}</span>
      <span class="toma__state"></span>
    </button>`;
  list.append(item);
  const button = item.querySelector("button");
  const thumb = item.querySelector("canvas").getContext("2d");
  // Todas se dibujan en el lienzo grande y se copian achicadas
  const draw = (x) => {
    paint(x, 3 + x * length);
    thumb.drawImage(screen, 0, 0, 270, 480);
  };
  button.addEventListener("click", () => {
    out.has(number) ? out.delete(number) : out.add(number);
    stop();
    update();
  });
  button.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse" && !playing) hover = { draw, length, from: performance.now() }; });
  button.addEventListener("pointerleave", () => { if (hover?.draw === draw) { hover = null; draw(0.8); } });
  return { number, button, draw, length, state: item.querySelector(".toma__state") };
});

function update() {
  let clock = 0;
  cards.forEach(({ number, button, length, state }) => {
    const isIn = !out.has(number);
    button.setAttribute("aria-pressed", String(isIn));
    state.textContent = isIn ? `En ${seconds(clock)} · dura ${seconds(length)}` : "No va";
    if (isIn) clock += length;
  });
  $("#count").textContent = `${TOMAS.length - out.size} de ${TOMAS.length} tomas · ${seconds(clock)}`;
  $("#result").textContent = "";
  play.disabled = clock === 0;
  history.replaceState(null, "", `#fuera=${sorted().join(",")}`);
}
const sorted = () => [...out].sort((a, b) => a - b);

// --- Ver la selección, con sonido ---
let playing = null, hover = null, turn = 0;
function stop() {
  turn++;
  if (playing) { playing.audio.pause(); URL.revokeObjectURL(playing.audio.src); }
  playing = null;
  play.textContent = "▶ Ver mi selección";
}
play.addEventListener("click", async () => {
  if (playing) return stop();
  const mine = ++turn;
  play.textContent = "Preparando el sonido…";
  const film = makeFilm(selection());
  const audio = new Audio(URL.createObjectURL(new Blob([await film.audio()], { type: "audio/wav" })));
  audio.loop = true;
  if (mine !== turn) return;                    // se tocó otra cosa mientras tanto
  try { await audio.play(); } catch { return stop(); }
  hover = null;
  playing = { film, audio };
  play.textContent = "Frenar";
});

(function tick() {
  if (playing) playing.film.drawFrame(playing.audio.currentTime % playing.film.DURATION);
  else if (hover) hover.draw(((performance.now() - hover.from) / 1000 / hover.length / 1.5) % 1);
  requestAnimationFrame(tick);
})();

// --- Botones ---
$("#reset").addEventListener("click", () => { out.clear(); stop(); update(); });
$("#copy").addEventListener("click", async () => {
  const names = sorted().map((n) => `${n} (${TOMAS[n - 1][1]})`);
  const text = names.length ? `Sacá estas tomas del video: ${names.join(", ")}` : "Dejá todas las tomas del video";
  let copied = true;
  try { await navigator.clipboard.writeText(text); } catch { copied = false; }
  $("#result").textContent = copied ? `Copiado: “${text}”` : `No se pudo copiar solo. Copialo de acá: “${text}”`;
});

update();
play.disabled = true;                           // hasta que estén las miniaturas
for (const card of cards) {                     // de a una, para no trabar la página
  card.draw(0.8);
  await new Promise(requestAnimationFrame);
}
if (selection().length) makeFilm(selection()).drawFrame(0);
stop();
update();
