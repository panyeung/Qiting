import * as T from "three";
import { Budget, profiles, tiers, labels } from "./display";
import { read, save } from "./camera/rig";
import { Lens } from "./camera/lens";
export const boot = (window as any).QitingBoot;
export const budget = new Budget(
  boot.mobile,
  read("quality", "auto"),
  boot.safe,
);
export function displayController(
  renderer: T.WebGLRenderer,
  lens: Lens,
  sun: T.DirectionalLight,
) {
  const canvas = renderer.domElement;

  const meter = document.getElementById("frameMeter")!;
  const maxSide = Math.min(renderer.capabilities.maxTextureSize, 4096);
  let misses = 0,
    lost = false,
    stopped = false,
    collapsed = false,
    verified = false,
    recoveries = 0,
    area = "",
    lastTick = 0,
    next = 0;
  let first = 0,
    reason = "",
    calls = 0,
    tris = 0,
    grace = 0;
  let resumeTimer = 0;
  function watchResume() {
    clearTimeout(resumeTimer);
    if (document.hidden || !boot.hasViewport()) return;
    resumeTimer = window.setTimeout(() => {
      // A WebView may stop scheduling frames during recovery or eco fallback.
      // Leave the current session intact and offer an explicit lightweight retry.
      if (!verified && !lost && !stopped && !document.hidden && boot.hasViewport())
        boot.show(
          "resume-timeout",
          "画面仍在恢复",
          "可以继续等待，或重新打开庭院。未导出的影片需要重新生成。",
        );
    }, 12000);
  }
  function recheck() {
    if (lost || stopped) return;
    verified = false;
    misses = 0;
    renderer.shadowMap.needsUpdate = true;
    watchResume();
  }
  renderer.info.autoReset = false;
  function resize() {
    if (!boot.hasViewport()) {
      // Retain the last usable dimensions. An embedded host may stay folded
      // for longer than the recovery deadline, even with document.hidden false.
      collapsed = true;
      verified = false;
      clearTimeout(resumeTimer);
      return;
    }
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    const ratio = budget.ratio(
      innerWidth,
      innerHeight,
      devicePixelRatio,
      area,
      maxSide,
    );
    const changed =
      renderer.getPixelRatio() !== ratio ||
      canvas.width !== Math.floor(innerWidth * ratio) ||
      canvas.height !== Math.floor(innerHeight * ratio);
    if (changed)
      renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
    // Reallocating the buffer discards even a preserved still. Two resizes
    // can restore the same dimensions before the next animation frame.
    if (collapsed || (verified && changed)) recheck();
    collapsed = false;
    renderer.setViewport(0, 0, innerWidth, innerHeight);
  }
  let lastTier = -1;
  function configure() {
    if (lastTier === budget.tier) {
      resize();
      return;
    }
    lastTier = budget.tier;
    const eco = !budget.tier;
    lens.saver = eco;
    lens.precision = budget.tier === 2;
    lens.release();
    renderer.shadowMap.enabled = !eco;
    const side = budget.tier === 2 && !budget.mobile ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== side || eco) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(side, side);
    }
    renderer.shadowMap.needsUpdate = true;
    resize();
  }
  function reset() {
    budget.reset();
    lastTick = next = 0;
  }
  function recover(code: string) {
    if (lost) return;
    if (!budget.safe && budget.tier > 0) {
      reason = code;
      budget.choose("eco");
      configure();
      verified = false;
      watchResume();
      misses = 0;
      recoveries++;
      boot.show(
        "fallback",
        "正在切换轻量画质",
        "庭院和居民将保留在当前进度。",
        false,
      );
    } else {
      stopped = true;
      boot.show(
        code,
        "画面未能恢复",
        "请关闭其他占用显存的页面后重试。若仍失败，请复制诊断信息。",
      );
    }
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    clearTimeout(resumeTimer);
    lost = true;
    verified = false;
    boot.show(
      "context-lost",
      "正在恢复画面",
      "图形资源暂时不可用。若无法恢复，请重新打开。",
    );
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = stopped = verified = false;
    watchResume();
    misses = 0;
    lastTier = -1;
    reason = "context-restored";
    recoveries++;
    budget.choose("eco");
    reset();
    configure();
    boot.show("restoring", "正在重建画面", "已切换到轻量画质。", false);
  });
  function pixels() {
    // Check the first visible frame, never read pixels continuously.
    const gl = renderer.getContext(),
      a = new Uint8Array(4);
    let max = 0,
      min = 1020;
    for (const [x, y] of [
      [0.5, 0.5],
      [0.37, 0.46],
      [0.58, 0.53],
      [0.5, 0.6],
      [0.62, 0.42],
      [0.31, 0.52],
      [0.5, 0.43],
    ]) {
      gl.readPixels(
        Math.floor(canvas.width * x),
        Math.floor(canvas.height * y),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        a,
      );
      const s = a[0] + a[1] + a[2] + a[3];
      max = Math.max(max, s);
      min = Math.min(min, s);
      if (max - min > 2) return true;
    }
    return false;
  }
  function report() {
    return {
      profile: budget.profile,
      tier: tiers[budget.tier],
      safe: budget.safe,
      area,
      fps: +budget.fps.toFixed(1),
      target: budget.goal,
      p95: +budget.slow.toFixed(1),
      samples: budget.samples,
      pixels: [canvas.width, canvas.height],
      firstFrameMs: first,
      drawCalls: calls,
      triangles: tris,
      textures: renderer.info.memory.textures,
      geometries: renderer.info.memory.geometries,
      restores: recoveries,
      reason,
      ready: verified && !lost && !stopped,
    };
  }
  function summary() {
    const r = report();
    return (
      r.tier +
      " · " +
      (r.fps ? r.fps + " FPS" : "采样中") +
      "  /  目标 " +
      r.target +
      "\n" +
      canvas.width +
      " × " +
      canvas.height +
      " · P95 " +
      (r.p95 ? r.p95 + " ms" : "—") +
      "\n" +
      r.drawCalls +
      " 次绘制 · " +
      (r.triangles / 10000).toFixed(1) +
      " 万三角形" +
      (reason ? "\n保护模式 · " + reason : "")
    );
  }
  function stats() {
    const box = document.getElementById("displayStats");
    if (box) box.textContent = summary();
    if (!meter.hidden)
      meter.textContent =
        tiers[budget.tier] +
        "  " +
        (budget.fps ? budget.fps.toFixed(1) + " FPS" : "采样中") +
        "\n" +
        canvas.width +
        "×" +
        canvas.height;
  }
  function begin(now: number, where: string, paused: boolean) {
    if (lost || stopped || renderer.getContext().isContextLost()) return false;
    if (area !== where) {
      const island = area === "island" || where === "island";
      area = where;
      reset();
      if (island) resize();
    }
    if (
      !paused &&
      lastTick &&
      now > lastTick &&
      now > grace &&
      budget.add(now - lastTick)
    )
      configure();
    lastTick = paused ? 0 : now;
    renderer.info.reset();
    return true;
  }
  function finish(now: number) {
    if (lost || stopped) return;
    const info = renderer.info.render;
    if (info.calls) {
      calls = info.calls;
      tris = info.triangles;
    }
    if (!verified) {
      if (!info.calls || !pixels()) {
        if (++misses >= 3) recover("flat-frame");
        return;
      }
      clearTimeout(resumeTimer);
      verified = true;
      misses = 0;
      first ||= Math.round(performance.now());
      boot.done();
    }
    if (now >= next) {
      stats();
      next = now + 500;
    }
  }
  function select(i: number) {
    if (boot.safe || !profiles[i]) return;
    budget.choose(profiles[i]);
    reason = "";
    save("quality", profiles[i]);
    configure();
    reset();
  }
  function suspend() {
    reset();
    grace = performance.now() + 800;
  }
  function panel() {
    return (
      '<details id="displayPanel"><summary>画质与性能 · ' +
      labels[profiles.indexOf(budget.profile)] +
      "</summary>" +
      (boot.safe
        ? '<p>本次以轻量模式启动。</p><button data-a="exitSafe">恢复正常启动</button>'
        : labels
            .map(
              (s, i) =>
                '<button data-a="quality" data-i="' +
                i +
                '" class="' +
                (profiles[i] === budget.profile ? "on" : "") +
                '">' +
                s +
                "</button>",
            )
            .join("")) +
      '<output id="displayStats">' +
      summary() +
      "</output><small>自动按帧率调整画质。轻量模式关闭实时影调与动态阴影，保留摄影输出。P95 是 95% 的帧都能在其内完成的时间。关闭面板后可查看帧率浮窗。</small>" +
      '<button data-a="meter">' +
      (meter.hidden ? "显示帧率" : "隐藏帧率") +
      '</button><button data-a="report">保存诊断</button></details>'
    );
  }
  configure();
  return {
    report,
    begin,
    finish,
    resize,
    select,
    panel,
    recover,
    suspend,
    toggle() {
      meter.hidden = !meter.hidden;
      stats();
    },
    recheck,
    isLost: () => lost,
  };
}
