import * as T from "three";
import { padGeometry, upholstery, timber } from "./upholstery";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const world = new T.Group();
export function group(p: any, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
let seed = 972;
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const pillow = padGeometry(),
  cube = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(0.5),
  orb = new T.SphereGeometry(0.5, 14, 10),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 12);
const mats = new Map();
function shape(geo) {
  return (p, x, y, z, w, h, d, c) => {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          roughness: 0.87,
          flatShading: geo === rock,
        }),
      );
    let m = new T.Mesh(geo, mats.get(c));
    p.add(m);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
}
const cushion = shape(pillow);
export const b = shape(cube),
  r = shape(rock),
  s = shape(orb),
  c = shape(pole);
export function bake(p, finish?: T.Material) {
  p.updateMatrixWorld(true);
  let parts = [];
  for (let m of p.children) {
    if (!m.isMesh) continue;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrix);
    if (!finish) g.deleteAttribute("uv");
    else {
      const { uv, position, normal } = g.attributes;
      for (let j = 0; j < position.count; j++)
        uv.setXY(
          j,
          Math.abs(normal.getX(j)) > 0.61 ? position.getZ(j) : position.getX(j),
          Math.abs(normal.getY(j)) > 0.61 ? position.getZ(j) : position.getY(j),
        );
    }
    let a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) m.material.color.toArray(a, i);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    parts.push(g);
  }
  if (!parts.length) return;
  for (let m of [...p.children]) if (m.isMesh) p.remove(m);
  let m = new T.Mesh(
    mergeGeometries(parts),
    finish || new T.MeshStandardMaterial({ vertexColors: true }),
  );
  p.add(m);
  m.castShadow = m.receiveShadow = true;
}
const wood = 0x995330,
  oak = 0xd69960,
  dark = 0x54352c,
  tile = 0x344958,
  white = 0xffedd0,
  red = 0xbb3929,
  green = 0x468158;
export const garden = group(world),
  upper = group(world),
  roof = group(world),
  eaves = group(world),
  base = group(world),
  walls = group(world),
  screen = group(world);
function lamp(p, x, y, z) {
  c(p, x, y + 0.29, z, 0.24, 0.58, 0.24, dark);
  b(p, x, y + 0.71, z, 0.46, 0.51, 0.46, 0xffbd52);
  b(p, x, y + 1, z, 0.68, 0.13, 0.68, tile);
  b(p, x, y + 1.12, z, 0.39, 0.13, 0.39, tile);
}
export function furniture(
  kind,
  color,
  flight?: import("./nav").Flight,
  placement?: { x: number; z: number; l: number; size: number; a: number },
) {
  let p = new T.Group();
  if (kind === "盆栽") {
    c(p, 0, 0.3, 0, 0.62, 0.6, 0.62, color);
    for (let j = 0; j < 6; j++)
      r(
        p,
        0.23 * Math.sin(j),
        0.84 + rand() * 0.54,
        0.2 * Math.cos(j),
        0.51,
        0.72,
        0.47,
        green,
      ).rotation.z = j;
  } else if (kind === "石灯") lamp(p, 0, 0, 0);
  else if (kind === "墙" || kind === "门" || kind === "窗") {
    for (let i of [-1, 1]) b(p, i * 0.94, 1.25, 0, 0.12, 2.5, 0.21, dark);
    b(p, 0, 2.36, 0, 2, 0.28, 0.2, color);
    if (kind !== "门")
      b(p, 0, 1.09, 0, 1.85, 2.18, 0.14, kind === "墙" ? color : 0xbadad8);
    if (kind === "窗")
      for (let i = -0.8; i <= 0.8; i += 0.4)
        b(p, i, 1.1, 0, 0.07, 2.2, 0.19, dark);
  } else if (
    kind === "地板" &&
    placement?.l &&
    placement.a === 0 &&
    placement.size === 1 &&
    placement.z === -2 &&
    placement.x === 8
  ) {
    // The preset walkway ends at the balcony (x=8). Only draw the exposed
    // part. Keep the original editable item, navigation grid and support.
    const width = 1;
    b(p, -1 + width / 2, 0.05, 0, width, 0.1, 2, color);
  } else if (kind === "地板" || kind === "屋顶")
    b(p, 0, kind === "屋顶" ? 2.6 : 0.05, 0, 2, 0.1, 2, color);
  else if (kind === "楼梯" && flight) {
    // Group scaling applies to all three axes. In local coordinates compensate
    // for the vertical scale so the top tread always meets the deck at 4.52 m.
    const rise = flight.rise / flight.item.size,
      count = 22,
      depth = 6 / count;
    for (let i = 0; i < count; i++) {
      const y = (rise * (i + 1)) / count,
        z = 3 - depth * (i + 0.5);
      // Butt the tread against its contrasting nose instead of layering two tops.
      const nose = 0.032;
      b(p, 0, y - 0.065, z - nose / 2, 1.36, 0.13, depth - nose, color);
      b(p, 0, y - 0.065, z + (depth - nose) / 2, 1.36, 0.13, nose, oak);
      for (const side of [-1, 1]) {
        const x = side * 0.68;
        if (i % 3 === 0) b(p, x, y + 0.43, z, 0.07, 0.92, 0.07, dark);
        b(
          p,
          x,
          y + 0.92,
          z,
          0.09,
          0.085,
          Math.hypot(depth, rise / count) + 0.02,
          oak,
        ).rotation.x = Math.atan2(rise, 6);
      }
    }
    for (const side of [-1, 1]) {
      b(
        p,
        side * 0.52,
        rise / 2 - 0.08,
        0,
        0.13,
        0.15,
        Math.hypot(6, rise),
        dark,
      ).rotation.x = Math.atan2(rise, 6);
      b(p, side * 0.52, rise / 2 - 0.1, -2.83, 0.13, rise - 0.22, 0.13, dark);
    }
  } else if (kind === "楼梯")
    for (let i = 0; i < 10; i++)
      b(
        p,
        0,
        0.14 * (i + 1),
        1.35 - i * 0.3,
        1.36,
        0.28 * (i + 1),
        0.31,
        color,
      );
  else if (kind === "床") {
    cushion(p, 0, 0.24, 0, 1.85, 0.47, 2.42, white);
    cushion(p, 0, 0.5, 0.33, 1.89, 0.26, 1.78, color);
    s(p, 0, 0.59, -0.82, 1.4, 0.28, 0.61, white);
  } else if (kind === "沙发") {
    cushion(p, 0, 0.38, 0, 2, 0.56, 0.96, color);
    cushion(p, 0, 0.8, -0.45, 2, 0.74, 0.24, color);
    for (let j of [-1, 1])
      cushion(p, j * 0.86, 0.68, 0, 0.28, 0.36, 0.98, white);
  } else {
    for (let i of [-1, 1])
      for (let j of [-1, 1])
        b(p, i * 0.72, 0.36, j * 0.39, 0.12, 0.72, 0.12, dark);
    b(p, 0, 0.77, 0, 1.82, 0.14, 1, color);
    if (kind === "电脑桌") {
      b(p, 0, 1.21, -0.27, 1.14, 0.78, 0.1, tile);
      b(p, 0, 1.24, -0.21, 1, 0.59, 0.02, 0x5fcbce);
      b(p, 0, 0.86, 0.21, 0.8, 0.05, 0.28, tile);
    } else {
      c(p, 0, 1, 0, 0.35, 0.34, 0.35, tile);
      for (let i of [-1, 1]) c(p, i * 0.47, 0.93, 0, 0.22, 0.2, 0.22, white);
    }
  }
  bake(
    p,
    kind === "沙发" || kind === "床"
      ? upholstery
      : ["门", "茶桌", "地板", "楼梯"].includes(kind)
        ? timber
        : undefined,
  );
  return p;
}
