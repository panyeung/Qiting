// Coordinates in metres. Share the terrain and the editor's collision model.
import { lake, sea, shore } from "./island-map";
export type Spot = { x: number; z: number };
export type Ground = {
  height(x: number, z: number): number;
  deck(x: number, z: number): boolean;
  blocked(x: number, z: number): boolean;
};
export const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (x: number, z: number) => ({ x, z });
const { abs, ceil, floor, hypot, round } = Math;
const key = (x: number, z: number) => (x + 550) * 1100 + z + 550;

// Keep the same trunks after the renderer unloads a distant tile.
export class Forest {
  cleared = (_x: number, _z: number) => false;
  private cells = new Map<number, (Spot & { r: number })[]>();
  add = (x: number, z: number, radius: number) => {
    const r = radius + 0.49;
    for (let i = floor((x - r) / 4); i <= floor((x + r) / 4); i++)
      for (let j = floor((z - r) / 4); j <= floor((z + r) / 4); j++) {
        const id = key(i, j);
        if (!this.cells.has(id)) this.cells.set(id, []);
        this.cells.get(id)!.push({ x, z, r });
      }
  };
  hit(x: number, z: number) {
    const nearby = this.cells.get(key(floor(x / 4), floor(z / 4)));
    return nearby?.some(
      (t) =>
        (t.x - x) ** 2 + (t.z - z) ** 2 <= t.r ** 2 && !this.cleared(t.x, t.z),
    );
  }
}

interface Node extends Spot {
  score: number;
  cost: number;
  parent?: Node;
}

// Weighted A* with a binary heap and on-demand terrain sampling. Do not build
// an entire square kilometre of navigation data on phones.
class Frontier {
  q: Node[] = [];
  push(n: Node) {
    let k = this.q.length;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (this.q[p].score <= n.score) break;
      this.q[k] = this.q[p];
      k = p;
    }
    this.q[k] = n;
  }
  pop() {
    const q = this.q,
      first = q[0],
      last = q.pop()!;
    if (q.length) {
      let i = 0;
      while (i * 2 + 1 < q.length) {
        let j = i * 2 + 1;
        if (j + 1 < q.length && q[j + 1].score < q[j].score) j++;
        if (q[j].score >= last.score) break;
        q[i] = q[j];
        i = j;
      }
      q[i] = last;
    }
    return first;
  }
}

export class Paths {
  constructor(
    private world: Ground,
    private forest: Forest,
  ) {}
  private pier = (x: number, z: number) =>
    x >= -77.4 && x <= -58.8 && abs(z + 83) < 1.37;
  height = (x: number, z: number) =>
    this.pier(x, z) ? 3.195 : this.world.height(x, z);

  clear(x: number, z: number) {
    if (
      !Number.isFinite(x + z) ||
      abs(x) > 516 ||
      abs(z) > 516 ||
      (abs(x) < 30 && abs(z) < 25) ||
      this.world.blocked(x, z)
    )
      return false;
    if (this.world.deck(x, z) || this.pier(x, z)) return true;
    if (shore(x, z) < 3.9 || this.forest.hit(x, z)) return false;
    if (
      hypot(x + 2.4, z - 443) < 2 ||
      (x > 68.4 && x < 75.4 && abs(z + 18) < 4.75) ||
      (abs(x) < 9.8 && z < -128.5 && z > -136)
    )
      return false;
    const y = this.height(x, z);
    return y > sea + 0.14 && (lake(x, z) > 1.1 || y > 0.13);
  }
  // The same sample spacing and grade limit apply to manual movement,
  // A* neighbours and route simplification. Narrow walls need sub-metre tests.
  line(a: Spot, b: Spot) {
    const d = distance(a, b),
      n = Math.max(1, ceil(d / 0.46));
    let last = this.height(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      if (!this.clear(x, z)) return false;
      const y = this.height(x, z);
      if (abs(last - y) > (d / n) * 1.17 + 0.06) return false;
      last = y;
    }
    return true;
  }
  near(p: Spot, radius = 4, avoid: Spot[] = []) {
    for (let d = 0; d <= radius; d += 0.75) {
      const n = Math.max(1, ceil(7 * d));
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        const q = point(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
        if (this.clear(q.x, q.z) && avoid.every((t) => distance(q, t) >= 1.38))
          return q;
      }
    }
    return null;
  }
  route(a: Spot, b: Spot): Spot[] | null {
    if (!this.clear(a.x, a.z) || !this.clear(b.x, b.z)) return null;
    if (this.line(a, b)) return [point(b.x, b.z)];
    const step = distance(a, b) > 60 ? 2 : 1;
    const queue = new Frontier(),
      costs = new Map<number, number>(),
      done = new Set<number>();
    const offer = (x: number, z: number, prev?: Node) => {
      const id = key(x, z);
      if (done.has(id)) return;
      const from = prev || a;
      const cost = (prev?.cost || 0) + hypot(x - from.x, z - from.z);
      if ((costs.get(id) ?? Infinity) <= cost || !this.line(from, { x, z }))
        return;
      costs.set(id, cost);
      queue.push({
        x,
        z,
        cost,
        score: cost + 1.36 * hypot(x - b.x, z - b.z),
        parent: prev,
      });
    };
    const sx = round(a.x / step) * step,
      sz = round(a.z / step) * step;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) offer(sx + i * step, sz + j * step);
    while (queue.q.length && done.size < 6800) {
      const p = queue.pop(),
        id = key(p.x, p.z);
      if (done.has(id)) continue;
      done.add(id);
      if (distance(p, b) <= step * 2.25 && this.line(p, b)) {
        const raw: Spot[] = [point(b.x, b.z)];
        for (let q = p; q; q = q.parent) raw.push(point(q.x, q.z));
        const result: Spot[] = [];
        let from = a;
        for (let k = raw.length - 1; k >= 0; ) {
          let j = Math.max(0, k - 12);
          while (j < k && !this.line(from, raw[j])) j++;
          result.push((from = raw[j]));
          k = j - 1;
        }
        return result;
      }
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          if (i || j) offer(p.x + i * step, p.z + j * step, p);
    }
    return null;
  }
}
