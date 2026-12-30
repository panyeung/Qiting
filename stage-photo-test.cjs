const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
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
  const output = "artifacts/stage/";
  fs.mkdirSync(output, { recursive: true });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    p.setDefaultTimeout(120000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto("file://" + process.cwd() + "/index.html#studio");
    await p.waitForFunction(
      () => window.MuseBridge && document.querySelector("[data-a=rigLight]"),
    );
    const click = (a) =>
      p.evaluate(
        (s) => document.querySelector("#stage [data-a=" + s + "]").click(),
        a,
      );
    const draw = () =>
      p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
    const shot = async (name, w, h) => {
      const pending = p.waitForEvent("download");
      await click("still");
      const f = await pending;
      await f.saveAs(output + name + ".png");
      const bytes = fs.readFileSync(output + name + ".png");
      assert.equal(bytes.readUInt32BE(16), w);
      assert.equal(bytes.readUInt32BE(20), h);
      assert(bytes.length > 250000);
      console.log(f.suggestedFilename(), w, h, bytes.length);
      return f.suggestedFilename();
    };
    await p.evaluate(() =>
      document.querySelector('#cast [data-i="2"]').click(),
    );
    await click("rigLight");
    await click("rigLight");
    await click("pause");
    await draw();
    assert.match(await p.locator("[data-a=rigLight]").innerText(), /月光/);
    await p.screenshot({ path: output + "studio.jpg" });
    await shot("portrait", 2160, 3840);
    await click("reel");
    await click("pause");
    await p.locator("#shotPicker").selectOption("7");
    assert.equal(await p.locator("#timecode").innerText(), "42:00");
    await p.locator("#shotPicker").selectOption("4");
    assert.equal(await p.locator("#timecode").innerText(), "23:00");
    await click("pause");
    await click("pause");
    await p.evaluate(() => {
      const t = document.querySelector("#reelTime");
      t.value = "25.375";
      t.dispatchEvent(new Event("input"));
    });
    const contrast = await p
      .locator("[data-a=nextFrame]")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(contrast, "rgb(39, 60, 59)");
    await click("nextFrame");
    assert.equal(await p.locator("#timecode").innerText(), "25:10");
    await click("priorFrame");
    assert.equal(await p.locator("#timecode").innerText(), "25:09");
    await click("nextFrame");
    await draw();
    await p.screenshot({ path: output + "reel.jpg" });
    assert.equal(await shot("film", 3840, 2160), "Qiting-Lakeside-0610.png");
    await click("garden");
    await draw();
    assert.equal(await p.locator("body.studio").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "Portrait, film frame stepping, tiled download and return to garden passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
