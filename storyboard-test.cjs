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
    const dir = "artifacts/seasons";
    fs.mkdirSync(dir, { recursive: true });
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 350));
        errors.push(m.text().slice(0, 280));
      }
    });
    p.setDefaultTimeout(170000);
    const click = (sel) =>
      p.evaluate((s) => document.querySelector(s).click(), sel);
    const press = (name) => click("[data-sb=" + name + "]");
    const wait = () =>
      p.waitForFunction(() => window.MuseBridge?.read()?.graphics?.ready);
    const board = () => p.evaluate(() => MuseBridge.read().storyboard);
    const shot = async (name) => {
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
      await p.screenshot({ path: dir + "/" + name + ".jpg", quality: 90 });
    };
    const base = pathToFileURL(process.cwd() + "/index.html").href;
    await p.goto(base);
    await wait();
    await shot("home");
    await p.locator("#movieDoor").tap();
    await p.waitForFunction(
      () => MuseBridge.read().graphics.area === "seasons",
    );
    assert.equal((await board()).total, 17);
    assert.equal((await board()).count, 4);
    await click('[data-shot="0"]');
    await shot("phone");
    await press("edit");
    const change = (s, k) => p.locator("#sb-" + s).selectOption(String(k));
    await change("season", 2);
    await change("camera", 3);
    await change("act", 2);
    await change("seconds", 6);
    await press("add");
    assert.equal((await board()).count, 5);
    await press("right");
    assert.equal((await board()).index, 2);
    await press("left");
    await press("remove");
    assert.equal((await board()).count, 4);
    await press("undo");
    assert.equal((await board()).count, 5);
    await shot("edit");
    const dl = p.waitForEvent("download");
    await press("export");
    const buffer = fs.readFileSync(await (await dl).path());
    const json = JSON.parse(buffer);
    assert.deepEqual(Object.keys(json), ["format", "shots"]);
    assert.deepEqual(json.shots[0], {
      season: 2,
      act: 2,
      camera: 3,
      seconds: 6,
    });
    await press("reset");
    assert.equal((await board()).count, 4);
    const upload = (bytes) =>
      p.locator("#sbFile").setInputFiles({
        name: "board.json",
        mimeType: "application/json",
        buffer: bytes,
      });
    await upload(Buffer.from('{"format":"qiting.storyboard.v1","shots":[]}'));
    await p.waitForFunction(() =>
      document.querySelector("#sbStatus").textContent.includes("不符合"),
    );
    assert.equal((await board()).count, 4);
    await upload(buffer);
    await p.waitForFunction(() => MuseBridge.read().storyboard.count === 5);
    console.log("Touch, editing, undo, rejection, JSON round trip OK");
    await press("edit");
    await press("leave");
    await p.waitForFunction(() => MuseBridge.read().graphics.area === "home");
    assert.equal(await p.evaluate(() => MuseBridge.read().people.length), 2);
    await p.goto(base + "#seasons");
    await p.reload();
    await wait();
    assert.equal((await board()).count, 5);
    await p.setViewportSize({ width: 1120, height: 660 });
    await click('[data-shot="0"]');
    await p.evaluate(() => {
      const t = document.querySelector("#sbRange");
      t.value = 42;
      t.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert.equal((await board()).time, 1.75);
    await shot("wide");
    await press("clean");
    assert(!(await p.locator("#sbDock").isVisible()));
    await press("clean");
    assert(await p.locator("#sbDock").isVisible());
    console.log("Reload, deep link, seek, clean mode OK");
    if (!process.env.QUICK) {
      const file = p.waitForEvent("download");
      await press("photo");
      const png = await file;
      await png.saveAs(dir + "/season.png");
      const bytes = fs.readFileSync(dir + "/season.png");
      assert.equal(bytes.readUInt32BE(16), 3840);
      assert.equal(bytes.readUInt32BE(20), 2160);
      assert(bytes.length > 250000);
      console.log("4K OK", bytes.length);
    }
    if (await p.locator("#sbVideo").isVisible()) {
      await press("video");
      await p.waitForFunction(
        () =>
          MuseBridge.read().camera.recording &&
          MuseBridge.read().storyboard.time > 0.62,
      );
      console.log("Testing early stop at", (await board()).time);
      const pending = p
        .waitForEvent("download", { timeout: 22000 })
        .catch(() => null);
      await click("#stopClip");
      const clip = await pending;

      assert(clip, "Recording should contain frames");
      assert(fs.statSync(await clip.path()).size > 4096);
      await clip.saveAs(
        dir + "/film." + clip.suggestedFilename().split(".").pop(),
      );
      await p.waitForFunction(
        () =>
          !MuseBridge.read().camera.recording &&
          document.getElementById("board").classList.contains("filming") ===
            false,
      );
      console.log("Early stop, download and controls OK");
    }
    await press("leave");
    await click("#launch");
    await click('[data-a="seasons"]');
    assert((await board()).active);
    await press("leave");
    assert(!(await board()).active);
    assert.deepEqual(errors, []);
    console.log("Re-entry, cast and exit OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
