// Shared dimensions for rendering, colliders, sound, light and navigation.
// Local +Z faces the garden. Tea and bath entrances open on the north side.
export const stepLength = .39; // metres between successive footfalls
// The near edge stays on the tabletop at z = -5.88.
export const studioKeyboard = { z: -5.67, width: .88, depth: .39 };
export const wings = [
  { name: "独立工作室", key: "atelier", x: 22, z: -6, d: 10, entry: 1 },
  { name: "日式茶室", key: "matcha", x: 12, z: 9.5, d: 8, entry: -1 },
  { name: "温泉馆", key: "hinoki", x: -20, z: 5, d: 10, entry: -1 },
];
export function wingAt(x, z, pad = 0) {
  return wings.findIndex(
    (w) => Math.abs(x - w.x) <= 4.5 + pad && Math.abs(z - w.z) <= w.d / 2 + pad,
  );
}
export function covered(x, z) {
  return (
    (x >= 4 && x <= 23.25 && Math.abs(z - 4.55) < 1.23) ||
    (Math.abs(x - 22) < 1.23 && z >= -1 && z <= 4.55) ||
    (x >= -21.23 && x <= 2.2 && Math.abs(z + 1.27) < 1.23)
  );
}
export const posts: number[][] = [];
for (const x of [7.45, 10.03, 14, 17.25, 19.75, 23.15])
  for (const z of [3.38, 5.72]) posts.push([x, z]);
for (const x of [20.83, 23.17])
  for (const z of [-0.6, 1.38]) posts.push([x, z]);
for (const x of [-21.26, -18.42, -14.1, -11.25, -8.23, -3.82, -0.62, 1.48])
  for (const z of [-2.44, -0.1]) posts.push([x, z]);
export const solids: number[][] = [];
for (const w of wings) {
  for (const sign of [-1, 1]) {
    solids.push([w.x + 4.5 * sign, w.z, 0.17, w.d]);
    solids.push([w.x + 2.96 * sign, w.z + (w.entry * w.d) / 2, 3.08, 0.16]);
  }
  solids.push([w.x, w.z - (w.entry * w.d) / 2, 9, 0.19]);
}
solids.push(
  [22, -5.26, 4.82, 1.24],
  [22, -10.43, 8.36, 0.9],
  [18.05, -8.47, 0.94, 1.7],
  [25.95, -8.47, 0.94, 1.7],
  [12, 10.22, 3.96, 1.15],
  [8.42, 11.4, 1, 2.13],
  [15.59, 11.38, 1.02, 2.12],
  [-20, 6.61, 5.53, 3.28],
  [-23.91, 1.67, 0.96, 2.56],
  [-16.12, 1.67, 0.96, 2.56],
  [-23.26, 3.51, 2.45, 0.14],
  [-16.74, 3.51, 2.45, 0.14],
  [-20, 9.46, 7.45, 0.85],
);
for (let i of [-1, 1]) {
  solids.push(
    [22 + i * 1.13, -6.48, 1, 0.85],
    [12 + i * 0.97, 9.13, 0.92, 0.84],
  );
}
for (let [x, z] of posts) solids.push([x, z, 0.14, 0.14]);
