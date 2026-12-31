import { withoutPrivateDates, mergeLocalDates } from "./chronicle";
import { migrate, valid, type State } from "./life";

const limit = 1_000_000;
const revision = /^"[0-9a-f-]{36}"$/;
// Metadata lives only for the open tab. Never store a token or a save here.
const versions = new Map<string, string>();

// All replacements, including file imports, must protect the existing world.
// An IndexedDB request can succeed and still be rolled back at commit time.
export async function commitReplacement(
  db: IDBDatabase | undefined, slot: number, before: State, after: State,
  timeout: number,
) {
  if (![1, 2, 3].includes(slot) || !valid(before) || !valid(after))
    throw Error("无法确认庭院与存档内容。");
  const key = 400 + slot;
  if (!db) {
    const backupKey = "qitingEstate3" + (key + 10);
    const previous = localStorage.getItem(backupKey);
    const backup = JSON.stringify(before), replacement = JSON.stringify(after);
    // localStorage has no multi-key transaction. Never touch the main slot
    // if the backup failed. If the main write fails, restore the earlier backup.
    localStorage.setItem(backupKey, backup);
    try {
      localStorage.setItem("qitingEstate3" + key, replacement);
    } catch (error) {
      if (localStorage.getItem(backupKey) === backup) {
        if (previous === null) localStorage.removeItem(backupKey);
        else localStorage.setItem(backupKey, previous);
      }
      throw error;
    }
    return;
  }
  await writeWorld(db, timeout, (worlds) => {
    worlds.put(before, key + 10);
    worlds.put(after, key);
  });
}

// Resolve only after commit. A successful individual put() can still roll back.
export function writeWorld(
  db: IDBDatabase, timeout: number, write: (worlds: IDBObjectStore) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("world", "readwrite");
    const abort = () => {
      // If already committed, let the queued completion event decide.
      try { tx.abort(); } catch { return; }
      reject(Error("本机存储超时。"));
    };
    // A long WebGL frame can delay both the timer and the preceding
    // transaction's completion. When the timer itself missed its deadline,
    // let queued commits run once before aborting. Never renew this grace.
    const deadline = performance.now() + timeout;
    let timer = setTimeout(() => {
      if (performance.now() - deadline > 50)
        timer = setTimeout(abort, Math.min(timeout, 1000));
      else abort();
    }, timeout);
    tx.oncomplete = () => { clearTimeout(timer); resolve(); };
    tx.onabort = () => { clearTimeout(timer); reject(tx.error ?? Error("写入中断。")); };
    try {
      write(tx.objectStore("world"));
    } catch (error) {
      clearTimeout(timer);
      tx.abort();
      reject(error);
    }
  });
}

export function syncUrl(endpoint: string, slot: number) {
  if (![1,2,3].includes(slot)) throw Error("请选择庭院。");
  let url: URL;
  try { url = new URL(endpoint); } catch { throw Error("请输入完整的个人 HTTPS 服务地址。"); }
  if (url.protocol !== "https:" || url.username || url.password ||
      url.search || url.hash || url.href.includes("?") || url.href.includes("#"))
    throw Error("只支持 HTTPS 地址，请勿在网址里放密钥、参数或片段。");
  return url.href.replace(/\/+$/, "") + "/" + slot;
}

async function readWorld(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("云端没有返回存档。");
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let size = 0, text = "";
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw Error("云端存档超过 1 MB，已停止读取。");
    }
    text += decoder.decode(value, {stream:true});
  }
  const data = migrate(JSON.parse(text + decoder.decode()));
  if (!valid(data)) throw Error("云端存档格式不兼容，本机未修改。");
  return data;
}

// A new device cannot replace an existing slot until it has reviewed and
// restored a verified copy. The server checks the exact revision atomically.
export async function syncOnce(
  endpoint: string, slot: number, token: string, upload: boolean,
  snapshot: () => State, replace: (data: State) => Promise<void>,
  ask: (message: string) => boolean,
) {
  const url = syncUrl(endpoint.trim(),slot);
  if (!/^[\x21-\x7e]{32,256}$/.test(token)) throw Error("请输入服务端设置的访问令牌。");
  const action = upload ? "上传当前庭院的存档（不含宠物资料、生日和自定义纪念日）" : "读取对应的云端存档";
  if (!ask(action + "？请确认这是你信任的个人服务。\n" + url)) return "已取消。";
  const headers: Record<string,string> = {Authorization: "Bearer " + token};
  let body: string;
  if (upload) {
    const current = snapshot();
    if (!valid(current)) throw Error("当前存档无效，无法上传。");
    const publicCopy = withoutPrivateDates(current);
    delete publicCopy.pets;
    body = JSON.stringify(publicCopy);
    if (new TextEncoder().encode(body).length > limit) throw Error("存档超过 1 MB。");
    headers["Content-Type"] = "application/json";
    const etag = versions.get(url);
    if (etag) headers["If-Match"] = etag;
    else headers["If-None-Match"] = "*";
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const response = await fetch(url, {
      method: upload ? "PUT" : "GET", headers, body, signal:ctrl.signal,
      credentials:"omit", cache:"no-store", redirect:"error", referrerPolicy:"no-referrer",
    });
    if (response.status === 412) throw Error("云端已有更新。请先导出本机 JSON，再拉取核对。");
    if (response.status === 404) throw Error("此庭院还没有备份，请检查服务地址和槽位。");
    if ([401,403].includes(response.status)) throw Error("访问被拒绝，请检查令牌与页面来源。");
    const etag = response.headers.get("etag");
    if (response.status !== (upload ? 204 : 200) || !revision.test(etag || ""))
      throw Error("服务未确认有效版本，请核对个人备份服务。");
    if (!upload) {
      const data = await readWorld(response);
      const stamp = new Date(data.stamp).toLocaleString();
      if (!ask("云端庭院 " + slot + " · " + stamp + "\n先备份本机进度，再用这份云端记录替换当前庭院？"))
        return "已取消，本机未修改。";
      const local = snapshot(); // Recheck the selected slot after the request.
      const next = mergeLocalDates(data, local);
      // Pet names and identity are local to this garden.
      next.pets = structuredClone(local.pets);
      await replace(next);
    }
    versions.set(url, etag);
    return upload ? "已上传庭院 " + slot + "。" : "已拉取，原庭院可从修改前备份恢复。";
  } finally {
    clearTimeout(timer);
  }
}

export function mountSync(host: HTMLElement, slot: number, snapshot: () => State, replace: (data: State) => Promise<void>) {
  host.innerHTML = `<details style="margin:12px 0"><summary style="cursor:pointer">个人云备份 · 庭院 ${slot}</summary>
    <p>仅在点按并确认后连接你的服务。令牌每次使用后清空。本地单页请使用 JSON 导出。</p>
    <label>服务地址<input type="url" autocomplete="off" spellcheck="false" style="width:98%" placeholder="https://…/qiting"></label>
    <label>访问令牌<input type="password" autocomplete="off" maxlength="256" style="width:98%"></label>
    <button type="button">上传备份</button><button type="button">拉取备份</button>
    <p role="status" style="overflow-wrap:anywhere"></p></details>`;
  const [endpoint, secret] = Array.from(host.querySelectorAll("input"));
  const buttons = host.querySelectorAll("button");
  const status = host.querySelector("p[role=status]");
  host.querySelector("details").ontoggle = () => {
    if (!host.querySelector("details").open) secret.value = "";
  };
  buttons.forEach((button, i) => {
    button.onclick = async (event) => {
      event.stopPropagation();
      const token = secret.value;
      secret.value = "";
      buttons.forEach(b => b.disabled = true);
      status.textContent = "正在连接…";
      try {
        status.textContent = await syncOnce(endpoint.value, slot, token, i === 0,
          snapshot, data => {
            if (!host.isConnected) throw Error("面板已关闭，未更改庭院。");
            return replace(data);
          },
          message => host.isConnected && window.confirm(message));
      } catch (error) {
        status.textContent = error instanceof Error && error.constructor === Error ?
          error.message : "未确认结果。请检查网络、来源和服务配置，重试前请核对云端备份。";
      } finally {
        buttons.forEach(b => b.disabled = false);
      }
    };
  });
}
