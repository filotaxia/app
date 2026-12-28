/* ============================================
   Utils — Story
   ============================================ */

// La historia de un terrario con sus fechas al día. Si el terrario tiene la
// fecha en que se creó (specs.creado, se carga en el panel), la historia
// termina con "Fue creado hace X días y grabado hace Y días.", en lugar del
// "Tiene N días de vida." escrito a mano (que queda viejo). Sin esa fecha,
// va como está.

import { daysBetween } from "./dates.js";

const days = (n) => (n === 1 ? "1 día" : `${n} días`);

export function storyWithAges(story, created, recorded, today) {
  if (!story || !created || !recorded) return story;
  const age = daysBetween(created, today);
  const sinceRecording = daysBetween(recorded, today);
  if (!(age >= 0 && sinceRecording >= 0)) return story;   // fecha futura o mal escrita
  const base = story.replace(/\s*Tiene \d+ días de vida\.?/i, "").trim();
  return `${base} Fue creado hace ${days(age)} y grabado hace ${days(sinceRecording)}.`;
}
