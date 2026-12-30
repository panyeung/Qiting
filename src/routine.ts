import { wingAt, covered } from "./layout";
import type { Travel, Walker } from "./travel";
import type { State } from "./life";
import { closeness, kindOf, passTime, remember, sharedChoice, soloChoices } from "./mind";
export const modes = ["自然生活", "优先结伴", "只听安排"];
export const scenes = ["日常", "晚餐", "观影", "晚安"];
export const pairs = [
  "sofa",
  "meal",
  "film",
  "pc",
  "spa",
  "bed",
  "atelier",
  "matcha",
  "hinoki",
];
export const titles = [
  "沙发小坐",
  "共进晚餐",
  "一起观影",
  "双人游戏",
  "一起泡汤",
  "各自就寝",
  "协同创作",
  "茶室品茗",
  "桧木内汤",
];
export const zones = [
  "客厅",
  "厨房",
  "温泉",
  "玄关",
  "木桥",
  "和室",
  "影院",
  "游戏室",
  "Mochi 卧室",
  "Pochi 卧室",
  "工作室",
  "茶室",
  "温泉馆",
  "庭院连廊",
];
export const roomPoints = [
  [0, -8, 4.07],
  [11, -8, 4.07],
  [-16, -9, 4.07],
  [4, -4, 4.07],
  [-6, 7, 4.07],
  [12, -2, 4.07],
  [-6.7, -11, 4.12],
  [10, -6.5, 7.54],
  [-0.7, -11, 7.52],
  [12, -11, 7.52],
  [22, -5.7, 3.74],
  [12, 9.3, 3.75],
  [-20, 5, 3.86],
  [15, 4.55, 3.38],
];
export function defaults() {
  return {
    mode: 0,
    scene: 0,
    volume: 42,
    hunger: [27, 33],
    soon: 16,
    round: 0,
    last: -1,
    counts: pairs.map(() => 0),
    plates: [0, 0],
    tea: 0,
    linen: [0, 0],
    together: 0,
  };
}
export function safeRoutine(r: any) {
  const within = (x, max = 1e9) => Number.isFinite(x) && x >= 0 && x <= max;
  const idx = (x, max) => Number.isInteger(x) && within(x, max);
  const arr = (a, n, m) =>
    Array.isArray(a) && a.length === n && a.every((x) => within(x, m));
  return (
    !!r &&
    idx(r.mode, 2) &&
    idx(r.scene, 3) &&
    within(r.volume, 100) &&
    arr(r.hunger, 2, 100) &&
    within(r.soon, 1e5) &&
    idx(r.round, 1e9) &&
    (r.last === -1 || idx(r.last, 8)) &&
    arr(r.counts, 9, 1e9) &&
    arr(r.plates, 2, 180) &&
    within(r.tea, 180) &&
    arr(r.linen, 2, 180) &&
    within(r.together)
  );
}
export const atRest = (w: Walker) =>
  !w.hold &&
  !w.leaving &&
  !w.target &&
  !w.route.length &&
  (!w.active || w.blend === 1);
export function room(p: { x: number; y: number; z: number }) {
  const { x, y, z } = p;
  const pavilion = wingAt(x, z);
  if (pavilion >= 0) return 10 + pavilion;
  if (covered(x, z)) return 13;
  if (y > 3.56 && z < -1 && x > -9.5 && x <= 16)
    return x < 5 ? 8 : z < -8 ? 9 : 7;
  if (x < -10 && z < -3.4) return 2;
  if (z > -0.7) return 4;
  if (x < -4 && z < -5) return 6;
  if (x > 8) return z > -4.3 ? 5 : 1;
  if (z > -5.4 || x > 2.8) return 3;
  return 0;
}
export function lightingPlan(v: State, occupied: number[], hour: number) {
  const r = v.routine,
    night = hour < 6 || hour >= 19,
    late = hour >= 16 && hour < 19;
  return zones.map((_, i) => {
    const manual = v.lamps[i];
    if (manual) return manual === 1 ? 12 : 0;
    const here = occupied.includes(i);
    let power = night
      ? here
        ? 7.5
        : 1.4
      : late
        ? here
          ? 5
          : 1
        : here
          ? 1
          : 0.15;
    if (r.scene === 1) return i === 1 ? 11 : power * 0.55;
    if (r.scene === 2) return i === 6 ? 0.35 : power * 0.25;
    if (r.scene === 3) return i >= 8 ? 0.4 : i === 3 ? 2 : power * 0.2;
    if (i === 6 && here) return 0.9;
    return power;
  });
}
export function hourOf(v: State) {
  return v.hour >= 0 ? v.hour : new Date().getHours();
}
export function nextPair(v: State, hour = hourOf(v)) {
  return sharedChoice(v, hour);
}
export function decay(v: State, dt: number) {
  const r = v.routine;
  for (let i = 0; i < 2; i++) {
    r.plates[i] = Math.max(0, r.plates[i] - dt);
    r.linen[i] = Math.max(0, r.linen[i] - dt);
  }
  r.tea = Math.max(0, r.tea - dt);
}
export class Rhythm {
  awayScale = 1;
  awayHour?: number;
  elapsed = [0, 0];
  previous = ["", ""];
  joint = -1;
  jointTime = 0;
  credited = false;
  constructor(public t: Travel) {}
  get r() {
    return this.t.v.routine;
  }
  get label() {
    return this.joint < 0 ? "" : titles[this.joint];
  }
  advance(dt: number, write: (s: string) => void) {
    const t = this.t,
      v = t.v,
      r = this.r,
      ws = t.walkers,
      people = v.people;
    const clamp = (x) => Math.min(100, Math.max(0, x));
    const away = this.awayScale > 1, elapsed = dt * this.awayScale;
    passTime(v, elapsed, away, write);
    decay(v, elapsed);
    const seated = ws.map((w) => (atRest(w) ? w.active?.key || "" : ""));
    const current = pairs.findIndex((k) =>
      seated.every((s) => s === k + "0" || s === k + "1"),
    );
    if (current !== this.joint) {
      this.joint = current;
      this.jointTime = 0;
      this.credited = false;
    }
    if (current >= 0) {
      this.jointTime += elapsed;
      if (current !== 5) r.together += elapsed;
      if (this.jointTime >= 5 && !this.credited) {
        this.credited = true;
        r.counts[current]++;
        r.last = current;
        remember(v, 2, current, away, ws);
        if (current !== 5) for (const p of people) p.bond = clamp(p.bond + 2);
        write("Mochi 和 Pochi · " + titles[current]);
      }
    }
    for (const w of ws) {
      const i = w.i,
        p = people[i],
        key = seated[i],
        kind = w.active?.mode;
      if (key !== this.previous[i]) {
        this.previous[i] = key;
        this.elapsed[i] = 0;
      }
      const before = this.elapsed[i];
      this.elapsed[i] += elapsed;
      // A companion can take longer to arrive. Delay the solo note when a
      // matching invitation is in progress, and never credit the same seat twice.
      if (key && current < 0 && before < 6 && this.elapsed[i] >= 6) {
        const activity = kindOf(w.active), other = ws[1 - i];
        // Seat numbers can be swapped independently of the resident index.
        const companion = pairs[activity] + (key.endsWith("0") ? "1" : "0");
        const reserved = other.target || (!other.leaving && other.active);
        if (key.startsWith("user") || key === "tea" || reserved?.key !== companion)
          remember(v, i, activity, away, [w], key.startsWith("user"));
      }
      if (key && this.elapsed[i] >= 6) {
        const idx = Number(key.slice(-1));
        if (key.startsWith("meal")) r.plates[idx] = 120;
        if (key.startsWith("bed")) r.linen[idx] = 150;
        if (key.startsWith("matcha") || key === "tea" || key.startsWith("sofa"))
          r.tea = 90;
      }
      const rest = !!key && ["soak", "lie"].includes(kind);
      const eating = !!key && kind === "eat";
      p.energy = clamp(p.energy + dt * (rest ? 0.69 : w.walk ? -0.24 : -0.085));
      p.fun = clamp(
        p.fun +
          dt *
            (key && ["type", "work", "tea", "sit", "soak"].includes(kind)
              ? 0.43
              : current >= 0
                ? 0.19
                : -0.095),
      );
      r.hunger[i] = clamp(
        r.hunger[i] + dt * (eating ? -1.8 : rest ? 0.07 : 0.19),
      );
      if (atRest(w)) p.left = Math.max(0, p.left - dt);
    }
    if (r.mode === 2) return;
    r.soon = Math.max(0, r.soon - dt);
    const free = (i: number) =>
      atRest(ws[i]) && (!ws[i].manual || people[i].left <= 0);
    if (!r.soon && free(0) && free(1)) {
      const n = nextPair(v, this.awayHour),
        k = pairs[n],
        lead = r.round % 2;
      const lastMessage = t.notice;
      if (t.pair([k + "0", k + "1"], true)) {
        r.round++;
        // Their growing attachment makes a quiet invitation more likely.
        r.soon = r.mode === 1 ? 55 : 124 - Math.round(closeness(v) * 0.35);
        for (let i = 0; i < 2; i++) {
          people[i].reason = i === lead ? "主动邀请" : "接受邀请";
          people[i].left = r.mode === 1 ? 72 : 48;
        }
        write(
          people[lead].name +
            " 邀请 " +
            people[1 - lead].name +
            " · " +
            titles[n],
        );
        return;
      }
      t.notice = lastMessage;
      r.soon = 22;
    }
    for (let i = 0; i < 2; i++) {
      const p = people[i];
      if (!free(i) || p.left > 0) continue;
      if (r.mode === 1 && r.soon < 15 && free(1 - i)) continue;
      const choices = soloChoices(v, i, t.options, this.awayHour ?? hourOf(v));
      const previous = t.notice;
      let sent = false;
      for (const { key, reason } of choices) {
        if (seated[i] === key) continue;
        if (t.use(i, key, true)) {
          p.reason = reason;
          p.left = 60;
          sent = true;
          break;
        }
      }
      if (!sent) p.left = 25;
      t.notice = previous;
    }
  }
}
