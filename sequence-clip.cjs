const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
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
      viewport: { width: 560, height: 340 },
      hasTouch: true,
    });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 250));
    });
    await p.addInitScript(() => {
      localStorage.setItem(
        "qiting.storyboard.v1",
        JSON.stringify({
          format: "qiting.storyboard.v1",
          shots: [{ season: 0, act: 1, camera: 1, seconds: 4 }],
        }),
      );
    });
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/index.html").href +
        "#seasons+safe",
    );
    await p.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
    const s = await p.evaluate(() => MuseBridge.read());
    assert(s.graphics.safe);
    assert(s.storyboard.active);
    assert.equal(s.storyboard.total, 4);
    if (!(await p.locator("#sbVideo").isVisible())) {
      assert.deepEqual(errors, []);
      console.log("No capture API");
      return;
    }
    const download = p.waitForEvent("download");
    await p.locator("#sbVideo").evaluate((el) => el.click());
    const file = await download;
    const dir = "artifacts/seasons";
    fs.mkdirSync(dir, { recursive: true });
    const name = dir + "/full." + file.suggestedFilename().split(".").pop();
    await file.saveAs(name);
    assert(fs.statSync(name).size > 4096);
    await p.waitForFunction(
      () =>
        !MuseBridge.read().camera.recording &&
        !document.getElementById("board").classList.contains("filming"),
    );
    const after = await p.evaluate(() => MuseBridge.read().storyboard);
    assert(!after.playing && after.time > 3.9);
    assert.deepEqual(errors, []);
    assert(await p.locator("#sbDock").isVisible());
    console.log(
      "Four-second cut, automatic stop, controls, safe mode OK",
      name,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
