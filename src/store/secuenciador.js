/* ============================================
   Store — Secuenciador
   ============================================ */

// Cómo quedó el Secuenciador en este teléfono. Un solo objeto:
//
//   { tempo, master, terrarios: { "04": { layers: [capa, capa, capa], ambient } } }
//
// Cada capa: notas, volúmenes, pasos apagados, mute, pulse, steps, swing,
// octave, efectos y LFO (utils/sequencer.js → cleanLayer). ambient: el
// volumen, el mute y el id de la grabación. El audio va aparte, en IndexedDB
// (store/photos.js), y no sale del teléfono.

import { get, set } from "./store.js";
import { savePhoto, photoBlob, deletePhoto } from "./photos.js";
import { cleanGlobals } from "../utils/sequencer.js";

export async function loadSequencer() {
  const saved = await get("sequencer");
  const { terrarios } = saved ?? {};
  const isObject = terrarios && typeof terrarios === "object" && !Array.isArray(terrarios);
  return { ...cleanGlobals(saved), terrarios: isObject ? terrarios : {} };
}

export const saveSequencer = (data) => set("sequencer", data);

export const saveRecording = (blob) => savePhoto(blob);        // → id
export const recordingBlob = (id) => photoBlob(id);            // → Blob, o null si ya no está
export const deleteRecording = (id) => deletePhoto(id);
