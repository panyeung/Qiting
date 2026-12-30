// Start in a clean browser context, with real v3.5.4 data at the legacy key.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const old = require("./world/sample-v354.json");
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
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    const page = pathToFileURL(require("path").resolve("index.html")).href;
    await p.addInitScript((legacy) => {
      const req = indexedDB.open("QitingEstate3", 1);
      req.onupgradeneeded = () => {
        const os = req.result.createObjectStore("world");
        os.put(legacy, 301);
        os.put({ ...legacy, season: 1 }, 311);
      };
      req.onsuccess = () => req.result.close();
      const put = IDBObjectStore.prototype.put;
      window.committed = false;
      IDBObjectStore.prototype.put = function (value, key) {
        if (key === 401) {
          if (window.noSpace)
            throw new DOMException("simulated", "QuotaExceededError");
          this.transaction.addEventListener("complete", () => {
            window.committed = true;
          });
        }
        return put.call(this, value, key);
      };
    }, old);
    await p.goto(page);
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 100 });
    p.on("dialog", (dialog) => dialog.accept());
    const result = await p.evaluate(async () => {
      const ready = window.committed;
      const db = await new Promise((res, rej) => {
        const req = indexedDB.open("QitingEstate3");
        req.onerror = () => rej(req.error);
        req.onsuccess = () => res(req.result);
      });
      const read = (key) =>
        new Promise((res, rej) => {
          const req = db.transaction("world").objectStore("world").get(key);
          req.onerror = () => rej(req.error);
          req.onsuccess = () => res(req.result);
        });
      const before = await read(301),
        backup = await read(311),
        current = await read(401);
      window.noSpace = true;
      document.querySelector('[data-a=menu][data-i="6"]').click();
      document.querySelector('[data-a=slot][data-i="1"]').click();
      while (document.body.inert)
        await new Promise((resolve) => setTimeout(resolve, 25));
      const stillHere = MuseBridge.read().people[0].bond;
      const empty = await read(402);
      // The legacy backup is spring, the current garden is autumn. First
      // reject the main write, then retry and undo through the same button.
      async function restoreBackup() {
        if (!document.querySelector('[data-a=backup]'))
          document.querySelector('[data-a=menu][data-i="6"]').click();
        document.querySelector('[data-a=backup]').click();
        while (document.body.inert)
          await new Promise((resolve) => setTimeout(resolve, 25));
        return [
          MuseBridge.read().season,
          (await read(401)).season,
          (await read(411))?.season ?? null,
        ];
      }
      const failed = await restoreBackup();
      window.noSpace = false;
      const restored = await restoreBackup();
      const undone = await restoreBackup();
      const legacyBackup = await read(311);
      db.close();
      return {
        ready, before, backup, current, stillHere, empty,
        failed, restored, undone, legacyBackup,
      };
    });
    assert.equal(result.ready, true);
    assert.deepEqual(result.before, old);
    assert.deepEqual(result.backup, { ...old, season: 1 });
    assert.ok(result.current.mind);
    assert.equal(result.current.islandGarden, 2);
    assert.equal(result.current.routine.volume, 21);
    assert.deepEqual(result.current.routine.counts, old.routine.counts);
    assert.deepEqual(result.current.items, old.items);
    assert.equal(result.stillHere, 81);
    assert.equal(result.empty, undefined);
    assert.deepEqual(result.failed, [3, 3, null], "failed restore changed the garden");
    assert.deepEqual(result.restored, [1, 1, 3], "restore lost the previous garden");
    assert.deepEqual(result.undone, [3, 3, 1], "restore was not reversible");
    assert.deepEqual(result.legacyBackup, result.backup);
    assert.deepEqual(errors, []);
    console.log(
      "3.5.4 upgrade passed: early save commit, old slot and backup untouched, furniture, garden, memories, quota failure and reversible restore",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
