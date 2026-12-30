/* ============================================
   Components — Media loader
   ============================================ */

// El loader de las fotos y videos que todavía no llegaron. Se monta una sola
// vez (main.js) y vale para toda la app: a cada <img> y <video> que aparece
// sin estar listo le pone data-loading (loader.css dibuja ahí, de fondo, el
// mismo "Morph" de Conectar) y se lo saca cuando cargó (o falló). Ninguna
// vista tiene que hacer nada.

const MEDIA = "img, video";

// ¿Todavía no hay nada para mostrar? (un <img> sin src no está cargando nada)
const pending = (el) => (el.tagName === "IMG" ? Boolean(el.getAttribute("src")) && !el.complete : el.readyState < 2);

export function mountMediaLoader(root = document.body) {
  const mark = (node) => {
    if (node.nodeType !== 1) return;
    const found = node.matches(MEDIA) ? [node] : node.querySelectorAll(MEDIA);
    found.forEach((el) => pending(el) && el.setAttribute("data-loading", ""));
  };

  // load / loadeddata / error no suben por el árbol: se escuchan en la bajada
  const done = (event) => event.target.removeAttribute?.("data-loading");
  ["load", "loadeddata", "error"].forEach((type) => root.addEventListener(type, done, true));

  new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(mark)))
    .observe(root, { childList: true, subtree: true });
  mark(root);
}
