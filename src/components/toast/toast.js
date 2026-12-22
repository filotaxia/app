/* ============================================
   Components — Toast
   ============================================ */

// Muestra un aviso breve. La región tiene aria-live: los lectores de pantalla lo leen.
//
//   toast("Las Flechas se sumó a tu colección");

//   toast("Notas borradas.", { action: "Deshacer", onAction: () => … });
//
// Con un botón dura más, para llegar a tocarlo. Devuelve una función para
// sacarlo antes de tiempo.

const DURATION = 2600;
const DURATION_ACTION = 6000;

export function toast(message, { action, onAction } = {}) {
  const region = document.querySelector("[data-toast-region]");
  if (!region) return () => {};

  const item = document.createElement("p");
  item.className = "toast";
  item.textContent = message;

  const dismiss = () => {
    item.classList.add("is-leaving");
    setTimeout(() => item.remove(), 300);
  };
  if (action) {
    item.classList.add("toast--action");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toast__action";
    button.textContent = action;
    button.addEventListener("click", () => { onAction(); dismiss(); }, { once: true });
    item.append(button);
  }
  region.appendChild(item);
  setTimeout(dismiss, action ? DURATION_ACTION : DURATION);
  return dismiss;
}
