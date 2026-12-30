const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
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
    const mobile = process.env.MOBILE === "1";
    const p = await b.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 768, height: 432 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const out = mobile ? "artifacts/scene43/mobile/" : "artifacts/scene43/";
    fs.mkdirSync(out, { recursive: true });
    p.setDefaultTimeout(120000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    p.on("console", (m) => {
      if (
        /Frame error/.test(m.text()) ||
        m.type() === "error" ||
        /INVALID|FRAMEBUFFER/.test(m.text())
      ) {
        console.error(m.text().slice(0, 1500));
        errors.push(m.text());
      }
    });
    await p.addInitScript(() => {
      localStorage.setItem("qiting.camera.quality", JSON.stringify("cinema"));
      // Advance a single real animation frame per assertion on slow software GPUs.
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        raf((now) => {
          if (window.MuseBridge?.read().graphics.ready)
            window.pendingFrames.push(callback);
          else callback(now);
        });
      window.pendingFrames = [];
      window.step = () => {
        for (const cb of window.pendingFrames.splice(0)) cb(performance.now());
      };
    });
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
    await p.waitForFunction(
      () =>
        window.MuseBridge?.read()?.graphics?.ready &&
        window.pendingFrames?.length,
      null,
      { polling: 100 },
    );
    const click = (sel) =>
      p.evaluate((s) => document.querySelector(s).click(), sel);
    const frame = async () => {
      await p.waitForFunction(() => window.pendingFrames.length > 0, null, {
        polling: 100,
      });
      await p.evaluate(() => window.step());
    };
    const lake = () => p.evaluate(() => MuseBridge.read().lake);
    for (const i of [0, 1, 2, 3]) {
      await click("#time");
      await click('[data-a=lakeside][data-i="' + i + '"]');
      await frame();
      const report = await lake();
      console.log("shot", i, report);
      assert.deepEqual(errors, []);
      assert.equal(report.active, i < 2);
      if (i < 2) assert.equal(Math.max(report.width, report.height), 896);
      const data = await p.evaluate(() => {
        const s = MuseBridge.read();
        return [s.hour, s.weather, s.season, s.people.length, s.lamps.length];
      });
      assert.deepEqual(
        data,
        [
          [17, 0, 1, 2, 14],
          [13, 1, 2, 2, 14],
          [21, 2, 4, 2, 14],
          [7, 0, 3, 2, 14],
        ][i],
      );
      fs.writeFileSync(
        out + "new" + i + ".png",
        Buffer.from(
          await p.evaluate(
            () =>
              document.querySelector("main canvas").toDataURL().split(",")[1],
          ),
          "base64",
        ),
      );
      if (process.env.PHOTO === String(i)) {
        await click('[data-a=menu][data-i="0"]');
        await click("[data-a=photo]");
        const wait = p.waitForEvent("download", { timeout: 300000 });
        await click("[data-a=ultra]");
        await (await wait).saveAs(out + "lake.png");
        const png = fs.readFileSync(out + "lake.png");
        assert.equal(png.readUInt32BE(16), mobile ? 2160 : 3840);
        assert.equal(png.readUInt32BE(20), mobile ? 3840 : 2160);
        if (report.active)
          assert.equal((await lake()).frames, report.frames + 1);
        console.log("Photo OK", png.length);
        await click("[data-a=photo]");
      }
    }
    await click('[data-a=menu][data-i="0"]');
    await click('[data-a=quality][data-i="1"]');
    await click("#time");
    await click('[data-a=lakeside][data-i="0"]');
    await frame();
    const eco = await lake();
    assert(!eco.active && !eco.width && !eco.height);
    await click('[data-a=menu][data-i="0"]');
    await click('[data-a=quality][data-i="2"]');
    await frame();
    const balanced = await lake();
    assert(
      balanced.active &&
        Math.max(balanced.width, balanced.height) === 448 &&
        balanced.frames > eco.frames,
    );
    console.log(
      "Lightweight releases target, balanced restores reflection",
      balanced,
    );
    for (const [enter, exit, area] of [
      ["#launch", "#stage [data-a=garden]", "studio"],
      ["#islandOpen", "#islandExit", "island"],
    ]) {
      const before = await lake();
      assert(before.active);
      await click(enter);
      await frame();
      assert.equal(await p.evaluate(() => MuseBridge.read().graphics.area), area);
      const away = await lake();
      console.log(area, away);
      assert(!away.active && !away.width && !away.height);
      assert.equal(away.frames, before.frames);
      await click(exit);
      await click("#time");
      await click('[data-a=lakeside][data-i="0"]');
      await frame();
      const back = await lake();
      assert(back.active && back.frames > before.frames);
      assert.equal(Math.max(back.width, back.height), 448);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
