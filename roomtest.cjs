const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 100));
    });
    p.setDefaultTimeout(90000);
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 200 });
    p.on("dialog", (d) => d.accept());
    const migrated = await p.evaluate(async () => {
      const db = await new Promise((r, j) => {
        const req = indexedDB.open("QitingEstate3");
        req.onsuccess = () => r(req.result);
        req.onerror = j;
      });
      const read = (key) =>
        new Promise((r, j) => {
          const req = db.transaction("world").objectStore("world").get(key);
          req.onsuccess = () => r(req.result);
          req.onerror = j;
        });
      let old = await read(401);
      old.lamps = [2, 0, 0, 0, 0, 0];
      delete old.routine;
      old.people[0].bond = 68;
      await new Promise((r, j) => {
        const tx = db.transaction("world", "readwrite");
        tx.objectStore("world").put(old, 2);
        tx.oncomplete = r;
        tx.onerror = j;
      });
      document.querySelector('[data-a="menu"][data-i="6"]').click();
      document.querySelector('[data-a="slot"][data-i="1"]').click();
      for (let i = 0; i < 100; i++) {
        const copy = await read(402);
        if (copy) {
          const original = await read(2);
          db.close();
          return [
            original.lamps.length,
            copy.lamps.length,
            copy.lamps[0],
            copy.people[0].bond,
            copy.routine.volume,
          ];
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    });
    assert.deepEqual(migrated, [6, 14, 2, 68, 42]);
    console.log("legacy slot preserved", migrated);
    let report = await p.evaluate(async () => {
      const M = MuseBridge,
        read = () => M.read();
      const click = (a, i = 0) =>
        document
          .querySelector('[data-a="' + a + '"][data-i="' + i + '"]')
          .click();
      const wait = async (cond) => {
        for (let i = 0; i < 100; i++) {
          if (cond()) return;
          await new Promise((r) => setTimeout(r, 100));
        }
        throw Error("timeout");
      };
      document.querySelector("#daily").click();
      click("dailyTab", 1);
      click("rhythm", 2);
      click("scene", 1);
      const mode = read().routine.mode,
        scene = read().routine.scene,
        meter = document.querySelectorAll("#wellbeing meter").length;
      click("dailyTab", 2);
      assertBridge();
      function assertBridge() {
        if (
          !M.routine("只听安排") ||
          M.routine("invalid") ||
          !M.scene("晚餐") ||
          M.scene("not real")
        )
          throw Error("bridge");
      }
      const silent = read().audio;
      click("ambient");
      await wait(() => read().audio.ambient);
      click("music");
      await wait(() => read().audio.music);
      const vol = document.querySelector("#volume");
      vol.value = 27;
      vol.dispatchEvent(new Event("input"));
      const enabled = read().audio;
      return {
        silent,
        enabled,
        mode,
        scene,
        meter,
        volume: read().routine.volume,
        lights: read().lighting.length,
      };
    });
    console.log(report);
    assert(!report.silent.ambient && !report.silent.music);
    assert(report.enabled.ambient && report.enabled.music);
    assert.deepEqual(
      [report.mode, report.scene, report.meter, report.volume, report.lights],
      [2, 1, 6, 27, 14],
    );
    await p.screenshot({ path: "/tmp/room32.png" });
    await p.evaluate(() => {
      document.querySelector("[data-a=ambient]").click();
      document.querySelector("[data-a=music]").click();
    });
    await p.waitForFunction(
      () => !MuseBridge.read().audio.music && !MuseBridge.read().audio.ambient,
      null,
      { polling: 200 },
    );
    await p.evaluate(() =>
      document.querySelector('[data-a=dailyTab][data-i="1"]').click(),
    );
    await p.screenshot({ path: "/tmp/panel32.png" });
    assert.deepEqual(errors, []);
    console.log("Sound + controls OK");
  } finally {
    await b.close();
  }
})();
