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
    // A supported codec can still fail to start, for example under resource pressure.
    const failed = await p.evaluate(() => {
      sbEdit.click();
      sbRange.value = "36";
      sbRange.dispatchEvent(new Event("input"));
      const before = MuseBridge.read().storyboard;
      const start = MediaRecorder.prototype.start;
      let track;
      MediaRecorder.prototype.start = function () {
        track = this.stream.getVideoTracks()[0];
        throw new DOMException("Encoder unavailable", "NotSupportedError");
      };
      try {
        sbVideo.click();
      } finally {
        MediaRecorder.prototype.start = start;
      }
      return {
        before,
        after: MuseBridge.read().storyboard,
        editing: !sbPanel.hidden,
        recording: MuseBridge.read().camera.recording,
        track: track.readyState,
        message: sbStatus.textContent,
      };
    });
    assert.equal(failed.before.time, 1.5);
    assert.deepEqual(failed.after, failed.before);
    assert(failed.editing && !failed.recording);
    assert.equal(failed.track, "ended");
    assert.match(failed.message, /无法开始录制/);
    console.log("Failed recorder startup preserves the editor and playhead");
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
