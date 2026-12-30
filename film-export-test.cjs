const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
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
  const dir = "artifacts/film";
  fs.mkdirSync(dir, { recursive: true });
  try {
    const demo = process.argv.includes("--demo");
    const p = await b.newPage({
      viewport: demo
        ? { width: 960, height: 540 }
        : { width: 375, height: 812 },
      hasTouch: true,
    });
    p.setDefaultTimeout(120000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    const shots = demo
      ? require("./examples/Qiting-Palm-Light.json").shots
      : [{ season: 3, act: 1, camera: 0, seconds: 4 }];
    await p.addInitScript((shots) => {
      const format = "qiting.storyboard.v1";
      localStorage.setItem(format, JSON.stringify({ format, shots }));
    }, shots);
    const click = (id) => p.locator("#" + id).evaluate((el) => el.click());
    const state = () => p.evaluate(() => MuseBridge.read().storyboard);
    const ready = () =>
      p.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
    await p.goto(
      pathToFileURL(process.cwd() + "/index.html").href + "#seasons+safe",
    );
    await ready();
    await p.evaluate(() => {
      sbRange.value = "25";
      sbRange.dispatchEvent(new Event("input"));
    });
    const before = await state();
    assert.equal(before.time, 25 / 24);
    console.log("loaded", before);
    await click("sbFilm");
    if (demo) await p.selectOption("#filmSize", "720");
    await p.waitForFunction(
      () => !filmAction.disabled || filmMessage.textContent.includes("无法"),
    );
    const msg = () => p.locator("#filmMessage").textContent();
    console.log(await msg());
    assert(!(await p.locator("#filmAction").isDisabled()));
    await p.screenshot({
      path: dir + (demo ? "/desktop" : "/mobile") + ".jpg",
    });
    if (!demo) {
      await click("filmAction");
      await p.waitForFunction(() => filmProgress.value >= 2);
      await click("filmBack");
      await p.waitForFunction(() => filmMessage.textContent.includes("已取消"));
      await ready();
      assert.deepEqual(await state(), before);
      console.log("cancel and restore OK");
    }
    await click("filmAction");
    await p.waitForFunction(
      () => filmProgress.value >= 3 || !filmAction.disabled,
    );
    console.log("rendering", await msg());
    await p.screenshot({
      path: dir + (demo ? "/render-wide" : "/render-tall") + ".jpg",
    });
    await p.waitForFunction(() => !filmAction.disabled, null, {
      timeout: 1200000,
    });
    console.log("finished", await msg());
    assert.match(await msg(), /已生成/);
    const download = p.waitForEvent("download");
    await click("filmAction");
    const file = await download;
    const name =
      dir +
      (demo ? "/palm." : "/portrait.") +
      file.suggestedFilename().split(".").pop();
    await file.saveAs(name);
    assert(fs.statSync(name).size > 4096);
    await p.waitForFunction(() => filmPreview.readyState >= 1);
    const meta = await p.evaluate(() => [
      filmPreview.videoWidth,
      filmPreview.videoHeight,
      filmPreview.duration,
    ]);
    console.log(name, meta);
    assert.deepEqual(meta.slice(0, 2), demo ? [1280, 720] : [360, 640]);
    assert(Math.abs(meta[2] - shots.reduce((n, s) => n + s.seconds, 0)) < 0.05);
    await click("filmBack");
    await ready();
    assert.deepEqual(await state(), before);
    assert.deepEqual(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("qiting.storyboard.v1")).shots,
      ),
      shots,
    );
    assert.deepEqual(errors, []);
    console.log("Export, preview, download, playhead and shots OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
