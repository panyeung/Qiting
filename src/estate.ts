import { finish as finishSurface } from "./weather";
import { furnish } from "./pavilions";
import {
  timber,
  woods,
  linen,
  upholstery,
  padGeometry,
  panel,
  surfaceFrame,
  waterSurface,
} from "./upholstery";
import type { Walker } from "./travel";
import { covered, wingAt } from "./layout";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  world,
  base,
  roof,
  eaves,
  upper,
  walls,
  screen,
  garden,
  group,
  rand,
} from "./art";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { cos, sin, PI } = Math;
const textures: Record<string, string> = (window as any).QitingMaps || {};
const loader = new T.TextureLoader();
export const ready: Promise<any>[] = [];
// Bound concurrent image decodes on devices which retain the original
// bitmap until after the resized source has reached the graphics driver.
const lanes = [Promise.resolve(), Promise.resolve()];
let slot = 0;
function material(name, size, tint) {
  let m = new T.MeshStandardMaterial({ color: tint, roughness: 1 });
  for (let [key, suffix] of [
    ["map", "diff"],
    ["normalMap", "nor_gl"],
    ["roughnessMap", "rough"],
  ]) {
    const startup = (window as any).QitingBoot;
    if (startup?.safe && key !== "map") continue;
    let file = name + "_" + suffix + ".jpg";
    const load = () =>
      loader
        .loadAsync(textures[file] || "maps/" + file)
        .then((t) => {
          if (startup?.mobile || startup?.safe) {
            const layer = document.createElement("canvas");
            layer.width = layer.height = startup.safe ? 256 : 512;
            const ctx = layer.getContext("2d");
            if (ctx) {
              ctx.drawImage(t.image, 0, 0, layer.width, layer.height);
              t.image = layer;
              t.needsUpdate = true;
            }
          }
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.repeat.setScalar(1 / size);
          t.anisotropy = 4;
          if (key === "map") t.colorSpace = T.SRGBColorSpace;
          m[key] = t;
          m.needsUpdate = true;
        })
        .catch(() => console.warn("Missing material", file));
    if (startup?.mobile || startup?.safe) {
      const lane = slot++ % (startup.safe ? 1 : 2);
      ready.push((lanes[lane] = lanes[lane].then(load)));
    } else ready.push(load());
  }
  m.normalScale.setScalar(0.52);
  m.name = name;
  return m;
}
const oak = material("wood_floor", 3.2, 0xffeed5),
  stone = material("stone_wall_02", 3.5, 0xfff4e6),
  plaster = material("plastered_wall_02", 4, 0xfff5df),
  rough = material("rocky_terrain_02", 3, 0xecebe0);
const glass = new T.MeshPhysicalMaterial({
  color: 0x99c8c1,
  transparent: true,
  opacity: 0.23,
  roughness: 0.11,
  side: T.DoubleSide,
  depthWrite: false,
});
finishSurface(stone, "stone");
finishSurface(oak, "oak");
finishSurface(plaster, "plaster");
finishSurface(glass, "glass");
const bulb = new T.MeshStandardMaterial({
  color: 0xffeac5,
  emissive: 0xffb752,
  emissiveIntensity: 0.85,
});
export let pond: T.Mesh;
const water = new T.MeshStandardMaterial({
  color: 0x338d8c,
  roughness: 0.18,
  metalness: 0.13,
});
const steamWater = water.clone();
steamWater.color.setHex(0x78b5a6);
waterSurface(water, false);
waterSurface(steamWater, true);
const tim = 0x673e2b,
  cedar = 0xb67a4f,
  black = 0x302d2a,
  slate = 0x303c42,
  sand = 0xe6d5b6,
  silk = 0xfff2d9;
const pad = padGeometry(),
  box = new T.BoxGeometry(),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 18),
  sphere = new T.SphereGeometry(0.5, 14, 10),
  rock = new T.IcosahedronGeometry(0.5, 0),
  leaf = new T.IcosahedronGeometry(0.5, 1),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
// Continuous rounded normals keep the sun moving smoothly over the irregular crowns.
const crown = leaf.getAttribute("position"),
  crownNormal = leaf.getAttribute("normal");
for (let i = 0; i < crown.count; i++) {
  const x = crown.getX(i),
    y = crown.getY(i),
    z = crown.getZ(i);
  const bump =
    1 +
    0.105 * sin(11 * x + 3 * y) * cos(13 * z - 6 * y) +
    0.052 * sin(17 * y + 8 * z);
  crown.setXYZ(i, x * bump, y * bump, z * bump);
  crownNormal.setXYZ(i, 2 * x, 2 * y, 2 * z);
}
let batches = new Map<T.Group, Map<any, T.BufferGeometry[]>>();
function shape(
  p,
  g,
  x,
  y,
  z,
  w,
  h,
  d,
  col,
  rx = 0,
  ry = 0,
  rz = 0,
  finish?: T.Material,
) {
  let geo = g.index ? g.toNonIndexed() : g.clone();
  geo.scale(w, h, d);
  geo.rotateX(rx);
  geo.rotateY(ry);
  geo.rotateZ(rz);
  geo.translate(x, y, z);
  const dyed = typeof col === "number";
  const key = dyed ? finish || (woods.has(col) ? timber : 0) : col;
  if (!batches.has(p)) batches.set(p, new Map());
  let m = batches.get(p);
  if (!m.has(key)) m.set(key, []);
  let pos = geo.attributes.position,
    uv = geo.attributes.uv as T.BufferAttribute,
    n = geo.attributes.normal;
  if (dyed) {
    let a = new Float32Array(pos.count * 3),
      color = new T.Color(col);
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
    geo.setAttribute("color", new T.BufferAttribute(a, 3));
    if (!key) geo.deleteAttribute("uv");
  }
  if (key && col !== glass)
    for (let i = 0; i < pos.count; i++) {
      let hor = Math.abs(n.getY(i)) > 0.61;
      const a = Math.abs(n.getX(i)) > 0.61 ? pos.getZ(i) : pos.getX(i);
      const b = hor ? pos.getZ(i) : pos.getY(i);
      const vertical = key === timber && h > Math.max(w, d);
      uv.setXY(i, vertical ? b : a, vertical ? a : b);
    }
  m.get(key).push(geo);
}
const B = (p, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
  shape(p, box, x, y, z, w, h, d, col, rx, ry, rz);
const C = (p, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
  shape(p, cyl, x, y, z, w, h, d, col, rx, ry, rz);
const S = (p, x, y, z, w, h, d, col) => shape(p, sphere, x, y, z, w, h, d, col);
const R = (p, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
  shape(p, round, x, y, z, w, h, d, col, rx, ry, rz);
const U = (p, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
  shape(p, pad, x, y, z, w, h, d, col, rx, ry, rz, upholstery);
const L = (p, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
  shape(p, box, x, y, z, w, h, d, col, rx, ry, rz, linen);
function beam(p, a, b, r, c) {
  let dir = b.clone().sub(a),
    mid = b.clone().lerp(a, 0.5),
    g = cyl.clone();
  g.scale(r, dir.length(), r);
  g.applyQuaternion(
    new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()),
  );
  shape(p, g, mid.x, mid.y, mid.z, 1, 1, 1, c);
}
const gardenFine = group(garden),
  interior = group(base),
  loft = group(upper),
  spa = group(garden),
  bridge = group(garden);
export const pendants = group(interior);
pendants.name = "Pendants";
const doorL = group(walls),
  doorR = group(walls);
for (let [obj, name] of [
  [world, "Qiting"],
  [garden, "Garden"],
  [base, "Ground_floor"],
  [upper, "Upper_floor"],
  [walls, "Lower_glazing"],
  [screen, "Upper_glazing"],
  [roof, "Roof"],
  [eaves, "Canopy"],
  [gardenFine, "Planting"],
  [interior, "Living"],
  [loft, "Suites"],
  [spa, "Onsen"],
  [bridge, "Bridge"],
  [doorL, "Sliding_L"],
  [doorR, "Sliding_R"],
] as const)
  obj.name = name;
const g = garden;
B(g, 0, -0.91, 0, 60, 1.5, 50, stone);
B(g, 0, -0.09, 0, 60, 0.2, 50, 0x849757);
for (let i = -1; i <= 1; i += 2) {
  B(g, 29.7 * i, 0.77, 0, 0.18, 1.54, 49, tim);
  B(g, 29.7 * i, 1.61, 0, 0.42, 0.17, 49, slate);
}
B(g, 0, 1, -24.6, 60, 2, 0.24, stone);
B(g, 0, 2.08, -24.6, 60, 0.17, 0.44, slate);
for (let x of [-13.6, 18.5]) {
  B(g, x, 0.64, 24.6, 32 - 5 * (x > 0 ? 2 : 1), 1.28, 0.2, plaster);
  B(g, x, 1.31, 24.6, 32 - 5 * (x > 0 ? 2 : 1), 0.18, 0.4, slate);
}
const canopies = [group(g), group(g), group(g)];
canopies.forEach((p, i) => (p.name = "Canopy_season_" + i));
function tree(x, z, h, palette = 0) {
  let pal = [
    [0x235740, 0x386748, 0x618350, 0x85964d],
    [0xd67678, 0xef9a9c, 0xffcaca, 0xffdbd0],
    [0x8f3428, 0xc55231, 0xe38036, 0xe9a240],
  ][palette];
  beam(g, V(x, 0, z), V(x + 0.11 * h, 0.62 * h, z), 0.065 * h, 0x4e382b);
  for (let i = 0; i < 9; i++) {
    let a = i * 2.4,
      l = (i < 6 ? 0.296 : 0.14) * h,
      px = x + l * sin(a),
      pz = z + l * cos(a),
      y = h * (0.52 + i * 0.046 + rand() * 0.1);
    beam(g, V(x + 0.06 * h, h * 0.36, z), V(px, y, pz), 0.032 * h, 0x594332);
    for (let j = 0; j < 4; j++) {
      let w = h * (0.31 + rand() * 0.16),
        c = pal[Math.min(3, Math.floor(rand() * 2 + j * 0.6))];
      shape(
        canopies[palette],
        leaf,
        px + (rand() - 0.5) * h * 0.21,
        y + j * h * 0.04,
        pz + (rand() - 0.5) * h * 0.24,
        w,
        w * (palette ? 0.62 : 0.44),
        w * 0.93,
        c,
        rand() * 0.28,
        a,
        rand() * 0.23,
      );
    }
  }
}
for (let i = 0; i < 16; i++)
  tree(-28 + i * 3.65, -20.5 - rand() * 2, 5 + rand() * 6, i % 7 === 2 ? 1 : 0);
for (let j of [-1, 1])
  for (let i = 0; i < 10; i++)
    tree(
      j * (28.7 + rand() * 0.55),
      -16 + i * 4,
      4.5 + rand() * 2.5,
      i % 6 === 2 ? 2 : 0,
    );
tree(-10.2, 0.9, 6.9, 1);
tree(18.45, 1.32, 7.4, 2);
tree(-13.2, 14.8, 7.4, 1);
tree(20.1, 17.9, 6.2);
tree(-23, -1, 5.3, 2);
tree(-10, 19, 5);
tree(2, -21, 6.5);
const shoreline = group(g);
shoreline.name = "Waterfront planting";
export const lawnObstacles: { x: number; z: number; radius: number }[] = [];
function shrub(x, z, w) {
  if (covered(x, z) || wingAt(x, z, 1.4) >= 0) return;
  lawnObstacles.push({ x, z, radius: w * 0.55 });
  shape(
    Math.abs(x + 6) < 9 && Math.abs(z - 7) < 6 ? shoreline : g,
    leaf,
    x,
    w * 0.28,
    z,
    w,
    w * 0.78,
    w,
    rand() > 0.4 ? 0x44733e : 0x789344,
    0,
    rand() * 5,
  );
  for (let j = 0; j < 4; j++)
    shape(
      gardenFine,
      rock,
      x + (rand() - 0.5) * w * 0.65,
      w * 0.59,
      z + (rand() - 0.5) * w * 0.6,
      w * 0.28,
      w * 0.24,
      w * 0.27,
      j % 3 ? 0x8aa34a : 0xdca089,
    );
}
for (let i = 0; i < 140; i++) {
  let x = rand() * 55 - 27,
    z = rand() * 45 - 22;
  if (Math.abs(x) > 19 || z < -16 || (z > 16 && Math.abs(x - 4) > 5))
    shrub(x, z, 1 + rand() * 2.1);
}
for (let i = 0; i < 38; i++) {
  let x = 8.5 + rand() * 8,
    z = 2.65 + rand() * 0.93;
  shrub(x, z, 0.6 + rand() * 0.92);
}
function lamp(p, x, z, y = 0) {
  B(p, x, y + 0.42, z, 0.24, 0.84, 0.24, black);
  B(p, x, y + 0.94, z, 0.45, 0.49, 0.45, bulb);
  for (let a of [-0.22, 0.22])
    for (let b of [-0.22, 0.22])
      B(p, x + a, y + 0.94, z + b, 0.045, 0.54, 0.045, tim);
  for (const v of [-0.105, 0.105]) {
    B(p, x, y + 0.94 + v, z, 0.473, 0.016, 0.473, 0x6e4727);
    for (const side of [-0.23, 0.23]) {
      B(p, x + v, y + 0.94, z + side, 0.012, 0.47, 0.012, 0x775030);
      B(p, x + side, y + 0.94, z + v, 0.012, 0.47, 0.012, 0x775030);
    }
  }
  B(p, x, y + 0.69, z, 0.55, 0.06, 0.55, tim);
  B(p, x, y + 1.157, z, 0.64, 0.04, 0.64, 0x956543);
  B(p, x, y + 1.22, z, 0.73, 0.11, 0.73, slate);
  B(p, x, y + 1.34, z, 0.39, 0.14, 0.39, slate);
}
for (let i = 0; i < 22; i++)
  B(g, 4, 0.06, 23 - i * 1.12, 3, 0.12, 1.05, i % 3 ? 0xc7beaa : 0xaba28f);
for (let i = 0; i < 6; i++)
  for (let j of [-1, 1]) lamp(g, 4 + j * 1.97, 22 - i * 3.8);
for (let i = 0; i < 22; i++)
  B(
    g,
    2 - i,
    0.08,
    -1.25 + 0.28 * sin(i * 0.6),
    0.96,
    0.16,
    1.86,
    i % 2 ? 0xbfb8a1 : 0xd3c5ac,
  );
for (let i of [-1, 1]) {
  B(g, 4 + i * 2.2, 1.72, 23, 0.37, 3.44, 0.37, tim);
  B(g, 4 + i * 2.2, 0.26, 23, 0.56, 0.52, 0.56, stone);
}
B(g, 4, 3.15, 23, 6.8, 0.29, 0.38, tim);
B(g, 4, 3.57, 23, 7.2, 0.43, 2.4, slate);
for (let i = 0; i < 11; i++)
  B(g, -6, 0.07, -0.3 + i * 1.5, 2, 0.14, 1.36, 0xb2ac9b);
C(g, -6, 0.15, 7, 16.4, 0.07, 10.6, water);
for (let i = 0; i < 84; i++) {
  let a = (i * PI) / 42,
    x = -6 + 8.19 * sin(a),
    z = 7 + 5.27 * cos(a);
  if (Math.abs(x + 6) < 1.2) continue;
  let h = 0.43 + rand() * 0.92;
  shape(g, rock, x, 0.23, z, 1.58, h, 1.36, rough, rand(), a, rand());
  if (i % 3 === 0) shrub(x, 0.55 * cos(a) + z, 0.91 + rand());
  if (i % 12 === 1) {
    const fx = x * 0.84 - 0.96,
      fz = 7 + (z - 7) * 0.81;
    for (let k = 0; k < 14; k++) {
      const alpha = (k * PI) / 3.5 + 0.31 * (k % 2),
        r = k < 7 ? 0.081 : 0.041;
      shape(
        gardenFine,
        sphere,
        fx + sin(alpha) * r,
        k < 7 ? 0.25 : 0.277,
        fz + cos(alpha) * r,
        0.088,
        0.036,
        k < 7 ? 0.164 : 0.114,
        k < 7 ? 0xffb2c0 : 0xffe8dd,
        k < 7 ? -0.44 : -0.93,
        alpha,
      );
    }
    shape(gardenFine, sphere, fx, 0.305, fz, 0.077, 0.061, 0.077, 0xf9b239);
  }
  if (i % 4 === 1)
    C(
      gardenFine,
      x * 0.84 - 0.96,
      0.203,
      7 + (z - 7) * 0.81,
      0.57,
      0.025,
      0.52,
      0x649759,
    );
}
for (let i = 0; i <= 34; i++) {
  let z = 1.05 + i * 0.35,
    y = 0.27 + 0.93 * sin((i * PI) / 34);
  B(bridge, -6, y, z, 2.42, 0.142, 0.33, cedar);
  for (let x of [-7.12, -4.88]) {
    B(
      bridge,
      x,
      y + 0.86,
      z,
      0.115,
      0.13,
      0.38,
      0x9d3c2b,
      -0.245 * cos((i * PI) / 34),
    );
    if (i % 2 === 0) {
      B(bridge, x, y + 0.45, z, 0.113, 1.02, 0.113, 0x91342a);
      B(bridge, x, y + 0.976, z, 0.17, 0.09, 0.17, black);
    }
  }
}
for (let x of [-7.6, -4.4]) for (let z of [0.56, 13.6]) lamp(g, x, z);
for (let i = 0; i < 11; i++) B(g, 4 - i, 0.083, 15, 0.94, 0.17, 1.62, 0xd5c4aa);
// End the northbound path before the wavy east-west paving at the T junction.
// Keep the south edge of the final stone aligned with the old path.
for (let i = 0; i < 10; i++) {
  const trim = i === 9 ? 0.34 : 0;
  B(
    g,
    -16,
    0.08,
    13.6 - i * 1.52 + trim / 2,
    1.54,
    0.16,
    1.43 - trim,
    0xb4aa97,
  );
}
B(spa, -16, 0.23, -9, 12, 0.46, 11, oak);
for (let i of [-1, 1]) {
  B(spa, -16 + i * 5.8, 1.63, -9, 0.2, 2.65, 11, tim);
  for (let j = 0; j < 38; j++)
    C(
      spa,
      -16 + i * 5.9,
      1.68,
      -14.3 + j * 0.28,
      0.28,
      3.4 + rand(),
      0.26,
      0x797f43,
    );
}
B(spa, -16, 1.88, -14.3, 11.8, 3, 0.42, stone);
C(spa, -16, 0.55, -8.2, 8.2, 0.24, 6.25, steamWater);
for (let i = 0; i < 34; i++) {
  let a = (i * PI) / 17;
  if (i === 0 || i === 1 || i === 33) continue;
  shape(
    spa,
    rock,
    -16 + 4.12 * sin(a),
    0.69,
    -8.2 + 3.16 * cos(a),
    1.25,
    0.97,
    1.06,
    rough,
    0.14,
    a,
    0.34,
  );
}
for (let x of [-21, -11]) for (let z of [-4.4, -11.8]) lamp(spa, x, z, 0.46);
for (let x of [-21, -16, -11]) B(spa, x, 2, -12.85, 0.23, 3.3, 0.23, tim);
B(spa, -16, 3.62, -12.92, 12.5, 0.29, 3.95, slate, 0.09);
for (let i = 0; i < 28; i++)
  B(spa, -21.65 + i * 0.42, 3.44, -12.92, 0.11, 0.12, 3.9, cedar, 0.09);
for (let i = 0; i < 2; i++)
  B(spa, -16, 0.12 + i * 0.16, -2.94 - i * 0.37, 3, 0.24, 0.52, oak);
for (let i = 0; i < 26; i++) {
  let x = -22.3 + rand() * 12;
  C(g, x, 2, -15.7, 0.11, 3 + rand() * 4, 0.11, 0x597839);
}
// L-shaped house. Each volume has its own roof and cutaway envelope.
const f = 0.91,
  u = 4.51;
// Only the oak cap should face up. A second top just 1.5 mm below it
// can win the depth test in wide shots. Keep the shared box untouched.
const slabShell = box.clone();
slabShell.setIndex(
  Array.from(box.index.array).filter((i) => box.attributes.normal.getY(i) < 1),
);
const capThickness = 0.055,
  capOffset = 0.026;
const shellHeight = 0.32 - capOffset - capThickness / 2;
function slab(p, x, z, w, d, y) {
  shape(p, slabShell, x, y - 0.32 + shellHeight / 2, z, w, shellHeight, d, tim);
  B(p, x, y - capOffset, z, w, capThickness, d, oak);
}
B(base, 6, 0.38, -9.5, 20, 0.76, 9, stone);
B(base, 12, 0.38, -2.5, 8, 0.76, 5, stone);
slab(base, 6, -9.5, 20, 9, f);
slab(base, 12, -2.5, 8, 5, f);
slab(base, 1.2, -3.95, 13.6, 2.1, f);
slab(base, 12.1, 0.96, 9.1, 1.92, f);
slab(upper, 0.5, -11, 9, 6, u);
slab(upper, 11.5, -11, 9, 6, u);
slab(upper, 6, -13.2, 2, 1.6, u);
slab(upper, 12, -5.5, 8, 5, u);
slab(upper, 12, -2, 8, 2, u);
for (let i = 0; i < 5; i++)
  B(base, 4, 0.09 + i * 0.18, -0.84 - i * 0.47, 4.38, 0.17, 0.53, oak);
for (let i = 0; i < 4; i++)
  B(base, -5.92 - i * 0.38, 0.7 - i * 0.17, -4, 0.46, 0.21, 2, oak);
function facade(p, x, y, z, w, h, n) {
  B(p, x, y + h * 0.5, z, w, h, 0.042, glass);
  for (let j = 0; j <= n; j++)
    B(p, x - w * 0.5 + (j * w) / n, y + h * 0.5, z, 0.085, h, 0.13, black);
  for (let a of [0.085, h - 0.59, h - 0.04])
    B(p, x, y + a, z, w, 0.093, 0.135, black);
}
function louver(p, x, z, y, w, h, n) {
  for (let i = 0; i <= n; i++)
    B(
      p,
      x - w / 2 + (i * w) / n,
      y + h * 0.5,
      z,
      0.079,
      h,
      0.19,
      i % 2 ? tim : cedar,
    );
}
for (let i = 0; i <= 1; i++) {
  let p = i ? upper : base,
    q = i ? screen : walls,
    y = i ? u : f,
    h = i ? 3.18 : 3.56;
  B(p, 6, y + h / 2, -14, 20, h, 0.21, plaster);
  for (const [lo, hi] of i
    ? [
        [-14, -10.65],
        [-8.55, -8],
      ]
    : [
        [-14, -11.94],
        [-9.7, -8.04],
        [-5.88, -5],
      ])
    B(q, -4, y + h / 2, (lo + hi) / 2, 0.21, h, hi - lo, plaster);
  B(q, 16, y + h / 2, i ? -8.5 : -7, 0.21, h, i ? 11 : 14, plaster);
  for (let x of [-3.9, 2, 8, 15.9])
    B(p, x, y + h / 2, -13.84, 0.2, h, 0.2, tim);
  for (let x of [8.12, 15.87])
    B(q, x, y + h / 2, i ? -5.56 : -2.5, 0.15, h, 5, glass);
  for (let j = 0; j <= 4; j++)
    for (let x of [8.12, 15.87])
      B(q, x, y + h / 2, (i ? -8 : -5) + j * 1.25, 0.16, h, 0.16, tim);
  if (i) {
    facade(q, 9.1, y, -3, 2.2, h, 2);
    facade(q, 14.1, y, -3, 3.8, h, 3);
  } else facade(q, 12, y, 0, 8, h, 6);
  louver(q, 14.8, i ? -2.83 : 0.17, y, 1.9, h, 10);
  if (i) {
    facade(q, 2, y, -8, 12, h, 9);
    louver(q, -2.5, -7.8, y, 2.45, h, 12);
  }
}
facade(walls, -0.7, f, -5, 6.6, 3.57, 5);
facade(walls, 6.7, f, -5, 2.6, 3.57, 2);
facade(screen, 2, u, -5, 12, 3.17, 8);
for (const x of [-3.54, 2.06, 5.91, 7.54])
  panel(walls, x, f + 1.77, -5.19, 0.68, 3.25, 0xf1dfbc);
for (const x of [-3.5, 7.5, 8.53, 15.45])
  panel(screen, x, u + 1.56, x < 8 ? -5.19 : -3.19, 0.77, 2.91, 0xe4d1ae);
for (let x of [-4, 8]) B(screen, x, u + 1.6, -6.5, 0.1, 3.2, 3, glass);
for (let x of [-4, 2.6, 5.4, 8])
  B(walls, x, 4.26, -4.91, 0.21, 6.72, 0.24, tim);
for (let side of [-1, 1]) {
  let door = side === 1 ? doorR : doorL;
  facade(door, 4 + side * 0.7, f, -4.93, 1.4, 3.48, 1);
  B(door, 4 + side * 0.14, 2.29, -4.81, 0.051, 0.63, 0.057, cedar);
}
louver(walls, -3.3, -4.71, f, 1.12, 3.56, 6);
for (let z of [-1.08]) {
  B(upper, 12, u + 0.54, z, 8, 1.04, 0.045, glass);
  B(upper, 12, u + 1.06, z, 8, 0.077, 0.095, black);
  for (let x = 8; x <= 16; x += 2)
    B(upper, x, u + 0.53, z, 0.061, 1.07, 0.085, black);
}
for (let z of [-5.06, -0.07]) {
  let x = z < -1 ? 2 : 12,
    w = z < -1 ? 12 : 8;
  B(eaves, x, u - 0.09, z, w + 0.9, 0.27, 1.93, tim);
  B(eaves, x, u - 0.19, z + 0.93, w + 0.9, 0.046, 0.075, bulb);
  B(eaves, x, u + 0.06, z, w + 1, 0.09, 2, slate);
}
function canopy(x, z, w, d, y) {
  let dh = d / 2,
    ang = 0.195,
    k = Math.tan(ang);
  for (let sign of [-1, 1]) {
    let a = ang * sign,
      cz = z + (sign * dh) / 2,
      cy = y + (dh * k) / 2,
      len = dh / cos(a);
    B(roof, x, cy, cz, w, 0.19, len, slate, a);
    B(roof, x, cy - 0.16, cz, w - 0.19, 0.15, len - 0.12, tim, a);
    B(roof, x, y - 0.12, z + sign * dh, w, 0.25, 0.13, black);
    B(roof, x, y - 0.235, z + sign * (dh - 0.19), w - 0.5, 0.045, 0.071, bulb);
    for (let j = 0; j < w; j += 0.39)
      B(roof, x - w / 2 + j, cy + 0.12, cz, 0.039, 0.053, len, 0x506065, a);
    for (let j = 0; j < w; j += 0.46)
      B(roof, x - w / 2 + j, cy - 0.27, cz, 0.089, 0.096, len - 0.17, cedar, a);
  }
  B(roof, x, y + dh * k + 0.16, z, w + 0.26, 0.26, 0.28, slate);
}
canopy(6, -9.5, 23.6, 12.6, 7.91);
canopy(12, -3.46, 10.3, 6.72, 7.58);
for (let x of [-3.88, 8, 15.91]) B(roof, x, 8.05, -9.5, 0.14, 0.75, 8, plaster);
B(roof, 15.9, 8.22, -11.3, 1.12, 2.4, 1.64, stone);
B(roof, 15.9, 9.49, -11.3, 1.34, 0.15, 1.85, slate);
// Built-in interior details
function greenery(p, x, y, z, w = 1) {
  C(p, x, y + 0.263 * w, z, 0.55 * w, 0.526 * w, 0.55 * w, silk);
  for (let i = 0; i < 12; i++) {
    let a = i * 2.4;
    shape(
      p,
      leaf,
      x + 0.21 * w * sin(a),
      y + w * (0.63 + i * 0.056),
      z + 0.21 * w * cos(a),
      0.33 * w,
      0.58 * w,
      0.15 * w,
      i % 2 ? 0x497554 : 0x799454,
      0.24,
      a,
      0.47,
    );
  }
}
function pendant(p, x, y, z, h = 2.7) {
  C(p, x, y + h - 0.32, z, 0.024, 0.82, 0.024, black);
  S(p, x, y + h - 0.81, z, 0.65, 0.49, 0.65, bulb);
  for (let j = -2; j <= 2; j++)
    C(
      p,
      x,
      y + h - 0.81 + j * 0.087,
      z,
      0.68 - j * j * 0.042,
      0.018,
      0.68 - j * j * 0.042,
      cedar,
    );
}
function books(p, x, y, z, n = 5) {
  B(p, x, y + 1.35, z, n * 0.75, 2.7, 0.3, tim);
  for (let i = 0; i <= n; i++)
    B(p, x + (i - n / 2) * 0.75, y + 1.35, z + 0.11, 0.062, 2.7, 0.41, cedar);
  for (let j = 0; j < 6; j++) {
    B(p, x, y + 0.04 + j * 0.52, z + 0.09, n * 0.75, 0.065, 0.42, cedar);
    if (j < 5)
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 5; k++) {
          let h = 0.19 + rand() * 0.21;
          B(
            p,
            x + (i - n / 2) * 0.75 + 0.11 + k * 0.105,
            y + j * 0.52 + 0.08 + h * 0.5,
            z + 0.24,
            0.089,
            h,
            0.24,
            [0x9c5740, 0x46645d, 0xe5c695, 0x373039, 0x918961][
              Math.floor(rand() * 5)
            ],
          );
        }
  }
}
function display(p, x, y, z, w) {
  B(p, x, y, z, w, w * 0.58, 0.09, black);
  B(p, x, y, z + 0.055, w * 0.964, w * 0.54, 0.028, 0x436262);
  C(
    p,
    x + w * 0.235,
    y + w * 0.06,
    z + 0.087,
    0.186 * w,
    0.018,
    0.186 * w,
    0xf6bf75,
    PI / 2,
  );
  for (let j = 0; j < 4; j++)
    S(
      p,
      x + (j - 1.5) * 0.19 * w,
      y - w * (0.193 + 0.013 * j),
      z + 0.096 + j * 0.011,
      0.385 * w,
      (0.27 - j * 0.035) * w,
      0.021,
      j % 2 ? 0x284643 : 0x2e5450,
    );
}
function couch(p, x, y, z, col) {
  U(p, x, y + 0.32, z, 4.46, 0.53, 1.34, col);
  U(p, x, y + 0.78, z - 0.54, 4.45, 0.91, 0.4, col, -0.13);
  for (let i of [-1, 1]) {
    U(p, x + i * 2.054, y + 0.58, z, 0.36, 0.69, 1.4, col);
    U(p, x + i * 0.93, y + 0.558, z + 0.1, 1.84, 0.262, 1.03, silk);
    U(
      p,
      x + i * 1.47,
      y + 0.978,
      z - 0.11,
      0.65,
      0.65,
      0.295,
      i === 1 ? 0xc77856 : 0x62857c,
      -0.29,
      0,
      i * 0.11,
    );
  }
}
function chair(p, x, y, z, dir = 1) {
  U(p, x, y + 0.49, z, 0.87, 0.19, 0.79, sand);
  R(p, x, y + 0.81, z + 0.35 * dir, 0.82, 0.73, 0.145, tim);
  for (let a of [-1, 1])
    for (let j of [-1, 1])
      B(p, x + a * 0.32, y + 0.225, z + 0.28 * j, 0.068, 0.45, 0.068, tim);
}
function bath(p, x, y, z) {
  B(p, x, y + 0.02, z, 3.34, 0.05, 2.48, stone);
  R(p, x, y + 0.34, z, 2.44, 0.64, 1.58, 0xfff9ec);
  R(p, x, y + 0.667, z, 2.17, 0.034, 1.31, 0x9bc8c3);
  C(p, x - 1.1, y + 0.58, z, 0.082, 1.17, 0.082, black);
  B(p, x - 0.97, y + 1.13, z, 0.31, 0.088, 0.096, black);
}
const a = interior;
L(a, -0.19, f + 0.019, -9, 6.06, 0.035, 4.76, 0xa79d87);
for (let x of [-3.08, 2.7]) B(a, x, f + 0.041, -9, 0.056, 0.01, 4.66, sand);
couch(a, -0.29, f, -10.65, sand);
for (let j of [-1, 1]) {
  let x = j * 0.61 - 0.28;
  C(a, x, f + 0.26, -8.02, 0.75, 0.49, 0.75, tim);
  C(a, x, f + 0.54, -8.02, 1.25, 0.084, 1.25, oak);
  C(a, x, f + 0.67, -8, 0.18, 0.19, 0.18, silk);
}
B(a, -0.35, f + 1.57, -13.68, 4.98, 3.14, 0.53, stone);
display(a, -0.35, f + 1.89, -13.35, 3.27);
B(a, -0.35, f + 0.52, -13.32, 2.7, 0.51, 0.32, black);
B(a, -0.35, f + 0.46, -13.145, 2.49, 0.12, 0.026, bulb);
greenery(a, -3.22, f, -5.87, 1.32);
greenery(a, 2.51, f, -11, 0.96);
for (let j = 0; j < 3; j++) pendant(pendants, j - 1, f, -7.58, 2.98 + j * 0.19);
B(a, 7.82, f + 1.5, -11.85, 0.16, 3, 4.18, plaster);
B(a, 11.84, f + 0.47, -13.38, 7.31, 0.94, 1, oak);
B(a, 11.84, f + 0.98, -13.38, 7.38, 0.093, 1.1, silk);
for (let i = 0; i < 7; i++) {
  let x = 8.66 + i * 0.93;
  B(a, x, f + 0.48, -12.84, 0.91, 0.9, 0.063, cedar);
  B(a, x, f + 0.78, -12.78, 0.36, 0.055, 0.055, black);
  B(a, x, f + 2.24, -13.58, 0.895, 0.92, 0.61, plaster);
}
B(a, 11.39, f + 1.69, -13.28, 6.48, 0.047, 0.059, bulb);
R(a, 15.12, f + 1.23, -13.18, 1.32, 2.45, 1.25, 0x93928a);
B(a, 15.08, f + 1.43, -12.54, 0.046, 1.39, 0.038, black);
B(a, 11.27, f + 0.51, -10.71, 4.2, 1.02, 1.44, tim);
B(a, 11.27, f + 1.07, -10.71, 4.51, 0.1, 1.66, plaster);
for (let j of [-1, 1]) {
  C(a, 10.29 + j * 0.36, f + 1.13, -10.72, 0.53, 0.03, 0.53, black);
  pendant(pendants, 11.2 + j * 1.02, f, -10.65, 3.24);
}
C(a, 12.57, f + 1.16, -10.72, 0.76, 0.13, 0.76, sand);
for (let i = 0; i < 5; i++)
  S(
    a,
    12.58 + 0.19 * sin(i * 2.4),
    f + 1.3,
    -10.71 + 0.17 * cos(i * 2.4),
    0.245,
    0.239,
    0.245,
    i % 2 ? 0xdd5833 : 0x94ab37,
  );
B(a, 11.82, f + 0.82, -6.61, 4.28, 0.146, 1.48, oak);
for (let j of [-1, 1])
  for (let k of [-1, 1]) {
    let x = 11.82 + 1.18 * j;
    B(a, x, f + 0.4, -6.61 + k * 0.48, 0.136, 0.8, 0.136, tim);
    C(a, x, f + 0.91, -6.61 + 0.4 * k, 0.476, 0.043, 0.476, silk);
    chair(a, x, f, -6.61 + 1.26 * k, k);
  }
greenery(a, 15.2, f, -7.16);
bath(a, 13.73, f, -1.89);
B(a, 12, f + 1.42, -2.14, 0.13, 2.84, 4.14, glass);
for (let i = 0; i < 2; i++)
  for (let j = 0; j < 2; j++)
    B(
      a,
      9.22 + i * 1.47,
      f + 0.086,
      -1.37 - j * 1.69,
      1.44,
      0.17,
      1.65,
      0xb3ab76,
    );
C(a, 10, f + 0.43, -2.18, 0.55, 0.48, 0.55, black);
C(a, 10, f + 0.71, -2.18, 1.52, 0.086, 1.52, tim);
for (let j of [-1, 1])
  U(a, 10, f + 0.26, -2.18 + j * 1.22, 0.85, 0.15, 0.76, 0x68816b);
// Stairs rise from south to north through a true gap in the upper slab.
for (let j = 0; j < 20; j++) {
  let y = f + 0.18 * (j + 1),
    z = -6.22 - j * 0.31;
  B(a, 6, y - 0.09, z, 1.86, 0.18, 0.32, oak);
  for (let x of [5.08, 6.92]) {
    if (j % 2 === 0) B(a, x, y + 0.49, z, 0.041, 1, 0.041, black);
    B(a, x, y + 1, z, 0.071, 0.071, 0.39, tim, 0.526);
  }
}
function suite(x, pink) {
  let col = pink ? 0xe9a8b5 : 0xdfbd91;
  B(loft, x, u + 1.22, -13.68, 5.5, 2.44, 0.26, col);
  for (let j = -12; j <= 12; j++)
    B(
      loft,
      x + j * 0.213,
      u + 1.22,
      -13.49,
      0.047,
      2.46,
      0.1,
      pink ? 0xba7577 : cedar,
    );
  U(loft, x, u + 0.355, -11.85, 3.26, 0.71, 3.26, silk);
  U(loft, x, u + 0.782, -11.29, 3.29, 0.37, 2.28, col);
  for (let j of [-1, 1]) {
    U(loft, x + j * 0.74, u + 0.852, -12.86, 1.34, 0.39, 0.79, silk, -0.16);
    C(loft, x + j * 2.25, u + 0.41, -12.91, 0.85, 0.81, 0.85, tim);
    S(loft, x + j * 2.25, u + 1.08, -12.91, 0.52, 0.5, 0.52, bulb);
  }
  C(loft, x, u + 0.046, -9.79, 4.27, 0.08, 2.16, pink ? 0xf5d4cc : 0xe6cfaa);
  if (pink) greenery(loft, x - 2.35, u, -9.1, 0.96);
}
suite(-0.72, false);
suite(12.18, true);
for (let x of [2.33, 8.36])
  B(loft, x, u + 1.48, -11.97, 0.14, 2.96, 4, plaster);
books(loft, 3.24, u, -13.61, 1);
for (let j = 0; j < 2; j++) {
  let x = 9.28 + j * 1.7;
  B(loft, x, u + 0.47, -6.92, 1.65, 0.94, 0.79, oak);
  display(loft, x, u + 1.55, -7.13, 1.45);
  chair(loft, x, u, -5.98);
  R(loft, x, u + 0.964, -6.68, 0.86, 0.048, 0.235, slate);
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 12; k++)
      B(
        loft,
        x - 0.37 + k * 0.067,
        u + 0.994,
        -6.746 + r * 0.064,
        0.054,
        0.021,
        0.046,
        k === 11 && r === 2 ? 0xfa987d : silk,
      );
  S(loft, x + 0.57, u + 0.99, -6.68, 0.118, 0.084, 0.18, silk);
}
bath(loft, 14.53, u, -5.04);
B(loft, 13.24, u + 1.31, -5.31, 0.12, 2.62, 3.78, glass);
for (let x of [8.6, 15.4]) greenery(loft, x, u, -1.61);
for (let i = 0; i < 10; i++) {
  let x = -3.43 + i * 0.93;
  B(upper, x, u + 0.54, -7.94, 0.049, 1.08, 0.049, black);
}
B(upper, 0.61, u + 1.07, -7.94, 8.32, 0.065, 0.077, tim);
// Custom built-ins and textiles
for (let [x, col] of [
  [-0.72, 0x91754e],
  [12.18, 0xba6e82],
]) {
  U(loft, x, u + 0.992, -12.18, 3.25, 0.12, 0.39, silk);
  U(loft, x, u + 0.981, -10.68, 3.33, 0.067, 0.67, col);
  for (let j = -8; j <= 8; j++)
    B(loft, x + j * 0.18, u + 1.021, -10.68, 0.024, 0.014, 0.63, sand);
  for (let j of [-1, 1]) {
    U(
      loft,
      x + j * 0.47,
      u + 1.12,
      -12.52,
      0.8,
      0.61,
      0.32,
      col,
      -0.21,
      0,
      -j * 0.08,
    );
    C(loft, x + j * 2.25, u + 0.854, -12.91, 0.51, 0.084, 0.51, black);
    B(loft, x + j * 2.25, u + 0.49, -12.489, 0.29, 0.035, 0.053, sand);
  }
}
for (let j = 0; j < 4; j++)
  for (let sign of [-1, 1])
    B(
      a,
      -0.19,
      f + 0.044,
      -9 + sign * (2.15 - j * 0.051),
      5.8,
      0.013,
      0.022,
      0xf6eacd,
    );
for (let j of [-1, 1]) {
  C(a, -0.28 + 0.61 * j, f + 0.769, -8, 0.142, 0.01, 0.142, 0x653921);
  B(a, -0.28 + 0.61 * j, f + 0.59, -8, 0.32, 0.012, 0.32, 0xc3a889);
}
R(a, -0.27, f + 0.73, -7.89, 0.24, 0.27, 0.24, 0x4a615d);
for (let j = 0; j < 7; j++) {
  let pos = V(
    -0.27 + 0.24 * sin(j * 3.4),
    f + 0.95 + rand() * 0.32,
    -7.89 + 0.18 * cos(j * 3.4),
  );
  beam(a, V(-0.27, f + 0.77, -7.89), pos, 0.014, 0x4b7951);
  S(a, pos.x, pos.y, pos.z, 0.116, 0.093, 0.115, 0xf19b8c);
}
for (let i = 0; i < 5; i++) {
  C(
    a,
    8.9 + i * 0.28,
    f + 1.25,
    -13.15,
    0.23,
    0.393,
    0.23,
    i % 2 ? 0xffecd3 : 0x95aa9d,
  );
  C(a, 8.9 + i * 0.28, f + 1.46, -13.15, 0.25, 0.061, 0.25, tim);
}
R(a, 13.76, f + 1.25, -13.23, 0.73, 0.51, 0.46, black);
C(a, 13.76, f + 1.609, -13.24, 0.44, 0.25, 0.38, glass);
B(a, 11.57, f + 1.044, -13.31, 1.55, 0.027, 0.62, 0x77817b);
C(a, 11.57, f + 1.27, -13.59, 0.068, 0.54, 0.068, black);
B(a, 11.57, f + 1.529, -13.44, 0.068, 0.068, 0.34, black);
export const portions: T.Group[] = [];
for (let j of [-1, 1])
  for (let k of [-1, 1]) {
    let x = 11.82 + 1.18 * j,
      z = -6.61 + 0.4 * k;
    B(a, x, f + 0.902, z, 0.83, 0.014, 0.55, 0xc69971);
    C(a, x, f + 0.938, z, 0.369, 0.026, 0.369, 0xcbbfab);
    for (let side of [-1, 1]) {
      const plate = k === 1 ? group(a) : a;
      if (k === 1) {
        plate.name = "Nigiri_" + portions.length;
        portions.push(plate);
      }
      R(plate, x + 0.082 * side, f + 0.998, z, 0.126, 0.094, 0.21, silk);
      R(
        plate,
        x + 0.082 * side,
        f + 1.05,
        z,
        0.139,
        0.046,
        0.219,
        side > 0 ? 0xea855f : 0xe3b852,
      );
      B(plate, x + 0.082 * side, f + 1.076, z, 0.14, 0.013, 0.042, 0x283b36);
    }
    for (let offset of [0.28, 0.325])
      B(a, x + offset, f + 0.929, z, 0.016, 0.022, 0.38, black);
  }
for (let j = 0; j < 3; j++) {
  U(spa, -19.64, 0.61 + j * 0.12, -12.28 + j * 0.024, 1.2, 0.115, 0.55, silk);
  C(spa, -12.33 + j * 0.6, 0.69, -12.15, 0.49, 0.48, 0.49, cedar);
  C(spa, -12.33 + j * 0.6, 0.935, -12.15, 0.401, 0.012, 0.401, 0x593629);
}
for (let i = 0; i < 3; i++) {
  let x = -18 + i * 2;
  B(spa, x, 1.47, -13.94, 0.82, 1.88, 0.31, slate);
  B(spa, x, 1.82, -13.58, 0.58, 0.089, 0.54, black);
  B(spa, x, 1.67, -13.29, 0.36, 0.14, 0.074, bulb);
}
for (let i = 0; i < 16; i++) {
  let x = 3 + rand() * 10,
    z = 16 + rand() * 5;
  if (x < 7) continue;
  const width = 0.52 + rand();
  // Rotation can expose any axis of this half-unit icosahedron.
  lawnObstacles.push({ x, z, radius: Math.max(width, 0.92) * 0.5 });
  shape(
    g,
    rock,
    x,
    0.27,
    z,
    width,
    0.61,
    0.92,
    rough,
    0.37,
    rand(),
    0.12,
  );
}
for (let i = 0; i < 16; i++) {
  let x = 14.76 + 3 * Math.cos((i * PI) / 8),
    z = 14 + 2 * Math.sin((i * PI) / 8);
  shrub(x, z, 1 + rand() * 0.81);
}
for (let x of [7.05, 18.32]) for (let z of [6.5, 11.5]) lamp(g, x, z);
for (let j = 0; j < 14; j++)
  B(g, 16.65, 0.06, 1.8 + j * 0.77, 1.28, 0.12, 0.74, 0xccbea3);
for (let j = 0; j < 11; j++)
  B(g, 6.08 + 0.95 * j, 0.06, 12.3, 0.92, 0.12, 1.24, 0xccbea3);
for (let j = 0; j < 21; j++) {
  let x = 4.9 + j * 0.53;
  if (j < 5) continue;
  lawnObstacles.push({ x, z: 20.7, radius: 0.06 });
  C(g, x, 0.41, 20.7, 0.12, 0.82, 0.12, cedar);
}

// West wing. Cinema and linen room below, a private bath off the cream suite above.
B(base, -6.7, 0.38, -9.5, 5.4, 0.76, 9, stone);
slab(base, -6.7, -9.5, 5.4, 9, f);
slab(upper, -6.7, -11, 5.4, 6, u);
for (const [y, p, q, h] of [
  [f, base, walls, 3.56],
  [u, upper, screen, 3.18],
] as const) {
  B(p, -6.7, y + h / 2, -14, 5.4, h, 0.21, plaster);
  B(q, -9.4, y + h / 2, y === f ? -9.5 : -11, 0.22, h, y === f ? 9 : 6, stone);
  facade(q, -6.7, y, y === f ? -5 : -8, 5.4, h, 5);
  louver(q, -8.55, y === f ? -4.9 : -7.9, y, 1.57, h, 10);
}
B(roof, -6.88, 7.85, -11, 6.55, 0.24, 7.32, slate);
B(roof, -6.88, 7.71, -7.4, 6.55, 0.18, 0.16, cedar);
B(eaves, -6.9, 4.42, -6.39, 6.22, 0.28, 3.98, slate);
B(eaves, -6.9, 4.27, -4.48, 6.22, 0.054, 0.068, bulb);
B(a, -6.7, f + 1.68, -13.8, 5.29, 3.36, 0.2, 0x30292a);
L(a, -6.7, f + 0.04, -11.12, 5.04, 0.07, 4.99, 0x6d4042);
display(a, -6.7, f + 1.77, -13.6, 3.84);
for (const s of [-1, 1]) {
  const x = -6.7 + s * 0.88;
  U(a, x, f + 0.32, -9.45, 1.62, 0.57, 1.38, 0x73323a);
  U(a, x, f + 0.89, -8.96, 1.61, 1.13, 0.38, 0x73323a, 0.09);
  U(a, x, f + 0.63, -9.55, 1.32, 0.24, 1.07, 0xba6462);
  for (const j of [-1, 1])
    U(a, x + j * 0.745, f + 0.68, -9.5, 0.19, 0.4, 1.19, 0x984748);
  for (let j = 0; j < 4; j++)
    B(
      a,
      -6.7 + s * (2.07 + j * 0.129),
      f + 1.7,
      -13.54,
      0.065,
      3.3,
      0.15,
      j === 1 ? bulb : cedar,
    );
  B(a, -6.7 + s * 2.27, f + 0.66, -13.28, 0.38, 1.32, 0.41, black);
  for (let j = 0; j < 3; j++)
    C(
      a,
      -6.7 + s * 2.27,
      f + 0.31 + j * 0.35,
      -13.06,
      0.25,
      0.03,
      0.25,
      0x505053,
      PI / 2,
    );
}
B(walls, -6.7, f + 1.66, -8.42, 5.4, 3.32, 0.14, tim);
export const laundry = group(interior);
laundry.name = "Laundry";
B(laundry, -7.22, f + 0.64, -7.84, 3.83, 1.28, 1, oak);
B(laundry, -7.22, f + 1.315, -7.84, 3.86, 0.08, 1.1, silk);
for (let i = 0; i < 2; i++) {
  let x = -6.93 + 1.07 * i;
  R(laundry, x, f + 0.65, -7.72, 1.02, 1.28, 0.92, 0xf4efe6);
  for (let [d, z, c] of [
    [0.77, -7.25, slate],
    [0.61, -7.23, 0x597879],
    [0.46, -7.21, 0x354a4d],
  ])
    C(laundry, x, f + 0.536, z, d, 0.035, d, c, PI / 2);
  B(laundry, x + 0.21, f + 1.09, -7.25, 0.38, 0.1, 0.03, black);
  C(laundry, x - 0.26, f + 1.09, -7.23, 0.12, 0.04, 0.12, tim, PI / 2);
}
for (let i = 0; i < 5; i++) {
  B(laundry, -8.85 + 0.766 * i, f + 2.27, -8, 0.736, 1.15, 0.66, cedar);
  B(laundry, -8.85 + 0.766 * i, f + 1.88, -7.65, 0.28, 0.045, 0.046, tim);
}
for (let i = 0; i < 3; i++)
  R(
    laundry,
    -8.42,
    f + 1.42 + i * 0.115,
    -7.83,
    1.13,
    0.117,
    0.68,
    i === 1 ? 0xba6462 : silk,
  );
bath(loft, -7.36, u, -12.23);
B(loft, -5.01, u + 1.23, -13.41, 1.39, 2.46, 0.91, oak);
for (let i = 0; i < 6; i++)
  B(loft, -5.56 + i * 0.219, u + 1.23, -12.93, 0.056, 2.45, 0.053, cedar);
function vanity(x, z, ry) {
  const g = group(loft);
  g.position.set(x, u, z);
  g.rotation.y = ry;
  B(g, 0, 0.55, 0, 1.3, 0.69, 0.63, tim);
  B(g, 0, 0.91, 0, 1.36, 0.09, 0.68, silk);
  R(g, 0, 1.02, 0.02, 0.9, 0.21, 0.48, 0xfffaf0);
  C(g, 0, 1.82, -0.27, 1.03, 0.064, 1.03, bulb, PI / 2);
  C(g, 0, 1.82, -0.22, 0.92, 0.044, 0.92, 0x95b8b8, PI / 2);
}
vanity(-8.94, -9.56, PI / 2);
vanity(15.54, -6.99, -PI / 2);

export const pavilionFront = group(garden),
  galleryHigh = group(garden);
pavilionFront.name = "PavilionScreens";
galleryHigh.name = "Corridor";
export const galleryLamps = furnish({
  B,
  C,
  S,
  R,
  U,
  L,
  panel,
  beam,
  shape,
  canopy,
  greenery,
  books,
  pendant,
  garden,
  front: pavilionFront,
  high: galleryHigh,
  oak,
  stone,
  plaster,
  glass,
  bulb,
  steamWater,
  group,
  roof,
});
const regular = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.78,
});
for (let [parent, byMaterial] of batches)
  for (let [mat, geos] of byMaterial) {
    let mesh = new T.Mesh(mergeGeometries(geos), mat || regular);
    parent.add(mesh);
    if (mat === water) pond = mesh;
    mesh.castShadow = mat !== glass && mat !== bulb && mat !== water;
    mesh.receiveShadow = true;
    mesh.name = parent.name + "_" + (mat?.name || "detail");
  }
batches.clear();
export let openness = 0;
export function animateEstate(
  t,
  dt,
  people,
  dist,
  mode,
  eye = null,
  walkers: Walker[] = [],
  weather = 0,
) {
  surfaceFrame(t, dt, walkers, weather);
  let open =
    mode === 1 ||
    (mode === 0 &&
      (people.some((a) => a.p.position.distanceTo(V(4, 1, -5)) < 3) ||
        (eye && eye.distanceTo(V(4, 2, -5)) < 3)));
  openness += ((open ? 1 : 0) - openness) * Math.min(1, dt * 5);
  doorL.position.x = -openness * 1.37;
  doorR.position.x = openness * 1.37;
  water.color.setHSL(
    0.493 + 0.009 * sin(t * 0.7),
    0.46,
    0.36 + 0.019 * sin(t * 0.94),
  );
  gardenFine.visible = dist < 105;
}
const seasonal = canopies.map((p) => {
  const mesh = p.children[0] as T.Mesh;
  const colors = mesh.geometry.attributes.color as T.BufferAttribute;
  return { colors, original: new Float32Array(colors.array) };
});
const autumn = [0xc68c35, 0xe9b445, 0xa9391a];
const summer = [0x4f8448, 0x77a741, 0x538c53];
let lastSeason = 1;
export function lighting(night, late, season = 1) {
  if (lastSeason !== season) {
    lastSeason = season;
    seasonal.forEach(({ colors, original }, i) => {
      const tint = new T.Color(
        season === 4 ? 0xe2eded : season === 3 ? autumn[i] : summer[i],
      );
      const c = new T.Color();
      for (let k = 0; k < colors.count; k++) {
        c.fromArray(original, 3 * k);
        if (season !== 1)
          c.lerp(tint, season === 4 ? 0.75 : i === 0 ? 0.51 : 0.87);
        colors.setXYZ(k, c.r, c.g, c.b);
      }
      colors.needsUpdate = true;
    });
  }
  bulb.emissiveIntensity = night ? 2.2 : late ? 1.18 : 0.35;
  glass.opacity = night ? 0.33 : 0.23;
  glass.color.set(night ? 0xffb266 : 0xa1d0cb);
}
