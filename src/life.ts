import { defaults, safeRoutine, decay } from "./routine";
import { names, places, colors } from "../world/initial.json";
export { names, colors };
export const sites = places.map(([name, x, y, z]) => ({
  name: String(name),
  x: +x,
  y: +y,
  z: +z,
}));
export const jobs = [
    "喝茶",
    "读书",
    "准备点心",
    "看锦鲤",
    "泡温泉",
    "散步",
    "休息",
    "玩游戏",
    "休息",
    "用餐",
    "洗漱",
    "看湖",
    "看电影",
    "整理衣物",
    "洗漱",
    "洗漱",
    "创作",
    "品茶",
    "泡内汤",
    "散步",
  ],
  kinds = [
    "茶桌",
    "沙发",
    "床",
    "电脑桌",
    "盆栽",
    "石灯",
    "地板",
    "墙",
    "门",
    "窗",
    "楼梯",
    "屋顶",
  ];
export function start() {
  let items: any[] = [];
  function add(k, x, z, l = 0, col = "#ae6941") {
    items.push({ k, x, z, l, col, a: 0, size: 1 });
  }
  add(4, -4.8, -4.42);
  add(4, 6.36, -4.1);
  add(5, -9, -1.95);
  add(5, -12, -2.12);
  add(4, 15.3, -8.4, 1);
  return {
    version: 3,
    routine: defaults(),
    stamp: Date.now(),
    speed: 1,
    lamps: Array(14).fill(0) as number[],
    door: 0,
    weather: 0,
    hour: -1,
    season: 0,
    items,
    logs: ["欢迎回到栖庭 · 本地模拟"],
    people: names.map((name, i) => ({
      name,
      col: colors[i],

      energy: 75,
      fun: 64,
      bond: 12,
      dest: 5,
      left: 35 + i * 7,
      reason: "自由活动",
    })),
  };
}
export type State = ReturnType<typeof start> & { islandGarden?: number };
export function valid(v): v is State {
  const num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b,
    idx = (n, b) => Number.isInteger(n) && num(n, 0, b),
    color = (x) => typeof x === "string" && /^#[a-f0-9]{6}$/i.test(x);
  return (
    v?.version === 3 &&
    (v.islandGarden === undefined || idx(v.islandGarden, 3)) &&
    num(v.stamp, 0, 1e14) &&
    idx(v.door, 2) &&
    Array.isArray(v.lamps) &&
    v.lamps.length === 14 &&
    safeRoutine(v.routine) &&
    v.lamps.every((l) => idx(l, 2)) &&
    [0, 1, 3, 6].includes(v.speed) &&
    idx(v.weather, 2) &&
    idx(v.season, 4) &&
    Number.isInteger(v.hour) &&
    num(v.hour, -1, 23) &&
    Array.isArray(v.logs) &&
    v.logs.length <= 40 &&
    v.logs.every((x) => typeof x === "string" && x.length < 300) &&
    Array.isArray(v.people) &&
    v.people.length === 2 &&
    v.people.every(
      (p, i) =>
        p.name === names[i] &&
        color(p.col) &&
        idx(p.dest, sites.length - 1) &&
        num(p.left, -1, 10000) &&
        [p.fun, p.bond, p.energy].every((x) => num(x, 0, 100)) &&
        typeof p.reason === "string" &&
        p.reason.length < 100,
    ) &&
    Array.isArray(v.items) &&
    v.items.length <= 350 &&
    v.items.every(
      (t) =>
        idx(t.k, 11) &&
        num(t.x, -29, 29) &&
        num(t.z, -24, 24) &&
        idx(t.l, 1) &&
        color(t.col) &&
        num(t.a, -1000, 1000) &&
        num(t.size, 0.5, 2),
    )
  );
}
export function log(v: State, txt: string) {
  v.logs.unshift(txt);
  v.logs.length = Math.min(40, v.logs.length);
}
export function simulate(v: State, seconds: number, live = false) {
  let total = Math.min(seconds * v.speed, 86400);
  if (v.routine.mode === 2) return;
  decay(v, total);
  while (total > 0) {
    let dt = Math.min(30, total);
    total -= dt;
    v.people.forEach((p, i) => {
      const bound = (n) => Math.max(0, Math.min(100, n));
      p.energy = bound(
        p.energy + dt * ([4, 6, 8, 18].includes(p.dest) ? 0.67 : -0.16),
      );
      p.fun = bound(
        p.fun + dt * ([0, 3, 7, 16, 17].includes(p.dest) ? 0.52 : -0.13),
      );
      v.routine.hunger[i] = bound(
        v.routine.hunger[i] + dt * (p.dest === 9 ? -1.8 : 0.19),
      );
      p.left -= dt;
      if (p.left > 0) return;
      let score = sites.map(
        (s, j) =>
          Math.random() * 34 +
          (j === 9 ? v.routine.hunger[i] - 0.5 * 100 : 0) +
          (j === (i ? 8 : 6) || j === 4
            ? 70 - p.energy
            : j === 3 || j === 7
              ? 70 - p.fun
              : j === (i ? 2 : 0)
                ? 12
                : 0) -
          (p.dest === j ? 28 : 0),
      );
      p.dest = score.indexOf(Math.max(...score));
      p.reason = [4, 6, 8, 18].includes(p.dest)
        ? "恢复精力"
        : [3, 7].includes(p.dest)
          ? "放松心情"
          : "日常安排";
      p.left = 60 + Math.random() * 90;
      if (live) return;
      let other = v.people.find((q, k) => i !== k && q.dest === p.dest);
      if (other) {
        p.bond = bound(p.bond + 1);
        other.bond = bound(other.bond + 1);
      }
      log(
        v,
        p.name +
          (other ? " 和 " + other.name : "") +
          " 在" +
          sites[p.dest].name +
          jobs[p.dest],
      );
    });
  }
}

export function migrate(old) {
  if (old?.version === 3) {
    return {
      ...old,
      routine:
        old.routine === undefined
          ? defaults()
          : Array.isArray(old.routine?.counts) &&
              old.routine.counts.length === 6
            ? { ...old.routine, counts: [...old.routine.counts, 0, 0, 0] }
            : old.routine,
      lamps:
        Array.isArray(old.lamps) && [6, 10].includes(old.lamps.length)
          ? old.lamps.concat(Array(14 - old.lamps.length).fill(0))
          : old.lamps,
    };
  }
  if (old?.version !== 2) return old;
  const s = start();
  if (!Array.isArray(old.people) || old.people.length !== 2) return null;
  for (const k of ["weather", "speed", "season", "hour", "logs"]) s[k] = old[k];
  for (let i = 0; i < 2; i++) {
    const p = old.people[i];
    if (p?.name !== names[i]) return null;
    for (const key of ["energy", "fun", "bond"]) s.people[i][key] = p[key];
  }
  return s;
}
