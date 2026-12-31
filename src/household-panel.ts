import type { State } from "./life";
import type { Travel } from "./travel";
import { requestPicnic, cancelPicnic } from "./companionship";
import { local, type Language } from "./language";
import {
  canMeet, canPicnic, changePlan, collect, donate, exhibit, household, lockTrace,
  declineHelp, resources, setSite, share, sites, tidyHousehold, traces, unwrap,
} from "./household";

// This is the only gift narrative. The recipient, object and ingredients
// used to make it are disclosed only once the user has opened the parcel.
export function giftStory(v: State, lang: Language) {
  const h = household(v), t = local(lang), g = h.gift;
  if (h.plan === "cancelled")
    return t("计划已放下，没用过的材料还在。", "Plan cancelled. Unused supplies are kept.", "計画は中止。未使用の材料は残ります。");
  if (h.plan === "paused")
    return t("Pochi 的小计划暂停了。", "Pochi’s plan is on hold.", "Pochi の計画はお休み中。");
  if (!g) {
    const n = Math.max(0, 2 - h.stock.wood - h.shared.wood);
    if (n && h.declined) return t(`Pochi 自己去找木料，还差 ${n} 块。`, `Pochi is collecting wood. ${n} to go.`, `Pochi は自分で木材を探しに。あと ${n} 個。`);
    return n ? t(`Pochi 正在准备惊喜，还差 ${n} 块木料。你可以帮忙，也可以等它自己收集。`,
      `Pochi needs ${n} more ${n === 1 ? "piece" : "pieces"} of wood for a surprise. Help out or leave it to Pochi.`,
      `Pochi がこっそり準備中。木材があと ${n} 個必要です。見守るだけでも大丈夫。`) :
      t("材料齐了，等 Pochi 有空就能动手。", "Supplies ready. Pochi will work when rested.", "材料がそろいました。Pochi が元気になるのを待ちます。");
  }
  if (g.openedAt === null)
    return canMeet(v) ? t("工作室里有一份包好的礼物。", "A wrapped gift waits in the studio.", "アトリエに包みが届きました。") :
      t("礼物已包好，等两位都准备好了再拆。", "Gift wrapped. Wait until both are ready.", "贈り物は準備済み。二人がそろうまで待とう。");
  const wood = 2 - g.usedGift - g.usedShared;
  const parts = [];
  if (wood) parts.push(t(`Pochi 自己捡了 ${wood} 块木料。`, `Pochi found ${wood} ${wood === 1 ? "piece" : "pieces"} of wood. `, `Pochi が木材を ${wood} 個集めました。`));
  if (g.usedGift) parts.push(t(`你送的木料用了 ${g.usedGift} 块。`, `Your wood gift supplied ${g.usedGift}. `, `あなたからの木材を ${g.usedGift} 個使いました。`));
  if (g.usedShared) parts.push(t(`你分享的木料用了 ${g.usedShared} 块。`, `Shared wood supplied ${g.usedShared}. `, `共有した木材を ${g.usedShared} 個使いました。`));
  if (g.away) parts.push(t("你离开时，礼物就做好了。", "It was made while you were away. ", "留守中に完成しました。"));
  parts.push(t("Pochi 把亲手做的礼物送给了 Mochi。拆开一看，是一只木相框。", "Mochi unwrapped a wooden photo frame made by Pochi.", "Mochi が包みを開くと、Pochi 手作りの写真立てが入っていました。"));
  return parts.join("");
}

const mounts = new WeakMap<HTMLElement, { state: State; travel: Travel; lang: Language; refresh: () => void }>();

export function mountHousehold(el: HTMLElement, v: State, lang: Language, changed: () => void, travel: Travel) {
  const previous = mounts.get(el);
  if (previous?.state === v && previous.travel === travel && previous.lang === lang && el.childElementCount) {
    previous.refresh();
    return;
  }
  const h = household(v), t = local(lang);
  const things = {
    wood: t("木料", "Wood", "木材"), flower: t("花", "Flowers", "花"),
    fruit: t("水果", "Fruit", "果物"), tea: t("茶", "Tea", "お茶"),
  };
  const places = {
    frame: t("工作室画墙", "Studio wall", "アトリエの壁"),
    vase: t("茶室花瓶", "Tea room vase", "茶室の花瓶"),
    fridge: t("冰箱便签", "Fridge notes", "冷蔵庫のメモ"),
    seasonal: t("门边挂饰", "Door ornaments", "玄関飾り"),
  };
  const titles = {
    frame: [t("湖光", "Lake", "湖"), t("花田", "Meadow", "花畑"), t("月夜", "Moonlight", "月夜")],
    vase: [t("野菊", "Asters", "野菊"), t("铃兰", "Lily of the valley", "スズラン"), t("茶花", "Camellia", "椿")],
    fridge: [t("一起喝茶吧", "Tea for two?", "お茶にしよう"), t("去散步吗", "Walk with me?", "散歩しよう"), t("早点休息", "Rest well", "おやすみ")],
    seasonal: [t("春樱", "Blossoms", "桜"), t("夏风", "Breeze", "夏風"), t("秋叶", "Leaves", "紅葉"), t("冬雪", "Snow", "雪")],
  };
  const traceNames = {
    cup: t("茶杯", "Cup", "湯飲み"), book: t("画册", "Sketchbook", "画帳"), toy: t("玩具", "Toy", "おもちゃ"),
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
    const lock = t("锁定", "Pin", "固定"), unlock = t("解锁", "Unpin", "固定解除");
    add(root, "h3", t("家里的小计划", "Plans at home", "おうちの計画"));
    add(root, "p", giftStory(v, lang));
    if (h.plan === "wrapped") {
      button(root, t("一起拆礼物", "Open together", "一緒に開く"), () => unwrap(v), !canMeet(v));
    } else if (!h.gift) {
      if (h.plan === "gathering") {
        if (h.stock.wood + h.shared.wood < 2 && h.player.wood && !h.declined) {
          button(root, t("给 Pochi 一块木料", "Give Pochi wood", "Pochi に木材を渡す"), () => donate(h, "wood"));
          button(root, t("这次先旁观", "Let Pochi try", "見守る"), () => declineHelp(h));
        }
        button(root, t("暂停", "Pause", "一時停止"), () => changePlan(h, "paused"));
      } else {
        button(root, h.plan === "paused" ? t("继续", "Resume", "再開") : t("重新开始", "Restart", "やり直す"),
          () => changePlan(h, "gathering"));
      }
      if (h.plan !== "cancelled")
        button(root, t("放弃计划", "Cancel plan", "中止"), () => changePlan(h, "cancelled"));
    }
    if (!v.speed || v.routine.mode === 2)
      add(root, "p", t("暂停或只听安排时，居民不会自行推进。", "Automatic progress stops when paused or on manual only.", "一時停止中と指示待ちの間は自動で進みません。"));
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

    const supplies = group(t("赠送与共享", "Gifts and sharing", "贈り物と共有"), 1);
    add(supplies, "p", t("赠送会立即转交。共享只开放指定数量，用前可以撤销。海岛采回的花先放入你的库存。",
      "Gifts transfer now. Shared amounts can be withdrawn until used. Picked island flowers go into your stock.",
      "贈り物はすぐに渡します。共有分は使われるまで取り消せます。島の花はまず自分の持ち物へ。"));
    for (const k of resources) {
      const name = k === "wood" ? "Pochi" : "Mochi";
      add(supplies, "p", `${things[k]} · ${t("我的", "Mine", "自分")} ${h.player[k]} · ${t("已共享", "Shared", "共有")} ${h.shared[k]} · ${name} ${h.stock[k]}`);
      if (k === "fruit") add(supplies, "div", t(`Pochi 收到的水果 · ${h.snack}`, `Pochi’s fruit · ${h.snack}`, `Pochi がもらった果物 · ${h.snack}`));
      if (k !== "wood" || !h.gift) {
        button(supplies, t("送 1 份", "Give 1", "1 個渡す"), () => donate(h, k), !h.player[k] || h.stock[k] >= 99);
        button(supplies, t("共享 +1", "Share +1", "共有 +1"), () => share(h, k, h.shared[k] + 1), h.shared[k] >= h.player[k]);
      }
      if (h.shared[k]) button(supplies, t("撤销共享", "Withdraw", "共有を解除"), () => share(h, k, 0));
    }
    const room = group(t("展示与收藏", "Displays and keepsakes", "飾りとお気に入り"), 2);
    add(room, "p", t("允许后，居民会在这里轮换作品。锁定保留原位，收藏可随时找回。", "Allow changes per spot. Pin to keep in place or save for later.", "場所ごとに許可。固定するとそのまま、保存すると後で再展示できます。"));
    for (const k of sites) {
      const d = h.decor[k], title = (n: number) => titles[k][n - 1];
      add(room, "h3", places[k] + (d.allowed && d.item ? " · " + title(d.item) : ""));
      button(room, d.allowed ? t("停止展示", "Hide", "展示を停止") : t("允许展示", "Allow", "展示を許可"),
        () => setSite(h, k, "allow"), d.locked);
      if (d.allowed && d.item) {
        button(room, d.locked ? unlock : lock, () => setSite(h, k, "lock"));
        button(room, d.saved.includes(d.item) ? t("已收藏", "Saved", "保存済み") : t("收藏", "Save", "保存"),
          () => collect(h, k), d.saved.includes(d.item));
      }
      if (d.saved.length) {
        add(room, "div", t("收藏", "Saved", "お気に入り"));
        for (const n of d.saved) button(room, title(n), () => exhibit(h, k, n), !d.allowed || d.locked || d.item === n);
      }
    }
    const clutter = group(t("整理房间", "Tidy room", "片づけ"), 3);
    add(clutter, "p", t("只收起未锁定的临时物品。", "Only unpinned daily items are put away.", "固定していない日用品だけをしまいます。"));
    for (const k of traces) if (h.traces[k])
      button(clutter, (h.traces[k] === 2 ? unlock : lock) + " · " + traceNames[k], () => lockTrace(h, k));
    button(clutter, t("一键整理", "Tidy", "片づける"), () => tidyHousehold(v), !traces.some(k => h.traces[k] === 1));
    el.replaceChildren(root);
  }

  const current = { state: v, travel, lang, refresh: () => { if (key() !== drawn) draw(); } };
  mounts.set(el, current);
  draw();
}
