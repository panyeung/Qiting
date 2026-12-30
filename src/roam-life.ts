import { State, log, rate } from "./life";
import { passTime, rememberWalk } from "./mind";
import { stops } from "./island-map";
import { distance, Paths, Spot } from "./roam-nav";

export type Mode = "wait" | "follow" | "wander" | "travel" | "invite";
export interface Hiker extends Spot {
  name: string;
  mode: Mode;
  path: Spot[];
  bearing: number;
  stride: number;
  walking: boolean;
  think: number;
  activity: string;
  idle: number;
  cooldown: number;
}

const limit = (x: number) => Math.max(0, Math.min(100, x));
const polar = (p: Spot, d: number, a: number) => ({
  x: p.x + d * Math.sin(a),
  z: p.z + d * Math.cos(a),
});
export const beside = (p: Hiker, i: number) =>
  polar(p, 2.25, p.bearing + (i === 1 ? 2.37 : -2.37));
const delta = (a: number, b: number) =>
  Math.atan2(Math.sin(b - a), Math.cos(b - a));
const sight = (p: Spot) => stops.find((s) => distance(p, s) < 6);

export class Journey {
  hikers: Hiker[] = [];
  time = 0;
  private shared = 0;
  private noted = "";
  private announced = new Set<string>();
  constructor(
    public paths: Paths,
    public v: State,
    start: Spot,
    public say: (s: string) => void,
  ) {
    const fallback = { x: 4, z: 27 };
    for (let i = 0; i < 3; i++) {
      const wanted = {
        x: start.x + (i === 1 ? 1.1 : i === 2 ? -1.1 : 0),
        z: start.z + (i ? 0 : 2),
      };
      const p =
        paths.near(wanted, 10, this.hikers) ||
        paths.near(fallback, 14, this.hikers) ||
        fallback;
      this.hikers.push({
        ...p,
        name: i ? v.people[i - 1].name : "我",
        mode:
          !i || v.routine.mode === 2
            ? "wait"
            : v.routine.mode === 1
              ? "follow"
              : "wander",
        path: [],
        bearing: i ? 0 : Math.PI,
        stride: 0,
        walking: false,
        think: i * 5 + 4,
        activity: "看风景",
        idle: 0,
        cooldown: 0,
      });
    }
  }

  go(
    i: number,
    p: Spot,
    mode: Mode = "travel",
    activity = "看风景",
    silent = false,
  ) {
    const h = this.hikers[i];
    const other = this.hikers
      .filter((a) => a !== h)
      .map((a) => a.path.at(-1) || a);
    const dest = this.paths.near(p, mode === "travel" ? 1.6 : 4, other);
    const path = dest && this.paths.route(h, dest);
    if (!path) {
      if (!silent)
        this.say(
          Math.abs(p.x) < 30 && Math.abs(p.z) < 25
            ? "进入庄园请点左上角「回庭」"
            : "这里无法抵达，请另选一处平缓的陆地或桥面",
        );
      return false;
    }
    h.path = path;
    h.mode = mode;
    h.activity = activity;
    h.idle = 0;
    h.think = 1;
    if (!silent)
      this.say(h.name + " 出发了 · " + Math.round(distance(h, dest)) + " 米");
    return true;
  }
  set(i: number, mode: Mode) {
    const h = this.hikers[i];
    h.mode = mode;
    h.path = [];
    h.walking = false;
    h.think = 0;
    h.idle = 0;
    h.activity = mode === "wait" ? "留在这里" : "看风景";
    if (mode === "invite") {
      if (!this.go(i, beside(this.hikers[0], i), mode, "相聚", true)) {
        h.mode = "wait";
        this.say(h.name + " 暂时找不到路，试着换个地方邀请");
        return false;
      }
    }
    return true;
  }
  private choose(i: number) {
    const h = this.hikers[i],
      v = this.v,
      r = v.people[i - 1];
    const hour = v.hour < 0 ? new Date().getHours() : v.hour;
    const tired = r.energy < 22 || hour < 6 || hour > 21;
    // A visitor may be far away. Pick a local walk before another expedition.
    const preferred = v.weather
      ? stops[0]
      : hour >= 16 && hour < 20
        ? stops[4]
        : i === 1
          ? stops[1]
          : stops[3];
    if (tired && h.activity !== "歇脚") {
      h.activity = "歇脚";
      h.idle = 0;
      h.think = 22;
      return;
    }
    if (v.routine.hunger[i - 1] > 70 && h.activity !== "野餐") {
      h.activity = "野餐";
      h.idle = 0;
      h.think = 17;
      return;
    }
    const partner = this.hikers[3 - i];
    if (
      partner.mode === "wander" &&
      distance(h, partner) > 12 &&
      distance(h, partner) < 65 &&
      Math.random() < (v.routine.mode === 1 ? 0.85 : 0.23) &&
      this.go(i, partner, "wander", "相聚", true)
    )
      return;
    if (
      distance(h, preferred) > 9 &&
      distance(h, preferred) < 110 &&
      Math.random() < 0.42 &&
      this.go(i, preferred, "wander", preferred.tag, true)
    )
      return;
    for (let k = 0; k < 6; k++) {
      const p = polar(
        h,
        7 + Math.random() * (v.weather ? 9 : 29),
        Math.random() * Math.PI * 2,
      );
      if (
        this.go(
          i,
          p,
          "wander",
          tired ? "歇脚" : r.fun < 55 ? "跳舞" : "看风景",
          true,
        )
      )
        return;
    }
    h.think = 4;
  }
  // Walk by arc length, including multiple waypoints at accelerated speeds.
  private step(h: Hiker, p: Spot, budget: number, direct: boolean) {
    const d = distance(h, p),
      move = Math.min(d, budget);
    if (d < 0.0001) return 0;
    const x = h.x + ((p.x - h.x) * move) / d,
      z = h.z + ((p.z - h.z) * move) / d;
    let q = { x, z };
    if (direct && !this.paths.line(h, q)) {
      if (this.paths.line(h, { x, z: h.z })) q.z = h.z;
      else if (this.paths.line(h, { x: h.x, z })) q.x = h.x;
      else return 0;
    }
    const advance = distance(h, q);
    if (advance > 0.0001) {
      const heading = Math.atan2(q.x - h.x, q.z - h.z);
      h.bearing += delta(h.bearing, heading) * Math.min(1, advance * 6);
      h.x = q.x;
      h.z = q.z;
      h.walking = true;
      h.idle = 0;
      h.stride += advance;
    }
    return advance;
  }
  tick(dt: number, selected: number, stick: Spot) {
    this.time += dt;
    const v = this.v;
    if (v.speed) passTime(v, dt * rate(v), false, (s) => log(v, s));
    for (const [i, h] of this.hikers.entries()) {
      h.think -= dt;
      h.cooldown -= dt;
      h.walking = false;
      const manual = i === selected && Math.hypot(stick.x, stick.z) > 0.04;
      if (manual) {
        if (h.mode !== "wait" || h.path.length) this.set(i, "wait");
        const step = dt * (i ? 2.55 : 3.35);
        if (
          !this.step(
            h,
            { x: h.x + stick.x * step, z: h.z + stick.z * step },
            step,
            true,
          ) &&
          h.cooldown < 0
        ) {
          h.cooldown = 3;
          this.say("前方无法通行 · 点选远处可自动绕路");
        }
      } else {
        if (h.mode === "wander" && !h.path.length && h.think <= 0)
          this.choose(i);
        if (h.mode === "follow" && h.think <= 0) {
          const anchor = this.hikers[0],
            at = beside(anchor, i);
          h.think = 0.65;
          if (
            distance(h, at) > 1.15 &&
            (!h.path.length || distance(h.path.at(-1)!, at) > 2.5)
          ) {
            // Avoid a full-island route query on every step of a long pursuit.
            const ok = this.go(i, at, "follow", "随行", true);
            h.think = ok ? Math.min(4, 0.55 + distance(h, anchor) * 0.021) : 4;
            if (!ok && h.cooldown < 0) {
              h.cooldown = 12;
              this.say(h.name + " 暂时跟不上，正在寻找另一条路");
            }
          }
        }
        let left =
          dt *
          (!i
            ? 3.12
            : h.mode === "follow"
              ? 3.62
              : h.mode === "wander"
                ? 1.46
                : 2.48);
        while (h.path.length && left > 0.0001) {
          const goal = h.path[0];
          left -= this.step(h, goal, left, false);
          if (distance(h, goal) > 0.0001) break;
          h.path.shift();
          if (!h.path.length) {
            h.think = h.mode === "wander" ? 10 + Math.random() * 14 : 0.25;
            if (h.mode === "travel" || h.mode === "invite") {
              h.mode = "wait";
              this.say(h.name + " 已到达" + (sight(h)?.name || "目的地"));
            }
          }
        }
      }
      if (!h.walking) h.idle += dt;
      if (i && v.speed) {
        const r = v.people[i - 1],
          rest = !h.walking && h.activity === "歇脚",
          meal = !h.walking && h.activity === "野餐";
        r.energy = limit(
          r.energy + dt * (h.walking ? -0.042 : rest ? 0.94 : 0.065),
        );
        r.fun = limit(r.fun + dt * (h.walking ? 0.017 : 0.011));
        v.routine.hunger[i - 1] = limit(
          v.routine.hunger[i - 1] + dt * (meal ? -2.2 : 0.01),
        );
      }
    }
    const [, a, b] = this.hikers,
      near = distance(a, b) < 4.5;
    if (near && !a.walking && !b.walking) {
      for (const h of [a, b]) {
        const t = h === a ? b : a;
        h.bearing +=
          delta(h.bearing, Math.atan2(t.x - h.x, t.z - h.z)) *
          Math.min(1, dt * 2);
      }
    }
    if (near && v.speed) {
      this.shared += dt;
      v.routine.together += dt;
      const destination = sight(a),
        place = destination?.tag || "海岛";
      if (
        this.shared >= 5 &&
        this.noted !== place &&
        !this.announced.has(place)
      ) {
        this.noted = place;
        this.announced.add(place);
        rememberWalk(v, place);
        for (const r of v.people) r.bond = limit(r.bond + 0.6);
        log(v, "Mochi 和 Pochi 在" + place + "一起散步，留下了共同的回忆。");
        this.say("已写入手记 · " + place + "的同行时光");
      }
    } else this.shared = 0;
  }
}
