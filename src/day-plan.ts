import type { State } from "./life";
import { interests, local, type Language, vocabulary } from "./language";

// Preferences affect the next free choice. Never change a seat reservation or
// schedule wall-clock alarms. Use the same clock as hunger, including away time.
const plans = [
  [],
  [[7, 6, 0, 8], [4, 3, 6, 2]],
  [[0, 7, 8, 0], [7, 0, 2, 8]],
  [[6, 2, 6, 7], [6, 3, 2, 6]],
];
export function dayPeriod(hour: number) {
  return hour < 6 ? 3 : hour < 11 ? 0 : hour < 17 ? 1 : hour < 22 ? 2 : 3;
}
export function validDayPlan(a: unknown): a is number[] {
  return Array.isArray(a) && a.length === 2 &&
    [a[0], a[1]].every(n => Number.isInteger(n) && n >= 0 && n < plans.length);
}
export function setDayPlan(v: State, resident: number, plan: number) {
  if (![0, 1].includes(resident) || !Number.isInteger(plan) || !plans[plan]) return false;
  const next = v.mind.dayPlan?.slice() ?? [0, 0];
  next[resident] = plan;
  if (next.some(Boolean)) v.mind.dayPlan = next;
  else delete v.mind.dayPlan;
  return true;
}
export function dayAgenda(v: State, resident: number, hour: number) {
  const choice = v.mind.dayPlan?.[resident] ?? 0;
  const period = dayPeriod(hour);
  const activities = plans[choice][resident]?.slice() ?? [-1, -1, -1, -1];
  if (choice === 1) {
    const counts = v.mind.habits[resident];
    // A familiar hobby earns an afternoon slot only after several independent
    // choices. Keep a different activity in the neighboring time slots.
    for (const k of [0, 2, 3, 4, 6, 7, 8])
      if (k !== activities[0] && k !== activities[2] &&
          counts[k] >= 3 && counts[k] > counts[activities[1]]) activities[1] = k;
  }
  return { choice, period, activities, activity: activities[period] };
}
export function plannedActivity(v: State, i: number, hour: number) {
  if (!v.mind.dayPlan?.[i] || !v.speed || v.routine.mode === 2 ||
      v.people[i].energy < 36 || v.routine.hunger[i] > 62 ||
      v.people[i].fun < 42) return -1;
  return dayAgenda(v, i, hour).activity;
}
export function dayPlanPanel(v: State, lang: Language, hour: number) {
  const say = local(lang);
  const hobbies = lang === "zh" ? interests : vocabulary[lang].hobbies;
  const periods = [
    say("晨间","Morning","朝"), say("午后","Midday","昼"),
    say("傍晚","Evening","夕方"), say("夜间","Night","夜"),
  ];
  const labels = [say("随心","Free","自由"), say("习惯","Habit","いつも"),
    say("静心","Calm","静か"),say("灵感","Create","創作")];
  const paused = !v.speed || v.routine.mode === 2;
  const note = paused ? say("自主作息已暂停。","Day plans are paused.","自主行動はお休み中。") :
    say("空闲时才会参考作息。选「习惯」后，午后会留给常选的爱好。",
      "Plans guide free time. Habit makes room for a familiar hobby at midday.",
      "空き時間の目安です。「いつも」なら、昼はよく選ぶ趣味の時間に。");
  return '<h3>'+say("各自的作息","Day plans","一日の予定")+' · '+periods[dayPeriod(hour)]+'</h3>' +
    [0,1].map(i => {
      const {choice, period, activities} = dayAgenda(v,i,hour);
      const name = i ? "Pochi" : "Mochi";
      const controls = labels.map((label,n) =>
        '<button type="button" data-a="planRhythm" data-i="'+(i*4+n)+'" aria-pressed="'+
        (n===choice)+'" class="'+(n===choice?"on":"")+'">'+label+'</button>').join("");
      const line = choice ? '<ol>'+activities.map((k,n)=>
        '<li'+(n===period?' aria-current="time"':'')+'><span>'+periods[n]+'</span>'+hobbies[k]+'</li>').join("")+'</ol>' : "";
      return '<section aria-label="'+name+'"><b>'+name+'</b><div>'+controls+'</div>'+line+'</section>';
    }).join("")+'<p>'+note+'</p>';
}
