import { local, type Language } from "./language";
import type { Travel } from "./travel";

// Real seconds, independent of the garden's time scale.
const MIN_ABSENCE = 30;
const LONG_ABSENCE = 3600;

// Only a message, never a travel request or a gesture that would claim a seat.
function reply(t: Travel, i: number, seconds: number, lang: Language) {
  const say = local(lang);
  const w = t.walkers[i], p = t.v.people[i];
  if (w.manual || w.hold || w.walk || w.leaving || w.route.length || w.target)
    return "";
  if (w.active?.mode === "lie" || p.energy < 22) return "";
  const close = p.bond >= 50, long = seconds >= LONG_ABSENCE;
  if (w.active) {
    if (!long || w.blend < 1 || w.active.mode === "eat") return "";
    return i ? say("回来啦！", "You’re back!", "おかえり！") : say("嗯，回来啦。", "Good to see you.", "あ、おかえり。");
  }
  const h = t.v.household, m = t.v.mind;
  if (long && h) {
    const work = m.diary.find(e => e.activity === 6 && (e.who === i || e.who === 2));
    if (work && work.at > (h.sharedArtAt ?? -1) && work.at <= m.elapsed && m.elapsed - work.at < 86400) {
      h.sharedArtAt = work.at;
      return say("有新作品了，想看看吗？", "Want to see the new work?", "新作ができたよ。見てみる？");
    }
  }
  if (!long) return i ? say("嗨！", "Hi!", "やあ！") : close ? say("回来啦。", "Hello again.", "おかえり。") : "";
  if (i) return close ? say("欢迎回家！一起玩吧？", "Welcome home! Want to play?", "おかえり！遊ぼうか？") : say("欢迎回来！", "Welcome back!", "おかえりなさい！");
  return close ? say("你回来啦，坐一会儿吧。", "Welcome back. Come sit a while.", "おかえり。少し座ろうよ。") : say("回来啦。", "Hello again.", "おかえり。");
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

  take(t: Travel, allowed: boolean, lang: Language = "zh") {
    const visit = this.visit;
    this.visit = undefined;
    if (!visit || !allowed || visit.travel !== t || !t.v.speed || t.v.routine.mode === 2)
      return "";
    return t.v.people.map((p, i) => {
      const words = reply(t, i, visit.seconds, lang);
      if (!words) return "";
      return p.name + (lang === "en" ? " “" + words + "”" : "「" + words + "」");
    }).filter(Boolean).join("　");
  }
}
