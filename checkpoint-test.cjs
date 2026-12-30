// Run from the developer archive, with a clean isolated site and a real 3.7 checkpoint.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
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
    p.setDefaultTimeout(100000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let path = process.argv[2] || "../checkpoints/Qiting-v3.7.html";
    const url = "https://qiting.invalid/";
    await p.route("**/*", (r) =>
      r.request().url() === url
        ? r.fulfill({
            contentType: "text/html; charset=utf-8",
            body: fs.readFileSync(path),
          })
        : r.abort(),
    );
    const ready = async () => {
      await p.goto(url);
      await p.waitForFunction(
        () => window.MuseBridge?.read().people?.length === 2,
      );
    };
    await ready();
    assert.equal(
      await p.evaluate(() => MuseBridge.read().release),
      process.argv[3] || "3.7.0",
    );
    await p.goto("about:blank");
    // Modify a synthetic fixture on this origin without a running game auto-saving it.
    path = "index.html";
    await p.route("https://qiting.invalid/seed", (r) =>
      r.fulfill({ contentType: "text/html", body: "<title>Test</title>" }),
    );
    await p.goto(url + "seed");
    const seed = await p.evaluate(async () => {
      const req = indexedDB.open("QitingEstate3");
      const db = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const tx = db.transaction("world", "readwrite"),
        os = tx.objectStore("world"),
        fetch = os.get(401);
      let n;
      fetch.onsuccess = () => {
        const row = fetch.result;
        n = row.items.length;
        row.people[0].bond = 73;
        row.islandGarden = 2;
        row.routine.volume = 29;
        os.put(row, 401);
        os.put({ ...row, islandGarden: 1 }, 411);
        os.put({ ...row, islandGarden: 3 }, 402);
      };
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      return n;
    });
    await ready();
    const result = await p.evaluate(async () => {
      const s = MuseBridge.read();
      const req = indexedDB.open("QitingEstate3");
      const db = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const read = (k) =>
        new Promise((resolve, reject) => {
          const g = db.transaction("world").objectStore("world").get(k);
          g.onsuccess = () => resolve(g.result);
          g.onerror = () => reject(g.error);
        });
      const old = await read(411),
        other = await read(402);
      db.close();
      return [
        s.release,
        s.people[0].bond,
        s.items.length,
        s.islandGarden,
        s.routine.volume,
        old.islandGarden,
        other.islandGarden,
      ];
    });
    assert.deepEqual(result, ["4.2.0", 73, seed, 2, 29, 1, 3]);
    assert.deepEqual(errors, []);
    console.log(
      "Same-origin " +
        (process.argv[3] || "3.7.0") +
        " → 4.2 world, settings, backup and adjacent slot OK",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
