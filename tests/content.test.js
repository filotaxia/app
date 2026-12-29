/* ============================================
   Tests — Content
   ============================================ */

// Que los catálogos (terrarios — la copia catalogo.json —, plantas, citas y los puntos del terrario del
// Manifiesto) estén completos y coincidan entre sí,
// y que cada foto (y cada video de las capas) que nombran exista.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { TERRARIOS, setCatalog, videoOf, welcomeArtOf, qrPhotoOf, qrImageOf } from "../src/content/terrarios.js";
import { rowToTerrario } from "../src/utils/catalog.js";
import { PLANTAS, LEAVES, WAVE_NAMES, getPlanta } from "../src/content/plantas.js";
import { SEQUENCER_IMAGE, SEQUENCER_LAYERS } from "../src/content/secuenciador.js";
import { QUOTES, nextQuoteIndex } from "../src/content/citas.js";
import { INSIDE_TERRARIUM, LAYERS, FEATURES, HOW_IT_WORKS, PROCESS, PROCESS_PHOTOS, STEPS } from "../src/content/ayuda.js";

const root = new URL("../", import.meta.url);
const exists = (path) => existsSync(new URL(path, root));

// El catálogo de terrarios vive en Supabase; acá se prueba la copia del repo
const { rows } = JSON.parse(readFileSync(new URL("catalogo.json", root), "utf8"));
setCatalog(rows.map((row) => rowToTerrario(row, "")));

test("bienvenida: cada terrario muestra su propia imagen, y uno nuevo la general", () => {
  for (const id of ["01", "02", "03", "04"]) {
    const art = welcomeArtOf({ id });
    assert.equal(art.id, id);
    assert.ok(exists(art.claro), art.claro);
    assert.ok(exists(art.oscuro), art.oscuro);
  }
  assert.equal(welcomeArtOf({ id: "99" }).id, "04");
  assert.equal(welcomeArtOf(null).id, "04");
});

test("instalación: cada terrario tiene su foto con QR; uno nuevo, ninguna", () => {
  for (const id of ["01", "02", "03", "04"]) assert.ok(exists(qrPhotoOf({ id })), qrPhotoOf({ id }));
  assert.equal(qrPhotoOf({ id: "99" }), null);
  for (const id of ["01", "02", "03", "04"]) assert.ok(exists(qrImageOf({ id })), qrImageOf({ id }));
  assert.equal(qrImageOf({ id: "99" }), null);
});

test("secuenciador: planta, piedras y sustrato; la planta existe y las demás tienen onda", () => {
  assert.deepEqual(SEQUENCER_LAYERS.map(({ caption }) => caption), ["planta", "piedras", "sustrato"]);
  assert.ok(getPlanta(SEQUENCER_LAYERS[0].plant).wave);
  for (const { wave } of SEQUENCER_LAYERS.slice(1)) assert.ok(WAVE_NAMES[wave]);
  assert.ok(exists(SEQUENCER_IMAGE.src), SEQUENCER_IMAGE.src);
});

test("catalogo.json: qr_code con formato válido y sin repetir", () => {
  assert.ok(TERRARIOS.length > 0, "catalogo.json sin terrarios");
  const codes = TERRARIOS.map((terrario) => terrario.qr_code);
  for (const code of codes) assert.match(code, /^[a-hjkmnp-z2-9]{6}$/);
  assert.equal(new Set(codes).size, codes.length, "hay códigos repetidos");
});

test("getPlanta: suma hoja, onda y foto; sin catálogo, solo el nombre", () => {
  assert.deepEqual(getPlanta("haworthia venosa"), {
    name: "Haworthia Venosa",
    leaf: "puntiaguda",
    photo: "src/assets/images/plantas/haworthia-venosa.webp",
    leafLabel: "Puntiaguda",
    wave: "triangle",
  });
  assert.deepEqual(getPlanta("Helecho"), { name: "Helecho" });
});

test("cada planta tiene una hoja conocida y su foto", () => {
  for (const planta of PLANTAS) {
    assert.ok(LEAVES[planta.leaf], `${planta.name}: hoja "${planta.leaf}"`);
    assert.ok(exists(getPlanta(planta.name).photo), `${planta.name}: falta la foto`);
  }
});

test("los terrarios usan plantas del catálogo, ondas con nombre y fotos que existen", () => {
  for (const terrario of TERRARIOS) {
    for (const name of terrario.plants ?? []) {
      assert.ok(getPlanta(name).wave, `${terrario.id}: "${name}" no está en content/plantas.js`);
    }
    for (const wave of terrario.waves ?? []) {
      assert.ok(WAVE_NAMES[wave], `${terrario.id}: onda "${wave}"`);
    }
    if (terrario.photo) assert.ok(exists(terrario.photo), `${terrario.id}: falta ${terrario.photo}`);
  }
});

test("la ficha: cada característica y cada paso de ¿Cómo funciona? tiene su foto", () => {
  for (const { title, text, image, alt } of FEATURES) {
    assert.ok(title && text && alt, title);
    assert.ok(exists(image), `${title}: falta ${image}`);
  }
  assert.equal(HOW_IT_WORKS.length, 3);
  for (const { text, image, alt } of HOW_IT_WORKS) {
    assert.ok(text && alt);
    assert.ok(exists(image), `falta ${image}`);
  }
});

test("la Guía: cada paso tiene título, línea corta y texto (todos texto, no objetos)", () => {
  assert.equal(STEPS.length, 5);
  for (const step of STEPS) {
    for (const field of ["key", "title", "short", "text"]) {
      assert.equal(typeof step[field], "string", `${step.key}: ${field}`);
      assert.ok(step[field].length > 0, `${step.key}: ${field} vacío`);
    }
  }
});

test("Formas: el proceso tiene sus cuatro etapas, una foto por etapa, y las fotos existen", () => {
  assert.equal(PROCESS.length, 4);
  for (const [name, text] of PROCESS) assert.ok(name && text);
  assert.equal(PROCESS_PHOTOS.length, PROCESS.length);
  for (const { image, alt } of PROCESS_PHOTOS) {
    assert.ok(alt, image);
    assert.ok(exists(image), `falta ${image}`);
  }
});

test("cada terrario tiene su video para el reproductor", () => {
  for (const id of ["01", "02", "03", "04"]) {
    assert.ok(exists(videoOf({ id, video: null })), `falta el video del ${id}`);
  }
  // el que se sube en el panel tiene prioridad; uno nuevo todavía no tiene
  assert.equal(videoOf({ id: "01", video: "https://x/video.mp4" }), "https://x/video.mp4");
  assert.equal(videoOf({ id: "99", video: null }), null);
});

test("las cuatro capas tienen su video local (MP4 liviano, no un GIF enlazado)", () => {
  assert.equal(LAYERS.length, 4);
  for (const [name, , , video] of LAYERS) {
    assert.match(video, /^src\/assets\/videos\/capas\/.+\.mp4$/, `${name}: ${video}`);
    assert.ok(exists(video), `${name}: falta ${video}`);
  }
});

test("citas: completas, y nextQuoteIndex las recorre sin repetir dos seguidas", () => {
  for (const quote of QUOTES) assert.ok(quote.text && quote.book && quote.author);
  assert.equal(nextQuoteIndex(null), 0);
  assert.equal(nextQuoteIndex(0), 1);
  assert.equal(nextQuoteIndex(QUOTES.length - 1), 0);
});

test("INSIDE_TERRARIUM: la foto existe y cada punto apunta a una capa o planta que existe, dentro de la imagen", () => {
  assert.ok(exists(INSIDE_TERRARIUM.image), INSIDE_TERRARIUM.image);
  INSIDE_TERRARIUM.spots.forEach((spot) => {
    if (spot.kind === "capa") assert.ok(LAYERS[spot.layer], `capa ${spot.layer}`);
    else if (spot.kind === "elemento") assert.ok(spot.name && spot.text, `elemento ${spot.name}`);
    else assert.ok(PLANTAS.some((planta) => planta.name === spot.name), `planta ${spot.name}`);
    assert.ok(spot.sound?.notes.length, `sonido del punto ${spot.name ?? spot.layer}`);
    assert.ok(spot.x >= 0 && spot.x <= 100 && spot.y >= 0 && spot.y <= 100, "dentro de la imagen");
  });
});
