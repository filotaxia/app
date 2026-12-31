/* ============================================
   App — Service Worker
   ============================================ */

// Hace que Filotaxia se pueda instalar y abrir sin conexión.
//
// Estrategia "primero la red": con internet siempre se usa la versión más
// nueva (y se guarda una copia); sin internet se usa la copia guardada.
// Así nunca queda una versión vieja trabada después de publicar cambios.
// Las fotos, los videos y la letra van al revés (MEDIA): si ya están
// guardados se muestran al instante y se actualizan por detrás, para la
// próxima vez. Pesan mucho más que el código y así no se hacen esperar.
//
// Vive en la raíz (no en src/) para que controle toda la app.

// Cambiar el número borra las copias guardadas de la versión anterior
// (v5: se guarda toda la app al instalar, para que ande sin señal).
const CACHE = "filotaxia-v5";

// Con mala señal (el wifi de un avión, un ascensor) la red no falla: tarda.
// Si no contesta en este tiempo se usa la copia guardada, y durante un rato
// no se vuelve a esperar.
const NETWORK_TIMEOUT_MS = 3000;
const MEDIA = ["image", "video", "font"];
const SLOW_FOR_MS = 30000;
let slowUntil = 0;

// Todo lo que hace falta para abrir la app y usar el Secuenciador sin señal,
// aunque nunca se hayan visitado. Al sumar un .js o .css a la app hay que
// agregarlo acá (tests/offline.test.js avisa si falta). El resto (fotos,
// videos) se guarda a medida que se usa.
// 404.html y catalogo.json: para que un QR escaneado sin red igual abra su
// terrario (ver abajo y store/catalog.js).
const SHELL = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.webmanifest",
  "./catalogo.json",
  "./src/assets/vendor/tone-15.1.22.js",
  "./src/assets/fonts/ppneuemontreal-medium.otf",
  "./src/assets/images/marca/isotipo.png",
  "./src/assets/images/marca/logotipo.png",
  "./src/assets/images/instalacion/tr01-qr.jpg",
  "./src/assets/images/instalacion/tr02-qr.jpg",
  "./src/assets/images/instalacion/tr03-qr.jpg",
  "./src/assets/images/instalacion/tr04-qr.jpg",
  "./src/assets/images/instalacion/tr01-qr.svg",
  "./src/assets/images/instalacion/tr02-qr.svg",
  "./src/assets/images/instalacion/tr03-qr.svg",
  "./src/assets/images/instalacion/tr04-qr.svg",
  "./src/assets/images/terrarios/finales/TR01/tr01-2.webp",
  "./src/assets/images/ondas/vco-triangle.png",
  "./src/assets/images/ondas/vco-sine.png",
  "./src/assets/images/ondas/vco-saw.png",
  "./src/assets/images/ondas/vco-square.png",
  "./src/animation/reveal.css",
  "./src/audio/lanes.js",
  "./src/audio/live-notes.js",
  "./src/audio/buses.js",
  "./src/audio/take.js",
  "./src/audio/take-worklet.js",
  "./src/audio/midi-input.js",
  "./src/audio/player.js",
  "./src/audio/score.js",
  "./src/audio/synth.js",
  "./src/audio/wave-tone.js",
  "./src/components/wave-button/wave-button.css",
  "./src/components/wave-button/wave-button.js",
  "./src/camera/qr-camera.js",
  "./src/components/block/block.css",
  "./src/components/block/block.js",
  "./src/components/button/button.css",
  "./src/components/chip/chip.css",
  "./src/components/connect-loop/connect-loop.css",
  "./src/components/connect-loop/connect-loop.js",
  "./src/components/field/field.css",
  "./src/components/file-upload/file-upload.css",
  "./src/components/leaf-waves/leaf-waves.css",
  "./src/components/leaf-waves/leaf-waves.js",
  "./src/components/list-row/list-row.css",
  "./src/components/loader/loader.css",
  "./src/components/loader/loader.js",
  "./src/components/loader/media-loader.js",
  "./src/components/loader/loader-morph.svg",
  "./src/components/now-playing/now-playing.css",
  "./src/components/now-playing/now-playing.js",
  "./src/components/ocean-particles/ocean-particles.css",
  "./src/components/ocean-particles/ocean-particles.js",
  "./src/components/ocean-particles/ocean-webgpu.js",
  "./src/components/particles/particles.css",
  "./src/components/particles/particles.js",
  "./src/components/plants-block/plants-block.css",
  "./src/components/plants-block/plants-block.js",
  "./src/components/production-loop/production-loop.css",
  "./src/components/production-loop/production-loop.js",
  "./src/components/segmented/segmented.css",
  "./src/components/segmented/segmented.js",
  "./src/components/settings-link/settings-link.css",
  "./src/components/settings-link/settings-link.js",
  "./src/components/share-sheet/share-sheet.css",
  "./src/components/share-sheet/share-sheet.js",
  "./src/components/sheet/sheet.css",
  "./src/components/sheet/sheet.js",
  "./src/components/switch/switch.css",
  "./src/components/terrarium-art/terrarium-art.css",
  "./src/components/terrarium-art/terrarium-art.js",
  "./src/components/toast/toast.css",
  "./src/components/toast/toast.js",
  "./src/components/voxel-qr/voxel-qr.js",
  "./src/content/ayuda.js",
  "./src/content/citas.js",
  "./src/content/plantas.js",
  "./src/content/secuenciador.js",
  "./src/content/terrarios.js",
  "./src/layout/app-shell/app-shell.css",
  "./src/layout/boot/boot.css",
  "./src/layout/boot/boot.js",
  "./src/layout/bottom-nav/bottom-nav.css",
  "./src/layout/bottom-nav/bottom-nav.js",
  "./src/layout/header/header.css",
  "./src/layout/header/header.js",
  "./src/layout/player-dock/player-dock.css",
  "./src/layout/player-dock/player-dock.js",
  "./src/main.js",
  "./src/router.js",
  "./src/store/auth.js",
  "./src/store/bitacora.js",
  "./src/store/catalog.js",
  "./src/store/collection.js",
  "./src/store/defaults.js",
  "./src/store/favorites.js",
  "./src/store/journey.js",
  "./src/store/local.js",
  "./src/store/my-terrario.js",
  "./src/store/onboarding.js",
  "./src/store/photos.js",
  "./src/store/secuenciador.js",
  "./src/store/store.js",
  "./src/store/supabase-config.js",
  "./src/styles.css",
  "./src/styles/base/base.css",
  "./src/styles/base/fonts.css",
  "./src/styles/base/layout.css",
  "./src/styles/base/reset.css",
  "./src/styles/base/typography.css",
  "./src/styles/semantic/semantic-colors.css",
  "./src/styles/tokens/tokens-colors.css",
  "./src/styles/tokens/tokens-effects.css",
  "./src/styles/tokens/tokens-radius.css",
  "./src/styles/tokens/tokens-sizes.css",
  "./src/styles/tokens/tokens-spacing.css",
  "./src/styles/tokens/tokens-typography.css",
  "./src/utils/story.js",
  "./src/utils/auth-return.js",
  "./src/utils/care.js",
  "./src/utils/catalog.js",
  "./src/utils/dates.js",
  "./src/utils/format.js",
  "./src/utils/html.js",
  "./src/utils/icons.js",
  "./src/utils/image.js",
  "./src/utils/loop.js",
  "./src/utils/mixer.js",
  "./src/utils/pads.js",
  "./src/utils/midi.js",
  "./src/utils/pieza.js",
  "./src/utils/qr.js",
  "./src/utils/random.js",
  "./src/utils/reveal.js",
  "./src/utils/sequencer.js",
  "./src/utils/share-card.js",
  "./src/utils/theme.js",
  "./src/views/instalacion/instalacion.css",
  "./src/views/instalacion/instalacion.js",
  "./src/views/instalacion/escena.js",
  "./src/views/instalacion/sala.js",
  "./src/views/instalacion/recorte.js",
  "./src/views/instalacion/intro.js",
  "./src/views/instalacion/gesto.js",
  "./src/assets/lottie/swipe-up.json",
  "./src/views/perfil/perfil.css",
  "./src/views/perfil/perfil.js",
  "./src/views/admin/admin.css",
  "./src/views/ajustes/ajustes.css",
  "./src/views/ajustes/ajustes.js",
  "./src/views/bienvenida/bienvenida-telefonos.js",
  "./src/views/bienvenida/bienvenida.css",
  "./src/views/bienvenida/bienvenida.js",
  "./src/views/bitacora/bitacora.css",
  "./src/views/bitacora/bitacora.js",
  "./src/views/coleccion/coleccion.css",
  "./src/views/coleccion/coleccion.js",
  "./src/views/cuidados/cuidados.css",
  "./src/views/cuidados/cuidados.js",
  "./src/views/escanear/escanear-historial.css",
  "./src/views/escanear/escanear.css",
  "./src/views/escanear/escanear-historial.js",
  "./src/views/escanear/escanear.js",
  "./src/views/escuchar/escuchar-bloques.js",
  "./src/views/escuchar/escuchar-sheet.css",
  "./src/views/escuchar/escuchar-sheet.js",
  "./src/views/escuchar/escuchar.css",
  "./src/views/escuchar/escuchar.js",
  "./src/views/filotaxia/filotaxia.css",
  "./src/views/filotaxia/filotaxia.js",
  "./src/views/formas-ondas/formas-ondas.css",
  "./src/views/formas-ondas/formas-ondas.js",
  "./src/views/inicio/inicio.css",
  "./src/views/inicio/inicio.js",
  "./src/views/manifiesto/manifiesto.css",
  "./src/views/manifiesto/manifiesto.js",
  "./src/views/mi-terrario/mi-terrario.css",
  "./src/views/mi-terrario/mi-terrario.js",
  "./src/views/qr/qr.js",
  "./src/views/secuenciador/secuenciador-ambient.js",
  "./src/views/secuenciador/secuenciador-analisis.js",
  "./src/views/secuenciador/secuenciador-grabadora.js",
  "./src/views/secuenciador/secuenciador-efectos.js",
  "./src/views/secuenciador/secuenciador-pads.js",
  "./src/views/secuenciador/secuenciador-biodata.js",
  "./src/views/secuenciador/secuenciador-controles.js",
  "./src/views/secuenciador/secuenciador-mixer.js",
  "./src/views/secuenciador/secuenciador-onda.js",
  "./src/views/secuenciador/secuenciador-pieza.js",
  "./src/views/secuenciador/secuenciador-plantas.js",
  "./src/views/secuenciador/secuenciador.css",
  "./src/views/secuenciador/secuenciador.js",
  "./src/views/terrario/terrario-compare.js",
  "./src/views/terrario/terrario-secciones.js",
  "./src/views/terrario/terrario.css",
  "./src/views/terrario/terrario.js",
];

self.addEventListener("install", (event) => {
  // cache: "reload" → archivos recién bajados, no los que tenga el navegador
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })))),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Borra cachés de versiones anteriores
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Solo GET del mismo sitio (las fuentes y el CDN van directo a la red)
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(respond(request));
});

async function respond(request) {
  // cache: "no-cache" → siempre le pregunta al servidor si hay versión nueva
  // (si no cambió, responde "304" sin volver a bajar el archivo). Sin esto,
  // el navegador puede devolver su copia vieja y la app no se actualiza.
  const network = fetch(request, { cache: "no-cache" }).then((response) => {
    // Solo respuestas completas: los videos (las capas) suelen llegar de a
    // pedazos ("206") y esos no se pueden guardar en la caché
    if (response.status === 200) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  });
  const cached = await caches.match(request, { ignoreSearch: true });

  if (!cached) {
    return network.catch(async () => {
      // Sin red, abrir una dirección que nunca se visitó (el link de un QR,
      // /t/k7f2q9): 404.html la pasa a la app, que busca el terrario en la
      // copia del catálogo guardada en el teléfono.
      if (request.mode === "navigate") return caches.match("./404.html");
      return Response.error();
    });
  }

  const orCached = network.catch(() => cached);
  if (MEDIA.includes(request.destination)) {
    orCached.catch(() => {});
    return cached;
  }
  if (Date.now() < slowUntil) return cached;   // la red igual actualiza la copia

  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      slowUntil = Date.now() + SLOW_FOR_MS;
      resolve(cached);
    }, NETWORK_TIMEOUT_MS);
  });
  return Promise.race([orCached, timeout]).finally(() => clearTimeout(timer));
}
