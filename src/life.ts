import { defaultPets, validPets, type PetProfile } from "./pet-data";
import { defaults, safeRoutine } from "./routine";
import { seasonCycleSeconds } from "./season-cycle";
import { validCompanion, type Companion } from "./companionship";
import { householdOnHold, validHousehold, type Household } from "./household";
import { validChronicle, type Chronicle } from "./chronicle";
import { newMind, validMind } from "./mind";
import { advanceAway } from "./mind-away";
import { validVillage } from "./settlement";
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
export function start(): State {
  return { ...initialGarden(), pets: defaultPets() };
}
function initialGarden() {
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
    mind: newMind(),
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
export type State = ReturnType<typeof initialGarden> & {
  pets?: PetProfile[];
  fastRate?: number;
  weatherClock?: number;
  chronicle?: Chronicle;
  household?: Household;
  companion?: Companion;
  islandGarden?: number;
  settlement?: import("./settlement").Village;
};
// Retain the old button IDs and the version 3 speed field. Older readers
// fall back to a normal clock for rates introduced in the new preview.
export const rates = [0, 1, 3, 6, 5, 10, 30, 60];
const faster = rates.slice(4);
export function rate(v: State) {
  return v.fastRate ?? v.speed;
}
export function setRate(v: State, speed: number) {
  if (!rates.includes(speed)) return;
  if (faster.includes(speed)) {
    v.speed = 1;
    v.fastRate = speed;
  } else {
    v.speed = speed;
    delete v.fastRate;
  }
}
export function valid(v): v is State {
  const num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b,
    idx = (n, b) => Number.isInteger(n) && num(n, 0, b),
    color = (x) => typeof x === "string" && /^#[a-f0-9]{6}$/i.test(x);
  return (
    v?.version === 3 &&
    (v.pets === undefined || validPets(v.pets)) &&
    (v.islandGarden === undefined || idx(v.islandGarden, 3)) &&
    num(v.stamp, 0, 1e14) &&
    idx(v.door, 2) &&
    Array.isArray(v.lamps) &&
    v.lamps.length === 14 &&
    safeRoutine(v.routine) &&
    validMind(v.mind) &&
    (v.companion === undefined || validCompanion(v.companion)) &&
    (v.household === undefined || validHousehold(v.household)) &&
    (v.chronicle === undefined || validChronicle(v.chronicle)) &&
    (v.settlement === undefined || validVillage(v.settlement)) &&
    v.lamps.every((l) => idx(l, 2)) &&
    [0, 1, 3, 6].includes(v.speed) &&
    (v.fastRate === undefined || (v.speed === 1 && faster.includes(v.fastRate))) &&
    idx(v.weather, 2) &&
    (v.weatherClock === undefined || (Number.isFinite(v.weatherClock) &&
      v.weatherClock >= 0 && v.weatherClock < seasonCycleSeconds)) &&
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
export function simulate(v: State, seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0 || !v.speed || v.routine.mode === 2 || householdOnHold(v))
    return;
  advanceAway(v, Math.min(seconds * rate(v), 86400));
}

export function migrate(old) {
  if (old?.version === 3) {
    return {
      ...old,
      pets: old.pets === undefined ? defaultPets() : old.pets,
      // Earlier clients update only speed. An explicit legacy selection wins
      // over a valid extension they carried forward unchanged.
      ...([0, 3, 6].includes(old.speed) && faster.includes(old.fastRate)
        ? { fastRate: undefined } : {}),
      mind: old.mind === undefined ? newMind() : old.mind,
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
  if (old.pets !== undefined) s.pets = old.pets;
  if (!Array.isArray(old.people) || old.people.length !== 2) return null;
  for (const k of ["weather", "speed", "season", "hour", "logs"]) s[k] = old[k];
  for (let i = 0; i < 2; i++) {
    const p = old.people[i];
    if (p?.name !== names[i]) return null;
    for (const key of ["energy", "fun", "bond"]) s.people[i][key] = p[key];
  }
  return s;
}
