import { point, stairs, type Plan, type Spot } from "./nav";
import {
  distance,
  entry,
  fromResident,
  narrow,
  sheltered,
  type Position,
} from "./pet-routes";
import type { PetPose } from "./pets";

export const orders = ["free", "mochi", "pochi", "rest"] as const;
export type Order = (typeof orders)[number];
export type Climate = {
  hour: number;
  weather: number;
  opening: number;
  // Only the immediate approaches are needed to give a resident precedence.
  approaches?: Spot[][];
};
type Purpose =
  | "idle"
  | "follow"
  | "shelter"
  | "explore"
  | "yield"
  | "meal"
  | "visit";
type PetPosition = Spot & { exitX?: number };
type Action = PetPose | "walk";
const stops = [
  point(12, 6.8),
  point(22, -3.2),
  point(-20, 2.4),
  point(3.6, -6.4),
  point(1, -6.5),
  point(9, 4.4),
  point(-10, -1.2),
  point(13.8, -3.6, 1),
];
const onFlight = (p: Spot) => !p.l && stairs(p.x, p.z);
const byExit = (p: Spot) =>
  Math.hypot(p.x - 6, p.z + (p.l ? 12.4 : 6.1)) < (p.l ? 1.85 : 1.35);
const daylight = { hour: 13, weather: 0, opening: 1 };
const cycle: Action[] = [
  "stand",
  "walk",
  "sit",
  "walk",
  "down",
  "sleep",
  "stand",
  "walk",
];

// All clocks and route references are scoped to one visit. Neither a resident
// nor a save slot is modified by a pet decision.
export class PetLife {
  pos: PetPosition = point(0, 0);
  yaw = 0;
  action: Action = "stand";
  order: Order = "free";
  purpose: Purpose = "idle";
  route: Spot[] = [];
  goal: Spot | null = null;
  remaining: number;
  waiting = false;
  private followed: Spot | null = null;
  private retry = 0;
  private blockedFor = 0;
  private next = 1;
  private tour = 0;
  private energy = 95;
  private food = 95;
  private curiosity = 0;
  private company = 0;
  private night = false;
  private wet = false;
  private awakeFor = 0;
  private avoidUntil = 0;
  private shelterTry = 0;
  constructor(
    readonly index: number,
    readonly kitten: boolean,
  ) {
    this.remaining = 9 + index * 2;
  }
  reset(pos: Spot) {
    this.pos = pos;
    this.yaw = this.index % 2 ? -0.14 : 0.14;
    this.clear();
    this.remaining = 9 + this.index * 2;
  }
  clear() {
    if (this.pos.exitX !== undefined)
      this.pos = point(this.pos.x, this.pos.z, this.pos.l);
    this.route = [];
    this.goal = null;
    this.followed = null;
    this.action = "stand";
    this.waiting = false;
    this.retry = this.blockedFor = 0;
    this.awakeFor = 0;
    this.purpose = "idle";
    this.remaining = 0;
  }
  command(value: Order) {
    this.clear();
    this.order = value;
  }
  pause(duration: number) {
    this.awakeFor = duration;
  }
  private travel(
    plan: Plan,
    to: Spot,
    why: Purpose,
    avoid?: Spot,
    radius = 1.58,
  ) {
    const goal = plan.closest(to, 1.7, avoid, radius);
    const path = goal && plan.path(this.pos, goal, avoid, radius);
    this.goal = goal;
    this.purpose = why;
    this.route = path ?? [];
    this.retry = path ? 0.9 : 3;
    this.waiting = !path;
    this.action = path?.length ? "walk" : "sit";
    this.blockedFor = 0;
  }
  private giveWay(
    plan: Plan,
    people: Position[],
    others: PetPosition[],
    env: Climate,
  ) {
    if (this.avoidUntil > 0 || (this.purpose === "yield" && this.route.length))
      return;
    const here = this.pos;
    const index = env.approaches?.findIndex((path) =>
      path.some(
        (q) =>
          distance(q, here) < 1.13 &&
          Math.abs(plan.height(here) - plan.height(q)) < 1.2,
      ),
    );
    if (index === undefined || index < 0 || !people[index]) return;
    const path = env.approaches[index];
    const r = fromResident(people[index]);
    this.avoidUntil = 1.5;
    if (!here.l && stairs(here.x, here.z)) {
      // Turn back to the landing on our side of an oncoming resident.
      this.travel(
        plan,
        r.z < here.z ? point(4.6, -5.8) : point(4.4, -12.8, 1),
        "yield",
      );
      return;
    }
    const axis = Math.atan2(
      path[path.length - 1].x - r.x,
      path[path.length - 1].z - r.z,
    );
    for (const offset of [Math.PI / 2, -Math.PI / 2, 0]) {
      const q = point(
        here.x + Math.sin(axis + offset) * 1.75,
        here.z + Math.cos(axis + offset) * 1.75,
        here.l,
      );
      if (
        !plan.clear(q) ||
        entry(q) ||
        narrow(plan, q) ||
        path.some((b) => distance(b, q) < 1.25) ||
        others.some((b) => b.l === q.l && distance(b, q) < 1.5)
      )
        continue;
      this.travel(plan, q, "yield", r);
      if (this.route.length && this.route.length <= 16) return;
      this.clear();
    }
  }
  // The first pet on the staircase owns the whole flight, including
  // both exits. Leave the centre clear until it has passed the landing.
  private clearExit(plan: Plan, others: PetPosition[], people: Position[]) {
    const here = this.pos;
    if (narrow(plan, here) || here.exitX !== undefined) return false;
    const crossing = others.find((o) => o.exitX !== undefined);
    if (!crossing || (this.purpose === "yield" && this.route.length))
      return false;
    // Already walking away from the stairway, no need to turn back.
    if (this.route.length && !this.route.slice(0, 16).some(onFlight))
      return false;
    const approaching = this.route.slice(0, 3).some(byExit);
    if (byExit(here) || approaching) {
      // The other pet can start in the centre of the flight. Its intended
      // exit, rather than its current x coordinate, determines the free side.
      const right = crossing.exitX <= 6;
      const pockets = here.l
        ? [point(3.6, -12.6, 1), point(7.8, -13, 1)]
        : [point(2.4, -6.2), point(8.6, -6.2)];
      if (right) pockets.reverse();
      for (const q of pockets) {
        if (
          !plan.clear(q) ||
          people.some((p) => fromResident(p).l === q.l && distance(q, p) < 1.3)
        )
          continue;
        if (distance(here, q) < 0.25) break;
        const near = people
          .map(fromResident)
          .find((r) => r.l === q.l && distance(r, q) < 3);
        this.travel(plan, q, "yield", near, 1.25);
        if (this.route.length) return false;
      }
    } else return false;
    this.action = "stand";
    this.waiting = true;
    return true;
  }
  private follow(plan: Plan, target: Spot, others: PetPosition[]) {
    this.followed = target;
    // Approach from different sides. A dock in the doorway would block
    // a second follower and a seated target can be inside furniture.
    for (let i = 0; i < 16; i++) {
      const a =
        ((this.index % 2 ? 1 : -1) * Math.PI) / 2 +
        ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 8;
      const q = point(
        Math.round((target.x + 1.62 * Math.sin(a)) * 5) / 5,
        Math.round((target.z + 1.62 * Math.cos(a)) * 5) / 5,
        target.l,
      );
      if (
        entry(q) ||
        byExit(q) ||
        narrow(plan, q) ||
        !plan.clear(q) ||
        others.some((o) => o.l === q.l && distance(o, q) < 1.55)
      )
        continue;
      this.travel(plan, q, "follow", target, 1.26);
      if (!this.waiting) return;
      break;
    }
    this.travel(plan, target, "follow");
  }
  private choose(plan: Plan, people: Position[], others: PetPosition[]) {
    const here = this.pos;
    const safeStop =
      !narrow(plan, here) &&
      !entry(here) &&
      !plan.landing(here) &&
      !byExit(here);
    const target =
      this.order === "mochi"
        ? people[0]
        : this.order === "pochi"
          ? people[1]
          : null;
    if (this.purpose === "yield") {
      if (this.route.length) return;
      this.clear();
    }
    if (target) {
      const end = fromResident(target);
      // Stop short of the walker. Distance alone is not enough across a wall.
      if (
        this.retry <= 0 &&
        (!this.followed ||
          this.followed.l !== end.l ||
          distance(this.followed, end) > 0.85 ||
          (this.waiting && !this.route.length))
      ) {
        // The resident may be seated inside furniture. Track their position,
        // not the offset dock: otherwise each refresh cancels a valid detour.
        this.follow(plan, end, others);
      }
      if (
        safeStop &&
        this.route.length <= 9 &&
        this.goal &&
        this.purpose === "follow" &&
        (!this.waiting || this.route.length > 0) &&
        here.l === end.l &&
        (this.route.length === 0 || distance(here, end) < 1.5) &&
        distance(here, this.goal) < 0.5
      ) {
        this.route = [];
        this.waiting = false;
        this.action = "sit";
        const turn = Math.atan2(end.x - here.x, end.z - here.z) - this.yaw;
        this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25;
      }
      return;
    }
    if (this.order === "rest" && safeStop) {
      this.route = [];
      this.action = "sleep";
      return;
    }
    if (
      this.wet &&
      !sheltered(here) &&
      this.order === "free" &&
      this.purpose !== "shelter"
    ) {
      this.clear();
      this.purpose = "shelter";
    }
    // A covered gallery reached en route is already a refuge. Do not
    // cross the rain again just to reach a more distant pavilion.
    if (this.purpose === "shelter" && safeStop && sheltered(here)) {
      this.route = [];
      this.waiting = false;
      this.action = this.night ? "sleep" : "down";
      return;
    }
    if (
      this.purpose === "shelter" &&
      !this.route.length &&
      !sheltered(here) &&
      this.retry <= 0
    ) {
      const nearby = stops
        .filter((q) => !q.l && sheltered(q))
        .sort((a, b) => distance(here, a) - distance(here, b));
      const available = nearby.filter(
        (q) => !others.some((o) => o.l === q.l && distance(o, q) < 1.55),
      );
      const goal = available.length
        ? available[this.shelterTry++ % available.length]
        : nearby[0];
      this.travel(plan, goal, "shelter");
      return;
    }
    if (this.route.length || this.retry > 0) return;
    if (!safeStop) {
      // Walk off the flight or threshold before starting a nap.
      const exit = entry(here)
        ? point(4, -3.7)
        : here.l
          ? point(3.6, -12.6, 1)
          : point(4.4, -6.2);
      this.travel(plan, exit, "yield");
      return;
    }
    if (
      this.night ||
      this.energy < 15 ||
      (this.action === "sleep" && this.energy < 60)
    ) {
      this.action = "sleep";
      this.remaining = 2;
      return;
    }
    if (this.wet && sheltered(here)) {
      this.action = "down";
      this.purpose = "shelter";
      return;
    }
    if (this.remaining > 0) return;
    this.waiting = false;
    if (this.food < 22) {
      this.travel(plan, point(3.2 + this.index * 0.84, -3.8), "meal");
      if (!this.route.length && !this.waiting) {
        this.food = 100;
        this.remaining = 6;
      }
    } else if (this.company > 100 && people.length) {
      this.company = 0;
      this.travel(
        plan,
        fromResident(people[this.index % people.length]),
        "visit",
      );
    } else if (this.curiosity > 85) {
      this.curiosity = 0;
      this.travel(
        plan,
        stops[(this.index + this.tour++) % stops.length],
        "explore",
      );
    } else {
      this.purpose = "idle";
      this.action = cycle[this.next++ % cycle.length];
      this.remaining = this.action === "sleep" ? 12 : 4 + this.index;
      if (this.action !== "walk") return;
      for (let i = 0; i < 12; i++) {
        const a = this.index * 2.1 + this.next * 1.8 + i * 2.4;
        const q = point(
          here.x + Math.sin(a) * 1.8,
          here.z + Math.cos(a) * 1.8,
          here.l,
        );
        if (
          !plan.clear(q) ||
          narrow(plan, q) ||
          entry(q) ||
          others.some((o) => o.l === q.l && distance(o, q) < 1.6)
        )
          continue;
        this.travel(plan, q, "idle");
        return;
      }
      this.action = "sit";
    }
  }
  private advance(
    plan: Plan,
    dt: number,
    people: Position[],
    others: PetPosition[],
    env: Climate,
  ) {
    const next = this.route[0];
    if (!next) return;
    const here = this.pos;
    const dx = next.x - here.x,
      dz = next.z - here.z;
    const exitX = () =>
      this.route.find((p) => !onFlight(p) && Math.abs(p.x - 6) > 1.35)?.x ??
      here.exitX ??
      this.goal?.x ??
      here.x;
    if (onFlight(here)) this.pos = { ...here, exitX: exitX() };
    const gap = Math.atan2(dx, dz) - this.yaw;
    const turn = Math.atan2(Math.sin(gap), Math.cos(gap));
    this.yaw += Math.max(-5 * dt, Math.min(5 * dt, turn));
    this.action = "walk";
    if (Math.abs(turn) > 0.55) return;
    const pace = narrow(plan, next)
      ? 1.12
      : this.purpose === "idle"
        ? this.kitten
          ? 0.52
          : 0.69
        : this.kitten
          ? 1.72
          : 1.88;
    const fraction = Math.min(
      1,
      (pace * dt) / Math.max(0.00001, Math.hypot(dx, dz)),
    );
    const q = point(
      here.x + dx * fraction,
      here.z + dz * fraction,
      fraction === 1 ? next.l : here.l,
    );
    const stair = narrow(plan, next);
    const reserved =
      stair &&
      (people.some((r) => narrow(plan, fromResident(r))) ||
        env.approaches?.some((path) => path.some((r) => narrow(plan, r))) ||
        others.some((r) => narrow(plan, r)));
    const closed =
      entry(q) &&
      env.opening < 0.82 &&
      Math.abs(q.z + 5) < Math.abs(here.z + 5);
    const obstacle =
      people.map(fromResident).find((r) => this.nearer(plan, q, r, 1.23)) ??
      others.find((r) => this.nearer(plan, q, r, 1.48));
    if (closed || (reserved && !narrow(plan, here)) || obstacle) {
      this.action = "stand";
      this.waiting = true;
      this.blockedFor += dt;
      if (
        obstacle &&
        this.purpose === "visit" &&
        this.goal &&
        distance(this.goal, here) < 2.1
      ) {
        this.route = [];
        this.waiting = false;
        this.action = "sit";
        this.remaining = 6;
        return;
      }
      if (obstacle && this.purpose === "idle" && this.blockedFor > 0.6) {
        this.clear();
        this.remaining = 1.2;
        return;
      }
      if (obstacle && this.blockedFor > 1.1 && this.goal && !stair && !closed) {
        this.travel(plan, this.goal, this.purpose, obstacle);
      }
      return;
    }
    this.blockedFor = 0;
    this.waiting = false;
    // Advertise the first turn after the flight until the landing is
    // clear. Only this pet owns q, never annotate a shared route or grid.
    const leaving =
      this.pos.exitX !== undefined &&
      (byExit(q) || Math.hypot(q.x - 6, q.z + 12.4) < 1.85);
    this.pos = onFlight(q) || leaving ? { ...q, exitX: exitX() } : q;
    if (fraction === 1) this.route.shift();
    if (!this.route.length) {
      if (this.purpose === "meal") this.food = 100;
      this.action =
        this.purpose === "follow" || this.purpose === "meal" ? "sit" : "stand";
      this.remaining = this.purpose === "idle" ? 1.2 : 5;
    }
  }
  private nearer(plan: Plan, q: Spot, r: Spot, radius: number) {
    return (
      distance(q, r) < radius &&
      distance(q, r) < distance(this.pos, r) &&
      Math.abs(plan.height(q) - plan.height(r)) < 1.1
    );
  }
  step(
    plan: Plan,
    dt: number,
    people: Position[],
    others: PetPosition[],
    env: Climate = daylight,
  ) {
    this.remaining -= dt;
    this.retry -= dt;
    this.awakeFor -= dt;
    this.avoidUntil -= dt;
    const night = env.hour >= 22 || env.hour < 6,
      wet = env.weather !== 0;
    if ((this.night !== night || this.wet !== wet) && this.order === "free")
      this.clear();
    this.night = night;
    this.wet = wet;
    const resting = this.action === "sleep" || this.action === "down";
    this.energy = Math.max(
      0,
      Math.min(
        100,
        this.energy +
          dt * (resting ? 1.6 : this.action === "walk" ? -0.73 : -0.19),
      ),
    );
    this.food = Math.max(0, this.food - dt * 0.36);
    this.company += dt * (this.kitten ? 0.68 : 0.94);
    this.curiosity += dt * (this.kitten ? 1 : 0.86);
    this.giveWay(plan, people, others, env);
    if (this.awakeFor > 0 && this.purpose !== "yield") return;
    if (this.clearExit(plan, others, people)) return;
    this.choose(plan, people, others);
    this.advance(plan, dt, people, others, env);
    if (this.purpose === "shelter" && this.action === "down") {
      const turn = Math.atan2(
        Math.sin(Math.PI - this.yaw),
        Math.cos(Math.PI - this.yaw),
      );
      this.yaw += Math.max(-dt * 2, Math.min(dt * 2, turn));
    }
  }
  info() {
    return {
      order: this.order,
      purpose: this.purpose,
      waiting: this.waiting,
      sheltered: sheltered(this.pos),
      energy: Math.round(this.energy),
      food: Math.round(this.food),
      level: this.pos.l,
    };
  }
}
