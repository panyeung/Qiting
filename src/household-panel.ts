import type { State } from "./life";
import type { Travel } from "./travel";
import { requestPicnic, cancelPicnic } from "./companionship";
import { local, type Language } from "./language";
import { canMeet, canPicnic, household, share, traces } from "./household";

const mounts = new WeakMap<HTMLElement, { state: State; lang: Language; refresh: () => void }>();

export function mountHousehold(el: HTMLElement, v: State, lang: Language, changed: () => void, travel: Travel) {
  const previous = mounts.get(el);
  if (previous?.state === v && previous.lang === lang && el.childElementCount) {
    previous.refresh();
    return;
  }
  const h = household(v), t = local(lang);
  const things = {
    wood: t("木料", "Wood", "木材"), flower: t("花", "Flowers", "花"),
    fruit: t("水果", "Fruit", "果物"), tea: t("茶", "Tea", "お茶"),
  };
  const key = () => [h.step, canMeet(v), canPicnic(v), v.season, v.weather, v.routine.mode,
    v.companion?.picnic?.phase, h.picnics, h.decor.seasonal.item, ...traces.map(k => h.traces[k])].join("/");
  let drawn = "";
  function draw() {
    const expanded = Array.from(el.querySelectorAll("details"), d => d.open);
    drawn = key();
    const root = document.createDocumentFragment();
    function add<K extends keyof HTMLElementTagNameMap>(parent: Node, tag: K, text = "") {
      const node = document.createElement(tag);
      node.textContent = text;
      parent.appendChild(node);
      return node;
    }
    function group(label: string, index: number) {
      const section = add(root, "details");
      add(section, "summary", label);
      section.open = expanded[index] ?? false;
      return section;
    }
    function button(parent: Node, label: string, run: () => boolean | void, disabled = false) {
      const b = add(parent, "button", label);
      b.type = "button";
      b.disabled = disabled;
      if (disabled) b.style.opacity = "0.5";
      b.onclick = event => {
        event.stopPropagation();
        if (!b.isConnected || v.household !== h) return;
        const save = run() !== false;
        draw();
        if (save) changed();
      };
    }
    const basket = group(t("花圃与野餐", "Garden and picnics", "花畑とピクニック"), 0);
    add(basket, "p", t(`Mochi 照料花木和茶树，生长 ${h.growth}/3。雨天长得快，冬天休眠。`,
      `Mochi’s flowers and tea · ${h.growth}/3. Rain speeds growth. Winter pauses it.`,
      `Mochi の花とお茶 · ${h.growth}/3。雨で早く育ち、冬は休みます。`));
    add(basket, "p", t(`晴天一起喝茶吃水果。待两位休息好再出门。已野餐 ${h.picnics} 次。`,
      `One tea and one fruit. Both must be rested, with clear weather. Picnics · ${h.picnics}`,
      `晴れて二人が元気な時に、お茶と果物を一つずつ。これまで ${h.picnics} 回。`));
    const meeting = v.companion?.picnic;
    if (meeting) {
      const status = meeting.phase === "seated" ? t("两位都到了，正在享用茶点。", "Both are seated for tea.", "二人でお茶を楽しんでいます。") :
        meeting.phase === "going" ? t("正在前往茶席。", "Heading to tea.", "お茶席に向かっています。") :
        t("约好了。等晴天、茶果备齐、两位都有空再去。", "Planned for a clear day with tea, fruit and two free friends.", "晴れて、お茶と果物がそろい、二人が空くのを待ちます。");
      add(basket, "p", status);
      button(basket, t("取消约定", "Cancel picnic", "約束を取り消す"), () => cancelPicnic(travel));
    } else {
      button(basket, t("预约野餐", "Plan a picnic", "ピクニックの約束"), () => requestPicnic(travel));
    }

    const supplies = group(t("茶点共享", "Share supplies", "おやつの共有"), 1);
    for (const k of ["tea", "fruit"] as const) {
      add(supplies, "p", things[k] + " · " + t("我的", "Mine", "自分") + " " + h.player[k] +
        " · " + t("已共享", "Shared", "共有") + " " + h.shared[k] + " · Mochi " + h.stock[k]);
      button(supplies, t("共享 +1", "Share +1", "共有 +1"), () => share(h,k,h.shared[k]+1), h.shared[k] >= h.player[k]);
      if (h.shared[k]) button(supplies, t("撤销共享", "Withdraw", "共有を解除"), () => share(h,k,0));
    }
    el.replaceChildren(root);
  }

  const current = { state: v, lang, refresh: () => { if (key() !== drawn) draw(); } };
  mounts.set(el, current);
  draw();
}
