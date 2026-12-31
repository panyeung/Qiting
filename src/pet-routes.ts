import { Plan, height, point, stairs, type Spot, type Rect } from "./nav";
import { covered, wingAt } from "./layout";
import type { State } from "./life";

export type Position = Pick<Spot, "x" | "z"> & { y?: number; l?: number };
export type Obstacle = Position & { radius: number };
export const distance = (a: Position, b: Position) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const entry = (p: Spot) =>
  !p.l && Math.abs(p.x - 4) < 1.8 && Math.abs(p.z + 5) < 0.9;
// The east gallery's roof starts over its first board, not the adjacent
// stone path. Keep enough space under the eaves for a curled-up animal.
const gallery = (x: number, z: number) =>
  covered(x, z) && (x < 4 || x >= 4.985);
const roof = (p: Spot) =>
  !!p.l ||
  gallery(p.x, p.z) ||
  wingAt(p.x, p.z) >= 0 ||
  (p.z < -5 && p.x >= -9.4 && p.x < 16 && p.z >= -14) ||
  (p.x > 8 && p.x < 16 && p.z < 0 && p.z >= -5);
export const sheltered = (p: Spot) =>
  roof(p) &&
  roof(point(p.x + 0.5, p.z, p.l)) &&
  roof(point(p.x - 0.5, p.z, p.l)) &&
  roof(point(p.x, p.z + 0.5, p.l)) &&
  roof(point(p.x, p.z - 0.5, p.l));
export const fromResident = (p: Position) =>
  point(p.x, p.z, p.l ?? Number(p.y > 4));

// Route on a private copy of the resident grid. Extra reservations must not
// change the door, stairs, paired activities or accessible areas for walkers.
export function petGrid(
  plan: Plan,
  items: State["items"],
  scenery: Obstacle[],
) {
  // Plan.block already adds 43 cm. Keep extra space for turning on the
  // southern lawn, but leave the east gallery usable beside the shrubs.
  const bounds: Rect[] = scenery.map((b) => {
    const size = 2 * b.radius + (b.z > 14 ? 0.76 : 0.16);
    return { ...point(b.x, b.z), w: size, d: size, a: 0 };
  });
  for (const item of items)
    if (item.k === 8)
      bounds.push({ ...item, w: 2 * item.size, d: 0.21 * item.size });
  for (const x of [7.05, 18.32])
    for (const z of [6.5, 11.5])
      bounds.push({ ...point(x, z), w: 0.58, d: 0.58, a: 0 });
  // Enter the west stoop from its foot, never through an exposed side.
  for (const z of [-5, -3])
    bounds.push({ ...point(-6.35, z), w: 1.46, d: 0.08, a: 0 });
  return plan.restricted(bounds);
}

export function narrow(plan: Plan, p: Spot) {
  return !p.l && (stairs(p.x, p.z) || !!plan.flightAt(p));
}

// Use the rendered finishes for contact. Resident navigation also assigns a
// nominal walking height to grass and ramps, which is too high for small paws.
export function surface(plan: Plan, p: Spot, feet = false) {
  const { x, z, l } = p;
  if (plan.flightAt(p)) return plan.height(p, feet);
  if (l) return plan.onDeck(x, z) ? 4.52 : 4.5115;
  const wing = wingAt(x, z);
  if (wing >= 0)
    return wing === 1 && Math.abs(x - 12) < 4.3 && Math.abs(z - 9.5) < 3.75
      ? 0.328
      : 0.28;
  if (
    (Math.abs(x - 12) < 1.43 && z > 5.08 && z < 5.5) ||
    (Math.abs(x + 20) < 1.43 && z > -0.42 && z < 0) ||
    (Math.abs(x - 22) < 1.43 && z > -1 && z < -0.58)
  )
    return 0.24;
  if (Math.abs(x - 6) < 0.96 && z < -12.22 && z > -12.82) return 4.51;
  if (x >= -7.3 && x < -5.6 && Math.abs(z + 4) <= 1) {
    const step = Math.max(0, Math.min(3, Math.round((x + 7.06) / 0.38)));
    return 0.295 + step * 0.17;
  }
  const h = height(p, feet);
  if (h !== 0.14) {
    if (stairs(x, z)) return h - 0.01;
    if (h === 0.92) return 0.9115;
    if (Math.abs(x + 6) < 1.24 && z >= 0.9 && z <= 13.1) return h - 0.009;
    return h;
  }
  if (Math.abs(x + 1) < 5.55 && Math.abs(z - 15) < 0.81) return 0.168;
  if (
    x <= 2.48 &&
    x >= -19.48 &&
    Math.abs(z + 1.25 - 0.28 * Math.sin(Math.round(2 - x) * 0.6)) < 0.93
  )
    return 0.16;
  if (gallery(x, z)) return 0.132;
  if (
    (Math.abs(x - 4) < 1.5 && z >= -1.05) ||
    (Math.abs(x - 16.65) < 0.64 && z >= 1.43 && z <= 12.18) ||
    (Math.abs(z - 12.3) < 0.62 && x >= 5.62 && x <= 16.04)
  )
    return 0.12;
  return 0.01;
}
