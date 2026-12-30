const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
      "--ignore-gpu-blocklist",
    ],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(String(e));
      console.error(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.error(m.text().slice(0, 260));
      }
    });
    p.setDefaultTimeout(150000);
    const out = "artifacts/qa";
    fs.mkdirSync(out, { recursive: true });
    const click = (sel) =>
      p.evaluate((s) => document.querySelector(s).click(), sel);
    const state = () => p.evaluate(() => MuseBridge.read());
    const shot = async (name) => {
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
      await p.screenshot({ path: out + "/" + name + ".jpg", quality: 88 });
    };
    const loaded = () =>
      p.waitForFunction(() => !!window.MuseBridge, null, { polling: 300 });
    await p.goto("file://" + process.cwd() + "/index.html");
    await loaded();
    await click('[data-a=menu][data-i="4"]');
    await click('[data-a=hour][data-i="3"]');
    await click('[data-a=season][data-i="1"]');
    await click("#close");
    await shot("home");
    console.log("Load", (await state()).release);
    await click("#daily");
    await click('[data-a=dailyTab][data-i="3"]');
    assert.match(await p.locator("#mindPanel").textContent(), /亲密度/);
    await shot("mind");
    console.log("Mind OK");
    await click("#close");
    await click("#islandOpen");
    await p.waitForFunction(
      () =>
        document.querySelector("#islandShot").getBoundingClientRect().width > 0,
    );
    const button = await p.locator("#islandShot").boundingBox();
    assert(
      button.x >= 0 &&
        button.x + button.width <= 390 &&
        button.y >= 0 &&
        button.y + button.height <= 844,
    );
    const png = p.waitForEvent("download");
    await click("#islandShot");
    const image = await png;
    await image.saveAs(out + "/Island-4K.png");
    const portrait = fs.readFileSync(out + "/Island-4K.png");
    assert.equal(portrait.readUInt32BE(16), 2160);
    assert.equal(portrait.readUInt32BE(20), 3840);
    assert(portrait.length > 200000);
    console.log("Island vertical 4K OK", portrait.length);
    await click("#townOpen");
    await shot("build");
    console.log(
      "Building",
      await p.locator("#townMessage").textContent(),
      (await state()).island.settlement,
    );
    await click("#townBuild");
    assert.equal((await state()).settlement.parts.length, 1);
    await click("#townUndo");
    assert.equal((await state()).settlement.parts.length, 0);
    await click("#townRedo");
    assert.equal((await state()).settlement.parts.length, 1);
    await click("#townDone");
    await shot("map");
    await click("#roamOpen");
    await shot("walk");
    await click("#roamMap");
    await click('[data-trip="1"]');
    await shot("path");
    console.log("Roam", (await state()).island.roam);
    await click("#roamEnd");
    await click("#islandExit");
    await p.reload();
    await loaded();
    assert.equal((await state()).settlement.parts.length, 1);
    console.log("Construction, undo, redo and persistence OK");
    await click('[data-a=menu][data-i="6"]');
    assert.match(await p.locator("#syncPanel").textContent(), /个人云备份/);
    await click("#close");
    await p.setViewportSize({ width: 1152, height: 648 });
    await p.waitForFunction(
      () =>
        innerWidth > innerHeight &&
        document.querySelector("main canvas").clientWidth === innerWidth,
    );
    await click('[data-a=menu][data-i="3"]');
    await click("[data-a=landing]");
    assert.equal((await state()).items.at(-1).l, 1);
    await click("[data-a=undo]");
    await click('[data-a=menu][data-i="0"]');
    await click("[data-a=goHome]");
    await click('[data-a=menu][data-i="0"]');
    for (const look of [0, 2, 1]) {
      await click('[data-a=filmLook][data-i="' + look + '"]');
      assert.equal((await state()).camera.look, look);
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
    }
    console.log("Three lens choices OK");
    await click("[data-a=photo]");
    await shot("lens");
    const download = p.waitForEvent("download");
    await click("[data-a=ultra]");
    const file = await download;
    await file.saveAs(out + "/Qiting-4K.png");
    const bytes = fs.readFileSync(out + "/Qiting-4K.png");
    assert.equal(bytes.readUInt32BE(16), 3840);
    assert.equal(bytes.readUInt32BE(20), 2160);
    assert(bytes.length > 200000);
    console.log("4K PNG OK", bytes.length);
    await click("#close");
    await click("#launch");
    await click("[data-a=reel]");
    await click("[data-a=pause]");
    await p.evaluate(() => {
      const seek = document.querySelector("#reelTime");
      seek.value = "26";
      seek.dispatchEvent(new Event("input"));
    });
    await shot("film");
    await click("#garden");
    assert.equal(await p.locator(".studio").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Reel OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
