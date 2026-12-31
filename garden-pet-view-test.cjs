const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 840, height: 576 },
      hasTouch: true,
      offline: true,
    });
    page.setDefaultTimeout(150000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || m.text().includes("Frame error"))
        errors.push(m.text().slice(0, 300));
    });
    await page.addInitScript(() => {
      Object.defineProperty(window, "indexedDB", { value: undefined });
      // Draw the actual garden on demand, independent of host GPU speed.
      let pending = [];
      window.requestAnimationFrame = (f) => pending.push(f);
      window.frame = () => {
        const batch = pending;
        pending = [];
        for (const f of batch) f(performance.now());
      };
    });
    await page.goto(
      pathToFileURL(process.cwd() + "/index.html").href + "#safe",
    );
    await page.waitForFunction(() => !!window.MuseBridge, null, {
      polling: 100,
    });
    const act = (a, i = 0) =>
      page.evaluate(
        ([a, i]) =>
          document
            .querySelector('[data-a="' + a + '"][data-i="' + i + '"]')
            .click(),
        [a, i],
      );
    const status = () => page.evaluate(() => MuseBridge.read().petStatus);
    const ready = ["stand", "stand"];
    const shot = async (i, name) => {
      await act("menu", 1);
      const line = await page.locator("#petStatus").textContent();
      assert(line.includes("蜜柑") && line.includes("栗子"));
      await act("petView", i);
      const data = await page.evaluate(() => {
        frame();
        frame();
        return document.querySelector("main canvas").toDataURL().split(",")[1];
      });
      assert(data.length > 10000);
      fs.mkdirSync("artifacts/pet-garden", { recursive: true });
      fs.writeFileSync(
        "artifacts/pet-garden/" + name + ".png",
        Buffer.from(data, "base64"),
      );
      console.log(name, await status());
    };
    await act("menu", 4);
    await act("hour", 2);
    await act("speed", 0);
    await shot(-1, "pair");
    assert.deepEqual(await status(), ready);
    await shot(0, "kitten");
    const drag = async () => {
      await page.mouse.move(355, 299);
      await page.mouse.down();
      await page.mouse.move(420, 299, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(380);
    };
    await drag();
    assert.deepEqual(await status(), ready);
    await shot(0, "kitten-reset");
    // A second contact suppresses the tap on both releases.
    const session = await page.context().newCDPSession(page);
    const send = (type, touchPoints) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    const first = { x: 420, y: 299, id: 1 };
    await send("touchStart", [first]);
    await send("touchStart", [first, { x: 490, y: 299, id: 2 }]);
    await send("touchEnd", []);
    await page.waitForTimeout(380);
    assert.deepEqual(await status(), ready);
    await page.touchscreen.tap(420, 299);
    await page.waitForTimeout(550);
    assert.deepEqual(await status(), ["pet", "stand"]);
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(1, "shiba");
    await page.touchscreen.tap(195, 420);
    await page.waitForTimeout(550);
    assert.equal((await status())[1], "pet");
    assert.deepEqual(errors, []);
    console.log("Both pet taps, drag, two contacts, portrait and desktop OK");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
