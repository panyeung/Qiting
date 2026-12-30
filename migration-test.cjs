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
    const p = await b.newPage({ viewport: { width: 360, height: 640 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.setDefaultTimeout(110000);
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => window.MuseBridge, null, { polling: 250 });
    p.on("dialog", (d) => d.accept());
    const old = require("./world/sample-v32.json");
    const [before, after] = await p.evaluate(async (fixture) => {
      const open = indexedDB.open("QitingEstate3");
      const db = await new Promise(
        (resolve) => (open.onsuccess = () => resolve(open.result)),
      );
      function read(n) {
        return new Promise((resolve) => {
          const r = db.transaction("world").objectStore("world").get(n);
          r.onsuccess = () => resolve(r.result);
        });
      }
      const tx = db.transaction("world", "readwrite");
      tx.objectStore("world").put(fixture, 103);
      await new Promise((resolve) => (tx.oncomplete = resolve));
      document.querySelector('[data-a="menu"][data-i="6"]').click();
      document.querySelector('[data-a="slot"][data-i="2"]').click();
      for (let i = 0; i < 200; i++) {
        const fresh = await read(203);
        if (fresh) {
          const prev = await read(103);
          db.close();
          return [prev, fresh];
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    }, old);
    assert.deepEqual(before, old);
    assert.deepEqual(after.lamps, [...old.lamps, 0, 0, 0, 0]);
    assert.deepEqual(after.routine.counts, [...old.routine.counts, 0, 0, 0]);
    assert.equal(after.routine.volume, 52);
    assert.equal(after.people[1].bond, 76);
    assert.deepEqual(after.items, old.items);
    console.log("IndexedDB v3.2 103 to 203 OK");
    for (const [i, zone] of [
      "工作室",
      "茶室",
      "温泉馆",
      "庭院连廊",
    ].entries()) {
      await p.evaluate(
        (n) =>
          document.querySelector('[data-a="tour"][data-i="' + n + '"]').click(),
        i + 12,
      );
      await p.waitForFunction(
        (z) => window.MuseBridge.read().audio.zone === z,
        zone,
        { polling: 240 },
      );
      console.log("zone", zone);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
