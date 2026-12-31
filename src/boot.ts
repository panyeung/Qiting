// Kept separate from the scene bundle so errors in module initialisation are visible.
(() => {
  const panel = document.getElementById("launchGuard")!;
  const title = document.getElementById("guardTitle")!;
  const note = document.getElementById("guardNote")!;
  const actions = document.getElementById("guardActions")!;
  const safe = location.hash.split(/[#+]/).includes("safe");
  // A one-pixel placeholder can round down to a zero-sized drawing buffer.
  // Allow at least two samples per axis at the normal minimum scale (0.62).
  const hasViewport = () => innerWidth >= 4 && innerHeight >= 4;
  let ready = false,
    failed = false;
  const show = (
    code: string,
    heading: string,
    detail: string,
    retry = true,
  ) => {
    panel.hidden = false;
    panel.dataset.state = code;
    title.textContent = heading;
    note.textContent = detail;
    actions.hidden = !retry;
    failed = true;
  };
  document.getElementById("guardRetry")!.onclick = () => {
    const flags = location.hash
      .slice(1)
      .split("+")
      .filter((x) => x && x !== "safe");
    if (!safe) flags.push("safe");
    location.hash = flags.join("+");
    location.reload();
  };
  document.getElementById("guardRetry")!.textContent = safe
    ? "正常模式重试"
    : "轻量模式重试";
  document.getElementById("guardCopy")!.onclick = async () => {
    const report =
      "栖庭 6.0 预览 · " +
      panel.dataset.state +
      " · " +
      (safe ? "轻量启动" : "正常启动") +
      " · " +
      innerWidth +
      "×" +
      innerHeight +
      " · DPR " +
      devicePixelRatio;
    try {
      await navigator.clipboard.writeText(report);
      note.textContent = "已复制诊断信息，不含存档。";
    } catch {
      note.textContent = report;
    }
  };
  const timeout = () => {
    if (!ready && !failed)
      show(
        "timeout",
        "还没看到庭院？",
        "可继续等待，或以较低的图形负载重新打开。",
      );
  };
  let watchdog = window.setTimeout(timeout, 22000);
  window.addEventListener("error", () => {
    if (!ready && !failed)
      show(
        "startup",
        "画面未能启动",
        "请尝试轻量模式。若仍失败，请用系统浏览器打开。",
      );
  });
  window.addEventListener(
    "webglcontextcreationerror",
    () => {
      if (!ready)
        show(
          "webgl2",
          "浏览器未能启动 3D",
          "请关闭其他占用显存的页面后重试，或在支持 WebGL 2 的浏览器中打开。",
        );
    },
    true,
  );
  (window as any).QitingBoot = {
    safe,
    mobile: false,
    hasViewport,
    start(run: () => void) {
      const launch = () => {
        this.mobile =
          matchMedia("(pointer:coarse)").matches ||
          Math.min(screen.width, innerWidth) < 680;
        run();
      };
      if (hasViewport()) return launch();
      // A host can preload the page in a collapsed iframe. Wait for layout
      // before choosing a graphics budget or creating the first camera.
      clearTimeout(watchdog);
      const resume = () => {
        if (!hasViewport()) return;
        window.removeEventListener("resize", resume);
        window.visualViewport?.removeEventListener("resize", resume);
        window.removeEventListener("pageshow", resume);
        document.removeEventListener("visibilitychange", resume);
        watchdog = window.setTimeout(timeout, 22000);
        launch();
      };
      // Some hosts only report the restored page, without a window resize.
      window.addEventListener("resize", resume);
      window.visualViewport?.addEventListener("resize", resume);
      window.addEventListener("pageshow", resume);
      document.addEventListener("visibilitychange", resume);
    },
    show,
    done() {
      ready = true;
      failed = false;
      clearTimeout(watchdog);
      panel.hidden = true;
      panel.dataset.state = "ready";
    },
  };
})();
