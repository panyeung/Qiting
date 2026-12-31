import { valid, type State } from "./life";
import { exportGarden } from "./garden-export";
import { writeWorld } from "./sync";

type Garden = {
  slot: number;
  db?: IDBDatabase;
  timeout: number;
  readSlot(key: number): Promise<unknown>;
  snapshot(): State;
  restore(data: State): Promise<void>;
  download(data: string, filename: string): void;
};

const changedMessage = "检查点已变化，请重新读取后再操作。";

// Protect the checkpoint that was shown to the user. Another tab may have
// changed it while the panel was open. Keep the comparison and the IDB write
// in the same transaction. localStorage only provides a best-effort check.
async function change(
  garden: Garden, key: number, shown: State | undefined, next: State | undefined,
) {
  const expected = JSON.stringify(shown);
  if (!garden.db) {
    const name = "qitingEstate3" + key;
    if (localStorage.getItem(name) !== (expected ?? null)) throw Error(changedMessage);
    if (next) localStorage.setItem(name, JSON.stringify(next));
    else localStorage.removeItem(name);
    return;
  }
  let changed = false;
  await writeWorld(garden.db, garden.timeout, (worlds) => {
    const get = worlds.get(key);
    get.onsuccess = () => {
      try {
        if (JSON.stringify(get.result) !== expected) return;
        if (next) worlds.put(next, key);
        else worlds.delete(key);
        changed = true;
      } catch {
        worlds.transaction.abort();
      }
    };
  });
  if (!changed) throw Error(changedMessage);
}

export function mountCheckpoint(host: HTMLElement, garden: Garden) {
  const key = 420 + garden.slot;
  let saved: State | undefined;
  host.innerHTML = `
    <div class="cpTitle"><b>手动检查点</b><time></time></div>
    <div class="cpNote" role="status"></div>
    <div class="cpButtons">
      <button data-checkpoint="restore" class="on">回到检查点</button>
      <button data-checkpoint="save">创建检查点</button>
      <button data-checkpoint="export">导出</button>
      <button data-checkpoint="delete">删除</button>
      <button data-checkpoint="retry">重新读取</button>
    </div>`;
  const note = host.querySelector<HTMLElement>(".cpNote")!;
  const time = host.querySelector("time")!;
  const buttons = host.querySelectorAll("button");
  const save = host.querySelector<HTMLButtonElement>('[data-checkpoint="save"]')!;

  function busy(value: boolean) {
    host.setAttribute("aria-busy", String(value));
    buttons.forEach((b) => (b.disabled = value));
  }

  function render(error?: string) {
    time.textContent = "";
    time.removeAttribute("datetime");
    if (saved && !error) {
      const date = new Date(saved.stamp);
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleString("zh-CN", {
        year: "numeric", month: "numeric", day: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false,
      });
    }
    const season = ["自动季节", "春", "夏", "秋", "冬"];
    const weather = ["晴", "雨", "雪"];
    note.textContent = error || (saved
      ? [season[saved.season], weather[saved.weather], saved.items.length + " 件家具"].join(" · ")
      : "保留此刻的庭院，后续编辑不会覆盖。");
    save.textContent = saved ? "更新" : "创建检查点";
    save.classList.toggle("on", !saved);
    buttons.forEach((b) => {
      const action = b.dataset.checkpoint;
      b.hidden = error ? action !== "retry" : action === "retry" || (!saved && b !== save);
    });
  }

  async function load() {
    busy(true);
    try {
      const data = await garden.readSlot(key);
      if (data === undefined) saved = undefined;
      else if (valid(data)) saved = data;
      else throw Error();
      render();
    } catch {
      render("无法读取检查点，原记录已保留。");
    } finally {
      busy(false);
    }
  }

  host.onclick = async (event) => {
    const action = (event.target as HTMLElement).closest("button")?.dataset.checkpoint;
    if (!action) return;
    // These controls must not trigger the main menu's automatic store().
    event.stopPropagation();
    if (!host.isConnected || host.getAttribute("aria-busy") === "true") return;
    if (action === "retry") return load();
    busy(true);
    try {
      if (action === "save") {
        if (saved && !confirm("用当前庭院更新检查点？上一次的检查点将被覆盖。")) return;
        const snapshot = structuredClone(garden.snapshot());
        if (!valid(snapshot)) throw Error("当前庭院数据无效，未保存检查点。");
        await change(garden, key, saved, snapshot);
        saved = snapshot;
        render();
        note.textContent = "已保存 · " + note.textContent;
      } else if (saved && action === "restore") {
        if (!confirm("回到此检查点？当前进度会存入修改前备份，可用它撤销这次恢复。")) return;
        // A panel can outlive a slot switch while the read is pending.
        const current = await garden.readSlot(key);
        if (!host.isConnected) return;
        if (!valid(current) || JSON.stringify(current) !== JSON.stringify(saved))
          throw Error(changedMessage);
        await garden.restore(current);
      } else if (saved && action === "export") {
        garden.download(exportGarden(saved), "Qiting-checkpoint-" + garden.slot + "-" + saved.stamp + ".json");
      } else if (saved && action === "delete") {
        if (!confirm("删除此检查点？当前庭院和修改前备份会保留。")) return;
        await change(garden, key, saved, undefined);
        saved = undefined;
        render();
      }
    } catch (error) {
      render(error instanceof Error && error.constructor === Error
        ? error.message
        : "操作失败，请检查本机存储后重试。");
    } finally {
      busy(false);
    }
  };
  render("正在读取检查点…");
  void load();
}
