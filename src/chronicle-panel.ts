import { revisitStory, setRevisit } from "./revisit";
import type { State } from "./life";
import { giftStory } from "./household-panel";
import { type Chronicle, openCalendar, validChronicle } from "./chronicle";
import { photoAlbum } from "./photo-album";

type Occasion = Chronicle["events"][number];
type Note = Chronicle["memories"][number];
type Gift = NonNullable<Occasion["gifts"]>[number];

function item<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function button(label: string, run: () => void) {
  const b = item("button", label);
  b.type = "button";
  b.onclick = run;
  return b;
}
function dateLabel(md: number) {
  return Math.floor(md / 100) + "/" + (md % 100);
}

export function mountChronicle(
  el: HTMLElement, v: State, lang: "zh" | "en" | "ja", changed: () => void, slot: number | null = 1,
): void {
  if (!v.chronicle) openCalendar(v, new Date(), false);
  const c = v.chronicle!;
  const refreshCalendar = () => openCalendar(v,
    new Date(Math.floor(c.today / 10000), Math.floor(c.today / 100) % 100 - 1, c.today % 100, 12), false);
  // Existing pending celebrations may predate the gift fields. Past years
  // stay unchanged: only a currently pending occasion can be prepared.
  if (c.events.some(e => e.due !== null && !e.preparation)) refreshCalendar();
  const t = (zh: string, en: string, ja: string) => lang === "zh" ? zh : lang === "ja" ? ja : en;
  const album = slot === null ? null : photoAlbum(slot, t);
  const titles = {
    met: t("初次见面", "First meeting", "初めての出会い"),
    move: t("搬入庭院", "Move-in day", "引っ越し"),
    trip: t("初次同行", "First island walk", "初めての島散歩"),
    art: t("首次协同创作", "First collaboration", "初めての共同制作"),
    mochi: t("Mochi 的生日", "Mochi’s birthday", "Mochi の誕生日"),
    pochi: t("Pochi 的生日", "Pochi’s birthday", "Pochi の誕生日"),
    birthday: t("我的生日", "My birthday", "私の誕生日"),
    custom: t("自定义", "Other date", "その他"),
  };
  const kinds = ["birthday", "mochi", "pochi", "custom"] as const;
  const activities = t("读书 用餐 观影 游戏 泡汤 休息 创作 品茶 内汤",
    "Reading Meal Movie Gaming Springs Rest Art Tea Bath",
    "読書 食事 映画 ゲーム 温泉 休憩 創作 お茶 内湯").split(" ");
  const walks = t("松风归径 东坡花田 竹林听水 西岬望湖 南湾灯塔 海岛",
    "Gate Garden Waterfall Lake Lighthouse Island",
    "門 花畑 滝 湖 灯台 島").split(" ");
  function caption(m: Note) {
    if (m.who === 4) return t("同行", "Walk", "散歩") + " · " + walks[m.activity];
    if (m.who === 3) return t("花圃开花", "Garden in bloom", "花が咲いた");
    const who = ["Mochi", "Pochi", t("一起", "Together", "一緒に")][m.who];
    const action = m.who === 2 && !m.activity
      ? t("沙发小坐", "Sofa break", "ソファで休憩") : activities[m.activity];
    return who + " · " + action;
  }
  let page = 0, favorites = false, expanded = false;
  let opened: Gift | undefined;
  function card(e: Occasion, gift: Gift) {
    const names = {
      tea: t("☕ 茶杯贺卡", "☕ Teacup card", "☕ お茶のカード"),
      art: t("✎ 画室贺卡", "✎ Studio card", "✎ アトリエのカード"),
      island: t("△ 海岛贺卡", "△ Island card", "△ 島のカード"),
      stars: t("✦ 星空贺卡", "✦ Starry card", "✦ 星空のカード"),
      sun: t("☀ 晨光贺卡", "☀ Sunrise card", "☀ 朝日のカード"),
    };
    const author = e.kind === "mochi" ? "Pochi → Mochi" : e.kind === "pochi" ? "Mochi → Pochi" :
      "Mochi & Pochi → " + t("你", "You", "あなた");
    const memory = item("details");
    memory.open = gift === opened;
    memory.append(item("summary", gift.year + " · " + names[gift.motif]));
    const face = item("div");
    face.style.cssText = "padding:12px;background:#f6edd9;border-radius:12px;color:#60462c";
    face.append(item("b",author),
      item("p", gift.year % 2 ? t("愿今天有好心情！", "Have a lovely day!", "素敵な一日を！") :
        t("又是特别的一天！", "A day to celebrate!", "今日は特別な日！")),
      item("span",t("选图、绘制、系上丝带。一起拆开于 ", "Designed, drawn and tied with ribbon. Opened together on ",
        "絵を描き、リボンを結び、一緒に開いた日 ") +
        Math.floor(gift.received / 10000) + "/" + dateLabel(gift.received % 10000)));
    memory.append(face, button(t("删除这次回忆", "Delete this memory", "この思い出を削除"), () => {
      if (!e.gifts?.includes(gift) || !confirm(t("删除这次回忆并保留纪念日？",
        "Delete this memory but keep the date?", "記念日を残してこの思い出を削除しますか？"))) return;
      e.celebrations = e.celebrations.filter(y => y !== gift.year);
      e.gifts = e.gifts.filter(g => g !== gift);
      if (!e.gifts.length) delete e.gifts;
      // Keep the high-water year so deletion never triggers a second gift.
      save();
    }));
    return memory;
  }
  const later = new Set<Occasion>();
  const save = (message = "") => {
    draw(message);
    changed();
  };
  function editor(box: HTMLElement, old?: Occasion) {
    const kind = item("select"), title = item("input");
    kind.setAttribute("aria-label", t("纪念日类型", "Occasion", "種類"));
    for (const id of kinds) {
      const option = item("option", titles[id]);
      option.value = id;
      kind.append(option);
    }
    kind.value = old?.kind || "birthday";
    kind.disabled = !!old;
    title.placeholder = t("自定义名称", "Custom name", "名前");
    title.setAttribute("aria-label", title.placeholder);
    title.maxLength = 36;
    title.value = old?.name || "";
    title.autocomplete = "off";
    kind.onchange = () => { title.hidden = kind.value !== "custom"; };
    title.hidden = kind.value !== "custom";
    function field(hint: string, max: number, value?: number) {
      const input = item("input");
      input.type = "number";
      input.min = "1";
      input.max = String(max);
      input.placeholder = hint;
      input.setAttribute("aria-label", hint);
      input.style.width = "5em";
      if (value) input.value = String(value);
      return input;
    }
    const month = field(t("月", "Month", "月"), 12, old && Math.floor(old.md / 100));
    const day = field(t("日", "Day", "日"), 31, old && old.md % 100);
    const error = item("p");
    error.setAttribute("role", "status");
    const submit = () => {
      const m = Number(month.value), d = Number(day.value), md = 100 * m + d;
      const k = kind.value as Occasion["kind"];
      const name = k === "custom" ? title.value.trim() : "";
      const year = Math.floor(c.today / 10000);
      const next: Occasion = {
        kind: k, name, md,
        firstYear: old?.md === md ? old.firstYear : year + Number(md < c.today % 10000),
        last: old?.last ?? 0, celebrations: old?.celebrations ?? [], due: null,
      };
      if (old?.gifts) next.gifts = old.gifts;
      if (old?.md === md && old.preparation) next.preparation = old.preparation;
      const events = old ? c.events.map(e => e === old ? next : e) : [...c.events, next];
      if (!Number.isInteger(m) || !Number.isInteger(d) || d < 1 || d > 31 || m < 1 || m > 12 ||
          !kinds.some(id => k === id) || !validChronicle({...c, events})) {
        error.textContent = t("请检查月日和名称。生日不可重复，自定义最多 16 项。",
          "Check the date and name. One birthday each and up to 16 other dates.",
          "日付と名前をご確認ください。誕生日は各1件、その他は16件まで。");
        return;
      }
      c.events = events;
      refreshCalendar();
      expanded = true;
      save();
    };
    box.replaceChildren(kind, title, item("br"), month, day, item("br"),
      button(t("保存", "Save", "保存"), submit),
      button(t("取消", "Cancel", "取消"), () => draw()), error);
  }

  function draw(message = "") {
    el.replaceChildren();
    el.style.overflowWrap = "anywhere";
    if (message) {
      const status = item("p", message);
      status.setAttribute("role", "status");
      el.append(status);
    }
    const list = item("details");
    list.open = expanded;
    list.ontoggle = () => { expanded = list.open; };
    list.append(item("summary", t("纪念日", "Calendar", "記念日") + " · " + c.events.length));
    const box = item("div");
    const upcoming = c.events.find(e => e.preparation && e.due === null);
    if (upcoming) el.append(item("p", upcoming.preparation.wrapped ?
      t("书边多了一封系着丝带的信。", "A ribbon-tied envelope rests by the books.", "本のそばにリボンを結んだ封筒があります。") :
      t("桌上多了彩纸和铅笔，有人在悄悄画画。", "Colored paper and pencils. Someone is sketching a surprise.",
        "机に色紙と鉛筆。誰かがこっそり絵を描いています。")));
    for (const e of c.events) {
      const name = e.name || titles[e.kind];
      const when = e.md ? dateLabel(e.md) : t("日期不详", "Undated", "日付不明");
      const year = e.due;
      if (year !== null && !later.has(e)) {
        const observed = e.md === 229 && new Date(Date.UTC(year, 2, 0)).getUTCDate() === 28
          ? 228 : e.md;
        const today = year * 10000 + observed === c.today;
        const resolve = (celebrate: boolean) => {
          const prep = e.preparation;
          if (!c.events.includes(e) || e.due !== year || prep?.year !== year || !prep.wrapped) return;
          e.last = year;
          e.due = null;
          delete e.preparation;
          if (!celebrate) return save();
          e.celebrations.push(year);
          if (e.celebrations.length > 100) e.celebrations.shift();
          opened = { year, motif: prep.motif, received: c.today };
          e.gifts = [...(e.gifts ?? []), opened].filter(g => g.year >= e.celebrations[0]);
          expanded = true;
          save(name + " · " + t("一起拆开了礼物。", "We opened the gift together.", "一緒に贈り物を開けました。"));
        };
        const action = today ? t("庆祝", "Celebrate", "お祝い") : t("补庆", "Celebrate late", "後祝い");
        el.append(item("h3", year + "/" + dateLabel(observed) + " · " + name),
          item("p", t("彩带挂好了，桌上的信封还没拆。", "Ribbons are up. A sealed envelope awaits.",
            "飾りつけが終わり、机に封筒が置かれています。")),
          button(action, () => resolve(true)),
          button(t("稍后", "Later", "後で"), () => { later.add(e); draw(); }),
          button(t("跳过", "Skip", "見送る"), () => resolve(false)));
      }
      const editable = kinds.some(id => id === e.kind);
      const origin = !editable && e.firstYear ? (e.firstYear - 1) + "/" : "";
      const row = item("div", origin + when + " · " + name);
      row.style.margin = "10px 0";
      if (e.celebrations.length)
        row.append(item("br"),item("span", t("已庆祝", "Celebrated", "お祝い済み") +
          " " + e.celebrations.join(", ")));
      for (const gift of e.gifts?.slice().reverse() ?? []) row.append(card(e, gift));
      if (editable) {
        row.append(item("br"),button(t("修改", "Edit", "編集"), () => editor(box,e)),
          button(t("删除日期", "Delete date", "日付を削除"), () => {
            if (!confirm(t("删除日期和庆祝历史？", "Remove this date and its history?", "日付とお祝い履歴を削除しますか？"))) return;
            c.events = c.events.filter(x => x !== e);
            save();
          }));
      }
      list.append(row);
    }
    if (album) el.append(album);
    el.append(list,button(t("添加纪念日", "Add a date", "記念日を追加"), () => editor(box)), box);
    el.append(item("p",t("只填月日。私人日期保存在当前庭院。", "Month and day only. Private dates stay in this garden.", "月日のみ入力。この庭だけに保存します。")));

    if (v.household?.plan === "given") {
      const story = item("details");
      story.append(item("summary", t("两人的礼物回忆", "Their gift story", "ふたりの贈り物の記録")),
        item("p",giftStory(v,lang)));
      el.append(story);
    }
    const entries = favorites ? c.memories.filter(m => m.favorite) : c.memories;
    const size = 5;
    page = Math.min(page, Math.max(0,Math.ceil(entries.length / size)-1));
    el.append(item("h3", t("回忆", "Memories", "思い出") + " · " + c.memories.length + "/" + c.capacity),
      button(favorites ? t("全部", "All", "すべて") : t("只看收藏", "Favorites", "お気に入り"),
        () => { favorites = !favorites; page = 0; draw(); }));
    const revisit = item("section");
    const toggle = button(t("重温旧约", "Revisit favorites", "思い出を再び") +
      (v.mind.revisit ? t(" · 开", " · On", " · オン") : t(" · 关", " · Off", " · オフ")), () => {
        setRevisit(v,!v.mind.revisit);
        save();
        el.querySelector<HTMLButtonElement>("#revisitToggle")?.focus({preventScroll:true});
      });
    toggle.id = "revisitToggle";
    toggle.setAttribute("aria-pressed",String(!!v.mind.revisit));
    revisit.append(toggle,item("p",revisitStory(v,lang)),item("p",t(
      "开启后，收藏过的双人休闲活动会影响以后相约。同一活动至少间隔十个模拟分钟才会获得优先考虑。",
      "Starred shared hobbies can inspire invitations. A hobby gets a boost only after ten simulated minutes apart.",
      "一緒に楽しんだお気に入りの遊びを、庭の時間で10分以上たったら次のお誘いの参考にします。")));
    el.append(revisit);
    if (c.memories.length === c.capacity) el.append(item("p",t(
      "归档已满。只会替换最早的未收藏记录。全部收藏时暂停归档。",
      "Full. Only the oldest unstarred note is replaced. Saving pauses if all have stars.",
      "満杯です。お気に入り以外の古い順に入れ替え、全件保護時は保存を休止します。")));
    if (!entries.length) el.append(item("p", t("暂无记录", "No entries yet", "まだ記録がありません")));
    for (const m of entries.slice(page * size,(page + 1) * size)) {
      const when = m.date ? Math.floor(m.date/10000) + "/" + dateLabel(m.date%10000) :
        m.away ? t("离线推演", "Offline", "オフライン") : t("日期不详", "Undated", "日付不明");
      const row = item("p",when + " · " + caption(m));
      const star = button(m.favorite ? t("★ 取消收藏", "★ Unstar", "★ 解除") :
        t("☆ 收藏", "☆ Star", "☆ お気に入り"), () => { m.favorite = !m.favorite; save(); });
      row.append(item("br"),star);
      if (!m.favorite) row.append(button(t("删除归档", "Delete", "削除"), () => {
        if (m.favorite || !confirm(t("删除这条归档？", "Delete this archived memory?", "この思い出を削除しますか？"))) return;
        c.memories = c.memories.filter(x => x !== m);
        save();
      }));
      el.append(row);
    }
    if (page) el.append(button(t("上一页", "Previous", "前へ"), () => { page--; draw(); }));
    if ((page + 1) * size < entries.length)
      el.append(button(t("下一页", "Next", "次へ"), () => { page++; draw(); }));
  }
  draw();
}
