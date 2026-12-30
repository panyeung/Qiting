import type { Travel } from "./travel";

// Real seconds, independent of the garden's time scale.
const MIN_ABSENCE = 30;
const LONG_ABSENCE = 3600;

// Only a message, never a travel request or a gesture that would claim a seat.
function reply(t: Travel, i: number, seconds: number) {
  const w = t.walkers[i], p = t.v.people[i];
  if (w.manual || w.hold || w.walk || w.leaving || w.route.length || w.target)
    return "";
  if (w.active?.mode === "lie" || p.energy < 22) return "";
  const close = p.bond >= 50, long = seconds >= LONG_ABSENCE;
  if (w.active) {
    if (!long || w.blend < 1 || w.active.mode === "eat") return "";
    return i ? "回来啦！" : "嗯，回来啦。";
  }
  if (!long) return i ? "嗨！" : close ? "回来啦。" : "";
  if (i) return close ? "欢迎回家！一起玩吧？" : "欢迎回来！";
  return close ? "你回来啦，坐一会儿吧。" : "回来啦。";
}

// A visit lasts until the first usable frame. Never persist or replay it.
export class Homecoming {
  private muted = false;
  private visit?: { travel: Travel; seconds: number };

  get pending() {
    return !!this.visit;
  }

  leave(allowed: boolean) {
    this.muted ||= !allowed;
    this.visit = undefined;
  }

  arrive(travel: Travel, seconds: number, allowed: boolean) {
    this.visit = !this.muted && allowed && Number.isFinite(seconds) && seconds >= MIN_ABSENCE
      ? { travel, seconds }
      : undefined;
    this.muted = false;
  }

  take(t: Travel, allowed: boolean) {
    const visit = this.visit;
    this.visit = undefined;
    if (!visit || !allowed || visit.travel !== t || !t.v.speed || t.v.routine.mode === 2)
      return "";
    return t.v.people.map((p, i) => {
      const words = reply(t, i, visit.seconds);
      return words ? p.name + "「" + words + "」" : "";
    }).filter(Boolean).join("　");
  }
}
