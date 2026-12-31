import { Rhythm } from "./routine";
import { currentVisit } from "./companionship";
import { Plan, Spot, point, stairs } from "./nav";
import { activities, Activity, spotFor } from "./activities";
import { State, sites, log, rate } from "./life";
const { hypot, min, max, abs } = Math;
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
function ang(a, b, dt) {
  let turn = b - a;
  return a + Math.atan2(Math.sin(turn), Math.cos(turn)) * min(1, dt * 9);
}
export class Walker {
  route: Spot[] = [];
  pos: Spot;
  goal: Spot;
  active: Activity = null;
  target: Activity = null;
  blend = 0;
  leaving = false;
  stride = 0;
  walk = false;
  heading = 0;
  wait = 0;
  phase = "空闲";
  hold = false;
  manual = false;
  accompanying = false;
  picnic = false;
  constructor(
    public i: number,
    public place: number,
    initial: Spot,
    public plan: Plan,
  ) {
    this.pos = this.goal = initial;
  }
  get actual() {
    let t = this.blend * this.blend * (3 - 2 * this.blend),
      q = this.active;
    let x = this.pos.x,
      z = this.pos.z,
      y = this.plan.height(this.pos);
    if (q) {
      x += (q.target.x - x) * t;
      z += (q.target.z - z) * t;
      // Lift the feet over the studio cushion during the sideways hop.
      const lift = q.key.startsWith("atelier") ? .39 : .12;
      y += (q.y - y) * t + lift * Math.sin(Math.PI * t);
    }
    return { x, y, z, l: this.pos.l };
  }
}
// Slow the actual stride too. The walking animation follows distance, so
// this preserves foot contacts and leaves the sleeping resident undisturbed.
export function walkPace(w: Walker, other: Walker, filming: boolean) {
  if (w.manual || filming || other.leaving || other.active?.mode !== "lie" ||
      other.blend < 1 || w.pos.l !== other.pos.l) return 1;
  return .6 + .4 * min(1, max(0, (distance(w.pos, other.actual) - 2) / 2));
}
export class Travel {
  plan: Plan;
  walkers: Walker[];
  options: Activity[];
  notice = "";
  rhythm: Rhythm;
  constructor(public v: State) {
    this.plan = new Plan(v.items, v.door === 2);
    this.options = activities(v.items);
    this.walkers = [];
    this.rhythm = new Rhythm(this);
    for (let i = 0; i < 2; i++) {
      let p = v.people[i],
        spawn = (p as any).location;
      let a =
        spawn &&
        [spawn.x, spawn.z].every(Number.isFinite) &&
        [0, 1].includes(spawn.l) &&
        this.plan.clear(spawn)
          ? point(spawn.x, spawn.z, spawn.l)
          : spotFor(this.plan, p.dest, i, this.walkers[0]?.pos);
      if (!a) a = point(3.2 + i * 1.6, -3.8);
      let w = new Walker(i, p.dest, a, this.plan);
      w.manual = spawn?.manual === true;
      w.picnic = w.manual && spawn?.picnic === true &&
        !!v.companion?.picnic && v.companion.picnic.phase !== "waiting";
      this.walkers.push(w);
      let seat = this.options.find((q) => q.key === spawn?.seat);
      // A seated resident in preview.1 has a standing spot behind the chair.
      // Resolve only these two old spots, retaining the original seat credit.
      if (seat?.key.startsWith("atelier") && !a.l &&
          distance(a, point(seat.target.x, -7.64)) < .46 &&
          this.plan.clear(seat.dock) && !this.occupied.includes(seat.key)) {
        a = w.pos = w.goal = seat.dock;
      }
      if (
        seat &&
        seat.dock.l === a.l &&
        distance(seat.dock, a) < 0.46 &&
        !this.occupied.includes(seat.key)
      ) {
        w.active = seat;
        w.accompanying = !w.manual && spawn.accompanying === true;
        w.blend = 1;
        w.phase = seat.label;
        w.heading = seat.yaw;
        this.rhythm.previous[i] = seat.key;
        if (Number.isFinite(spawn.elapsed))
          this.rhythm.elapsed[i] = Math.max(0, Math.min(spawn.elapsed, 10000));
        if (
          i === 1 &&
          Number.isInteger(spawn.credit) &&
          spawn.credit >= 0 &&
          spawn.credit <= 8 &&
          (v.people[0] as any).location?.credit === spawn.credit &&
          this.walkers[0].active
        ) {
          this.rhythm.joint = spawn.credit;
          this.rhythm.credited = true;
        }
      }
    }
    currentVisit(this);
  }
  snapshot() {
    currentVisit(this);
    for (let w of this.walkers)
      (this.v.people[w.i] as any).location = {
        ...w.pos,
        manual: w.manual,
        ...(w.picnic ? { picnic: true } : {}),
        ...(w.accompanying && !w.leaving ? { accompanying: true } : {}),
        elapsed: this.rhythm.elapsed[w.i],
        credit: this.rhythm.credited ? this.rhythm.joint : -1,
        seat: w.leaving ? null : w.active?.key || null,
      };
  }
  get occupied() {
    return this.walkers.map((w) => w.active?.key || w.target?.key || "");
  }
  safeLayout(items: any[]) {
    const onExtension = this.walkers.filter(
      (w) =>
        this.plan.flightAt(w.pos) ||
        (w.pos.l && this.plan.onDeck(w.pos.x, w.pos.z)),
    );
    if (!onExtension.length && !items.some((t) => t.k === 10)) return true;
    const next = new Plan(items, this.v.door === 2);
    // Completing a deck can turn a 3 m decoration into a 6 m flight. Never
    // expand it through a resident even when the stair itself was not moved.
    for (const w of this.walkers) {
      if (onExtension.includes(w)) continue;
      if (
        next.flightAt(w.pos) ||
        (this.plan.clear(w.pos) && !next.clear(w.pos))
      )
        return false;
    }
    return onExtension.every((w) => {
      if (
        !next.clear(w.pos) ||
        abs(this.plan.height(w.pos) - next.height(w.pos)) > 0.24
      )
        return false;
      if (!w.pos.l) return !!next.flightAt(w.pos);
      // A platform may have several ways down. Keep at least one functioning exit.
      return next.exitFrom(w.pos);
    });
  }
  replan() {
    this.plan = new Plan(this.v.items, this.v.door === 2);
    this.options = activities(this.v.items);
    for (let w of this.walkers) {
      w.plan = this.plan;
      let changed = [w.active, w.target].some(
        (a) =>
          a?.key.startsWith("user") &&
          JSON.stringify(a) !==
            JSON.stringify(this.options.find((q) => q.key === a.key)),
      );
      if (changed) {
        this.stop(w.i);
        continue;
      }
      if (!w.route.length) continue;
      let r = this.plan.path(w.pos, w.goal);
      if (r) w.route = r;
      else {
        this.stop(w.i);
        this.notice = "路线被阻断，已停止移动";
      }
    }
  }
  stop(i) {
    const w = this.walkers[i];
    w.route = [];
    w.target = null;
    w.goal = w.pos;
    w.walk = false;
    w.leaving = !!w.active;
    w.phase = w.active ? "起身中" : "已停下";
    w.wait = 0;
    this.v.people[i].dest = w.place;
    this.v.people[i].left = 60;
    w.manual = true;
    w.accompanying = false;
    w.picnic = false;
    currentVisit(this);
  }
  request(
    i: number,
    d: number,
    action?: Activity,
    custom?: Spot,
    auto = false,
  ) {
    const w = this.walkers[i],
      other = this.walkers[1 - i];
    if (!w || !sites[d]) return false;
    if (action && [other.active?.key, other.target?.key].includes(action.key)) {
      this.notice = "该位置已被占用";
      return false;
    }
    let goal = action
      ? this.plan.closest(action.dock, 0.43)
      : custom
        ? this.plan.closest(custom, 0.52)
        : spotFor(this.plan, d, i, other.goal);
    if (!goal) {
      this.notice = "这里没有可站立的位置";
      return false;
    }
    if (other.goal.l === goal.l && distance(other.goal, goal) < 1.04) {
      this.notice = "位置已被另一只预订";
      return false;
    }
    let path = this.plan.path(w.pos, goal);
    if (!path) {
      this.notice =
        this.v.door === 2
          ? "无法通行，请检查玄关门或家具"
          : "路线不通，请检查家具与可用空间";
      return false;
    }
    if (
      path.some((p) => p.l === other.pos.l && distance(p, other.pos) < 1.06) &&
      !other.route.length
    ) {
      let detour = this.plan.path(w.pos, goal, other.pos);
      if (detour) path = detour;
    }
    w.leaving = !!w.active;
    w.target = action || null;
    w.route = path;
    w.goal = goal;
    w.wait = 0;
    let p = this.v.people[i];
    // A new reservation replaces even a visit at the very same desk.
    if (this.v.companion) delete this.v.companion.session;
    w.manual = !auto;
    w.accompanying = false;
    w.picnic = false;
    p.left = auto ? 55 : 150;
    p.reason = auto
      ? "自主活动"
      : custom
        ? "自由行走"
        : action
          ? "家具互动"
          : "受邀前往";
    p.dest = d;
    w.phase = "前往" + (action?.label || (custom ? "选定位置" : sites[d].name));
    return true;
  }
  use(i, key, auto = false) {
    let a = this.options.find((o) => o.key === key);
    return (
      !!a &&
      this.request(
        i,
        a.place < 0 ? this.walkers[i].place : a.place,
        a,
        null,
        auto,
      )
    );
  }
  pair(keys: string[], auto = false) {
    let backup = this.walkers.map((w) => ({ ...w })),
      people = this.v.people.map((p) => ({ ...p }));
    const visit = this.v.companion?.session;
    if (this.use(0, keys[0], auto) && this.use(1, keys[1], auto)) return true;
    this.walkers.forEach((w, i) => Object.assign(w, backup[i]));
    this.v.people.forEach((p, i) => Object.assign(p, people[i]));
    if (visit) this.v.companion.session = visit;
    return false;
  }
  // Keep the full stair run and its two narrow landings clear for opposite traffic.
  passage = -1;
  priority() {
    const [a, b] = this.walkers;
    const central = (q: Spot) =>
      !q.l && (stairs(q.x, q.z) || !!this.plan.flightAt(q));
    if (this.passage >= 0) {
      let leader = this.walkers[this.passage],
        q = leader.pos;
      const landing =
        this.plan.landing(q) ||
        (q.l
          ? Math.hypot(q.x - 6, q.z + 12.5) < 2.06
          : Math.hypot(q.x - 6, q.z + 6) < 1.71);
      if (
        !leader.route.length ||
        (!landing && !central(q) && !leader.route.some(central))
      )
        this.passage = -1;
    }
    if (
      this.passage < 0 &&
      a.goal.l !== b.goal.l &&
      a.route.some(central) &&
      b.route.some(central)
    ) {
      this.passage = central(a.pos) ? 0 : central(b.pos) ? 1 : a.pos.l ? 0 : 1;
    }
    if (this.passage < 0) return -1;
    let follower = this.walkers[1 - this.passage];
    if (
      follower.goal.l === this.walkers[this.passage].goal.l ||
      !follower.route.some(central)
    )
      return -1;
    return follower.i;
  }
  tick(seconds: number, opening = 1) {
    const dt = min(seconds, 0.65), speed = rate(this.v);
    if (!speed || !Number.isFinite(dt) || dt <= 0) return;
    // When the two picnic routes converge, coarse steps can leave both
    // walkers waiting for each other. Check yielding every simulated second.
    const limit = speed > 6 && this.v.companion?.picnic ? 1 : 0.65 * 6;
    const steps = Math.ceil(dt * speed / limit);
    for (let i = 0; i < steps; i++) this.advance(dt / steps, speed, opening);
  }
  private advance(dt: number, speed: number, opening: number) {
    this.rhythm.advance(dt * speed, (s) => log(this.v, s));
    const yielding = this.priority();
    for (let w of this.walkers) {
      const i = w.i,
        p = this.v.people[i],
        other = this.walkers[1 - i];
      w.walk = false;
      if (w.hold) continue;
      if (i === yielding) {
        w.phase = "等待楼梯通行";
        continue;
      }
      if (w.leaving) {
        w.blend = max(0, w.blend - dt * 1.5);
        if (!w.blend) {
          if (!w.route.length && !w.target) w.phase = "已起身";
          w.active = null;
          w.leaving = false;
        }
        continue;
      }
      if (w.active) {
        w.blend = min(1, w.blend + dt * 1.28);
        w.heading = ang(w.heading, w.active.yaw, dt);
        continue;
      }
      let left = dt * 1.52 * Math.sqrt(speed) * walkPace(w, other, this.rhythm.filming);
      while (w.route.length && left > 0) {
        let q = w.route[0],
          d = distance(w.pos, q),
          delta = min(left, d),
          s = d < 1e-6 ? 1 : delta / d;
        let next = point(
          w.pos.x + s * (q.x - w.pos.x),
          w.pos.z + s * (q.z - w.pos.z),
          s === 1 ? q.l : w.pos.l,
        );
        if (
          q.l === 0 &&
          abs(next.z + 4.96) < 0.54 &&
          abs(next.x - 4) < 1.29 &&
          opening < 0.82 &&
          this.v.door !== 2
        ) {
          w.phase = "等待开门";
          break;
        }
        let op = other.actual;
        if (
          abs(this.plan.height(next) - op.y) < 1.65 &&
          distance(next, op) <
            (other.active && other.blend === 1 ? 0.965 : 1.02) &&
          distance(next, op) < distance(w.pos, op)
        ) {
          w.wait += dt;
          w.phase = "等待让行";
          if (w.wait > 0.8 && w.wait - dt <= 0.8) {
            const path = this.plan.path(w.pos, w.goal, other.actual);
            if (path) w.route = path;
          }
          if (w.wait > 3) {
            let safe = this.plan.closest(w.pos, 0.6);
            if (safe && w.route.length) {
              this.stop(i);
              w.phase = "通道被占用";
              this.notice = p.name + " 已停下，请让出通道后重新邀请";
            }
          }
          break;
        }
        w.wait = 0;
        w.phase = "行走中";
        w.walk = true;
        if (d > 0.0001)
          w.heading = ang(
            w.heading,
            Math.atan2(q.x - w.pos.x, q.z - w.pos.z),
            min(dt, 0.1),
          );
        w.pos = next;
        left -= delta;
        w.stride += delta;
        if (s >= 1) w.route.shift();
        if (!w.route.length) this.arrive(w);
      }
      if (!w.route.length && w.target && !w.active) this.arrive(w);
      if (
        !w.route.length &&
        !w.active &&
        !w.target &&
        w.phase.startsWith("前往")
      )
        this.arrive(w);
      if (!w.route.length && !w.active) w.heading = ang(w.heading, 0, dt);
    }
  }
  arrive(w: Walker) {
    let p = this.v.people[w.i];
    w.place = p.dest;
    p.left = Math.max(40, p.left);
    w.active = w.target;
    w.target = null;
    w.phase = w.active?.label || "已抵达";
    log(
      this.v,
      p.name +
        " · " +
        (w.active
          ? w.phase
          : p.reason === "自由行走"
            ? "已抵达指定位置"
            : "抵达" + sites[w.place].name),
    );
  }
  state() {
    return this.walkers.map((w) => ({
      name: this.v.people[w.i].name,
      phase: w.phase,
      location: w.actual,
      goal: w.goal,
      remaining: w.route.length,
      action: w.active?.key || null,
      seat: w.target?.key || null,
    }));
  }
}
