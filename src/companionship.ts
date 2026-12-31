import type { State } from "./life";
import type { Travel } from "./travel";
import type { Activity } from "./activities";
import { closeness, favorite, interests, kindOf } from "./mind";
import { atRest, pairs, room } from "./routine";
import { local, vocabulary, type Language } from "./language";
import { canPicnic, picnic } from "./household";

type Session = {
  lead: number;
  host?: true;
  care?: number; // Shared activity offered as care, including 0 (reading).
  rest?: true; // A restorative soak is not a newly learned interest.
  kind: "shared" | "nearby" | "desks";
  seats: string[];
  elapsed: number; // Saturates at the five-second memory threshold.
};

export type Companion = {
  initiated: number[];
  accepted: number[];
  shared: number[];
  quietTotal: number;
  quiet: { activities: number[]; away: boolean }[];
  session?: Session;
  picnic?: { phase: "waiting" | "going" | "seated"; elapsed: number; retry: number };
  deferred?: number;
  care?: { lead: number; activity: number; count: number; away: boolean };
};

const limit = 1_000_000;
const hobbies = [0, 2, 3, 4, 6, 7, 8];
const quietKinds = [0, 2, 3, 6, 7];
const seatKey = /^(?:(?:sofa|meal|film|pc|spa|atelier|matcha|hinoki)[01]|tea|user\d{1,3})$/;

export function validCompanion(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const c = value as Companion, s = c.session, p = c.picnic;
  if (p !== undefined && (!p || !["waiting", "going", "seated"].includes(p.phase) ||
      !Number.isFinite(p.elapsed) || p.elapsed < 0 || p.elapsed >= 5 ||
      !Number.isFinite(p.retry) || p.retry < 0 || p.retry > 15 ||
      (p.phase !== "waiting" && (s !== undefined || p.retry !== 0)) ||
      (p.phase !== "seated" && p.elapsed !== 0))) return false;
  const index = (v: number) => v === 0 || v === 1;
  const care = c.care;
  if (care !== undefined && (!care || Array.isArray(care) || !index(care.lead) || !hobbies.includes(care.activity) ||
      !Number.isInteger(care.count) || care.count < 1 || care.count > limit ||
      typeof care.away !== "boolean" || Object.keys(care).some(k => !["lead", "activity", "count", "away"].includes(k)))) return false;
  const counts = (a: number[], length: number) =>
    Array.isArray(a) && a.length === length &&
    a.every(n => Number.isInteger(n) && n >= 0 && n <= limit);
  return counts(c.initiated, 2) && counts(c.accepted, 2) && counts(c.shared, 9) &&
    (!care || (c.initiated[care.lead] > 0 && c.accepted[1 - care.lead] > 0 &&
      c.shared[care.activity] > 0 && care.count <= c.shared.reduce((a,b) => a+b, 0))) &&
    (c.deferred === undefined || index(c.deferred)) &&
    Number.isInteger(c.quietTotal) && c.quietTotal <= limit &&
    Array.isArray(c.quiet) && c.quiet.length <= Math.min(8, c.quietTotal) && c.quiet.every(q =>
      !!q && typeof q.away === "boolean" && Array.isArray(q.activities) &&
      q.activities.length === 2 && q.activities.every(k => quietKinds.includes(k)) &&
      q.activities[0] !== q.activities[1]) &&
    (s === undefined || (!!s && index(s.lead) && Number.isFinite(s.elapsed) &&
      s.elapsed >= 0 && s.elapsed <= 5 && Array.isArray(s.seats) &&
      s.seats.length === 2 && s.seats[0] !== s.seats[1] &&
      s.seats.every(k => typeof k === "string" && seatKey.test(k)) &&
      (s.care === undefined || (s.kind === "shared" && hobbies.includes(s.care) &&
        s.seats[0] === pairs[s.care] + "0" && (s.elapsed < 5 ||
          (care?.activity === s.care && care.lead === s.lead)))) &&
      (s.rest === undefined || (s.rest === true && (s.care === 4 || s.care === 8))) &&
      (s.host === undefined || (s.host === true && s.kind === "shared" &&
        s.seats[0] === "matcha0" && s.lead === 1)) &&
      (s.kind === "nearby" || (s.kind === "desks" || s.kind === "shared") &&
        pairs.some(base => (s.kind === "shared" || base === "atelier") &&
          s.seats[0] === base + "0" && s.seats[1] === base + "1"))));
}

function companion(v: State): Companion {
  return v.companion ??= {
    initiated: [0, 0], accepted: [0, 0], shared: Array(9).fill(0), quietTotal: 0, quiet: [],
  };
}

// A booking is only an intention. Reserve neither food nor furniture until
// the residents can actually travel, then recheck the basket before spending.
export function requestPicnic(t: Travel): boolean {
  const c = companion(t.v);
  if (c.picnic) return false;
  c.picnic = { phase: "waiting", elapsed: 0, retry: 0 };
  return true;
}

function releasePicnic(t: Travel) {
  for (const w of t.walkers) {
    if (!w.picnic) continue; // A newer player instruction owns this walker.
    t.stop(w.i);
    w.manual = false;
    t.v.people[w.i].left = 0;
  }
}

export function cancelPicnic(t: Travel): boolean {
  const c = t.v.companion;
  if (!c?.picnic) return false;
  delete c.picnic;
  releasePicnic(t);
  return true;
}

export function advancePicnic(t: Travel, dt: number, away: boolean) {
  const v = t.v, p = v.companion?.picnic;
  if (!p) return;
  if (t.rhythm.filming || away) return p.phase === "waiting" ? undefined : p;
  if (p.phase === "waiting") {
    p.retry = Math.max(0, p.retry - dt);
    if (p.retry || !canPicnic(v) || !t.walkers.every(w => atRest(w) &&
        (!(w.manual || w.active?.mode === "lie") || v.people[w.i].left <= 0))) return;
    const lastMessage = t.notice;
    if (!t.pair(["matcha0", "matcha1"])) {
      p.retry = 15;
      t.notice = lastMessage;
      return;
    }
    for (const w of t.walkers) w.picnic = true;
    p.phase = "going";
  }
  // Walking routes aren't saved. Retry from the restored positions, but
  // preserve time already spent together when both seats were restored.
  if (!canPicnic(v) || !t.walkers.every(w => w.picnic && !w.hold &&
      (w.target || (!w.leaving && w.active))?.key === "matcha" + w.i)) {
    releasePicnic(t);
    p.phase = "waiting";
    p.elapsed = 0;
    p.retry = 15;
    return;
  }
  if (t.walkers.every(atRest)) p.phase = "seated";
  return p;
}

export function finishPicnic(t: Travel) {
  const c = t.v.companion;
  if (c?.picnic?.phase !== "seated" || t.rhythm.filming || t.rhythm.jointTime < 5 ||
      !picnic(t.v)) return false;
  delete c.picnic;
  for (const w of t.walkers) w.picnic = false;
  return true;
}

// Both activities on the studio computers use the same typing rig. Leave
// furniture, route destinations and player-arranged sessions untouched.
export function companionActivity(v: State, i: number, a?: Activity) {
  const s = v.companion?.session;
  return i === 1 && s?.kind === "desks" && s.elapsed > 0 && a?.key === s.seats[i]
    ? { ...a, place: 7 } : a;
}

function nearby(t: Travel) {
  const [a, b] = t.walkers;
  if (!a.active || !b.active || a.manual || b.manual) return false;
  const x = kindOf(a.active), y = kindOf(b.active);
  if (x === y || !quietKinds.includes(x) || !quietKinds.includes(y)) return false;
  const p = a.actual, q = b.actual;
  return p.l === q.l && room(p) === room(q) && Math.hypot(p.x - q.x, p.z - q.z) <= 3;
}

// A closer friend notices a smaller dip in mood. The offer still goes
// through the ordinary consent and reservation checks, with no reward yet.
function offerCare(v: State, activity: number) {
  if (activity === 1 || activity === 5 || v.people.some((p, i) =>
      p.energy < 36 || v.routine.hunger[i] > 62)) return;
  const bond = closeness(v);
  const lead = v.people[0].fun > v.people[1].fun ? 0 : 1;
  const helper = v.people[lead], guest = v.people[1 - lead];
  if (helper.fun >= 54 && helper.fun - guest.fun >= 12 && guest.fun < 42 + bond * .12)
    return { lead, activity: favorite(v, 1 - lead), rest: false };

  // As they grow familiar, even two cheerful residents can look after
  // each other. Avoid back-to-back baths and don't replace a meal or nap.
  if (bond < 18 || guest.fun < 54 || [4,8].includes(v.routine.last)) return;
  const tired = v.people[0].energy < v.people[1].energy ? 0 : 1;
  const low = v.people[tired].energy, high = v.people[1 - tired].energy;
  if (low < 51 && high >= 55 && high - low >= 10)
    return { lead: 1 - tired, activity: v.weather === 0 ? 4 : 8, rest: true };
}

// Proximity is only an opportunity to ask. Preserve the current seats
// when both already have different activities and agree to keep company.
export function invite(t: Travel, activity: number, write: (s: string) => void) {
  if (t.rhythm.filming || t.v.companion?.picnic) return false;
  const v = t.v, r = v.routine;
  const c = companion(v);
  const together = nearby(t);
  const care = together ? undefined : offerCare(v, activity);
  const lead = care?.lead ?? r.round % 2, guest = 1 - lead;
  if (care) activity = care.activity;
  const unwilling = v.people.findIndex((p, i) => {
    const w = t.walkers[i];
    if (w.active?.mode === "lie" && p.left > 0) return true;
    if (p.left > 0 && p.fun < 42 && (w.active?.mode === "work" || w.active?.mode === "type"))
      return true;
    if (p.energy < 22 || (r.hunger[i] > 72 && (together || activity !== 1))) return true;
    if (!together && activity === 1) return false;
    const familiarity = Math.min(8, p.bond / 15 + c.accepted[i] + c.shared[activity]);
    return p.energy + familiarity < (i ? 39 : 46);
  });
  if (unwilling >= 0 || activity === 5) {
    const i = unwilling >= 0 ? unwilling : +(v.people[1].energy < v.people[0].energy);
    c.deferred = i;
    write(v.people[i].name + " 想晚些再一起。");
    const w = t.walkers[i];
    if ((!w.active || v.people[i].left <= 0) && !w.manual) v.people[i].left = 0;
    return false;
  }
  const base = pairs[activity];
  const seats = together ? t.occupied : [base + "0", base + "1"];
  if (!together && !t.pair(seats, true)) return false;
  const kind = together ? "nearby" :
    !care && base === "atelier" && favorite(v, 1) === 3 ? "desks" : "shared";
  c.session = { lead, seats, kind, elapsed: 0 };
  if (care) {
    c.session.care = activity;
    if (care.rest) c.session.rest = true;
  }
  delete c.deferred;
  if (kind === "shared") {
    // Pochi may suggest Mochi's favorite tea to be kind. Initiating an
    // outing doesn't imply the host has personally developed a taste for it.
    const host = lead === 1 && activity === 7 && favorite(v,0) === 7 && favorite(v,1) !== 7;
    if (host) c.session.host = true;
    t.walkers[host || care ? lead : guest].accompanying = true;
    if (care?.rest) t.walkers[guest].accompanying = true;
  }
  return true;
}

// Called on load and at the start of each simulation step. Reservations
// alone never earn credit. A missing route after reload cancels a pending visit.
export function currentVisit(t: Travel) {
  const c = t.v.companion, s = c?.session;
  if (!s) return;
  if (!t.walkers.every((w, i) => !w.manual && !w.hold &&
      (w.target || (!w.leaving && w.active))?.key === s.seats[i]) ||
      (s.kind === "nearby" && !nearby(t))) {
    delete c.session;
    return;
  }
  return s;
}

export function spendTime(t: Travel, s: Session, elapsed: number, away: boolean) {
  if (t.rhythm.filming) return;
  const v = t.v, c = v.companion;
  if (s.kind !== "shared") v.routine.together += elapsed;
  if (s.elapsed >= 5) return;
  s.elapsed = Math.min(5, s.elapsed + elapsed);
  if (s.elapsed < 5) return;
  const add = (a: number[], i: number) => a[i] = Math.min(limit, a[i] + 1);
  add(c.initiated, s.lead);
  add(c.accepted, 1 - s.lead);
  if (s.kind === "shared") {
    add(c.shared, t.rhythm.joint);
    if (s.care !== undefined) {
      const guest = v.people[1 - s.lead];
      if (s.rest) guest.energy = Math.min(100, guest.energy + 6);
      else guest.fun = Math.min(100, guest.fun + 6);
      c.care = { lead: s.lead, activity: s.care, count: Math.min(limit, (c.care?.count ?? 0) + 1), away };
    }
  } else {
    const activities = t.walkers.map((w, i) => kindOf(companionActivity(v, i, w.active)));
    c.quietTotal = Math.min(limit, c.quietTotal + 1);
    c.quiet.unshift({ activities, away });
    if (c.quiet.length > 8) c.quiet.pop();
    for (const p of v.people) p.bond = Math.min(100, p.bond + 2);
  }
}

export function companionGlance(t: Travel, i: number) {
  const s = t.v.companion?.session;
  if (!s || s.kind === "shared" || t.rhythm.filming ||
      !t.walkers.every((w, n) => atRest(w) && w.active?.key === s.seats[n])) return 0;
  const phase = (s.elapsed - (i === s.lead ? 0.4 : 0.95)) / 2.6;
  if (phase <= 0 || phase >= 1) return 0;
  const a = t.walkers[i].active, b = t.walkers[1-i].active;
  const right = (b.target.x-a.target.x)*Math.cos(a.yaw) - (b.target.z-a.target.z)*Math.sin(a.yaw);
  return Math.sign(right) * 0.44 * Math.sin(phase * Math.PI) ** 2;
}

// Use fixed labels only. No saved log text, dates or user-provided descriptions.
export function careSummary(v: State, lang: Language = "zh"): string {
  const c = v.companion, s = c?.session;
  const offer = s?.care !== undefined && s.elapsed < 5;
  const last = c?.care;
  if (!offer && !last) return "";
  const lead = offer ? s.lead : last.lead;
  const by = lead ? "Pochi" : "Mochi", guest = lead ? "Mochi" : "Pochi";
  const k = offer ? s.care : last.activity;
  const action = ["读书", "", "看电影", "玩游戏", "泡露天温泉", "", "画画", "品茶", "泡桧木内汤"][k];
  const pastime = ["a quiet read", "", "a movie", "a game", "a soak outdoors", "", "some drawing", "tea", "a warm bath"][k];
  const hobby = vocabulary.ja.hobbies[k];
  const say = local(lang);
  if (offer && s.rest) return say(
    `${by} 想陪 ${guest} ${action}，歇歇脚。`,
    `${by} invited ${guest} for ${pastime} to unwind.`,
    `${by} が ${guest} を${hobby}に誘いました。「少し休もう」`);
  if (offer) return say(
    `${by} 想陪 ${guest} 一起${action}。`,
    `${by} would like to join ${guest} for ${pastime}.`,
    `${by} が ${guest} を大好きな${hobby}に誘いました。`);
  const when = last.away ? say("离线 · ", "While away · ", "留守中 · ") : "";
  return when + say(
    `上次，${by} 陪 ${guest} 一起${action}。彼此关心过 ${last.count} 次。`,
    `Last time, ${by} joined ${guest} for ${pastime}. Moments of care · ${last.count}.`,
    `前回は ${by} が ${guest} と一緒に${hobby}。思いやりの時間は合計 ${last.count} 回。`);
}

export function companionSummary(v: State, lang: Language) {
  const c = v.companion, s = c?.session;
  const say = local(lang);
  if (s) {
    const name = v.people[s.lead].name;
    if (s.host && s.elapsed < 5) return say("Pochi 想为 Mochi 备茶。", "Pochi is preparing tea for Mochi.", "Pochi は Mochi のためにお茶を準備中。");
    if (!s.elapsed) return name + say(" 发出了邀请", " invited a friend", " が誘いました");
    if (s.kind !== "shared")
      return say("安静相伴，各自做喜欢的事", "Quiet company, each doing what they love", "好きなことをしながら、静かに一緒に");
    return say(name + " 发起的相约", "Together at " + name + "’s invitation", name + " の誘いで一緒に");
  }
  if (c?.deferred !== undefined)
    return v.people[c.deferred].name + say(" 想晚些再一起", " would like to meet later", " はまた後で");
  return "";
}

export function companionStories(v: State, lang: Language) {
  const c = v.companion;
  if (!c) return [];
  const say = local(lang), actions = lang === "zh" ? interests : vocabulary[lang].hobbies;
  const result: string[] = [];
  c.shared.forEach((count, i) => {
    if (count < 2) return;
    const a = actions[i];
    result.push(say("共同习惯 · " + a + " " + count + " 次", "Shared routine · " + a + " × " + count,
      "ふたりの習慣 · " + a + " " + count + "回"));
  });
  for (const {activities: [a, b], away} of c.quiet) {
    const label = say("安静相伴", "Quiet company", "静かなひととき");
    const offline = away ? say("离线 · ", "Offline · ", "留守中 · ") : "";
    result.push(offline + label + " · Mochi " + actions[a] + " / Pochi " + actions[b]);
  }
  return result;
}
