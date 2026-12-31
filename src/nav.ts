import { wingAt, solids, covered } from "./layout";
// World coordinates in metres. Custom stairways belong to their own Plan.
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
const near = (a, b, radius = 1.06) => a.l === b.l && hypot(a.x - b.x, a.z - b.z) < radius;
export type Flight = {
  item: any;
  x: number;
  z: number;
  bottom: number;
  rise: number;
  half: number;
  width: number;
  s: number;
  c: number;
  gate: Spot;
};
const axis = (r: Flight, x: number, z: number) =>
  r.s * (x - r.x) + r.c * (z - r.z);
const across = (r: Flight, x: number, z: number) =>
  r.c * (x - r.x) - r.s * (z - r.z);
const here = (r: Flight, d: number, side = 0, l = 0) =>
  point(r.x + r.s * d + r.c * side, r.z + r.c * d - r.s * side, l);
const mainShaft = (x: number, z: number) =>
  x > 4.42 && x < 7.58 && z > -12.76 && z < -5.7;
export class Plan {
  blocked = new Uint8Array(F * 2);
  blocks: Rect[];
  private decks = new Uint8Array(F);
  private flights: Flight[] = [];
  private gates = [point(6, -12.4)];
  constructor(
    items: any[],
    public locked: boolean,
  ) {
    const ladders = items.filter((t) => t.k === 10);
    this.blocks = [
      ...fixed,
      ...furnitureBoxes(items.filter((t) => t.k !== 10)),
    ];
    if (locked) this.blocks.push(rect(4, -4.97, 2.86, 0.15));
    for (let i = 0; i < F * 2; i++) {
      let p = at(i);
      if (!terrain(p)) this.blocked[i] = 1;
    }
    for (const t of items) {
      if (t.k !== 6 || !t.l) continue;
      // A floor laid across the built-in stairwell must never seal the original route.
      this.each(rect(t.x, t.z, 2 * t.size, 2 * t.size, 1, t.a), (p, b) => {
        if (mainShaft(p.x, p.z) || !inside(p, b, 0.001)) return;
        this.decks[key(p.x, p.z, 0)] = 1;
        this.blocked[key(p.x, p.z, 1)] = 0;
      });
    }
    for (const b of this.blocks) this.block(b);
    for (const item of ladders) {
      const r = this.checkFlight(item, ladders);
      if (!r) {
        // Old saves and invalid assemblies retain the original decorative mesh and collider.
        for (const b of furnitureBoxes([item])) {
          this.blocks.push(b);
          this.block(b);
        }
        continue;
      }
      this.flights.push(r);
      this.gates.push(r.gate);
      for (const side of [-1, 1]) {
        const edge = here(r, 0, side * r.width);
        const rail = rect(edge.x, edge.z, 0.072, 2 * r.half, 0, item.a);
        this.blocks.push(rail);
        this.block(rail);
      }
    }
  }
  private each(b: Rect, fn: (p: Spot, b: Rect) => void) {
    const r = hypot(b.w, b.d) / 2 + 0.69;
    for (
      let x = max(-150, round((b.x - r) * 5));
      x <= min(150, round((b.x + r) * 5));
      x++
    )
      for (
        let z = max(-125, round((b.z - r) * 5));
        z <= min(125, round((b.z + r) * 5));
        z++
      )
        fn(point(x / 5, z / 5, b.l), b);
  }
  private block(b: Rect) {
    this.each(b, (p) => {
      if (inside(p, b)) this.blocked[key(p.x, p.z, b.l)] = 1;
    });
  }
  // Share immutable stairs and decks, but keep caller-specific exclusions local.
  restricted(bounds: Rect[]): Plan {
    const copy: Plan = Object.assign(Object.create(Plan.prototype), this, {
      blocked: this.blocked.slice(),
      blocks: this.blocks.concat(bounds),
    });
    for (const b of bounds) copy.block(b);
    return copy;
  }
  onDeck(x: number, z: number) {
    return abs(x) < 29 && abs(z) < 24 && this.decks[key(x, z, 0)] === 1;
  }
  stair(item: any) {
    return this.flights.find((r) => r.item === item);
  }
  private checkFlight(item: any, ladders: any[]): Flight | null {
    if (item.l || item.size < 1 || abs(Math.sin(2 * item.a)) > 1e-5)
      return null;
    const bottom = height(item),
      half = 3 * item.size;
    const r: Flight = {
      item,
      x: item.x,
      z: item.z,
      bottom,
      half,
      rise: 4.52 - bottom,
      width: 0.68 * item.size,
      s: round(Math.sin(item.a)),
      c: round(Math.cos(item.a)),
      gate: null,
    };
    r.gate = here(r, -half, 0, 1);
    const others = ladders
      .filter((t) => t !== item && !t.l)
      .map((t) => rect(t.x, t.z, 1.36 * t.size, 6 * t.size, 0, t.a));
    // Clearance under the flight, at the foot, and on the top platform.
    // Use a conservative envelope, leaving the initial slab and railings intact.
    for (let i = 0; i <= Math.ceil((2 * half + 1) * 5); i++) {
      const d = -half + i * 0.2;
      for (const side of [-r.width + 0.28, 0, r.width - 0.28]) {
        const p = here(r, d, side);
        if (
          !this.clear(p) ||
          mainShaft(p.x, p.z) ||
          abs(height(p) - bottom) > 0.145 ||
          wingAt(p.x, p.z) >= 0 ||
          covered(p.x, p.z) ||
          others.some((b) => inside(p, b))
        )
          return null;
        if (
          i >= 2 &&
          d < half - 0.05 &&
          (this.onDeck(p.x, p.z) || terrain(point(p.x, p.z, 1)))
        )
          return null;
      }
    }
    for (const d of [0, 0.14, 0.38, 0.62, 0.86, 1.1])
      for (const side of [-0.3, 0, 0.3]) {
        const q = here(r, -half - d, side, 1);
        if (!this.clear(q) || !this.onDeck(q.x, q.z)) return null;
      }
    return r;
  }
  flightAt(p: Spot) {
    if (p.l) return undefined;
    for (const r of this.flights)
      if (
        abs(across(r, p.x, p.z)) <= r.width &&
        abs(axis(r, p.x, p.z)) <= r.half + 1e-5
      )
        return r;
  }
  height(p: Spot, feet = false) {
    const r = this.flights.length && this.flightAt(p);
    if (!r) return height(p, feet);
    const t = min(1, max(0, (r.half - axis(r, p.x, p.z)) / (2 * r.half)));
    return r.bottom + r.rise * (feet ? Math.ceil(t * 22) / 22 : t);
  }
  exitFrom(p: Spot) {
    for (const r of this.flights)
      if (this.path(p, here(r, r.half + 0.8))) return true;
    return !!this.path(p, point(6, -5.8));
  }
  landing(p: Spot) {
    return this.flights.some(
      (r) =>
        abs(across(r, p.x, p.z)) < 1.55 &&
        abs(axis(r, p.x, p.z) + (p.l ? 1 : -1) * r.half) < 1.8,
    );
  }
  clear(p: Spot) {
    return abs(p.x) < 30 && abs(p.z) < 25 && !this.blocked[key(p.x, p.z, p.l)];
  }
  closest(p: Spot, r = 1.5, avoid?: Spot, radius = 1.06) {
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
          (!avoid || !near(q, avoid, radius))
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
    for (const r of this.flights) {
      if (abs(across(r, x, z)) > r.width - 0.43) continue;
      const a = axis(r, p.x, p.z) + r.half,
        b = axis(r, x, z) + r.half;
      if (a >= -1e-5 && b <= 1e-5 && b < a && !p.l) l = 1;
      else if (a <= 1e-5 && b > 1e-5 && p.l) l = 0;
    }
    let q = point(x, z, l);
    if (!this.clear(q) || abs(this.height(p) - this.height(q)) > 0.245)
      return null;
    return q;
  }
  path(start: Spot, end: Spot, avoid?: Spot, radius = 1.06): Spot[] | null {
    const src = this.closest(start, 0.34),
      goal = this.closest(end, 0.24, avoid, radius);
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
        if (!q) continue;
        // A walker may start inside the avoidance radius. Let it step
        // outwards until clear, then keep the rest of the detour clear.
        if (avoid && near(q, avoid, radius) &&
            (!near(p, avoid, radius) || hypot(q.x-avoid.x, q.z-avoid.z) <= hypot(p.x-avoid.x, p.z-avoid.z))) continue;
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
        let estimate = hypot(goal.x - x, goal.z - z);
        if (goal.l !== q.l) {
          estimate = Infinity;
          for (const gate of this.gates)
            estimate = min(estimate, hypot(gate.x - x, gate.z - z));
        }
        push(j, v + 5 * estimate);
      }
    }
    return null;
  }
}
