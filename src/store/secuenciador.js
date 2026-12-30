/* ============================================
   Store — Secuenciador
   ============================================ */

// Cómo quedó el Secuenciador en este teléfono. Un solo objeto:
//
//   { tempo, master, layers: [planta, piedras, sustrato], ambient, scenes, piece, biodata }
//
// Cada capa: la planta elegida o la onda, notas, volúmenes, pasos apagados,
// mute, direction, scale, pulse, steps, swing, octave, efectos y LFO (utils/sequencer.js →
// cleanLayer). ambient: el volumen, el mute y el id de la grabación. El audio
// va aparte, en IndexedDB (store/photos.js), y no sale del teléfono. layers y
// ambient son null mientras nadie cambió nada. scenes y piece: las escenas y
// la pieza armada con ellas (utils/pieza.js); no están hasta guardar la primera.
// biodata: { voice, voices: [3] }, con qué voz suena y cómo está configurada
// cada una (utils/sequencer.js → cleanLive); no está mientras nadie la cambió.
//
// Antes se guardaba uno por terrario de Colección (`terrarios`): se sigue con
// el primero que haya, y lo demás queda guardado sin usarse.

import { get, set } from "./store.js";
import { savePhoto, photoBlob, deletePhoto } from "./photos.js";
import { cleanGlobals } from "../utils/sequencer.js";

export async function loadSequencer() {
  const saved = await get("sequencer");
  const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const { terrarios } = saved ?? {};
  const first = isObject(terrarios) ? terrarios[Object.keys(terrarios).sort()[0]] : null;
  const last = saved?.layers !== undefined ? saved : first;
  return {
    ...cleanGlobals(saved),
    layers: Array.isArray(last?.layers) ? last.layers : null,
    ambient: isObject(last?.ambient) ? last.ambient : null,
    ...(Array.isArray(saved?.scenes) && { scenes: saved.scenes }),
    ...(Array.isArray(saved?.piece) && { piece: saved.piece }),
    ...(isObject(saved?.biodata) && { biodata: saved.biodata }),
    ...(isObject(saved?.mix) && { mix: saved.mix }),   // paneos y envíos (utils/mixer.js)
    ...(isObject(saved?.pads) && { pads: saved.pads }),   // los loops (utils/pads.js)
    ...(isObject(terrarios) && { terrarios }),
  };
}

export const saveSequencer = (data) => set("sequencer", data);

export const saveRecording = (blob) => savePhoto(blob);        // → id
export const recordingBlob = (id) => photoBlob(id);            // → Blob, o null si ya no está
export const deleteRecording = (id) => deletePhoto(id);
