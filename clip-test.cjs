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
    const p = await b.newPage({ viewport: { width: 700, height: 480 } });
    p.setDefaultTimeout(120000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 500));
    });
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/index.html").href,
    );
    await p.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
    const click = async (a, i = 0) =>
      p.evaluate(
        ([a, i]) =>
          document
            .querySelector('[data-a="' + a + '"][data-i="' + i + '"]')
            .click(),
        [a, i],
      );
    await click("menu", 4);
    await click("weather", 1);
    await click("hour", 3);
    await p.locator("#close").evaluate((el) => el.click());
    await click("menu");
    await click("view", 1);
    await click("menu");
    await click("photo");
    await click("autofocus");
    await p.waitForFunction(() => MuseBridge.read().camera.photo.subject === 0);
    const focus = await p.evaluate(() => MuseBridge.read().camera.photo);
    assert(focus.focus > 0 && focus.automatic);
    await p.evaluate(() => {
      const t = document.querySelector('[data-lens="focus"]');
      t.value = "5";
      t.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert.equal(
      await p.evaluate(() => MuseBridge.read().camera.photo.automatic),
      false,
    );
    await click("autofocus");
    console.log("Rain, follow focus and manual override OK", focus);
    if (!(await p.locator("[data-a=clip]").count())) {
      assert.deepEqual(errors, []);
      console.log("Recording unavailable on this browser");
      return;
    }
    // Slow software rendering can take longer than the recorder's 30-second
    // limit to deliver six frames. Listen before either kind of stop can fire.
    const [clip] = await Promise.all([
      p.waitForEvent("download"),
      (async () => {
        await click("clip");
        await p.waitForFunction(() => MuseBridge.read().camera.recording);
        await p.evaluate(
          () =>
            new Promise((r) => {
              let n = 0;
              function frame() {
                if (++n >= 6) r();
                else requestAnimationFrame(frame);
              }
              requestAnimationFrame(frame);
            }),
        );
        const manual = await p.locator("#stopClip").evaluate((el) => {
          if (el.hidden) return false;
          el.click();
          return true;
        });
        console.log(manual ? "Requested manual stop" : "Recording already stopped");
      })(),
    ]);
    await p.waitForFunction(() => !MuseBridge.read().camera.recording);
    fs.mkdirSync("artifacts/display", { recursive: true });
    const file =
      "artifacts/display/clip." + clip.suggestedFilename().split(".").pop();
    await clip.saveAs(file);
    assert(fs.statSync(file).size > 4096);
    assert.deepEqual(errors, []);
    console.log("Saved clip", file, fs.statSync(file).size);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
