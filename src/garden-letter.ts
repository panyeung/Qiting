import type { State } from "./life";
import { interests, local, vocabulary, type Language } from "./language";
import { favorite, kindOf } from "./mind";
import { dayAgenda } from "./day-plan";
import { revisitChoice } from "./revisit";
import { careSummary, companionActivity, companionSummary } from "./companionship";
import { homeProjectSummary } from "./home-project";
import { seasonOutlook } from "./season-cycle";
import { atRest, hourOf, pairs, titles } from "./routine";
import type { Travel } from "./travel";

export function chooseCompany(v: State, style: number) {
  if (!Number.isInteger(style) || style < 0 || style > 3) return false;
  if (style === 0) delete v.mind.company;
  else v.mind.company = style;
  return true;
}

// A read marker belongs to one garden. Do not store a second copy of
// entries or derive private dates and titles from the calendar.
export function unread(v: State) {
  const mark = v.mind.readAt ?? -1;
  return v.mind.diary.filter(e => e.at > mark);
}
export function markRead(v: State) {
  v.mind.readAt = v.mind.elapsed;
}

export function personalPick(v: State, lang: Language = "zh") {
  const t = local(lang);
  const pick = (activity: number, reason: string) => ({ activity, reason });
  if (v.people.some(p => p.energy < 30))
    return pick(5, t("有人困了，先歇一会儿。","Someone’s tired. Time for a rest.","眠そう。少し休もう。"));
  if (v.routine.hunger.some(h => h > 62))
    return pick(1, t("肚子饿了，一起吃点东西吧。","Time for a bite together.","お腹がすいたね。一緒に食べよう。"));
  const low = v.people[0].fun <= v.people[1].fun ? 0 : 1;
  if (v.people[low].fun < 42) {
    const who = v.people[low].name;
    return pick(favorite(v, low), t(who+" 有点低落，陪它做件喜欢的事吧。",
      who+" could use a favorite pastime.",who+" の好きなことを一緒に。"));
  }
  switch (v.mind.company) {
    case 1: return v.weather === 2 ?
      pick(8,t("落雪了，去桧木内汤暖暖身。","Warm up in the baths as snow falls.","雪の日は檜の湯で温まろう。")) :
      pick(7,t("到茶室坐坐，听一壶水慢慢煮开。","Take a quiet break over tea.","お茶を淹れて、一息つこう。"));
    case 2: return pick(6,t("并排坐下，把灵感画出来。","Turn an idea into a drawing together.","並んで座って、ひらめきを絵にしよう。"));
    case 3: return pick(3,t("今天换谁先手？","Who goes first today?","今日はどっちが先？"));
  }
  const revisit = revisitChoice(v);
  if (revisit !== -1) return pick(revisit, t("这段共同回忆，值得再过一次。",
    "A shared favorite is ready to revisit.","お気に入りのひとときを、もう一度。"));
  const first = v.routine.round % 2;
  for (const i of [first, 1 - first]) {
    const k = dayAgenda(v, i, hourOf(v)).activity;
    if (k < 0) continue;
    const name = v.people[i].name;
    return pick(k, t("顺着 "+name+" 这会儿的作息。","From "+name+"’s day plan.",name+" の今の予定から。"));
  }
  const name = v.people[first].name;
  return pick(favorite(v,first),t("这次陪 "+name+" 做件喜欢的事吧。",
    "One of "+name+"’s favorite pastimes.",name+" の好きなことを一緒に。"));
}

function busy(t: Travel, held: boolean, lang: Language) {
  const say = local(lang), v = t.v;
  if (held || t.rhythm.filming || !v.speed)
    return say("恢复生活画面和时间后可以出发。","Resume the clock and exit the camera to begin.","撮影を終え、時間を動かすと出発できます。");
  if (v.companion?.picnic) return say("先留出野餐的时间。","There’s a picnic booked.","ピクニックの先約があります。");
  if (t.walkers.some((w,i) => !atRest(w) ||
    ((w.manual || w.active?.mode === "lie" || v.companion?.session) && v.people[i].left > 0)) ||
    (v.companion?.session && v.companion.session.elapsed < 5))
    return say("他们还有安排，等空下来再约。","They’re busy. Ask again when they’re free.","今は予定があります。また後で。");
  return "";
}

export function inviteFromLetter(t: Travel, activity: number, held: boolean) {
  if (busy(t, held, "zh") || activity !== personalPick(t.v).activity) return false;
  const key = pairs[activity];
  if (t.occupied.every(k => k === key + "0" || k === key + "1")) return false;
  return t.pair([key+"0",key+"1"]);
}

const landscape = '<svg class="letterHills" viewBox="0 0 324 108" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">' +
  '<circle cx="262" cy="37" r="22" fill="#ffda96"/><path fill="#6c9990" d="M0 100L100 82 175 88 252 46 280 60 324 25V108H0Z"/>' +
  '<path fill="#37675e" d="M0 108L108 90 149 94 230 69 257 72 324 40V108Z"/><path fill="#204e48" d="M120 108L197 95 255 91 293 71 324 65V108Z"/>' +
  '<path d="M172 100H299M228 104H272M249 94H307" stroke="#edd8a2" opacity=".63"/></svg>';

// Render only built-in translations, indices and validated names. In particular,
// no free-form reasons, furniture labels, photo data or occasion names.
export function letterMarkup(t: Travel, lang: Language, held: boolean) {
  const v = t.v, say = local(lang), lex = lang === "zh" ? null : vocabulary[lang];
  const solo = lex?.hobbies ?? interests, pair = lex?.together ?? titles;
  const outlook = seasonOutlook(v,lang);
  const entries = unread(v), activity = personalPick(v,lang);
  const style = v.mind.company ?? 0;
  const buttons = [say("随他们","Auto","お任せ"),say("慢下来","Quiet","のんびり"),
    say("找灵感","Create","創作"),say("玩一局","Play","遊ぶ")].map((name,n)=>
    '<button data-a="company" data-i="'+n+'" aria-pressed="'+(n===style)+'">'+name+'</button>').join("");
  const cards = t.walkers.map((w,i)=>{
    const k = kindOf(companionActivity(v,i,w.target || (!w.leaving ? w.active : null)));
    const label = k < 0 ? (w.route.length ? say("散步中","Walking","散歩中") : say("歇一会儿","Resting","休憩中")) :
      (w.target ? say("要去","Next · ","次は") : "") + solo[k];
    return '<button class="residentPeek" data-a="seeFriend" data-i="'+i+'"><b>'+v.people[i].name+
      ' ↗</b><span>'+label+'</span></button>';
  }).join("");
  const line = (e: typeof entries[number]) => {
    const label = e.who===4 ? say("一起逛了海岛","An island walk","島を散歩") :
      e.who===3 ? say("花圃开花了","Flowers in bloom","花が咲いた") :
      e.who===2 ? pair[e.activity] : v.people[e.who].name+" · "+solo[e.activity];
    return '<li>'+label+(e.away ? '<span>'+say("离线","Away","留守中")+'</span>' : "")+'</li>';
  };
  const note = busy(t,held,lang);
  const key = pairs[activity.activity];
  const already = t.occupied.every(k=>k===key+"0" || k===key+"1");
  const care = careSummary(v,lang) || companionSummary(v,lang);
  const season = outlook.season+" · "+outlook.weather;
  const headline = outlook.festival || say("湖畔来信","A lakeside letter","湖畔の便り");
  const journal = entries.length ?
    '<ol>'+entries.slice(0,3).map(line).join("")+'</ol>' +
      '<button data-a="readLetter">'+say("标记全部已读","Mark all read","すべて既読に")+' · '+entries.length+'</button>' :
    '<p>'+say("新手记会留在这里。","New notes will appear here.","新しい日記がここに届きます。")+'</p>';
  return '<div class="letterCover">'+landscape+'<div><span>'+season+'</span><h2>'+headline+
    '</h2><button data-a="letterSky">'+say("看看时光","Weather","天気")+' ↗</button></div></div>'+
    '<div class="friendRow">'+cards+'</div>'+(care ? '<p>'+care+'</p>' : "")+
    '<h3>'+say("这一刻，想怎么陪他们？","How shall we spend this moment?","今はどう過ごす？")+'</h3>'+
    '<div class="companyRow">'+buttons+'</div><section><p>'+activity.reason+'</p>'+
    (note || already ? '<b>'+ (note || say("两位已经在一起了。","Already together.","もう一緒です。"))+'</b>' :
      '<button class="inviteLetter" data-a="letterInvite" data-i="'+activity.activity+'">'+
      say("安排","Plan","予定する")+' · '+pair[activity.activity]+' →</button>')+'</section>'+
    '<h3>'+say("家里的新鲜事","Around the house","おうちの近況")+'</h3><p>'+homeProjectSummary(v,lang)+'</p>'+
    '<button data-a="letterHome">'+say("一起布置","Decorate together","一緒に飾る")+' ↗</button>'+
    '<h3>'+say("最近的手记","Recent notes","最近の日記")+'</h3>'+journal+
    '<button data-a="letterBook">'+say("翻开回忆","Memories","思い出")+' ↗</button>';
}
