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
#mindPanel .m-memo{padding:8px 0;border-bottom:1px solid #24463818;font-size:12px}
#mindPanel .m-memo span{color:#6b756a;font-variant-numeric:tabular-nums;white-space:nowrap}
#mindPanel .m-away{background:#e5eee1;padding:10px 13px;border-radius:12px;margin-top:8px;color:#365443}
</style>`;
const names = ["Mochi", "Pochi"];
function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes < 1 ? "刚刚" : minutes < 60 ?
    minutes + " 分钟" : Math.floor(minutes / 60) + " 小时";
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
export function mindPanel(v: State, travel: Travel) {
  const m = mind(v), bond = Math.round(closeness(v)), recap = m.lastAway;
  const relation = bond >= 80 ? "心有默契" : bond >= 45 ? "形影相随" : "渐渐熟悉";
  const portraits = travel.walkers.map((w, i) => {
    const favoriteIndex = favorite(v, i);
    const count = m.habits[i][favoriteIndex];
    const activity = w.target || (!w.leaving ? w.active : null);
    const k = kindOf(activity);
    const status = k < 0 ? (w.route.length ? "散步中" : "歇一会儿") :
      (w.target ? "想去" : "正在") + interests[k];
    return `<article>
      <div class="m-line">${face(i)}<b>${names[i]}</b><span>${character[i]}</span></div>
      <p>${thought(v, i, activity)}</p>
      <div>${status}　·　${count ? "常选" : "喜欢"}${interests[favoriteIndex]}${count ? " " + count + " 次" : ""}</div>
    </article>`;
  }).join("");
  const entries = m.diary.slice(0, 8).map(e => {
    const ago = m.elapsed - e.at;
    const label = e.who === 4 ? "同行 · " + walkLabel(e.activity) : e.who === 3 ? "海岛花圃开花了" : e.who === 2 ?
      "两只 · " + titles[e.activity] :
      names[e.who] + " · " + (e.furniture ? "自摆家具 · " : "") + interests[e.activity];
    return `<div class="m-line m-memo">${label}<span>${e.away ? "离线 · " : ""}${duration(ago)}${ago >= 60 ? "前" : ""}</span></div>`;
  }).join("");
  const away = recap.seconds >= 60 ?
    `<div class="m-away">上次离开期间推演了 ${duration(recap.seconds)}，留下 ${recap.events} 次共同回忆${recap.blooms ? "，花圃成长了 " + recap.blooms + " 阶" : ""}。</div>` : "";
  return `${style}<div class="m-friends">
    <div class="m-line"><b>${relation}</b><span>亲密度　${bond} / 100</span></div>
    <div class="m-track"><i style="width:${bond}%"></i></div>
    <div>共同回忆 ${v.routine.counts.reduce((a,b) => a + b, m.walks)} 次　·　花圃 ${["待萌发", "发芽", "含苞", "盛开"][v.islandGarden || 0]}</div>
  </div>${portraits}${away}<h3>生活手记</h3>
  ${entries || "<p>两只安顿下来后，会在这里记下日常的小事。</p>"}
  <p>手记按模拟时间记录。你安排的活动也会留下回忆，只有它们自己的选择会影响喜好。</p>`;
}
