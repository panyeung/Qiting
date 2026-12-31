import { revisitChoice } from "./revisit";
import { plannedActivity, validDayPlan } from "./day-plan";
import { stops } from "./island-map";
import { advanceHousehold } from "./household";
import { recordMemory } from "./chronicle";
import type { State } from "./life";
import type { Activity } from "./activities";

export { interests } from "./language";
import { interests } from "./language";
export const character = ["慢热 · 爱观察", "好奇 · 爱尝试"];
const taste = [
  [23, 7, 11, 5, 8, 0, 21, 29, 16],
  [6, 9, 21, 29, 24, 0, 16, 8, 14],
];
const thoughts = [
  ["想找个安静的角落翻几页书。", "先把饭吃好，再慢慢散步。", "想看看银幕上的那座山。", "这次想试试不一样的玩法。", "想听一会儿露天池的水声。", "有点困，想窝回被子里。", "趁还记得，把刚才的灵感写下来。", "趁茶还热，慢慢喝一口。", "想在桧木的香气里歇一歇。"],
  ["刚好有空，在沙发上歇歇脚。", "肚子在催我去餐桌了。", "今天会看到什么风景呢？", "手有点痒，想开一局游戏！", "去露天池看看天色吧。", "打个盹，醒来再接着玩。", "有个新点子，先去试试看。", "今天的茶闻起来真香。", "想去暖暖和和的内汤。"],
];
type Entry = {
  at: number;
  activity: number;
  // 0 and 1 for an individual, 2 for shared memories, 3 for flowers, 4 for a walk.
  who: number;
  away: boolean;
  furniture: boolean;
};
export function newMind(): Mind {
  return freshMind();
}
function freshMind() {
  return {
    elapsed: 0,
    garden: 0,
    walks: 0,
    habits: [Array<number>(9).fill(0), Array<number>(9).fill(0)],
    diary: [] as Entry[],
    lastAway: { seconds: 0, events: 0, blooms: 0 },
  };
}
export type Mind = ReturnType<typeof freshMind> & { dayPlan?: number[]; revisit?: true; company?: number; readAt?: number };
export function validMind(m: Mind) {
  const between = (x: number, max: number) =>
    Number.isFinite(x) && x >= 0 && x <= max;
  const index = (n: number, max: number) => Number.isInteger(n) && between(n, max);
  return !!m && (m.company === undefined || [1, 2, 3].includes(m.company)) &&
    (m.readAt === undefined || between(m.readAt, m.elapsed)) &&
    (m.revisit === undefined || m.revisit === true) &&
    (m.dayPlan === undefined || validDayPlan(m.dayPlan)) && between(m.elapsed, Number.MAX_SAFE_INTEGER) &&
    between(m.garden, 7200) && index(m.walks, 1e9) &&
    Array.isArray(m.habits) && m.habits.length === 2 &&
    m.habits.every((a) => Array.isArray(a) && a.length === 9 &&
      a.every((n) => index(n, 1000000))) &&
    Array.isArray(m.diary) && m.diary.length <= 24 &&
    m.diary.every((e) => !!e && between(e.at, m.elapsed) &&
      index(e.who, 4) && index(e.activity, e.who === 3 ? 3 : e.who === 4 ? stops.length : 8) &&
      typeof e.away === "boolean" && typeof e.furniture === "boolean") &&
    !!m.lastAway && between(m.lastAway.seconds, 86400) &&
    index(m.lastAway.events, 10000) && index(m.lastAway.blooms, 3);
}
export function mind(v: State) {
  return v.mind ??= newMind();
}
export function kindOf(a: Activity) {
  if (!a) return -1;
  if (a.key.startsWith("user")) return a.mode === "work" ? 6 : a.mode === "lie" ? 5 : 0;
  return [1, 9, 12, 7, 4, 6, 16, 17, 18].indexOf(
    a.place === 8 ? 6 : a.place === 0 ? 17 : a.place,
  );
}
export function remember(
  v: State, who: number, activity: number, away: boolean,
  participants: readonly { i: number; manual: boolean }[] = [], furniture = false,
) {
  if (activity < 0) return;
  const m = mind(v);
  m.diary.unshift({ at: m.elapsed, activity, who, away, furniture });
  recordMemory(v, m.diary[0]);
  if (m.diary.length > 24) m.diary.pop();
  if (who >= 3) return;
  if (away && who === 2) m.lastAway.events++;
  // A shared diary entry can contain both an assigned and a self-chosen seat.
  for (const { i, manual } of participants) {
    if (manual) continue;
    const habits = m.habits[i];
    habits[activity] = Math.min(1000000, habits[activity] + 1);
  }
}

export function rememberWalk(v: State, place: string) {
  const m = mind(v);
  const index = stops.findIndex(s => s.tag === place);
  m.walks++;
  remember(v, 4, index < 0 ? stops.length : index, false);
}
export function walkLabel(index: number) {
  return stops[index]?.tag || "海岛";
}

export function passTime(v: State, dt: number, away: boolean, write: (s: string) => void) {
  const m = mind(v);
  m.elapsed += dt;
  advanceHousehold(v, dt, away);
  if (v.routine.mode === 2 || (v.islandGarden || 0) === 3) return;
  const season = v.season || Math.floor(((new Date().getMonth() + 10) % 12) / 3) + 1;
  if (season === 4) return;
  m.garden += dt * (v.weather === 1 ? 2 : 1);
  while (m.garden >= 7200 && (v.islandGarden || 0) < 3) {
    m.garden -= 7200;
    v.islandGarden = (v.islandGarden ?? 0) + 1;
    if (away) m.lastAway.blooms++;
    if (v.islandGarden === 3) {
      m.garden = 0;
      write("海岛花圃 · 花开了，可以去采花了");
      remember(v, 3, 3, away);
    }
  }
}

export function favorite(v: State, i: number) {
  const habits = mind(v).habits[i];
  // Meals and sleep are needs, so a resident's hobby cannot become "sleep".
  return [0, 2, 3, 4, 6, 7, 8].sort((a,b) =>
    habits[b] - habits[a] || taste[i][b] - taste[i][a])[0];
}
export function thought(v: State, i: number, a?: Activity) {
  const k = kindOf(a);
  if (k >= 0) return thoughts[i][k];
  if (v.routine.mode === 2) return "我在这里等你。";
  if (v.people[i].energy < 30) return thoughts[i][5];
  if (v.routine.hunger[i] > 60) return thoughts[i][1];
  return thoughts[i][favorite(v, i)];
}
export function closeness(v: State) {
  return Math.min(...v.people.map(p => p.bond));
}
const soloComfort = [[0, 7], [2, 3]]; // Reading and tea for Mochi, movies and games for Pochi.
const sharedComfort = [2, 3, 6];
function weight(v: State, i: number, k: number, hour: number, comfort: number[]) {
  const m = mind(v), p = v.people[i], h = v.routine.hunger[i];
  if (k === 5) return p.energy < 22 ? 170 :
    (hour >= 22 || hour < 6) && p.energy < 64 ? 114 : p.energy < 36 ? 88 : -20;
  if (k === 1) return h > 72 ? 145 :
    [7,8,12,13,18,19].includes(hour) && h >= 35 ? 122 : h > 62 ? 85 : -18;
  // Positive reinforcement is bounded. Recent activities carry a stronger
  // short-term penalty so both residents continue exploring other interests.
  let score = taste[i][k] + Math.min(17, 5 * Math.log2(1 + m.habits[i][k]));
  if (v.weather === 1 && k === 7 || v.weather === 2 && k === 8) score += 24;
  if (p.fun < 42 && comfort.includes(k)) score += 23;
  if (p.energy < 45 && [4, 8].includes(k)) score += 26;
  const recent = m.diary.filter(e => e.who === i || e.who === 2).slice(0, 4);
  recent.forEach((e, n) => {
    if (e.activity === k) score -= [40, 24, 14, 6][n];
  });
  return score;
}

export function sharedChoice(v: State, hour: number) {
  const lead = v.routine.round % 2, revisit = revisitChoice(v);
  const scores = interests.map((_, k) => {
    const a = weight(v, lead, k, hour, sharedComfort);
    const b = weight(v, 1 - lead, k, hour, sharedComfort);
    if (k === 1 || k === 5) return Math.max(a, b);
    const care = 0.25 + 0.0025 * closeness(v);
    return a * (1 - care) + b * care + (k === revisit ? 24 : 0) - (k === v.routine.last ? 35 : 0);
  });
  return scores.indexOf(Math.max(...scores));
}
export function soloChoices(v: State, i: number, options: Activity[], hour: number) {
  const scores = interests.map((_, k) => weight(v, i, k, hour, soloComfort[i]));
  const planned = plannedActivity(v, i, hour);
  const justUsed = mind(v).diary.find(e => e.who === i || e.who === 2)?.furniture;
  return options
    .filter(a => a.key === "tea" || a.key.startsWith("user") || a.key.endsWith(String(i)))
    .map(a => {
      const k = kindOf(a), custom = a.key.startsWith("user");
      return { key: a.key, reason: (custom ? "新家具 · " : "") + thoughts[i][k],
        score: scores[k] + (k === planned ? 22 : 0) + (custom && !justUsed ? 16 : 0) };
    })
    .sort((a, b) => b.score - a.score);
}
