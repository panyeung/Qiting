import type { State } from "./life";

export const resources = ["wood", "flower", "fruit", "tea"] as const;
export const sites = ["frame", "vase", "fridge", "seasonal"] as const;
export const traces = ["cup", "book", "toy"] as const;
export type Resource = typeof resources[number];
export type Site = typeof sites[number];
type Trace = typeof traces[number];
type Stock = Record<Resource, number>;
type Plan = "gathering" | "paused" | "cancelled" | "wrapped" | "given";
type Decor = { allowed: boolean; locked: boolean; item: number; saved: number[] };
type Gift = {
  madeAt: number;
  openedAt: number | null;
  usedShared: number;
  usedGift: number;
  away: boolean;
};
export type Household = {
  step: number;
  remainder: number;
  lastSeason: number;
  player: Stock;
  shared: Stock;
  // Pochi keeps wood, Mochi tends the garden and passes fruit to Pochi.
  stock: Stock;
  donatedWood: number;
  snack: number;
  growth: number;
  plan: Plan;
  declined?: boolean;
  sharedArtAt?: number;
  gift: Gift | null;
  picnics: number;
  decor: Record<Site, Decor>;
  traces: Record<Trace, number>; // 0 stored, 1 out, 2 pinned
};

const stock = (): Stock => ({ wood: 0, flower: 0, fruit: 0, tea: 0 });
const emptySite = (): Decor => ({ allowed: false, locked: false, item: 0, saved: [] });
export function household(v: State): Household {
  return v.household ??= {
    step: 0, remainder: 0, lastSeason: 0,
    player: { wood: 5, flower: 1, fruit: 1, tea: 1 },
    shared: stock(), stock: stock(), donatedWood: 0, snack: 0,
    growth: 0, plan: "gathering", gift: null, picnics: 0,
    decor: { frame: emptySite(), vase: emptySite(), fridge: emptySite(), seasonal: emptySite() },
    traces: { cup: 0, book: 0, toy: 0 },
  };
}

export function displayItems(v: State) {
  const visible = (s: Site) => !!(v.household?.decor[s].allowed && v.household.decor[s].item);
  return { frame: visible("frame"), vase: visible("vase"), fridge: visible("fridge"),
    seasonal: visible("seasonal") };
}

const TICK = 30;
const CAP = 99;
const count = (x: number, max = CAP) => Number.isInteger(x) && x >= 0 && x <= max;
const keys = (o: object, allowed: readonly string[]) =>
  !!o && typeof o === "object" && !Array.isArray(o) &&
  Object.keys(o).length === allowed.length && allowed.every(k => Object.prototype.hasOwnProperty.call(o, k));

export function validHousehold(value: unknown): boolean {
  const h = value as Household;
  if (!keys(h, ["step","remainder","lastSeason","player","shared","stock","donatedWood","snack",
    "growth","plan","gift","picnics","decor","traces",
    ...(h?.declined === undefined ? [] : ["declined"]),
    ...(h?.sharedArtAt === undefined ? [] : ["sharedArtAt"])])) return false;
  if (h.sharedArtAt !== undefined && (!Number.isFinite(h.sharedArtAt) ||
      h.sharedArtAt < 0 || h.sharedArtAt > Number.MAX_SAFE_INTEGER)) return false;
  if (h.declined !== undefined && typeof h.declined !== "boolean") return false;
  if (!count(h.step, Number.MAX_SAFE_INTEGER) || !Number.isFinite(h.remainder) ||
      h.remainder < 0 || h.remainder >= TICK || !count(h.snack, 1) ||
      !count(h.lastSeason, 4) || !count(h.growth, 2) ||
      !count(h.picnics, Number.MAX_SAFE_INTEGER)) return false;
  if (![h.player, h.stock, h.shared].every(s => keys(s, resources) &&
      resources.every(k => count(s[k]))) ||
      !resources.every(k => h.shared[k] <= h.player[k]) ||
      !count(h.donatedWood, h.stock.wood)) return false;
  if (!keys(h.traces, traces) || !traces.every(k => count(h.traces[k], 2)) ||
      !keys(h.decor, sites) || !sites.every(k => {
        const d = h.decor[k], max = k === "seasonal" ? 4 : 3;
        return keys(d, ["allowed","locked","item","saved"]) &&
          typeof d.allowed === "boolean" && typeof d.locked === "boolean" &&
          (!d.locked || (d.allowed && !!d.item)) && count(d.item, max) &&
          Array.isArray(d.saved) && d.saved.length <= max &&
          new Set(d.saved).size === d.saved.length &&
          d.saved.every(n => n > 0 && count(n, max));
      })) return false;
  const g = h.gift;
  if (g === null) return ["gathering", "cancelled", "paused"].includes(h.plan);
  return keys(g, ["madeAt","openedAt","usedShared","usedGift","away"]) &&
    typeof g.away === "boolean" && count(g.madeAt, h.step) && g.madeAt > 0 &&
    count(g.usedShared, 2) && count(g.usedGift, 2 - g.usedShared) &&
    (h.plan === "wrapped" ? g.openedAt === null :
      h.plan === "given" && count(g.openedAt, h.step) && g.openedAt >= g.madeAt);
}

export function share(h: Household, k: Resource, quantity: number) {
  if (!count(quantity, h.player[k])) return false;
  h.shared[k] = quantity;
  return true;
}
function spend(h: Household, k: Resource, amount = 1) {
  const own = Math.min(h.stock[k], amount);
  const shared = amount - own;
  if (shared > h.shared[k] || shared > h.player[k]) return null;
  h.stock[k] -= own;
  h.player[k] -= shared;
  h.shared[k] -= shared;
  return shared;
}
const rested = (v: State, i: number) => v.people[i].energy >= 30;
const filming = new WeakSet<State>();
export function setHouseholdFilming(v: State, blocked: boolean) {
  if (blocked) filming.add(v);
  else filming.delete(v);
}
export function householdOnHold(v: State) {
  return filming.has(v);
}
export function canMeet(v: State) {
  return !!v.speed && !filming.has(v) && rested(v, 0) && rested(v, 1);
}
export function canPicnic(v: State) {
  const h = v.household;
  return !!h && canMeet(v) && v.weather === 0 &&
    h.picnics < Number.MAX_SAFE_INTEGER &&
    h.stock.tea + h.shared.tea > 0 &&
    h.snack + h.stock.fruit + h.shared.fruit > 0;
}
export function picnic(v: State) {
  if (!canPicnic(v)) return false;
  const h = v.household;
  spend(h, "tea");
  if (h.snack) h.snack--;
  else spend(h, "fruit");
  h.picnics++;
  h.traces.cup ||= 1;
  return true;
}

function progress(v: State, h: Household, season: number, away: boolean) {
  h.step = Math.min(Number.MAX_SAFE_INTEGER, h.step + 1);
  const mochi = rested(v, 0);
  h.lastSeason = season;
  if (mochi && season !== 4 && v.weather !== 2) {
    h.growth += v.weather === 1 ? 2 : 1;
    if (h.growth >= 3) {
      h.growth -= 3;
      for (const k of ["flower", "tea", "fruit"] as const)
        h.stock[k] = Math.min(CAP, h.stock[k] + 1);
    }
  }

}

export function advanceHousehold(v: State, seconds: number, away: boolean): void {
  if (!v.speed || v.routine.mode === 2 || householdOnHold(v) || !Number.isFinite(seconds) || seconds <= 0) return;
  const h = household(v);
  const season = v.season || Math.floor(((new Date().getMonth() + 10) % 12) / 3) + 1;
  // Consume only the supplied delta, never calendar time a second time on load.
  const time = h.remainder + Math.min(seconds, 86400);
  h.remainder = time % TICK;
  for (let i = 0; i < Math.floor(time / TICK); i++) progress(v, h, season, away);
}
