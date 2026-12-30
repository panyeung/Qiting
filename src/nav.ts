import { wingAt, solids, covered } from "./layout";
// World coordinates in metres. The upper landing is the only inter-floor link.
export type Spot = { x: number; z: number; l: number };
export type Rect = Spot & { w: number; d: number; a: number };
export const point = (x, z, l = 0): Spot => ({ x, z, l });
const rect = (x, z, w, d, l = 0, a = 0): Rect => ({ x, z, w, d, l, a });
const { abs, hypot, round, min, max } = Math;
export const fixed: Rect[] = [
  rect(3.3, -14, 25.4, 0.22),
  rect(-4, -12.97, 0.21, 2.06),
  rect(-4, -8.87, 0.21, 1.66),
  rect(-4, -5.44, 0.21, 0.88),
  rect(-9.4, -9.5, 0.22, 9),
  rect(-6.7, -5, 5.4, 0.2),
  rect(-6.7, -8.42, 5.4, 0.14),
  rect(-6.7, -9.45, 3.4, 1.45),
  rect(-6.7, -13.52, 5.4, 0.92),
  rect(-7.22, -7.84, 3.9, 1.23),
  rect(-4, -12.325, 0.21, 3.35, 1),
  rect(-4, -8.275, 0.21, 0.55, 1),
  rect(-7.36, -12.23, 2.44, 1.58, 1),
  rect(-5.01, -13.41, 1.39, 0.91, 1),
  rect(-8.94, -9.56, 0.7, 1.36, 1),
  rect(15.54, -6.99, 0.7, 1.36, 1),
  rect(16, -7, 0.22, 14),
  rect(-0.7, -5, 6.6, 0.18),
  rect(6.7, -5, 2.6, 0.18),
  rect(8.12, -2.5, 0.16, 5),
  rect(12, 0, 8, 0.16),
  rect(-0.29, -10.65, 4.5, 1.44),
  rect(-0.28, -8.02, 2.48, 1.25),
  rect(-0.35, -13.65, 5, 0.9),
  rect(-3.22, -5.87, 0.85, 0.85),
  rect(2.51, -11, 0.65, 0.65),
  rect(7.82, -11.85, 0.16, 4.18),
  rect(11.92, -13.29, 7.85, 1.44),
  rect(11.27, -10.71, 4.51, 1.66),
  rect(11.82, -6.61, 4.28, 1.48),
  rect(15.2, -7.16, 0.64, 0.64),
  rect(12, -2.14, 0.13, 4.28),
  rect(13.73, -1.89, 2.44, 1.58),
  rect(10, -2.18, 1.52, 1.52),
  rect(5.08, -9.18, 0.082, 6.12),
  rect(6.92, -9.18, 0.082, 6.12),
  rect(7.83, -5.04, 0.26, 0.25),
  rect(2.6, -5, 0.22, 0.32),
  rect(5.4, -5, 0.22, 0.32),
  rect(2.33, -11.97, 0.14, 4, 1),
  rect(8.36, -11.97, 0.14, 4, 1),
  rect(3.24, -13.58, 0.83, 0.66, 1),
  rect(10.1, -6.92, 3.65, 0.86, 1),
  rect(13.24, -5.31, 0.12, 3.78, 1),
  rect(14.53, -5.04, 2.22, 1.58, 1),
  rect(9.1, -3, 2.2, 0.18, 1),
  rect(14.1, -3, 3.8, 0.18, 1),
  rect(8.12, -5.56, 0.16, 5, 1),
  rect(8.6, -1.61, 0.6, 0.6, 1),
  rect(15.4, -1.61, 0.6, 0.6, 1),
  rect(-21.8, -9, 0.25, 11),
  rect(-10.2, -9, 0.25, 11),
  rect(-16, -14.3, 12, 0.42),
  rect(-10.2, 0.9, 0.64, 0.64),
  rect(18.45, 1.32, 0.72, 0.72),
  rect(-13.2, 14.8, 0.7, 0.7),
  rect(20.1, 17.9, 0.6, 0.6),
  rect(-23, -1, 0.65, 0.65),
  rect(-10, 19, 0.6, 0.6),
  rect(4, 23, 7.2, 0.52),
];
for (let [x, z, w, d] of solids) fixed.push(rect(x, z, w, d));
for (let x of [10.64, 13])
  for (let j of [-1, 1]) fixed.push(rect(x, -6.61 + j * 1.26, 0.87, 0.81));
for (let x of [9.28, 10.98]) fixed.push(rect(x, -5.98, 0.87, 0.8, 1));
for (let x of [-0.72, 12.18]) {
  fixed.push(
    rect(x, -11.85, 3.3, 3.26, 1),
    ...(x > 0 ? [rect(x - 2.35, -9.1, 0.52, 0.52, 1)] : []),
  );
  for (let j of [-1, 1]) fixed.push(rect(x + 2.25 * j, -12.91, 0.85, 0.85, 1));
}
for (let i = 0; i < 6; i++)
  for (let j of [-1, 1])
    fixed.push(rect(4 + j * 1.97, 22 - i * 3.8, 0.44, 0.44));
for (let x of [-7.6, -4.4])
  for (let z of [0.56, 13.6]) fixed.push(rect(x, z, 0.45, 0.45));
export const dims = [
  [1.82, 1],
  [2, 1.18],
  [1.89, 2.42],
  [1.82, 1],
  [0.72, 0.72],
  [0.54, 0.54],
  [2, 2],
  [2, 0.21],
  [2, 0.21],
  [2, 0.21],
  [1.36, 3],
  [2, 2],
];
export function furnitureBoxes(items) {
  let result: Rect[] = [];
  for (let t of items) {
    if (t.k === 11 || t.k === 6) continue;
    let [w, d] = dims[t.k];
    if (t.k === 8) {
      for (let j of [-1, 1])
        result.push(
          rect(
            t.x + j * 0.94 * t.size * Math.cos(t.a),
            t.z - j * 0.94 * t.size * Math.sin(t.a),
            0.12 * t.size,
            d * t.size,
            t.l,
            t.a,
          ),
        );
    } else result.push(rect(t.x, t.z, w * t.size, d * t.size, t.l, t.a));
  }
  return result;
}
export function inside(p: Spot, b: Rect, r = 0.43) {
  let x = p.x - b.x,
    z = p.z - b.z;
  if (b.l !== p.l || abs(x) > b.w + b.d + r || abs(z) > b.w + b.d + r)
    return false;
  const c = Math.cos(b.a),
    s = Math.sin(b.a);
  return (
    abs(c * x - s * z) < b.w / 2 + r - 1e-5 &&
    abs(s * x + c * z) < b.d / 2 + r - 1e-5
  );
}
export function stairs(x, z) {
  return x >= 5 && x <= 7 && z <= -6.065 && z >= -12.4;
}
export function height({ x, z, l }: Spot, feet = false) {
  if (l) return 4.52;
  if (wingAt(x, z) >= 0) return 0.29;
  if (stairs(x, z))
    return (
      0.92 +
      0.18 *
        min(
          20,
          max(
            1,
            feet
              ? Math.floor((-z - 6.065) / 0.31) + 1
              : (-z - 6.065) / 0.31 + 0.5,
          ),
        )
    );
  if (x >= -9.4 && x < -4 && z <= -5 && z >= -14) return 0.92;
  if (
    x >= -5.6 &&
    x <= 16.66 &&
    z >= -14 &&
    (z <= -2.9 || (x >= 7.55 && z <= 1.92))
  ) {
    if (x >= 8.48 && x <= 11.45 && z > -3.9 && z < -0.55) return 1.09;
    return 0.92;
  }
  if (x >= 1.8 && x <= 6.2 && z <= -0.59 && z > -2.9)
    return (
      0.18 *
      min(
        5,
        max(
          1,
          feet ? Math.floor((-z - 0.58) / 0.47) + 1 : (-z - 0.58) / 0.47 + 0.5,
        ),
      )
    );
  if (x < -5.6 && x >= -7.3 && abs(z + 4) < 1)
    return 0.16 + (0.74 * (x + 7.3)) / 1.7;
  if (abs(x + 6) < 1.24 && z >= 0.9 && z <= 13.1)
    return 0.35 + 0.93 * Math.sin(((z - 1.05) * Math.PI) / 11.9);
  if (x <= -10 && x >= -22 && z <= -3.5 && z >= -14.5) return 0.47;
  if (abs(x + 16) < 1.55 && z < -2.65 && z >= -3.5)
    return 0.16 + (-z - 2.65) * 0.35;
  return 0.14;
}
function terrain({ x, z, l }: Spot) {
  if (l)
    return (
      (x >= -8.8 &&
        x <= 15.4 &&
        z >= -13.4 &&
        z <= -8.54 &&
        (x <= 4.56 ||
          x >= 7.44 ||
          z <= -12.84 ||
          (abs(x - 6) < 0.46 && z <= -12.4))) ||
      (x >= 8.65 && x <= 15.38 && z >= -9 && z <= -1.58)
    );
  if (abs(x) > 28.8 || abs(z) > 23.5) return false;
  if (x >= 5 && x <= 7 && z < -12.18 && z >= -14 && abs(x - 6) > 0.42)
    return false;
  if (x >= 5 && x <= 7 && z < -12.4 && z >= -14) return false;
  if (
    x < -9.9 &&
    x > -22 &&
    z < -3.4 &&
    z > -14.5 &&
    hypot((x + 16) / 4.99, (z + 8.2) / 4.03) < 1 &&
    !(abs(x + 16) < 1.16 && z >= -5.5)
  )
    return false;
  if (hypot((x + 6) / 9.25, (z - 7) / 6.43) < 1 && abs(x + 6) > 0.664)
    return false;
  if (x >= 7.55 && x <= 16.66 && z > 0 && z <= 1.95) return false;
  return true;
}
const N = 301,
  H = 251,
  F = N * H;
const key = (x, z, l) => round(x * 5) + 150 + N * (round(z * 5) + 125) + l * F;
const at = (id) =>
  point(
    ((id % N) - 150) / 5,
    (Math.floor((id % F) / N) - 125) / 5,
    id >= F ? 1 : 0,
  );
const near = (a, b) => a.l === b.l && hypot(a.x - b.x, a.z - b.z) < 1.06;
export class Plan {
  blocked = new Uint8Array(F * 2);
  blocks: Rect[];
  constructor(
    items: any[],
    public locked: boolean,
  ) {
    this.blocks = [...fixed, ...furnitureBoxes(items)];
    if (locked) this.blocks.push(rect(4, -4.97, 2.86, 0.15));
    for (let i = 0; i < F * 2; i++) {
      let p = at(i);
      if (!terrain(p)) this.blocked[i] = 1;
    }
    for (let b of this.blocks) {
      let r = hypot(b.w, b.d) / 2 + 0.69;
      for (let x = round((b.x - r) * 5); x <= round((b.x + r) * 5); x++)
        for (let z = round((b.z - r) * 5); z <= round((b.z + r) * 5); z++) {
          let p = point(x / 5, z / 5, b.l);
          if (inside(p, b)) this.blocked[key(p.x, p.z, b.l)] = 1;
        }
    }
  }
  clear(p: Spot) {
    return abs(p.x) < 30 && abs(p.z) < 25 && !this.blocked[key(p.x, p.z, p.l)];
  }
  closest(p: Spot, r = 1.5, avoid?: Spot) {
    let best = null,
      dist = Infinity;
    for (let x = round((p.x - r) * 5); x <= round((p.x + r) * 5); x++)
      for (let z = round((p.z - r) * 5); z <= round((p.z + r) * 5); z++) {
        let q = point(x / 5, z / 5, p.l),
          d = hypot(q.x - p.x, q.z - p.z);
        if (
          d <= r &&
          d < dist &&
          this.clear(q) &&
          (!avoid || !near(q, avoid))
        ) {
          dist = d;
          best = q;
        }
      }
    return best as Spot | null;
  }
  step(p: Spot, x, z) {
    let l = p.l;
    if (
      abs(x - 6) < 0.46 &&
      Math.min(z, p.z) <= -12.4 &&
      Math.max(z, p.z) >= -12.4 &&
      Math.max(z, p.z) < -12
    )
      l = z <= -12.4 ? 1 : 0;
    let q = point(x, z, l);
    if (!this.clear(q) || abs(height(p) - height(q)) > 0.245) return null;
    return q;
  }
  path(start: Spot, end: Spot, avoid?: Spot): Spot[] | null {
    const src = this.closest(start, 0.34),
      goal = this.closest(end, 0.24, avoid);
    if (!src || !goal) return null;
    const begin = key(src.x, src.z, src.l),
      finish = key(goal.x, goal.z, goal.l);
    let prev = new Int32Array(F * 2),
      cost = new Float32Array(F * 2).fill(Infinity),
      done = new Uint8Array(F * 2);
    let heap: number[][] = [];
    function push(id, val) {
      let i = heap.length;
      while (i && heap[(i - 1) >> 1][1] > val) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = [id, val];
    }
    function pop() {
      let n = heap[0][0],
        tail = heap.pop();
      if (heap.length) {
        let i = 0;
        while (i * 2 + 1 < heap.length) {
          let j = i * 2 + 1;
          if (j + 1 < heap.length && heap[j + 1][1] < heap[j][1]) j++;
          if (heap[j][1] >= tail[1]) break;
          heap[i] = heap[j];
          i = j;
        }
        heap[i] = tail;
      }
      return n;
    }
    cost[begin] = 0;
    push(begin, 0);
    const gate = point(6, -12.4);
    while (heap.length) {
      let id = pop();
      if (done[id]) continue;
      if (id === finish) {
        let route: Spot[] = [];
        for (let j = id; j !== begin; j = prev[j]) route.push(at(j));
        return route.reverse();
      }
      done[id] = 1;
      let p = at(id);
      for (let [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, -1],
        [0, 1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        let x = p.x + dx / 5,
          z = p.z + dz / 5;
        let q = this.step(p, x, z);
        if (!q || (avoid && near(q, avoid) && !near(src, avoid))) continue;
        if (dx && dz && (!this.step(p, p.x, z) || !this.step(p, x, p.z)))
          continue;
        let j = key(x, z, q.l),
          v =
            cost[id] +
            (dx && dz ? 1.414214 : 1) *
              (!q.l &&
              q.z > -0.65 &&
              q.x > 5 &&
              !covered(x, z) &&
              wingAt(x, z) < 0
                ? 1.42
                : 1);
        if (done[j] || v >= cost[j]) continue;
        cost[j] = v;
        prev[j] = id;
        let target = goal.l === q.l ? goal : gate;
        push(j, v + 5 * hypot(target.x - x, target.z - z));
      }
    }
    return null;
  }
}
