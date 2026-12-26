# Secuenciador: mixer y pieza

Estado: **aprobado e implementado (2026-12-26)**. Pantalla: `#/secuenciador`.
Sigue a `2026-12-21-secuenciador-design.md`.

## Para qué

Que cada persona arme **la pieza de su propio terrario**: guarda momentos del
Secuenciador, les da un orden y una duración, y queda algo de unos 3 minutos con
principio, desarrollo y final, que se escucha con un play.

Cambia una idea del documento anterior ("No es una herramienta para componer"):
ahora también lo es, pero sencilla. Quien solo quiera jugar un rato encuentra lo
mismo que antes.

## Lo que pidió Nicolás

- Un mixer con los volúmenes de los 3 secuenciadores y Ambient, **con faders**.
- Algo como el modo Session de Ableton, sencillo: grabar secuencias y armar con
  ellas una pieza de 3 minutos, o del tiempo que se quiera, con estructura.
- **Las dos formas de armarla:** ordenando escenas y tocándola en vivo.

Todo lo que sigue es propuesta.

## Tres vistas, un solo transporte

La página ya es larga. Debajo del transporte van tres pestañas, **Capas · Mixer ·
Pieza**, y el transporte (Play, bpm, Aleatorio, Borrar, Master) queda siempre a la
vista. Cambiar de pestaña no corta el sonido. Capas es lo que hay hoy, con
Direction y Escala generales. Se abre siempre en Capas.

## Mixer

- Cuatro canales en fila: planta, piedras, sustrato, Ambient. Entran a 375 px.
- Cada uno: un fader vertical cuadrado, su valor, un medidor fino del nivel que
  suena y mute.
- Va de 0 a 5, como las perillas, pero de a 0,1. Se arrastra desde donde se toca,
  sin saltar; con teclado, flechas.
- **Es el mismo volumen que la perilla de cada bloque:** se mueve uno y se mueve el
  otro. La perilla sigue de a 1 y muestra el valor redondeado.
- Ambient sin grabación: el canal se ve atenuado y dice "Sin grabar".
- El Master sigue en el transporte.

## Escenas

Una escena es una foto de cómo suenan las capas en ese momento.

- **Guarda:** de cada secuenciador, sus notas y todo su sonido (planta, onda,
  ruido, direction, escala, pulse, steps, swing, octave, efectos, LFO, volumen y
  estado de cada paso), y **qué canales suenan**, Ambient incluido.
- **No guarda:** los faders, el mute, el tempo ni el Master. Son de toda la pieza,
  como en Ableton. Tampoco la grabación de Ambient: hay una sola para todas.
- **Guardar escena:** un botón, en Capas y en Pieza. Un canal apagado o en mute
  queda como apagado. Si todavía no se tocó Play, cuentan como prendidas las capas
  con notas, y Ambient si tiene grabación.
- Hasta **8**, numeradas. Cada una muestra un dibujo chico de sus tres grillas,
  para reconocerla.
- **Tocarla la lanza:** si algo suena, entra en el próximo compás (mientras espera,
  parpadea; con "reducir movimiento", solo cambia el borde). Si no, arranca ya.
  Sus secuencias empiezan desde el step 1; Ambient sigue por donde iba.
- Lanzarla la carga en Capas, así se puede seguir tocando. **Actualizar** guarda en
  ella lo que suena ahora; **Borrar** también saca sus bloques de la pieza. Los dos
  se pueden deshacer.
- Si lo que había en Capas no estaba guardado en ninguna escena, al lanzar otra
  aparece "Deshacer", para no perderlo.

## La pieza

Una lista de bloques, y cada bloque es **una escena durante una cantidad de
compases**. Una escena puede aparecer varias veces (A · B · A).

**Ordenando:** el + de una escena la suma al final con 16 compases. En cada bloque,
− y + cambian la duración de a 4 compases, las flechas lo suben o bajan y la × lo
saca. Se ve la duración de cada uno en minutos y el total.

**En vivo:** "Grabar en vivo" espera. La pieza que había se reemplaza recién al terminar (con
"Deshacer"); si se cancela, queda como estaba. La primera
escena que se toca empieza a grabar; cada una que se lanza cierra el bloque anterior
y abre otro. "Terminar la grabación" cierra el último, redondeado al compás. **El resultado es la
misma lista**, y se corrige igual que la otra. Se graban las escenas y cuánto duró
cada una, no los movimientos de faders ni de perillas.

**Duración:** "Ajustar a" 1:00 · 2:00 · 3:00 · 5:00 estira o achica todos los bloques
en proporción. Queda a menos de un compás del tiempo elegido, y ninguno baja de 1
compás. Máximo, 10 minutos. Cambiar el tempo cambia la duración.

**Escucharla:** tiene su propio play, una línea de progreso con un tramo por bloque y
el tiempo. Se toca un tramo para saltar ahí. Al final las notas paran, el reverb se
apaga solo y Ambient baja en 2 segundos. Mientras suena, Capas muestra la escena que
suena; al parar **vuelve lo que había antes**.

Un compás son 4 tiempos. A 150 bpm dura 1,6 s: 3 minutos son unos 112 compases.

## Qué no entra

- Bajar la pieza como archivo de audio y ponerla en Mi terrario: el paso siguiente
  natural, aparte.
- Grabar movimientos de faders, clips sueltos por capa, solo, fundidos entre escenas,
  ponerles nombre, varias piezas.

**Fallaría si:** la pieza se corta o se atrasa al cambiar de escena, se pierde lo que
la persona tenía armado, o hace falta saber Ableton para usarla.

## Enfoques

Para armarla se consideró ordenar escenas o tocarla en vivo; Nicolás eligió tener
las dos. Para que suene:

1. **Reusar las tres capas (elegido):** en cada cambio se les carga la escena. Es
   liviano y se puede tocar mientras suena. Hay que cuidar que el cambio caiga justo.
2. **Un juego de sintetizadores por escena:** cambio perfecto, pero serían hasta 24
   con sus efectos: demasiado para un teléfono.
3. **Convertir cada escena en audio antes:** pareja y da el archivo, pero hay que
   esperar, ocupa mucha memoria y no se puede tocar en vivo.

## Cómo se hace

- `utils/pieza.js` (nuevo, con tests): duración, ajustar a un tiempo, qué bloque suena
  en cada momento, de lanzamientos en vivo a bloques, limpiar lo guardado.
- `views/secuenciador/secuenciador-mixer.js` y `secuenciador-pieza.js` (nuevos), con
  un `host`, como `secuenciador-ambient.js`.
- `secuenciador.js`: cargar una escena en un momento exacto. Hoy las secuencias
  arrancan en el 0 del transporte; tienen que poder arrancar en un compás dado. El
  sonido cambia en ese instante y la pantalla se pinta con `Tone.Draw`.
- `cleanLayer`: el volumen de canal acepta decimales de a 0,1.
- Store: `scenes` y `piece` en la clave `sequencer`. Lo guardado de antes sigue
  sirviendo. Mientras suena la pieza o se graba, se guarda lo que había antes en
  Capas, no la escena que suena. 8 escenas ocupan unos 30 KB.
- **Primero se prueba lo riesgoso:** que el cambio de escena no se corte, sobre todo
  si cambian la onda o los efectos.

## Cómo se comprueba

- Tests de `utils/pieza.js` y de lo guardado.
- En el navegador, a 375 px y en grande, claro y oscuro: cada escena entra en su
  compás, una pieza de 3:00 dura 3:00, grabar en vivo da la lista correcta, y parar
  devuelve lo que había.
- En un celular real, escuchar una pieza entera.
