import type { State } from "./life";
import { stops } from "./island-map";

type Entry = State["mind"]["diary"][number];
type Memory = Entry & { date: number | null; favorite: boolean };
const milestones = ["met", "move", "trip", "art"] as const;
const personal = ["mochi", "pochi", "birthday", "custom"] as const;
const motifs = ["stars", "sun", "island", "tea", "art"] as const;
type Card = { year: number; motif: typeof motifs[number] };
type Event = {
  kind: typeof milestones[number] | typeof personal[number];
  name: string;
  md: number;            // MMDD, zero when an old event has no known date
  firstYear: number;     // first occurrence eligible for celebration
  last: number;          // most recent year celebrated or explicitly skipped
  due: number | null;
  celebrations: number[];
  // Keep a private occasion's entire lifecycle under its own removable record.
  preparation?: Card & { wrapped: boolean };
  gifts?: (Card & { received: number })[];
};

export type Chronicle = {
  today: number;         // local YYYYMMDD, independent of simulated time
  events: Event[];
  memories: Memory[];
  capacity: 240;
};

const isPersonal = (e: Event) => personal.some(kind => kind === e.kind);
const isYear = (n: number) => Number.isInteger(n) && n >= 1000 && n <= 9999;
// Free-form imported fields must not bypass either the storage limit or
// the private-date filter by hitching a ride on a public milestone.
function knownKeys(row: object, keys: string[]) {
  return !!row && typeof row === "object" && !Array.isArray(row) &&
    Object.keys(row).every(key => keys.includes(key));
}
function validDay(md: number, year = 2000) {
  if (!Number.isInteger(md)) return false;
  const month = Math.floor(md / 100), day = md % 100;
  return month >= 1 && month <= 12 &&
    day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}
function validDate(n: number) {
  if (!Number.isInteger(n)) return false;
  const year = Math.floor(n / 10000);
  return isYear(year) && validDay(n % 10000, year);
}
function validMemory(m: Memory) {
  return knownKeys(m, ["at", "who", "activity", "away", "furniture", "date", "favorite"]) &&
    Number.isFinite(m.at) && m.at >= 0 && m.at <= Number.MAX_SAFE_INTEGER &&
    Number.isInteger(m.who) && m.who >= 0 && m.who <= 4 &&
    Number.isInteger(m.activity) && m.activity >= 0 &&
    m.activity <= (m.who === 4 ? stops.length : m.who === 3 ? 3 : 8) &&
    typeof m.away === "boolean" && typeof m.furniture === "boolean" &&
    typeof m.favorite === "boolean" &&
    (m.date === null || (!m.away && validDate(m.date)));
}
function validEvent(e: Event) {
  if (!knownKeys(e, ["kind", "name", "md", "firstYear", "last", "due", "celebrations", "preparation", "gifts"]) ||
      (!milestones.some(kind => kind === e.kind) && !isPersonal(e))) return false;
  if (e.kind === "custom" ? typeof e.name !== "string" || !e.name.trim() ||
      e.name.length > 36 : e.name !== "") return false;
  if (!Array.isArray(e.celebrations) || e.celebrations.length > 100) return false;
  if (e.md === 0)
    return !isPersonal(e) && e.firstYear === 0 && e.last === 0 && e.due === null &&
      e.celebrations.length === 0 && e.preparation === undefined && e.gifts === undefined;
  const prep = e.preparation;
  if (prep !== undefined && (!knownKeys(prep, ["year", "motif", "wrapped"]) ||
      !isYear(prep.year) || prep.year < e.firstYear || prep.year <= e.last ||
      !motifs.includes(prep.motif) || typeof prep.wrapped !== "boolean" ||
      (e.due !== null && (prep.year !== e.due || !prep.wrapped)))) return false;
  if (e.gifts !== undefined && (!Array.isArray(e.gifts) || e.gifts.length > 100 ||
      !e.gifts.every((g, i, a) => knownKeys(g, ["year", "motif", "received"]) &&
        isYear(g.year) && e.celebrations.includes(g.year) && motifs.includes(g.motif) &&
        validDate(g.received) && g.received >= g.year * 10000 && (!i || a[i-1].year < g.year))))
    return false;
  return validDay(e.md) && isYear(e.firstYear) &&
    (e.last === 0 || isYear(e.last)) &&
    (e.due === null || (isYear(e.due) && e.due >= e.firstYear && e.due > e.last)) &&
    e.celebrations.every((y, i, a) => isYear(y) && y <= e.last && (!i || a[i - 1] < y));
}
export function validChronicle(x: unknown): boolean {
  const c = x as Chronicle;
  if (!knownKeys(c, ["today", "capacity", "memories", "events"]) ||
      c.capacity !== 240 || !validDate(c.today) ||
      !Array.isArray(c.memories) || c.memories.length > c.capacity ||
      !Array.isArray(c.events) || c.events.length > 23 ||
      !c.memories.every(validMemory) || !c.events.every(validEvent)) return false;
  const fixed = c.events.filter(e => e.kind !== "custom").map(e => e.kind);
  const custom = c.events.filter(e => e.kind === "custom").map(e => e.md + "/" + e.name);
  return new Set(fixed).size === fixed.length && new Set(custom).size === custom.length &&
    custom.length <= 16;
}

function milestone(c: Chronicle, kind: typeof milestones[number], date: number | null) {
  if (c.events.some(e => e.kind === kind)) return;
  c.events.push({
    kind, name: "", md: date ? date % 10000 : 0,
    firstYear: date ? Math.floor(date / 10000) + 1 : 0,
    last: 0, due: null, celebrations: [],
  });
}
function fromEntry(e: Entry, date: number | null): Memory {
  const {at, who, activity, furniture, away} = e;
  return {at, who, activity, furniture, away, date, favorite:false};
}

// Called after the diary accepts a real event, not on every load. Never derive
// a historical date from the save timestamp or from compressed offline time.
export function recordMemory(v: State, entry: Entry): void {
  const c = v.chronicle;
  if (!c) return;
  const date = entry.away ? null : c.today;
  if (entry.who === 4) milestone(c, "trip", date);
  if (entry.who === 2 && entry.activity === 6) milestone(c, "art", date);
  if (c.memories.length >= c.capacity) {
    let last = c.memories.length - 1;
    while (last >= 0 && c.memories[last].favorite) last--;
    if (last < 0) return;
    c.memories.splice(last, 1);
  }
  c.memories.unshift(fromEntry(entry, date));
}

function design(c: Chronicle, year: number, eventDate: number): Card["motif"] {
  const choices = new Set<Card["motif"]>();
  for (const m of c.memories) {
    if (!m.date || m.date > eventDate) continue;
    if (m.who === 4) choices.add("island");
    if (m.who === 2 && m.activity === 7) choices.add("tea");
    if (m.who === 2 && m.activity === 6) choices.add("art");
  }
  return choices.size ? [...choices][year % choices.size] : year % 2 ? "stars" : "sun";
}

function observed(md: number, year: number) {
  return md === 229 && !validDay(229, year) ? 228 : md;
}

// Use local calendar fields, not elapsed milliseconds across a DST change.
// Even a long absence can prepare at most one card per occasion. No annual
// celebration is consumed until the player explicitly joins or skips it.
function prepare(c: Chronicle, e: Event, latest: number, now: Date) {
  const year = e.due ?? latest + 1;
  const md = observed(e.md, year);
  const days = (Date.UTC(year, Math.floor(md / 100) - 1, md % 100) -
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000;
  if (days > 2 || year < e.firstYear || year <= e.last || !isYear(year)) {
    delete e.preparation;
    return;
  }
  if (e.preparation?.year !== year)
    e.preparation = { year, motif: design(c, year, year * 10000 + md), wrapped: false };
  if (days <= 1) e.preparation.wrapped = true;
}

export function openCalendar(v: State, now: Date, newGarden: boolean): void {
  const year = now.getFullYear();
  if (!isYear(year)) return;
  const today = year * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (!v.chronicle) {
    const c: Chronicle = {
      today, capacity: 240, events: [],
      memories: v.mind.diary.map(e => fromEntry(e, null)),
    };
    milestone(c, "met", newGarden ? today : null);
    milestone(c, "move", newGarden ? today : null);
    if (v.mind.walks || c.memories.some(m => m.who === 4)) milestone(c, "trip", null);
    if (v.routine.counts[6] || c.memories.some(m => m.who === 2 && m.activity === 6))
      milestone(c, "art", null);
    v.chronicle = c;
  }
  v.chronicle.today = today;
  for (const e of v.chronicle.events) {
    if (!e.md) continue;
    const latest = today % 10000 >= observed(e.md,year) ? year : year - 1;
    e.due = latest >= e.firstYear && latest > e.last ? latest : null;
    prepare(v.chronicle,e,latest,now);
  }
}

export function hasPrivateDates(v: State): boolean {
  return !!v.chronicle?.events.some(isPersonal);
}
export function withoutPrivateDates(v: State): State {
  const copy = structuredClone(v);
  if (copy.chronicle)
    copy.chronicle.events = copy.chronicle.events.filter(e => !isPersonal(e));
  return copy;
}

// The local calendar belongs to this device and garden. Never import private
// labels, dates or celebration history from another device over the network.
export function mergeLocalDates(remote: State, local: State): State {
  const next = withoutPrivateDates(remote);
  const dates = local.chronicle?.events.filter(isPersonal);
  if (dates?.length) {
    if (!next.chronicle) openCalendar(next, new Date(), false);
    next.chronicle!.events.push(...structuredClone(dates));
  }
  return next;
}
