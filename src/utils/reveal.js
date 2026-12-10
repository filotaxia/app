/* ============================================
   Utils — Reveal
   ============================================ */

// La entrada .reveal / .reveal-stagger (animation/reveal.css) corre cada vez
// que se pinta una pantalla. Cuando la pantalla nueva ya estaba a la vista
// (Mi terrario, que queda debajo del reproductor al bajarlo), esa entrada sobra:
// se vería un parpadeo. Con quietNextReveal() el próximo render del router
// llega sin ella.

let quiet = false;

export function quietNextReveal() {
  quiet = true;
}

// El router la consulta una vez por pantalla pintada (y la apaga)
export function takeQuietReveal() {
  const value = quiet;
  quiet = false;
  return value;
}

// Saca las clases de entrada de un bloque todavía fuera de la página
export function stripReveal(root) {
  root.querySelectorAll(".reveal, .reveal-stagger").forEach((el) => {
    el.classList.remove("reveal", "reveal-stagger");
  });
}
