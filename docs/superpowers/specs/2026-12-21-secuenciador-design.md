# Secuenciador: mejoras de los controladores

Estado: aprobado e implementado (falta probarlo en un celular real). Pantalla: `#/secuenciador`.

## Para qué

Que alguien lo pruebe un rato y la pase bien: suena bien enseguida, se toca
fácil con el dedo y nada se pierde. No era una herramienta para
componer; desde el 2026-12-26 también se arma una pieza con escenas
(`2026-12-26-mixer-pieza-design.md`).

## Un terrario propio (24/12/2026)

Antes, ‹ TR01 › recorría los terrarios de Colección. Nicolás lo sacó: esos ya tienen su
pieza, y acá la idea es jugar a crear uno propio.

- **Siempre las mismas capas:** planta, piedras, sustrato y Ambient.
- **La planta se elige** entre las 13 del catálogo, en una fila que se desliza arriba de su
  secuenciador: la foto y, debajo, su onda; van agrupadas por forma de hoja.
  **Oculta por ahora** (`SHOW_PLANT_PICKER`), para que las tres capas se vean iguales;
  se cambia con las flechas ‹ › a la derecha del nombre, en el mismo orden, y da la vuelta.
- **La onda, a la vista:** su dibujo va al lado del nombre de cada capa.
- **Su onda es siempre la de su hoja** (4 formas de hoja = 4 ondas, la regla de la
  marca): se modulan sus armónicos, pero no se cambia por otra. Elegir otra planta cambia el sonido y conserva las notas.
- **Arriba, una imagen fija** (por ahora).
- Se guarda una sola creación (más hasta 8 escenas y una pieza, ver `2026-12-26-mixer-pieza-design.md`). Lo que hubiera guardado por terrario: se sigue con el
  primero, y el resto queda en el teléfono sin usarse.

## Enfoques

1. **Simple, con "Más":** los controles secundarios plegados. Más corto, pero
   deja controles a un toque de distancia.
2. **Todo a la vista (elegido por Nicolás):** los mismos controles, en el mismo
   orden que hoy, mejorados en su lugar.

Al ver el prototipo, Nicolás pidió un punto medio: play, mute, volumen, grilla y
volumen por paso quedan siempre a la vista; Pulse, Steps, Swing, Octave, los
efectos y el LFO van en un panel plegable por capa, "Controles y efectos", que arranca
cerrado.

## Qué cambia en cada controlador

| Controlador | Cambio |
|---|---|
| Play general | Pausa real: sigue desde donde quedó. |
| Play de capa | Suma o saca la capa, siempre a tiempo con las otras. |
| Tempo | De a 1 bpm, arrastrando o con las flechas (60 a 180). |
| Aleatorio | Más notas en los tiempos fuertes y pasos cortos entre una nota y la siguiente. La cantidad depende del largo. Se puede deshacer. |
| Borrar | Borra solo las notas, no los ajustes. Se puede deshacer. |
| Volumen (master y capa) | Sigue de 0 a 5. Al tocar no salta: cambia al arrastrar. |
| Mute (nuevo) | Uno por capa, al lado de su volumen. La capa sigue corriendo en silencio. |
| Grilla | Celdas de 40 px de alto. Tocar o pintar arrastrando de costado; arrastrar hacia arriba o abajo mueve la página. La columna que suena se ilumina. Se usa con teclado. |
| Volumen por paso | Sigue de 1 a 5, con el mismo arrastre suave. |
| Punto de cada paso | Además de marcar el paso que suena, ahora lo prende o apaga. Lleno: prendido. Vacío: apagado, no suena y su columna se atenúa, pero conserva las notas. Borrar y Aleatorio no lo cambian. |
| Steps | De 1 a 16 (hoy llega a 32), en el desplegable y en la barra de largo, con el número de cada step debajo, chico y en gris (9 px); los que no se usan, atenuados. Nunca hay más de 8 steps a la vista, tampoco en pantalla grande: se cambia tocando dos líneas finas, como las del Manifiesto, arriba de todo en el panel de la capa (steps 1 a 8 y 9 a 16: cambian la barra, la grilla y sus volúmenes) y están siempre: negra la que se ve, gris la otra cuando está sonando. Al lado del volumen, "1/2" o "2/2" dice cuál se ve (no se toca). Para sumar steps más allá del 8 se pasa a la segunda página y se toca la barra. La página no cambia sola mientras suena, para no mover la grilla al editar, salvo que se prenda **Follow** (un ícono al lado del "1/2": el cabezal del play con una flecha; por capa, apagado de entrada, se guarda): ahí sigue al play, menos mientras se pinta o se arrastra el largo. Cambiar de página a mano mientras suena lo apaga. |
| Direction (nuevo, 26/12/2026) | Hacia dónde se recorren los steps, por capa: Forward (como siempre, de entrada), Backward, Ping-pong (va y vuelve sin repetir las puntas) o Random (sortea un step en cada pulso). Debajo de Ruido. El swing atrasa un pulso de cada dos, vaya para donde vaya. |
| Escala (nuevo, 26/12/2026) | Por capa, al lado de Direction. Siempre 5 notas desde la raíz de la capa: Pentatónica mayor (la de siempre, de entrada), Pentatónica menor, Mayor y Menor (sus 5 primeras notas), Suspendida, Hirajoshi e Insen. Cambia las notas de las filas, no el patrón. |
| Direction y Escala generales | Debajo del transporte: cambian las tres capas a la vez, y después cada una se puede cambiar por su cuenta. No se guardan aparte: muestran lo que comparten las capas, o "Varias". |
| Pulse, Swing | Mismas opciones. Los tres desplegables miden 44 px de alto. |
| Octave | De −2 a +2, botones de 44 px, con el mismo fondo y borde que Pulse, Steps y Swing. |

Además:

- **Guardado automático** en el teléfono: planta, notas, volúmenes, pasos apagados, mute, Follow,
  direction, escala, pulse, steps, swing, octave, onda, ruido, efectos y LFO. Tempo y master se guardan una vez para todos.
- **Sin "Volver al original":** estuvo en el prototipo y Nicolás lo sacó.
- **Un solo audio:** al darle play al Secuenciador se pausa el reproductor de
  abajo, y al revés.
- **Texto:** "seis notas" pasa a "cinco notas".

## Efectos (nuevos)

Los de la sección "Effects" de https://tonejs.github.io/examples/, uno por
perilla, en cada capa y a la derecha de Octave. Cada perilla va de 0 (apagado)
a 5 y se arrastra igual que las de volumen.

| Perilla | Tone.js | Qué se escucha |
|---|---|---|
| Reverb | `Reverb` | Espacio, como en una sala. Arranca con el nivel de hoy. |
| Eco | `PingPongDelay` | Repeticiones de un lado al otro, a tempo. |
| Filtro | `AutoFilter` | El sonido se abre y se cierra. |
| Paneo | `AutoPanner` | Se mueve de izquierda a derecha. |
| Trémolo | `Tremolo` | El volumen late. |
| Tono | `PitchShift` | Suma una segunda voz, una quinta más arriba. |

Todos menos Reverb arrancan en 0, así el sonido inicial no cambia.

No entran: `ReverseDelay` (está en los ejemplos, pero no en la versión 15.1.22
que usa la app), Spatialization (ubica el sonido en 3D; con una sola perilla
haría casi lo mismo que Paneo) y Buses (es una forma de conectar, no un efecto).

**Dónde van:** en el celular no entran en la misma línea que Octave, así que
bajan a la siguiente (las 6 perillas entran en una línea). En pantalla grande el
panel hoy es una columna angosta al costado de la grilla; pasa a ser una fila
debajo, para que los efectos queden de verdad a la derecha de Octave.

## Onda (nuevo)

En las tres capas se modula moviendo sus armónicos. La básica de la planta es siempre la
de su hoja (Puntiaguda → Triangular…); las piedras y el sustrato no tienen hoja, así que
eligen entre las 4. Como en
https://tonejs.github.io/examples/oscillator. Va arriba de todo en el panel
plegable: arriba de la grilla la empujaría hacia abajo.

- **Pantalla:** la misma del LFO, con dos vueltas de la onda y su nombre: "Triangular,
  por su hoja puntiaguda" (en la planta), "Cuadrada", "Cuadrada, modificada".
- **Las 4 básicas** (piedras y sustrato): un ícono cada una, gris; negra, la elegida. Tocarla la deja pura
  (así se vuelve a la original).
- **Armónicos:** 8 barras, una por columna de la grilla, que se arrastran como dibujando.
  Son los `partials` de Tone.js: le cambian el timbre y el dibujo al momento.
- **Restablecer** (planta): vuelve a la onda pura de su hoja; gris si no hay nada que
  restablecer. Elegir otra planta también arranca con la suya pura.
- **Se escucha al cambiarla:** si la capa no está sonando, toca su nota raíz.
- El LFO sigue la onda básica elegida, sin los armónicos.

## Ruido (24/12/2026)

En las tres capas, debajo de la onda: el tipo (blanco, rosa o marrón, como en
https://tonejs.github.io/examples/noises) y la cantidad, de 0 a 5. Arranca en 0.

- Se suma a cada nota, con su misma envolvente, duración y volumen de paso: es parte del
  sonido, no un fondo. En un paso con varias notas suena una sola vez.
- Pasa por el volumen, el mute y los efectos de la capa.
- Los tres tipos suenan parejos; en 5 se nota bien, sin tapar la nota.
- No cambia la onda: la de la planta sigue siendo la de su hoja.
- **Se escucha al cambiarlo**, igual que la onda, si la capa no está sonando.

## LFO (nuevo)

Uno por capa, dentro del panel plegable, debajo de los efectos. Es una versión
muy simple del LFO de Ableton Live: un recuadro invertido con la onda y el botón
Map, y dos perillas. Mueve un solo control a la vez, a tempo.

- **Map:** se toca, los controles que puede mover quedan con borde punteado
  (Octave, el volumen de la capa y los seis efectos) y el que se toca queda
  asignado, sin cambiar su valor. Tocar Map de nuevo, o Escape, cancela.
- **Asignado:** el botón pasa a decir el nombre del control, que lleva un punto.
  La × lo quita. Tocar el nombre permite elegir otro.
- **Rate:** una vuelta cada 4, 2 o 1 compás, o dos por compás (1/2).
- **Depth:** 0 a 5; es el alto de la onda dibujada. En Octave, 1 a 3 mueve una
  octava y 4 a 5 dos, siempre entera para no desafinar.
- Oscila alrededor del valor propio del control, que no cambia: al quitar el LFO,
  vuelve. Un efecto en 0 también se puede modular.
- La forma es la onda de la capa (triangular, sinusoidal, diente de sierra o
  cuadrada), como su sonido.
- Se calcula en cada paso, así que con Pulse 1/2 y Rate 1/2 casi no se nota.
- Mientras suena, un punto recorre la onda, y la perilla o el número asignado se
  marca en negro y se mueve.

No lleva jitter, smooth, offset, phase, hold ni varios destinos a la vez.

## Ambiente: el grabador (nuevo)

Un bloque más, "recipiente Ambient", debajo del sustrato, que no es un secuenciador: graba con el
micrófono un sonido del lugar (agua, lluvia, hojas) y lo deja de fondo, como una
capa más del terrario.

- **Grabar:** un botón negro y cuadrado, hasta 30 segundos; se corta solo o con "Detener". Mientras
  graba, se ve la onda y el tiempo, y lo demás se pausa para no entrar en la
  grabación. El micrófono se pide recién al tocar Grabar y se suelta al terminar.
- **Suena en loop:** el final se funde con el principio (medio segundo), para que
  la vuelta no se note. Va a su tiempo, no al tempo.
- **Como las otras capas:** play, borrar, mute y volumen propios, y arranca y para
  con el play general. No lleva efectos ni LFO.
- **Sin filtros de llamada:** se piden apagadas la reducción de ruido, la
  cancelación de eco y la ganancia automática, que borrarían justo el agua o el
  viento. El volumen se nivela al terminar.
- **Una sola.** Grabar de nuevo la reemplaza y borrar la saca; las dos se
  pueden deshacer.
- **Queda en el teléfono:** se guarda en IndexedDB, como las fotos de la Bitácora.
  No se sube a ningún lado.
- **Errores con palabras:** sin permiso, sin micrófono, navegador sin soporte o
  grabación de menos de un segundo.

**Plegado:** se abre y cierra tocando una fila con un ícono de controles
deslizantes y una flecha, sin texto a la vista ("Controles y efectos" queda para
el lector de pantalla), también en pantalla grande. Cerrado, los ajustes siguen actuando. Cada capa se abre por
separado; al volver a entrar arranca cerrada.

## Tamaños

Todos los botones y perillas de volumen tienen un área táctil de 44 px, aunque
el dibujo sea más chico. Para que entren, en el celular el nombre de la capa va
en una línea y sus botones en la de abajo.

Nunca hay más de 8 columnas a lo ancho: en el celular, celdas y perillas por paso
miden unos 37 px. Las líneas de página se tocan en 44 px de alto. Se probaron y descartaron las dos mitades una debajo de la otra: la capa
quedaba demasiado larga.

## Cómo se hace

- `src/utils/sequencer.js` (nuevo): el aleatorio, las ondas del LFO y la validación de lo guardado,
  sin pantalla ni sonido, con tests en `tests/sequencer.test.js`.
- `src/store/secuenciador.js` (nuevo) y la clave `sequencer` en `defaults.js`.
- `components/toast`: acepta una acción opcional, para "Deshacer".
- `layout/player-dock` y la vista se avisan con un evento cuando uno empieza a
  sonar, y el otro se pausa.
- `views/secuenciador`: el resto. Mismo Tone.js, sin librerías nuevas.
- Efectos: un solo reverb compartido, y cada capa decide cuánto le manda; los
  otros cinco son de cada capa y se crean recién al subir su perilla, para no
  cargar al celular.
- Ambiente: `MediaRecorder` para grabar y `Tone.Player` para el loop. El archivo se
  guarda con `store/photos.js`, el único que toca IndexedDB, en la misma tabla.
  En el iPhone, `navigator.audioSession` pasa a `play-and-record` solo mientras
  graba, y después vuelve a `playback`.
- `CLAUDE.md`: sumar el Secuenciador, que hoy no figura.

## Queda afuera

Probabilidad y repeticiones por paso, ataque y caída, tresillos, tap
tempo, compartir, grabar lo que suena y cargar el MIDI de la pieza.

## Cómo se comprueba

- Tests de `src/utils/sequencer.js`.
- En el navegador, a 375 px y en pantalla grande, en claro y oscuro: pausar y
  seguir, pintar, deshacer, mute, cambiar de planta, recargar, y que
  no suenen dos audios a la vez. Cada efecto, solo y los seis juntos.
- En un celular real: arrastrar perillas y pintar sin que se mueva la página, y que
  con los efectos prendidos en las tres capas no se corte el sonido. Grabar ambiente en
  iPhone y Android: permiso, calidad y que el loop no se note.
