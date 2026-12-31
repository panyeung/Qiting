import type { State } from "./life";
import { interests, local, vocabulary, type Language } from "./language";

export function setRevisit(v: State, enabled: boolean) {
  if (enabled) v.mind.revisit = true;
  else delete v.mind.revisit;
}

// A star remains a bookmark unless the player separately opts in. Rank by
// last actual joint visit, not by array position or private calendar dates.
export function revisitChoice(v: State) {
  if (!v.mind.revisit || !v.chronicle || !v.speed || v.routine.mode === 2 ||
      v.companion?.picnic || v.people.some((p,i) =>
        p.fun < 42 || p.energy < 46 || v.routine.hunger[i] > 62)) return -1;
  const last = Array<number>(9).fill(-1);
  const starred = new Set<number>();
  for (const m of v.chronicle.memories) {
    if (m.who !== 2 || m.activity === 1 || m.activity === 5) continue;
    if (m.favorite) starred.add(m.activity);
    last[m.activity] = Math.max(last[m.activity], m.at);
  }
  // Even if all 240 archive slots are protected, a fresh diary note matters.
  for (const m of v.mind.diary)
    if (m.who === 2) last[m.activity] = Math.max(last[m.activity], m.at);
  let best = -1;
  for (const k of starred) {
    if (v.mind.elapsed - last[k] < 600) continue;
    if (best === -1 || last[k] < last[best] || last[k] === last[best] && k < best)
      best = k;
  }
  return best;
}
export function revisitStory(v: State, lang: Language) {
  const say = local(lang), k = revisitChoice(v);
  if (!v.mind.revisit)
    return say("收藏只用于保存回忆。","Stars only protect your memories.","お気に入りは保存だけに使います。");
  if (k === -1) return say("等两位都有空，再想想收藏里的共同爱好。",
    "They’ll revisit a shared favorite when the time is right.",
    "余裕ができたら、お気に入りの思い出から遊びを選びます。");
  const label = (lang === "zh" ? interests : vocabulary[lang].hobbies)[k];
  return say("还记得一起"+label+"吗？下次相约时可以重温。",
    "A shared favorite for a future invitation · "+label,
    "次のお誘いのヒント · ふたりの"+label);
}
