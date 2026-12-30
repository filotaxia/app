/* ============================================
   Audio — Tomas
   ============================================ */

// Graba lo que sale de unos nodos de Tone.js, al sample (take-worklet.js).
//
//   const take = await createTake(Tone, [nodo, …])
//   take.start(segundos) · take.end(segundos)    del reloj de audio
//   const [izquierda, derecha] = await take.done
//   take.cancel()

let loaded = null;   // { context, ready }: el módulo se carga una sola vez

function loadWorklet(Tone) {
  const context = Tone.getContext();
  if (loaded?.context !== context) {
    const ready = context.addAudioWorkletModule(new URL("./take-worklet.js", import.meta.url).href);
    ready.catch(() => { loaded = null; });
    loaded = { context, ready };
  }
  return loaded.ready;
}

export async function createTake(Tone, sources) {
  await loadWorklet(Tone);
  const node = Tone.getContext().createAudioWorkletNode("filotaxia-take", {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
    channelCount: 2,
    channelCountMode: "explicit",
  });
  // Sin salida al parlante el navegador podría no hacerlo andar
  const silent = new Tone.Gain(0).toDestination();
  sources.forEach((source) => Tone.connect(source, node));
  Tone.connect(node, silent);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    sources.forEach((source) => { try { source.disconnect(node); } catch { /* ya desarmado */ } });
    node.disconnect();
    silent.dispose();
  }
  const done = new Promise((resolve) => {
    node.port.onmessage = ({ data }) => { close(); resolve(data); };
  });

  return {
    done,
    start: (time) => node.port.postMessage({ start: time }),
    end: (time) => node.port.postMessage({ end: time }),
    cancel() {
      node.port.postMessage({ cancel: true });
      close();
    },
  };
}
