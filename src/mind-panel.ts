import { careSummary, companionActivity, companionStories, companionSummary } from "./companionship";
import { local, vocabulary, type Language } from "./language";
import type { State } from "./life";
import type { Travel } from "./travel";
import { titles } from "./routine";
import { character, closeness, favorite, interests, kindOf, mind, thought, walkLabel } from "./mind";

const style = `<style>
#mindPanel{font-size:13px;line-height:1.6}
#mindPanel .m-friends{background:#284f44;color:#fff9e7;border-radius:15px;padding:13px 15px}
#mindPanel .m-line{display:flex;align-items:center;gap:8px}
#mindPanel .m-line>span{margin-left:auto;font-size:11px}
#mindPanel .m-track{display:block;background:#fff3;height:4px;margin:8px 0;border-radius:5px;overflow:hidden}
#mindPanel .m-track>i{display:block;background:#efcc8a;height:100%;border-radius:5px}
#mindPanel .m-friends div:last-child{color:#dce8db;font-size:12px}
#mindPanel article{border-radius:16px;padding:12px 14px;background:#f6edd9;margin-top:8px;color:#60462c}
#mindPanel article+article{color:#713e3d;background:#f8e4df}
#mindPanel article b{font:700 17px Georgia,serif}
#mindPanel article span{border:1px solid #754d3129;padding:2px 7px;border-radius:12px}
#mindPanel article p{font-size:14px;color:inherit;margin:7px 0}
#mindPanel article div:last-child{font-size:12px;opacity:.88}
#mindPanel .m-care{border-left:3px solid #efcc8a;padding-left:9px;margin-top:9px;line-height:1.7}
#mindPanel .m-memo{padding:8px 0;border-bottom:1px solid #24463818;font-size:12px}
#mindPanel .m-memo span{color:#6b756a;font-variant-numeric:tabular-nums;white-space:nowrap}
#mindPanel .m-away{background:#e5eee1;padding:10px 13px;border-radius:12px;margin-top:8px;color:#365443}
</style>`;
const names = ["Mochi", "Pochi"];
function duration(seconds: number, lang: Language, ago = false) {
  const minutes = Math.floor(seconds / 60);
  const say = local(lang);
  if (minutes < 1) return say("刚刚", "just now", "たった今");
  const unit = minutes < 60 ? say(" 分钟"," min","分") : say(" 小时"," h","時間");
  return (minutes < 60 ? minutes : Math.floor(minutes / 60)) + unit + (ago ? say("前"," ago","前") : "");

}
function face(i: number) {
  const eyes = i ?
    '<path fill="#363634" d="M5 12h20c0 8-8 8-9 2h-2c-1 6-9 6-9-2"/>' :
    '<circle cx="10" cy="14" r="1.3"/><circle cx="20" cy="14" r="1.3"/>';
  return `<svg width="29" height="29" viewBox="0 0 30 30" fill="currentColor" aria-hidden="true">
    <path d="M3 17C3 7 9 3 15 3s12 4 12 14c0 6-5 9-12 9S3 23 3 17Z" stroke="#69493244" fill="${i ? "#f8afae" : "#fff9e9"}"/>
    ${eyes}<path d="M13 18q2 2 4 0" stroke="currentColor" fill="none" stroke-linecap="round"/></svg>`;
}

// All text comes from local, fixed labels and validated numbers. In particular,
// free-form reasons and old diary logs from imported saves never become HTML.
export function mindPanel(v: State, travel: Travel, lang: Language = "zh") {
  const m = mind(v), bond = Math.round(closeness(v)), recap = m.lastAway;
  const say = local(lang), lex = lang === "zh" ? undefined : vocabulary[lang];
  const hobbies = lex?.hobbies ?? interests;
  const relation = bond >= 80 ? say("心有默契","In tune","以心伝心") :
    bond >= 45 ? say("形影相随","Close friends","仲良し") : say("渐渐熟悉","Getting closer","少しずつ仲良く");
  const portraits = travel.walkers.map((w, i) => {
    const best = favorite(v, i), count = m.habits[i][best];
    const activity = companionActivity(v, i, w.target || (!w.leaving ? w.active : null));
    const k = kindOf(activity);
    const label = k < 0 ? (w.route.length ? say("散步中","Walking","散歩中") : say("歇一会儿","Resting","休憩中")) :
      (w.target ? say("想去","Next · ","これから · ") : say("正在","Now · ","今 · ")) + hobbies[k];
    const p = v.people[i];
    const mood = p.energy < 30 ? say("困了", "Sleepy", "眠い") :
      v.routine.hunger[i] > 60 ? say("饿了", "Hungry", "お腹がすいた") :
      p.fun < 42 ? say("有点低落", "Feeling low", "少し寂しい") :
      p.energy < 51 ? say("有点累", "A little tired", "少し疲れた") :
      p.fun >= 75 ? say("兴高采烈", "Cheerful", "ご機嫌") :
      say("心情平和", "Relaxed", "穏やか");
    const trait = say(character[i], i ? "Curious" : "Observant", i ? "好奇心旺盛" : "観察好き");
    const likes = count ? say("常选","Often picks ","よく選ぶ · ") : say("喜欢","Likes ","好きなこと · ");
    const topic = k >= 0 ? k : v.people[i].energy < 30 ? 5 : v.routine.hunger[i] > 60 ? 1 : best;
    const words = !lex ? thought(v, i, activity) : k < 0 && v.routine.mode === 2 ?
      say("", "I’ll be right here.", "ここで待ってるね。") : lex.thoughts[topic];
    return `<article>
      <div class="m-line">${face(i)}<b>${names[i]}</b><span>${trait}</span></div>
      <p>${words}</p>
      <div>${mood}　·　${label}　·　${likes}${hobbies[best]}${count ? " " + count + say(" 次"," times","回") : ""}</div>
    </article>`;
  }).join("");
  const entries = m.diary.slice(0, 8).map(e => {
    const label = e.who === 4 ? say("同行","Walk","散歩") + " · " + (lex?.walks[e.activity] ?? walkLabel(e.activity)) :
      e.who === 3 ? say("海岛花圃开花了","Flowers in bloom","花が咲いた") :
      e.who === 2 ? say("两只","Both","ふたり") + " · " + (lex?.together ?? titles)[e.activity] :
      names[e.who] + " · " + (e.furniture ? say("自摆家具 · ","Furniture · ","家具 · ") : "") + hobbies[e.activity];
    return `<div class="m-line m-memo">${label}<span>${e.away ? say("离线 · ","Away · ","留守中 · ") : ""}${duration(m.elapsed - e.at, lang, true)}</span></div>`;
  }).join("");
  const span = duration(recap.seconds, lang);
  const away = recap.seconds >= 60 ? '<div class="m-away">' + say(
    `上次离开期间推演了 ${span}，留下 ${recap.events} 次共同回忆${recap.blooms ? "，花圃成长了 " + recap.blooms + " 阶" : ""}。`,
    `While away · ${span} simulated · ${recap.events} shared memories`,
    `留守中の${span} · ふたりの思い出 ${recap.events}件`) + '</div>' : "";
  const garden = [say("待萌发","Dormant","種"),say("发芽","Sprouts","発芽"),say("含苞","Buds","つぼみ"),say("盛开","In bloom","満開")];
  const care = careSummary(v, lang);
  const news = [v.companion?.session?.care === undefined && companionSummary(v, lang), ...companionStories(v, lang)].filter(Boolean);
  const h = v.household;
  if (h) {
    news.push(say("Mochi 的花木和茶树", "Mochi’s flowers and tea", "Mochi の花とお茶") + " · " + h.growth + "/3");
    if (h.plan === "gathering") {
      const n = Math.max(0, 2 - h.stock.wood - h.shared.wood);
      news.push(n ? say(`Pochi 还差 ${n} 块木料。`, `Pochi needs ${n} more ${n === 1 ? "piece" : "pieces"} of wood.`, `Pochi は木材があと ${n} 個必要です。`) :
        say("Pochi 备齐材料了。", "Pochi has all the materials.", "Pochi の材料がそろいました。"));
    }
    if (h.plan === "wrapped") news.push(say("工作室里有一个包裹。", "A parcel is waiting in the studio.", "アトリエに包みがあります。"));
  }
  const total = v.routine.counts.reduce((a,b) => a + b, m.walks) + (v.companion?.quietTotal ?? 0);
  return `${style}<div class="m-friends">
    <div class="m-line"><b>${relation}</b><span>${say("亲密度","Bond","親密度")}　${bond} / 100</span></div>
    <div class="m-track"><i style="width:${bond}%"></i></div>
    <div>${say("共同回忆","Memories","思い出")} ${total}${say(" 次","","件")}　·　${say("花圃","Garden","花畑")} ${garden[v.islandGarden || 0]}</div>
    ${care ? '<div class="m-care">' + care + '</div>' : ""}
  </div>${portraits}${away}
  ${news.map(line => '<div class="m-memo">'+line+'</div>').join("")}
  <h3>${say("生活手记","Journal","日記")}</h3>
  ${entries || "<p>"+say("两只安顿下来后，会在这里记下日常的小事。","Daily moments will appear here.","日々の出来事をここに残します。")+"</p>"}
  <p>${say("手记按模拟时间记录。你安排的活动也会留下回忆，只有它们自己的选择会影响喜好。","Planned activities leave memories. Their own choices shape their tastes.","予定した活動も思い出に。好みは自分の選択で育ちます。")}</p>`;
}
