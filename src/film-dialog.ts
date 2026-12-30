import { duration, fps, Take } from "./sequence";
import type { Size, formatFor } from "./film-encoder";

type Format = Awaited<ReturnType<typeof formatFor>>;
type Host = {
  canvas: HTMLCanvasElement;
  mobile: boolean;
  begin(size: Size): void;
  draw(list: Take[], seconds: number, size: Size): void;
  restore(): void;
  download(blob: Blob, name: string): void;
};

export function filmDialog(host: Host) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const dialog = get<HTMLDialogElement>("filmDialog"),
    mode = get<HTMLSelectElement>("filmSize"),
    aspect = get<HTMLSelectElement>("filmAspect"),
    message = get("filmMessage"),
    bar = get<HTMLProgressElement>("filmProgress"),
    back = get<HTMLButtonElement>("filmBack"),
    action = get<HTMLButtonElement>("filmAction"),
    video = get<HTMLVideoElement>("filmPreview");
  let list: Take[],
    frames: number,
    size: Size,
    format: Format,
    job: AbortController | null = null,
    result: Blob | null = null,
    revision = 0;
  if (typeof dialog.showModal !== "function") {
    dialog.hidden = true;
    get("sbFilm").hidden = true;
  }
  mode.value = host.mobile ? "360" : "720";

  function clearPreview() {
    if (!result) return;
    video.pause();
    URL.revokeObjectURL(video.src);
    video.removeAttribute("src");
    video.load();
    video.hidden = true;
    result = null;
  }
  function idle() {
    mode.disabled = aspect.disabled = false;
    bar.hidden = true;
    back.textContent = "返回";
    action.textContent = "开始导出";
    action.disabled = !format;
    dialog.classList.remove("busy");
    document.body.classList.remove("renderingFilm");
  }
  async function prepare() {
    const id = ++revision;
    clearPreview();
    format = null;
    idle();
    const h = Number(mode.value),
      w = (h * 16) / 9;
    size =
      aspect.value === "wide"
        ? { width: w, height: h }
        : { width: h, height: w };
    get("filmSpec").textContent =
      size.width +
      " × " +
      size.height +
      "　·　" +
      frames / fps +
      " 秒　·　" +
      frames +
      " 帧";
    message.textContent = "正在检测本机编码能力…";
    const requestedSize = size;
    const match = await import("./film-encoder")
      .then((m) => m.formatFor(requestedSize))
      .catch(() => null);
    if (id !== revision) return;
    format = match;
    message.textContent = match
      ? match.ext.toUpperCase() +
        " · 无声影片。请保持页面在前台，导出可能比播放更久。"
      : "当前环境无法逐帧编码。可换用支持 WebCodecs 的浏览器，或返回使用无声录制。";
    action.disabled = !match;
  }
  function open(shots: Take[]) {
    if (dialog.open || job) return;
    list = shots.map((s) => ({ ...s }));
    frames = duration(list) * fps;
    aspect.value = innerWidth < innerHeight ? "tall" : "wide";
    dialog.showModal();
    void prepare();
  }
  function interrupt() {
    if (!job) return;
    job.abort();
    // Do not cover the graphics recovery controls with a modal.
    if (dialog.open) dialog.close();
  }
  async function run() {
    if (!format || job) return;
    if (result) {
      host.download(
        result,
        "Qiting-Seasons-" + size.width + "x" + size.height + "." + format.ext,
      );
      return;
    }
    const controller = (job = new AbortController());
    const { signal } = controller;
    mode.disabled = aspect.disabled = action.disabled = true;
    bar.hidden = false;
    bar.max = frames;
    bar.value = 0;
    back.textContent = "取消导出";
    action.textContent = "生成中";
    dialog.classList.add("busy");
    document.body.classList.add("renderingFilm");
    message.textContent = "准备画面…";
    try {
      const { encodeFilm } = await import("./film-encoder");
      signal.throwIfAborted();
      host.begin(size);
      const blob = await encodeFilm(
        host.canvas,
        format,
        frames,
        signal,
        (t) => host.draw(list, t, size),
        (n) => {
          bar.value = n;
          message.textContent =
            n === frames ? "正在封装影片…" : n + " / " + frames + " 帧";
        },
      );
      signal.throwIfAborted();
      video.src = URL.createObjectURL(blob);
      video.hidden = false;
      result = blob;
      message.textContent =
        format.ext.toUpperCase() +
        "　·　" +
        (blob.size < 104858
          ? Math.ceil(blob.size / 1024) + " KB"
          : (blob.size / 1048576).toFixed(1) + " MB") +
        "　·　已生成，请保存影片";
    } catch {
      message.textContent = signal.aborted
        ? "已取消，分镜已保留。"
        : "导出未完成。请降低分辨率重试，或返回使用无声录制。";
    } finally {
      job = null;
      idle();
      host.restore();
      if (result) action.textContent = "保存影片";
    }
  }
  function leave() {
    if (job) job.abort();
    else dialog.close();
  }
  mode.onchange = aspect.onchange = prepare;
  action.onclick = run;
  back.onclick = leave;
  dialog.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    revision++;
    clearPreview();
  };
  host.canvas.addEventListener("webglcontextlost", () => {
    interrupt();
    if (dialog.open && !result) dialog.close();
  });
  window.addEventListener("pagehide", interrupt);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interrupt();
  });
  return { open, busy: () => !!job };
}
