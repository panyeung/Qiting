// Exercise each real release on its own clean, isolated origin.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const checkpoint = require("./ops/checkpoint.cjs");
const current = require("./package.json").version;

async function check(body, release) {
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
    // Exercise real startup and storage without waiting on GPU frame timing.
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    const url = "https://qiting.invalid/";
    await p.route("**/*", (r) =>
      r.request().url() === url
        ? r.fulfill({
            contentType: "text/html; charset=utf-8",
            body,
          })
        : r.abort(),
    );
    const ready = async () => {
      await p.goto(url);
      await p.waitForFunction(
        () => window.MuseBridge?.read().people?.length === 2,
        null,
        { polling: 100 },
      );
    };
    await ready();
    assert.equal(await p.evaluate(() => MuseBridge.read().release), release);
    await p.goto("about:blank");
    // Modify a synthetic fixture on this origin without a running game auto-saving it.
    body = fs.readFileSync("index.html");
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
      const row = await new Promise((resolve, reject) => {
        const read = db.transaction("world").objectStore("world").get(401);
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      if (!row) throw Error("The checkpoint did not create IndexedDB slot 401");
      const tx = db.transaction("world", "readwrite"),
        os = tx.objectStore("world");
      row.speed = 0;
      row.people[0].bond = 73;
      row.people[1].bond = 62;
      row.islandGarden = 2;
      row.routine.volume = 29;
      row.items[0].col = "#126947";
      os.put(row, 401);
      const snapshot = { items: row.items, untouched: {} };
      for (const key of [411, 402, 412, 403, 413]) {
        const item = { ...row, hour: key % 100, islandGarden: key % 4 };
        snapshot.untouched[key] = item;
        os.put(item, key);
      }
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      return snapshot;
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
      const untouched = {};
      for (const key of [411, 402, 412, 403, 413]) untouched[key] = await read(key);
      const saved = await read(401);
      db.close();
      const fields = (v) => ({
        people: v.people.map(({ name, bond }) => [name, bond]),
        items: v.items,
        garden: v.islandGarden,
        volume: v.routine.volume,
      });
      return { release: s.release, live: fields(s), saved: fields(saved), untouched };
    });
    const expected = {
      people: [["Mochi", 73], ["Pochi", 62]],
      items: seed.items,
      garden: 2,
      volume: 29,
    };
    assert.equal(result.release, current);
    assert.deepEqual(result.live, expected);
    assert.deepEqual(result.saved, expected);
    assert.deepEqual(result.untouched, seed.untouched);
    assert.deepEqual(errors, []);
    console.log(
      `Same-origin ${release} → ${current}: residents, furniture, garden, volume and all six slots OK`,
    );
  } finally {
    await b.close();
  }
}

(async () => {
  const [, , file, release = "3.7.0"] = process.argv;
  if (file) return check(fs.readFileSync(file), release);
  for (const version of ["3.7", "4.2"])
    await check(checkpoint(version), version + ".0");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
