import premiere from "../examples/Qiting-Palm-Light.json";
import {
  at,
  duration,
  original,
  seasons,
  scenes,
  shots,
  times,
  key,
  parseBoard,
  encodeBoard,
  start,
  maxShots,
  fps,
  Take,
} from "./sequence";
import { recorder } from "./recording";

type Host = {
  clip: ReturnType<typeof recorder>;
  exit: () => void;
  photo: () => void;
  film: (list: Take[]) => void;
  invalidate: () => void;
  download: (data: Blob, name: string) => void;
};
const pick = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
const pad = (n: number) => String(n).padStart(2, "0");
const labels = ["樱", "萤", "枫", "雪"];
export function storyboard(host: Host) {
  const box = pick("board"),
    strip = pick("sbStrip"),
    range = pick<HTMLInputElement>("sbRange"),
    panel = pick("sbPanel");
  const play = pick("sbPlay"),
    status = pick("sbStatus"),
    importFile = pick<HTMLInputElement>("sbFile");
  let list = original(),
    i = 0,
    time = 0,
    active = false,
    running = true,
    dirty = true,
    recording = false,
    clean = false,
    undo: Take[][] = [];
  let saved: { list: Take[]; time: number } | null = null;
  let timer = 0,
    started = 0,
    displayed = -1;
  try {
    list = parseBoard(localStorage.getItem(key) || "") || original();
  } catch {}
  function notify(msg: string) {
    clearTimeout(timer);
    status.textContent = msg;
    timer = window.setTimeout(() => (status.textContent = ""), 3400);
  }
  function invalidate() {
    dirty = true;
    host.invalidate();
  }
  function refresh() {
    const frames = Math.round(duration(list) * fps);
    range.max = String(frames - 1);
    range.value = String(Math.min(frames - 1, Math.floor(time * fps)));
    pick("sbTC").textContent =
      pad(Math.floor(time)) +
      "." +
      pad(Math.floor((time % 1) * 100)) +
      " / " +
      pad(duration(list)) +
      "s";
    const caption = running ? "Ⅱ 暂停" : "▶ 播放";
    if (play.textContent !== caption) play.textContent = caption;
    const now = at(list, time);
    i = now.i;
    if (displayed === i) return;
    displayed = i;
    Array.from(strip.children).forEach((b, k) =>
      b.setAttribute("aria-pressed", String(i === k)),
    );
    pick("sbTitle").textContent =
      seasons[now.shot.season] + "　" + scenes[now.shot.act];
  }
  function draw() {
    displayed = -1;
    strip.innerHTML = list
      .map(
        (s, j) =>
          '<button data-shot="' +
          j +
          '" class="swatch s' +
          s.season +
          '" aria-label="镜头 ' +
          (j + 1) +
          " " +
          seasons[s.season] +
          " " +
          scenes[s.act] +
          '">' +
          pad(j + 1) +
          " · " +
          labels[s.season] +
          " <span>" +
          scenes[s.act] +
          "</span></button>",
      )
      .join("");
    refresh();
    const item = list[i];
    for (const k of ["season", "act", "camera", "seconds"] as const)
      pick<HTMLSelectElement>("sb-" + k).value = String(item[k]);
    for (const [cmd, disable] of Object.entries({
      left: i === 0,
      right: i === list.length - 1,
      remove: list.length === 1,
      add: list.length >= maxShots,
      undo: !undo.length,
    })) {
      box.querySelector<HTMLButtonElement>(
        '[data-sb="' + cmd + '"]',
      )!.disabled = disable;
    }
    invalidate();
  }
  function seek(j: number) {
    running = false;
    time = start(list, j);
    draw();
  }
  function remember() {
    try {
      localStorage.setItem(key, encodeBoard(list));
    } catch {
      notify("分镜仅本次有效，请导出分镜文件");
    }
  }
  function save(next: Take[], j: number) {
    undo.push(list);
    if (undo.length > 24) undo.shift();
    list = next;
    remember();
    seek(j);
  }
  function focusClean(yes: boolean) {
    invalidate();
    clean = yes;
    box.classList.toggle("clean", yes);
    pick("sbClean").textContent = yes ? "显示控制" : "净屏";
  }
  function showEditor(yes: boolean) {
    invalidate();
    panel.hidden = !yes;
    pick("sbEdit").textContent = saved ? "退出试映" : yes ? "完成" : "编排";
    if (yes) {
      running = false;
      draw();
    }
  }
  function preview() {
    if (saved) return;
    saved = { list, time };
    list = premiere.shots.map((s) => ({ ...s }));
    time = 0;
    running = true;
    showEditor(false);
    draw();
    notify("《掌心流萤》 · 试映不会覆盖你的分镜");
  }
  function restoreList() {
    if (!saved) return;
    ({ list, time } = saved);
    saved = null;
    running = false;
    showEditor(false);
    draw();
  }
  for (const [k, items] of Object.entries({
    season: seasons,
    act: scenes,
    camera: shots,
    seconds: times,
  })) {
    const el = pick<HTMLSelectElement>("sb-" + k);
    items.forEach((x, j) =>
      el.add(
        new Option(
          String(x) + (k === "seconds" ? " 秒" : ""),
          String(k === "seconds" ? x : j),
        ),
      ),
    );
    el.onchange = () => {
      const next = list.slice();
      next[i] = { ...next[i], [k]: +el.value };
      save(next, i);
    };
  }
  range.oninput = () => {
    if (recording) return;
    running = false;
    time = +range.value / fps;
    draw();
  };
  importFile.onchange = async () => {
    const file = importFile.files?.[0];
    importFile.value = "";
    if (!file) return;
    try {
      const next = file.size <= 8192 && parseBoard(await file.text());
      if (!next) return notify("分镜文件不符合格式，已保留原片");
      if (active && !recording && !saved) {
        save(next, 0);
        notify("已导入，可撤销");
      }
    } catch {
      notify("未能读取文件");
    }
  };
  function endRecording(atEnd = false) {
    if (!recording) return;
    recording = false;
    running = false;
    // On slow hardware the playhead can reach the end before the recorder
    // emits its first chunk. Drain as for a manual stop. Exits still stop now.
    if (atEnd) host.clip.finishShortTake();
    else host.clip.stop();
    box.classList.remove("filming");
    focusClean(false);
    refresh();
  }
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b || recording) return;
    if (b.hasAttribute("data-shot")) return seek(+b.dataset.shot);
    const next = list.slice();
    switch (b.dataset.sb) {
      case "leave":
        close();
        host.exit();
        return;
      case "clean":
        return focusClean(!clean);
      case "play":
        showEditor(false);
        if (!running && time >= duration(list) - 1 / fps) time = 0;
        running = !running;
        refresh();
        invalidate();
        break;
      case "restart":
        showEditor(false);
        time = 0;
        running = true;
        invalidate();
        break;
      case "preview":
        preview();
        break;
      case "edit":
        if (saved) return restoreList();
        showEditor(panel.hidden);
        break;
      case "undo":
        if (undo.length) {
          list = undo.pop();
          remember();
          seek(Math.min(i, list.length - 1));
        }
        break;
      case "add":
        if (next.length < maxShots) {
          next.splice(i + 1, 0, { ...next[i] });
          save(next, i + 1);
        }
        break;
      case "remove":
        if (next.length > 1) {
          next.splice(i, 1);
          save(next, Math.min(i, next.length - 1));
        }
        break;
      case "left":
      case "right": {
        const j = i + (b.dataset.sb === "left" ? -1 : 1);
        if (next[j]) {
          [next[i], next[j]] = [next[j], next[i]];
          save(next, j);
        }
        break;
      }
      case "reset":
        save(original(), 0);
        break;
      case "export":
        host.download(
          new Blob([encodeBoard(list)], { type: "application/json" }),
          "Qiting-Seasons.json",
        );
        break;
      case "import":
        importFile.click();
        break;
      case "photo":
        running = false;
        showEditor(false);
        refresh();
        host.photo();
        break;
      case "film":
        running = false;
        refresh();
        invalidate();
        host.film(list);
        break;
      case "video":
        if (host.clip.active()) return;
        // A failed start reports its own error. Keep the current edit and pose.
        host.clip.start();
        if (!host.clip.active()) return;
        showEditor(false);
        time = 0;
        running = true;
        started = performance.now();
        recording = true;
        box.classList.add("filming");
        break;
    }
  };
  pick("sbVideo").hidden = !host.clip.available;
  function open() {
    active = true;
    box.hidden = false;
    time = 0;
    running = true;
    dirty = true;
    panel.hidden = true;
    pick("sbEdit").textContent = "编排";
    focusClean(false);
    draw();
  }
  function close() {
    endRecording();
    restoreList();
    active = false;
    box.hidden = true;
    showEditor(false);
  }
  function frame(dt: number) {
    if (recording && !host.clip.active()) endRecording();
    if (running && !dirty) {
      time = recording
        ? (performance.now() - started) / 1000
        : time + Math.min(0.22, dt);
      if (time >= duration(list)) {
        time = duration(list) - 1 / fps;
        running = false;
        endRecording(true);
      }
    }
    dirty = false;
    if (!recording) refresh();
    else i = at(list, time).i;
    return { list, time };
  }
  function reframe() {
    if (clean || recording || panel.hidden) return 0;
    return Math.min(
      0.47,
      Math.max(
        0,
        (innerHeight - pick("sbDock").getBoundingClientRect().top - 66) /
          innerHeight,
      ),
    );
  }
  return {
    open,
    close,
    frame,
    notify,
    reframe,
    active: () => active,
    paused: () => !running,
    read: () => ({
      active,
      playing: active && running,
      preview: !!saved,
      index: i,
      time,
      total: duration(list),
      count: list.length,
    }),
    current: () => ({ time, list }),
  };
}
