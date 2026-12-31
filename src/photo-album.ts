// Local convenience copies, separate from world slots, history and cloud saves.
// Only the opt-in marker is stored in localStorage. Images stay in IndexedDB.
const edge = 384, limit = 12, bytes = 2 * 1024 * 1024;
const maxImage = 640 * 1024;
type Photo = { id: number; slot: number; taken: number; favorite: boolean; png: Blob };

function key(slot: number) {
  if (![1, 2, 3].includes(slot)) throw Error("album-slot");
  return "qiting.photos." + slot;
}
function preference(marker: string) {
  const value = localStorage.getItem(marker);
  return /^enabled:\d{1,16}$/.test(value || "") ? value : null;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("QitingPhotoAlbum", 1);
    let stopped = false;
    const fail = () => {
      stopped = true;
      clearTimeout(timer);
      reject(Error("album-open"));
    };
    const timer = setTimeout(fail, 3000);
    req.onblocked = req.onerror = fail;
    req.onupgradeneeded = () => {
      if (stopped) return req.transaction!.abort();
      req.result.createObjectStore("photos", { keyPath:"id", autoIncrement:true })
        .createIndex("slot", "slot");
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      if (stopped) req.result.close();
      else resolve(req.result);
    };
  });
}

function valid(row: Photo, slot: number) {
  return row && row.slot === slot && Number.isSafeInteger(row.id) && row.id > 0 &&
    typeof row.favorite === "boolean" && Number.isSafeInteger(row.taken) &&
    row.taken > 0 && row.taken <= 8640000000000000 && row.png instanceof Blob &&
    row.png.type === "image/png" && row.png.size > 32 && row.png.size <= maxImage;
}

// One readwrite transaction serializes capacity checks and writes across tabs.
async function access(slot: number, edit?: (store: IDBObjectStore, rows: Photo[]) => void) {
  key(slot);
  const db = await open();
  try {
    return await new Promise<Photo[]>((resolve, reject) => {
      const tx = db.transaction("photos", edit ? "readwrite" : "readonly");
      const store = tx.objectStore("photos");
      const read = store.index("slot").getAll(slot, limit + 1);
      let problem: unknown;
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* already committing */ }
      }, 8000);
      tx.onabort = () => {
        clearTimeout(timer);
        reject(problem || tx.error || Error("album-aborted"));
      };
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve(read.result);
      };
      read.onsuccess = () => {
        try {
          const rows: Photo[] = read.result;
          if (rows.length > limit || !rows.every(p => valid(p, slot)) ||
              rows.reduce((n,p) => n + p.png.size, 0) > bytes) throw Error("album-invalid");
          edit?.(store, rows);
        } catch (e) {
          problem = e;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}

// Inspect the PNG header before asking the browser to allocate decoded pixels.
async function dimensions(png: Blob, thumbnail: boolean) {
  if (!(png instanceof Blob) || png.type !== "image/png" || png.size <= 32 ||
      png.size > (thumbnail ? maxImage : 48 * 1024 * 1024)) throw Error("album-png");
  const header = new DataView(await png.slice(0, 24).arrayBuffer());
  const width = header.getUint32(16), height = header.getUint32(20);
  if (header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452 ||
      !width || !height || width * height > 16777216 ||
      Math.max(width, height) > (thumbnail ? edge : 8192)) throw Error("album-png");
  return {width, height};
}

async function thumbnail(blob: Blob) {
  const {width, height} = await dimensions(blob, false);
  const scale = Math.min(1, edge / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("album-canvas");
  const image = await createImageBitmap(blob, {
    resizeWidth: canvas.width, resizeHeight: canvas.height, resizeQuality: "high",
  });
  try { ctx.drawImage(image, 0, 0, canvas.width, canvas.height); }
  finally { image.close(); }
  const png = await new Promise<Blob>(resolve => canvas.toBlob(resolve, "image/png"));
  canvas.width = canvas.height = 1;
  await dimensions(png, true);
  return png;
}

export async function savePhoto(slot: number, blob: Blob): Promise<boolean> {
  const marker = key(slot);
  let token: string;
  try { token = preference(marker); } catch { return false; }
  if (!token) return false;
  const taken = Date.now(), png = await thumbnail(blob);
  // Keep a reserve for normal saves and backups. The transaction remains
  // authoritative when a browser cannot provide a storage estimate.
  const space = await navigator.storage?.estimate?.().catch(() => undefined);
  if (preference(marker) !== token) return false;
  if (space?.quota !== undefined && space.usage !== undefined &&
      space.quota - space.usage < png.size + 4 * 1024 * 1024) throw Error("album-full");
  let added = false;
  await access(slot, (store,rows) => {
    if (preference(marker) !== token) return;
    if (rows.length >= limit || rows.reduce((n,p) => n + p.png.size, png.size) > bytes)
      throw Error("album-full");
    store.add({slot, png, taken, favorite:false});
    added = true;
  });
  return added;
}

type Label = (zh: string, en: string, ja: string) => string;

export function photoAlbum(slot: number, t: Label) {
  const marker = key(slot);
  const panel = document.createElement("details");
  panel.setAttribute("data-album", "panel");
  const summary = document.createElement("summary");
  summary.textContent = t("本机相册 · 缩略图", "Local thumbnails", "端末のサムネイル");
  const note = document.createElement("p");
  note.textContent = t(
    "开启后保存拍照缩略图，最长边 384 像素。仅本机，庭院存档和云备份不含相册。上限 12 张或 2 MiB，满后暂停。关闭会保留已有照片。",
    "Opt in to save up to 12 thumbnails (384 px, 2 MiB total). Device only, excluded from saves and backups. Turning off keeps existing photos.",
    "撮影した写真を長辺384pxで端末だけに保存。セーブ・クラウド対象外。12枚または2 MiBで停止。オフにしても既存の写真は残ります。");
  const controls = document.createElement("div");
  const status = document.createElement("p");
  status.setAttribute("role","status");
  const content = document.createElement("div");
  panel.append(summary, note, controls, status, content);

  function button(key: string, label: string, run: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("data-album",key);
    b.textContent = label;
    b.onclick = run;
    return b;
  }
  function renderPhoto(p: Photo) {
    const img = document.createElement("img");
    img.style.cssText = "display:block;width:100%;max-height:170px;object-fit:contain;border-radius:10px";
    img.alt = t("庭院照片","Garden photo","庭の写真");
    const src = URL.createObjectURL(p.png);
    img.onload = img.onerror = () => URL.revokeObjectURL(src);
    img.src = src;
    const row = document.createElement("p");
    row.textContent = new Date(p.taken).toLocaleDateString();
    const modify = (remove: boolean) => {
      if (remove && !confirm(t("删除这张本机缩略图？","Delete this thumbnail?","このサムネイルを削除しますか？"))) return;
      refresh(async () => {
        await access(slot, (store, rows) => {
          const current = rows.find(x => x.id === p.id);
          if (!current || current.favorite !== p.favorite) throw Error("album-changed");
          if (remove && !current.favorite) store.delete(p.id);
          else if (!remove) store.put({...current, favorite:!current.favorite});
        });
      });
    };
    const star = p.favorite ? button("unstar",t("★ 取消收藏","★ Unstar","★ 解除"), () => modify(false)) :
      button("star",t("☆ 收藏","☆ Star","☆ お気に入り"), () => modify(false));
    row.append(img,star,button("export",t("导出","Export","保存"), () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(p.png);
      a.download = "Qiting-" + slot + "-thumb-" + p.id + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    }));
    if (!p.favorite)
      row.append(button("remove",t("删除","Delete","削除"), () => modify(true)));
    content.append(row);
  }
  let loading = false;
  async function refresh(change?: () => Promise<void>) {
    if (loading) return;
    loading = true;
    panel.setAttribute("aria-busy","true");
    content.replaceChildren();
    controls.replaceChildren();
    status.textContent = t("正在读取…","Loading…","読み込み中…");
    try {
      await change?.();
      const enabled = !!preference(marker);
      const toggle = button(enabled ? "disable" : "enable",enabled ?
        t("关闭相册","Turn off","保存を停止") : t("开启相册","Turn on","保存を開始"), () => {
        refresh(async () => {
          if (enabled) localStorage.removeItem(marker);
          else localStorage.setItem(marker, "enabled:" + Date.now());
        });
      });
      controls.append(toggle);
      const rows = await access(slot);
      await Promise.all(rows.map(p => dimensions(p.png,true)));
      if (!panel.isConnected || !panel.open) return;
      const used = rows.reduce((n,p) => n + p.png.size,0);
      status.textContent = rows.length + " / " + limit + " · " + Math.ceil(used / 1024) + " KiB";
      rows.reverse().forEach(renderPhoto);
    } catch {
      status.textContent = t("相册读取或写入失败，请重试。","Album unavailable. Try again.","読み書きできません。再試行してください。");
      controls.append(button("retry",t("重试","Retry","再試行"), () => refresh()));
    } finally {
      loading = false;
      panel.setAttribute("aria-busy","false");
    }
  }
  panel.ontoggle = () => {
    if (panel.open) refresh();
    else content.replaceChildren();
  };
  return panel;
}
