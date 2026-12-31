import { atRest, pairs } from "./routine";
import type { Travel } from "./travel";

// One short exchange before the five-second credit. A restored session
// starts with jointTime zero but keeps its credit, so it must not replay.
export function studioGlance(travel: Travel, i: number, filming: boolean) {
  const { joint, jointTime, credited } = travel.rhythm;
  if (pairs[joint] !== "atelier" || filming || credited) return 0;
  const elapsed = jointTime - 0.65 - i * 0.55;
  if (elapsed <= 0 || elapsed >= 3) return 0;
  const { walkers } = travel;
  if (!walkers.every(w => w.active && atRest(w))) return 0;

  // Both keyboards face +Z. Use the occupied desks, not the order of
  // residents, and keep the turn small so their hands stay on the keys.
  const dx = walkers[1 - i].active.target.x - walkers[i].active.target.x;
  return Math.sign(dx) * 0.45 * Math.sin(Math.PI * elapsed / 3) ** 2;
}
