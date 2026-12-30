const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 640 },
      hasTouch: true,
    });
    const errors = [],
      downloads = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("download", (d) => downloads.push(d.suggestedFilename()));
    p.setDefaultTimeout(120000);
    const ready = () =>
      p.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
    const state = () => p.evaluate(() => MuseBridge.read().storyboard);
    const start = async () => {
      await p.locator("#sbFilm").click();
      await p.locator("#filmAction").click();
      await p.waitForFunction(() => filmProgress.value > 0);
    };
    const settled = async () => {
      await p.waitForFunction(
        () =>
          !filmDialog.open &&
          !document.body.classList.contains("renderingFilm"),
      );
      await ready();
    };
    await p.goto(
      pathToFileURL(process.cwd() + "/index.html").href + "#seasons+safe",
    );
    await ready();
    await p.evaluate(() => {
      sbRange.value = "131";
      sbRange.dispatchEvent(new Event("input"));
    });
    const before = await state();
    assert.equal(before.index, 1);
    await start();
    await p.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      ),
    );
    await settled();
    assert.equal(
      await p.evaluate(() => {
        window.dispatchEvent(
          new PageTransitionEvent("pageshow", { persisted: true }),
        );
        return MuseBridge.read().graphics.ready;
      }),
      false,
    );
    await ready();
    assert.deepEqual(await state(), before);
    console.log("Interrupted export and restored history page OK");
    await start();
    await p.evaluate(() => {
      window.lose = document
        .querySelector("main canvas")
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context");
      window.lose.loseContext();
    });
    await p.waitForFunction(
      () => launchGuard.dataset.state === "context-lost" && !filmDialog.open,
    );
    await p.evaluate(() => window.lose.restoreContext());
    await settled();
    assert.equal(
      await p.evaluate(() => MuseBridge.read().graphics.reason),
      "context-restored",
    );
    assert.deepEqual(await state(), before);
    console.log("Actual WebGL loss and restore during encoding OK");
    await start();
    await p.setViewportSize({ width: 812, height: 375 });
    await p.waitForFunction(() => innerWidth === 812);
    await p.evaluate(() => filmBack.click());
    await p.waitForFunction(() => !filmAction.disabled);
    await p.evaluate(() => filmBack.click());
    await settled();
    assert.equal(
      await p.evaluate(() => document.querySelector("main canvas").clientWidth),
      812,
    );
    assert.deepEqual(await state(), before);
    await p.evaluate(() =>
      Object.defineProperty(window, "VideoEncoder", {
        value: undefined,
        configurable: true,
      }),
    );
    await p.locator("#sbFilm").click();
    await p.waitForFunction(() =>
      filmMessage.textContent.includes("无法逐帧编码"),
    );
    assert(await p.locator("#filmAction").isDisabled());
    await p.keyboard.press("Escape");
    await settled();
    assert(await p.locator("#sbVideo").isVisible());
    assert.deepEqual(await state(), before);
    assert.deepEqual(downloads, []);
    assert.deepEqual(errors, []);
    console.log("Rotate, cancel and unsupported encoder fallback OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
