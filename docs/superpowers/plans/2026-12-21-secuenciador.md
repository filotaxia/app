# Secuenciador: plan de implementación

**Objetivo:** pasar a `#/secuenciador` lo aprobado en el prototipo, con guardado en el teléfono y tests.

**Diseño:** `docs/superpowers/specs/2026-12-21-secuenciador-design.md`

**Cómo:** la lógica pura va a `src/utils/` con tests; el guardado a `src/store/`; la vista se parte en tres archivos. Se ejecuta en esta sesión. Sin commits hasta que Nicolás los pida.

**Reglas para todo:** Tone.js 15.1.22 desde jsDelivr, sin librerías nuevas. Solo alias semánticos de color. Botones cuadrados. Área táctil de 44 px. Textos en es-AR. Ninguna vista toca localStorage ni IndexedDB.

## 1. Lógica pura
- `src/utils/sequencer.js`, `tests/sequencer.test.js`
  - `randomPattern(length, random = Math.random) → boolean[5][16]`: al menos una nota, ninguna pasado el largo.
  - `lfoWave(shape, turns) → -1..1`, `lfoOctave(base, wave, amount) → -2..2`, `lfoLevel(base, wave, amount) → 0..5`.
  - `cleanLayer(saved, original)`, `cleanAmbient(saved)`, `cleanGlobals(saved)`: cada valor guardado que no sirve vuelve al original.
- `src/utils/loop.js`, `tests/loop.test.js`
  - `makeLoop(channels, sampleRate) → { channels, peaks[60] }`: funde el final con el principio y nivela sin pasar de 0,8.

## 2. Guardado
- `src/store/defaults.js`: clave `sequencer: { tempo: 150, master: 4, terrarios: {} }`.
- `src/store/photos.js`: suma `photoBlob(id)`.
- `src/store/secuenciador.js`: `loadSequencer()`, `saveSequencer(data)`, `saveRecording(blob)`, `recordingBlob(id)`, `deleteRecording(id)`; `tests/sequencer-store.test.js`.

## 3. Aviso y un solo audio
- `toast(message, { action, onAction }) → dismiss()`: con acción dura 6 s. Sin opciones, igual que hoy.
- Evento `filotaxia:audio` con `{ from: "dock" | "secuenciador" }`: el que lo recibe del otro se pausa.

## 4. Vista
- `secuenciador-controles.js` (íconos, perilla, botón, desplegable), `secuenciador-ambient.js` (grabador), `secuenciador.js` y su CSS.
- Guarda solo, 400 ms después de cada cambio y al salir.

## 5. Comprobación
- Tests, comparación de medidas contra el prototipo a 375 y 1280 px, recarga con todo guardado, y el dock.

## Casos a cuidar
1. Datos guardados rotos o viejos: vuelve al original, no rompe la pantalla.
2. La grabación ya no está en IndexedDB: el bloque aparece vacío.
3. No hay lugar para guardar: sigue sonando y se avisa con palabras.
4. Cambiar de terrario mientras se guarda una grabación: queda en el terrario correcto.
5. Tocar "Deshacer" después de cambiar de terrario: el aviso ya no está.
