// Metres, north is -Z. Keep the original 60 × 50 m court inside the ring.
import { CatmullRomCurve3, Vector3 } from "three";
const { sin, cos, hypot, exp, abs, min, max } = Math;
export const sea = -4.5;
export function smooth(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function shore(x: number, z: number) {
  const a = Math.atan2(z, x);
  return (
    445 +
    23 * sin(4 * a + 0.7) +
    19 * sin(7 * a) +
    11 * sin(13 * a + 0.4) +
    6 * cos(23 * a) -
    hypot(x, z)
  );
}
export const lake = (x: number, z: number) => hypot(x / 61, (z + 85) / 39);
export function elevation(x: number, z: number) {
  const d = shore(x, z),
    r = hypot(x, z);
  if (d < -15) return sea - 3;
  const peak = (u, v, w, h) => exp(-(((x - u) / w) ** 2 + ((z - v) / h) ** 2));
  const ridges =
    80 * peak(-160, -252, 126, 82) +
    108 * peak(75, -293, 84, 78) +
    47 * peak(265, -116, 74, 127) +
    32 * peak(-294, 68, 68, 128) +
    22 * peak(159, 161, 99, 77);
  const fold =
    sin(x * 0.061 + sin(z * 0.09)) * cos(z * 0.058) +
    0.44 * sin(0.17 * x + 0.06 * z);
  const hills =
    (ridges * (0.94 + 0.085 * fold) + 5 + fold * 2.2) * smooth(104, 197, r);
  const base =
    1.35 + 1.65 * peak(-81, -73, 32, 50) + 0.7 * peak(68, -25, 35, 33);
  const cliff = smooth(131.6, 133.4, -z) * 5.05 * (1 - smooth(13, 39, abs(x)));
  const basin = smooth(0.9, 1.13, lake(x, z));
  const garden = smooth(0, 13, max(abs(x) - 30, abs(z) - 25));
  const land =
    (-1.2 + (base + 1.2) * basin + cliff + hills) * garden -
    0.06 * (1 - garden);
  const flat = (1 - smooth(6, 16, abs(x))) * (1 - smooth(2, 4, abs(z + 127)));
  if (flat > 0) return land * (1 - flat) + 1.74 * flat;
  return (
    sea +
    min(land - sea, (d - 3) * 0.18, 1.15 + (land - sea) * smooth(11, 65, d))
  );
}
export const route = new CatmullRomCurve3(
  [
    [4, 27],
    [7, 36],
    [32, 41],
    [58, 22],
    [66, -18],
    [74, -51],
    [78, -87],
    [63, -119],
    [28, -132],
    [0, -127],
    [-31, -133],
    [-65, -116],
    [-79, -83],
    [-82, -61],
    [-74, -30],
    [-62, 12],
    [-109, 75],
    [-145, 143],
    [-143, 232],
    [-96, 301],
    [-45, 352],
    [3, 439],
    [60, 345],
    [88, 240],
    [69, 143],
    [38, 81],
    [2, 57],
    [-4, 39],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
  "centripetal",
);
route.arcLengthDivisions = 3000;
export const length = route.getLength();
export const wrap = (s: number) => ((s % length) + length) % length;
export function trail(s: number, offset = 0) {
  const t = wrap(s) / length,
    p = route.getPointAt(t),
    dir = route.getTangentAt(t);
  p.x += dir.z * offset;
  p.z -= dir.x * offset;
  p.y = elevation(p.x, p.z) + 0.085;
  return p;
}
export const stops = [
  { name: "庭门", tag: "松风归径", x: 4, z: 27, dx: -3, dy: 3.6, dz: 12 },
  { name: "花圃", tag: "东坡花田", x: 66, z: -18, dx: -12, dy: 5, dz: 4 },
  { name: "飞瀑", tag: "竹林听水", x: 0, z: -127, dx: 4, dy: 4, dz: 16 },
  { name: "湖畔", tag: "西岬望湖", x: -79, z: -83, dx: -14, dy: 4.5, dz: 5 },
  { name: "海岸", tag: "南湾灯塔", x: 3, z: 439, dx: 3, dy: 4.5, dz: -18 },
].map((v) => {
  let s = 0,
    best = Infinity;
  for (let i = 0; i < length; i += 0.4) {
    const p = trail(i),
      d = hypot(p.x - v.x, p.z - v.z);
    if (d < best) {
      s = i;
      best = d;
    }
  }
  return { ...v, s };
});
export const seasons = ["自动", "春", "夏", "秋", "冬"];
export function random(seed: number) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
