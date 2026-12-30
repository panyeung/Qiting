import type { State } from "./life";
import { type Chronicle, openCalendar, validChronicle } from "./chronicle";
import { photoAlbum } from "./photo-album";

type Occasion = Chronicle["events"][number];
type Note = Chronicle["memories"][number];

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
    for (const e of c.events) {
      const name = e.name || titles[e.kind];
      const when = e.md ? dateLabel(e.md) : t("日期不详", "Undated", "日付不明");
      const editable = kinds.some(id => id === e.kind);
      const origin = !editable && e.firstYear ? (e.firstYear - 1) + "/" : "";
      const row = item("div", origin + when + " · " + name);
      row.style.margin = "10px 0";
      if (e.celebrations.length)
        row.append(item("br"),item("span", t("已庆祝", "Celebrated", "お祝い済み") +
          " " + e.celebrations.join(", ")));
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

    const entries = favorites ? c.memories.filter(m => m.favorite) : c.memories;
    const size = 5;
    page = Math.min(page, Math.max(0,Math.ceil(entries.length / size)-1));
    el.append(item("h3", t("回忆", "Memories", "思い出") + " · " + c.memories.length + "/" + c.capacity),
      button(favorites ? t("全部", "All", "すべて") : t("只看收藏", "Favorites", "お気に入り"),
        () => { favorites = !favorites; page = 0; draw(); }));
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
