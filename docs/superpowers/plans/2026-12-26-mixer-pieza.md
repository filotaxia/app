# Mixer y pieza: plan de implementación

**Objetivo:** sumar a `#/secuenciador` un mixer con faders y el armado de una pieza con escenas, ordenando o en vivo.

**Diseño:** `docs/superpowers/specs/2026-12-26-mixer-pieza-design.md`

**Cómo:** la lógica pura va a `src/utils/pieza.js` con tests. Las tres capas se reusan: durante el compás anterior se prepara la escena, una capa por tiempo (su sonido y su secuencia, ya programada), y un tick antes del compás se cambian los datos. Las secuencias viejas no se frenan: dejan de tocar en ese tick y se desarman después. Se ejecuta en esta sesión, sin commits hasta que Nicolás los pida.

**Reglas para todo:** Tone.js 15.1.22, sin librerías nuevas. Solo alias semánticos de color. Todo cuadrado. Área táctil de 44 px. Textos en es-AR. Ninguna vista toca localStorage ni IndexedDB.

## 0. Prueba del cambio de escena (descartable, en la consola)
- Que ninguna nota falte, se repita o llegue tarde al cambiar en el compás, y cuánto tarda armar los sintetizadores y pintar.

Resultado:
- Armar todo un tick antes no sirve: se pierde la primera nota.
- Frenar las secuencias viejas (`Sequence.stop`) a veces se come una nota: no se frenan.
- Por redondeo, la primera nota nueva puede llegar antes que el aviso del cambio: la que llegue primero hace entrar la escena.
- Armar una capa con los cinco efectos tarda unos 30 ms. Por eso va de a una por tiempo, después de las notas, y en la pieza el sonido se programa con 0,2 s de anticipación.

## 1. Lógica pura: `src/utils/pieza.js`, `tests/pieza.test.js`
- `barSeconds(tempo)`, `barsIn(seconds, tempo)`, `totalBars(piece)`; máximo, 10 minutos.
- `fitPiece(piece, bars) → piece`: en proporción, suma exacta, ninguno menor a 1.
- `takeToPiece([{ scene, bar }], endBar) → piece`: une las repetidas seguidas, descarta las de 0.
- `placeAt(piece, index)`: compás donde empieza un bloque.
- `sceneLayer(state)`: solo el sonido (sin volumen de canal, mute ni Follow).
- `cleanScenes(saved, originals, plants)`, `cleanPiece(saved, scenes)`.
- `utils/sequencer.js`: el volumen de canal y el de Ambient aceptan de a 0,1.

## 2. Sonido: `secuenciador.js`
- Cada capa agrupa sintetizador, ruido, volumen y efectos en una tira. Si la escena cambia el sonido, se arma otra y la anterior termina de sonar.
- Cada capa: `queue(state, on, at)` prepara, `enter()` cambia, `paintScene()` pinta; `setState(state)` hace todo junto.
- La página: `queueScene(scene, bar, onEnter)`, `enterScene`, `endPiece(bar, onEnd)`, `captureScene()` y `piezaHost`.

## 3. Pantalla
- Pestañas Capas · Mixer · Pieza; transporte y pestañas fijos arriba al bajar.
- `secuenciador-mixer.js`: `createMixer(channels) → { el, paint, setVisible }`.
- `secuenciador-pieza.js`: `createPieza(host, saved) → { el, getState, … }`: escenas, lista, play, ajustar, en vivo.

## 4. Casos a cuidar
1. Salir o pausar en medio de la pieza: se guarda lo que había en Capas, no la escena.
2. Borrar o cambiar un bloque mientras suena: sigue y termina bien.
3. Lanzar dos escenas en el mismo compás: vale la última.
4. Datos guardados de antes o rotos: arranca sin escenas ni pieza.
5. Borrar la grabación de Ambient con escenas que la usan: esas escenas suenan sin ella.

## 5. Comprobación
- Tests; en el navegador, a 375 y 1280 px, claro y oscuro: compás exacto, duración total, en vivo, recarga.
