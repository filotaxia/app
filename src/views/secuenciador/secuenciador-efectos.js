/* ============================================
   Views — Secuenciador · Efectos
   ============================================ */

// La pestaña Efectos: el reverb de las capas y los envíos (A a D, como las
// pistas "return" de Ableton). Cuánto le manda cada canal y cuánto suena cada
// envío se maneja en el Mixer.
//
//   const efectos = createEffects({ mix, room, onChange, undo })
//   contenedor.append(efectos.el)
//
// mix: el de utils/mixer.js (se modifica acá). room: el desplegable del
// tamaño del reverb. onChange(): cambió algo. undo(mensaje, deshacer): aviso

import { EFFECTS, SENDS_MAX, SEND_LETTERS, PARAM_MAX, DELAY_NAMES, newReturn, removeReturn } from "../../utils/mixer.js";
import { createKnob, createPanelSelect } from "./secuenciador-controles.js";

const TYPE_OPTIONS = Object.entries(EFFECTS).map(([value, { label }]) => ({ value, label }));
// Las perillas dicen su nivel; el tiempo del delay, la figura
const formatOf = (type, index) => (type === "delay" && index === 0 ? (value) => DELAY_NAMES[value] : String);

export function createEffects({ mix, room, onChange, undo }) {
  const el = document.createElement("div");
  el.className = "efectos";
  el.innerHTML = `
    <section class="secuenciador__card">
      <h2 class="secuenciador__card-title">Reverb de las capas</h2>
      <div data-room></div>
      <p class="efectos__hint">Es el de la perilla "reverb" de cada capa.</p>
    </section>
    <div class="efectos__list" data-returns></div>
    <button class="btn btn--ghost btn--block" type="button" data-add>Agregar envío</button>`;
  el.querySelector("[data-room]").append(room);
  const list = el.querySelector("[data-returns]");
  const addBtn = el.querySelector("[data-add]");

  function card(settings, index) {
    const letter = SEND_LETTERS[index];
    const box = document.createElement("section");
    box.className = "secuenciador__card";
    box.innerHTML = `<h2 class="secuenciador__card-title">Envío ${letter}</h2>`;

    const type = createPanelSelect({
      label: "efecto",
      ariaLabel: `Efecto del envío ${letter}`,
      options: TYPE_OPTIONS,
      defaultValue: settings.type,
      onChange: (value) => {
        const { level, muted, pan } = settings;
        mix.returns[index] = { ...newReturn(value), level, muted, pan };
        render();
        list.querySelectorAll("select")[index].focus();
        onChange();
      },
    });

    const knobs = document.createElement("div");
    knobs.className = "secuenciador__knob-row";
    EFFECTS[settings.type].params.forEach(({ label }, i) => {
      const field = document.createElement("div");
      field.className = "secuenciador__panel-field secuenciador__fx-field";
      field.innerHTML = `<span class="secuenciador__panel-label">${label}</span>`;
      let ready = false;   // al crearla avisa su valor: eso no es un cambio
      const knob = createKnob({
        min: 0,
        max: PARAM_MAX,
        defaultValue: settings.params[i],
        ariaLabel: `${label} — envío ${letter}`,
        extraClass: "secuenciador__volume-knob--lg",
        formatValue: formatOf(settings.type, i),
        onChange: (value) => {
          if (!ready || settings.params[i] === value) return;
          settings.params[i] = value;
          onChange();
        },
      });
      ready = true;
      field.append(knob.el);
      knobs.append(field);
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--ghost btn--block";
    remove.textContent = `Quitar el envío ${letter}`;
    remove.addEventListener("click", () => {
      const before = structuredClone(mix);
      removeReturn(mix, index);
      render();
      addBtn.focus();
      onChange();
      undo(`Envío ${letter} quitado.`, () => {
        Object.assign(mix, before);
        render();
        onChange();
      });
    });

    box.append(type.el, knobs, remove);
    return box;
  }

  function render() {
    list.replaceChildren(...mix.returns.map(card));
    addBtn.hidden = mix.returns.length >= SENDS_MAX;
  }

  addBtn.addEventListener("click", () => {
    // El primero que todavía no esté, para no repetir
    const type = Object.keys(EFFECTS).find((key) => mix.returns.every((item) => item.type !== key)) ?? "reverb";
    mix.returns.push(newReturn(type));
    render();
    onChange();
    list.lastElementChild.querySelector("select").focus();
  });

  render();
  return { el };
}
