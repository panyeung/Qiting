const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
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
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 180));
    });
    p.setDefaultTimeout(110000);
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => !!window.MuseBridge);
    const click = async (sel) =>
      p.evaluate((s) => document.querySelector(s).click(), sel);
    const island = () => p.evaluate(() => MuseBridge.read().island);
    const until = (fn) => p.waitForFunction(fn, null, { polling: 220 });
    const seed = await p.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open("QitingEstate3");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const tx = db.transaction("world", "readwrite"),
        store = tx.objectStore("world");
      const req = store.get(401);
      let old;
      req.onsuccess = () => {
        old = req.result;
        old.people[0].bond = 83;
        old.hour = 13;
        old.season = 1;
        old.speed = 0;
        delete old.islandGarden;
        store.put(old, 202);
      };
      await new Promise((res, rej) => {
        tx.oncomplete = res;
        tx.onabort = () => rej(tx.error);
      });
      db.close();
      return old;
    });
    await click('[data-a="menu"][data-i="6"]');
    await click('[data-a="slot"][data-i="1"]');
    await until(() => MuseBridge.read().people[0].bond === 83);
    assert.equal(await p.evaluate(() => MuseBridge.read().release), require("./package.json").version);
    await click("#islandOpen");
    await until(() => MuseBridge.read().island.active);
    assert.equal((await island()).loaded, 0);
    await click('[data-stop="2"]');
    await until(() => MuseBridge.read().island.loaded > 0);
    const detail = await island();
    assert(detail.loaded < detail.total);
    assert.equal(detail.station, "飞瀑");
    await click("#walkIsland");
    await click("#paceIsland");
    await until(() => MuseBridge.read().island.meters > 285);
    await click("#walkIsland");
    assert.equal((await island()).walking, false);
    for (const i of [0, 3, 4, 1]) await click('[data-stop="' + i + '"]');
    for (let i = 0; i < 3; i++) {
      await click("#waterBed");
      await p.waitForFunction(
        (n) => MuseBridge.read().island.garden === n,
        i + 1,
        { polling: 200 },
      );
      await until(() => !document.querySelector("#waterBed").disabled);
    }
    for (const n of [2, 3, 4, 1]) {
      await click("#seasonIsland");
      assert.equal((await island()).season, n);
      if (n === 4) {
        await click("#waterBed");
        assert.equal((await island()).garden, 3);
      }
    }
    await click('[data-stop="-1"]');
    await until(() => MuseBridge.read().island.loaded === 0);
    await click("#islandExit");
    assert.equal((await island()).active, false);
    const [before, after] = await p.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const r = indexedDB.open("QitingEstate3");
        r.onsuccess = () => resolve(r.result);
      });
      const records = await Promise.all(
        [202, 402].map(
          (key) =>
            new Promise((resolve) => {
              const r = db.transaction("world").objectStore("world").get(key);
              r.onsuccess = () => resolve(r.result);
            }),
        ),
      );
      db.close();
      return records;
    });
    assert.deepEqual(before, seed);
    assert.equal(after.islandGarden, 3);
    assert.equal(after.people[0].bond, 83);
    assert.equal(await p.evaluate(() => MuseBridge.together("matcha")), true);
    assert.deepEqual(errors, []);
    console.log(
      "Island 3.4: 202 -> 402, two walkers, routes, seasons, flowers, home and LOD OK",
      detail,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
