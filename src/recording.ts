// This stream has only the scene canvas. No microphone, UI or network access.
export function recorder(
  canvas: HTMLCanvasElement,
  save: (blob: Blob, name: string) => void,
  notify: (s: string) => void,
) {
  const button = document.querySelector<HTMLButtonElement>("#stopClip")!;
  const type =
    typeof MediaRecorder !== "undefined" &&
    typeof canvas.captureStream === "function" &&
    typeof MediaRecorder.isTypeSupported === "function"
      ? ["video/webm;codecs=vp8", "video/mp4", "video/webm"].find((t) =>
          MediaRecorder.isTypeSupported(t),
        )
      : undefined;
  let current: MediaRecorder | undefined;
  let tick = 0,
    finalize = 0,
    stopping = false,
    received = false;
  // Some encoders deliver no frame if stop() precedes their first chunk.
  // During a short take request a frame and let the encoder drain first.
  function finishShortTake() {
    if (!current || stopping) return;
    if (received || current.state !== "recording") {
      stop();
      return;
    }
    stopping = true;
    clearInterval(tick);
    button.textContent = "正在保存…";
    const track =
      current.stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
    try {
      track?.requestFrame?.();
    } catch {}
    finalize = window.setTimeout(stop, 2400);
  }
  function stop() {
    clearTimeout(finalize);
    stopping = false;
    if (current?.state === "recording") current.stop();
    button.hidden = true;
    clearInterval(tick);
  }
  function start() {
    if (current || !type) return;
    let stream: MediaStream;
    try {
      stream = canvas.captureStream(24);
      const rec = new MediaRecorder(stream, {
        mimeType: type,
        videoBitsPerSecond: 5000000,
      });
      received = false;
      const parts: Blob[] = [];
      let failed = false;
      rec.ondataavailable = (e) => {
        if (e.data.size) {
          parts.push(e.data);
          received = true;
          if (stopping && current === rec) stop();
        }
      };
      rec.onerror = () => {
        failed = true;
        stop();
      };
      rec.onstop = () => {
        stop();
        stream.getTracks().forEach((track) => track.stop());
        current = undefined;
        if (failed || !parts.length)
          return notify("没有录到画面，请降低画质后重试");
        const ext = type.includes("mp4") ? "mp4" : "webm";
        save(
          new Blob(parts, { type: rec.mimeType || type }),
          "Qiting-" + Date.now() + "." + ext,
        );
      };
      rec.start(500);
      current = rec;
      const at = performance.now();
      button.hidden = false;
      const update = () => {
        const elapsed = Math.floor((performance.now() - at) / 1000);
        button.textContent = "●  停止并保存　" + elapsed + " / 30 秒";
        if (elapsed >= 30) stop();
      };
      tick = window.setInterval(update, 250);
      update();
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      notify("此设备无法开始录制，请尝试其他浏览器");
    }
  }
  button.onclick = finishShortTake;
  canvas.addEventListener("webglcontextlost", stop);
  window.addEventListener("resize", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return { available: !!type, active: () => !!current, start, stop, finishShortTake };
}
