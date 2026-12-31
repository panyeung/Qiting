// Run with fresh browser storage. Exercise the real save panel and both backends.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

async function test(browser, local) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((local) => {
    // Keep the two residents still. Rendering is covered by the other smoke tests.
    window.requestAnimationFrame = () => 0;
    window.confirm = () => !window.cancel;
    if (local) {
      Object.defineProperty(window, "indexedDB", { value: undefined });
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, data) {
        if (key === "qitingEstate3" + window.failKey)
          throw new DOMException("test", "QuotaExceededError");
        return put.call(this, key, data);
      };
    } else {
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function(value,key) {
        const req = add.call(this,value,key);
        if(key === window.failKey)
          req.addEventListener("success",()=>this.transaction.abort());
        return req;
      };
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (value, key) {
        const req = put.call(this, value, key);
        if (key === window.failKey)
          req.addEventListener("success", () => this.transaction.abort());
        return req;
      };
    }
    function openDB() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open("QitingEstate3");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    // Stand in for a second tab saving a newer copy.
    window.setRow = async (key, value) => {
      if (local) return localStorage.setItem("qitingEstate3" + key, JSON.stringify(value));
      const db = await openDB();
      try {
        const tx = db.transaction("world", "readwrite");
        tx.objectStore("world").put(value, key);
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve;
          tx.onabort = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    };
    window.readRow = async (key) => {
      if (local) return JSON.parse(localStorage.getItem("qitingEstate3" + key));
      const db = await openDB();
      try {
        return await new Promise((resolve, reject) => {
          const req = db.transaction("world").objectStore("world").get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => reject(req.error);
        });
      } finally {
        db.close();
      }
    };
  }, local);
  const open = async () => {
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 100 });
  };
  const click = async (selector) => {
    await p.evaluate((selector) => {
      const button = document.querySelector(selector);
      if (!button || button.disabled || button.hidden) throw Error("Unavailable button " + selector);
      button.click();
    }, selector);
    await p.waitForFunction(
      () => !document.body.inert && !document.querySelector('#checkpointPanel[aria-busy=true]'),
      null, { polling: 50 },
    );
  };
  const menu = (i) => click('[data-a=menu][data-i="' + i + '"]');
  const action = (name) => click("[data-checkpoint=" + name + "]");
  const read = (key) => p.evaluate((key) => readRow(key), key);
  const season = () => p.evaluate(() => MuseBridge.read().season);
  await open();
  await menu(4);
  await click('[data-a=speed][data-i="0"]');
  await click('[data-a=season][data-i="3"]');
  await menu(6);
  assert.equal(await p.locator("#checkpointPanel").count(), 1);
  const before = await read(401);
  await action("save");
  const pinned = await read(421);
  assert.equal(pinned.season, 3);
  assert.deepEqual(pinned.pets.map(p=>p.id), ["mikan","kuri"]);
  assert.deepEqual(pinned.pets, before.pets);
  assert.equal(await p.evaluate(()=>"pets" in MuseBridge.read()), false);
  assert.deepEqual(pinned.people.map((q) => q.name), ["Mochi", "Pochi"]);
  assert.deepEqual((await read(401)).items, before.items);
  assert.equal(await read(411), null);
  assert.match(await p.locator("#checkpointPanel").textContent(), /秋/);

  // An edit and an automatic backup must not move the user's checkpoint.
  assert.ok(await p.evaluate(() => MuseBridge.propose("盆栽", -18, 3)));
  await menu(4);
  await click('[data-a=season][data-i="1"]');
  await menu(6);
  assert.equal((await read(401)).items.length, pinned.items.length + 1);
  assert.equal((await read(411)).items.length, pinned.items.length);
  await p.evaluate(() => { window.cancel = true; });
  for (const a of ["save", "restore", "delete"]) await action(a);
  assert.equal(await season(), 1);
  assert.deepEqual(await read(421), pinned);
  await p.evaluate(() => { window.cancel = false; window.failKey = 421; });
  await action("save");
  assert.deepEqual(await read(421), pinned);
  await action("retry");
  await p.evaluate(() => { window.failKey = 401; });
  const backup = await read(411);
  await action("restore");
  assert.equal(await season(), 1);
  assert.deepEqual(await read(411), backup);
  await p.evaluate(() => { window.failKey = null; });

  await action("retry");
  const pending = p.waitForEvent("download");
  await action("export");
  const download = await pending;
  assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(), "utf8")), pinned);
  // Import the actual download, then undo. Neither operation moves the pin.
  const chooser = p.waitForEvent("filechooser");
  await click('[data-a=import]');
  await (await chooser).setFiles(await download.path());
  await p.waitForFunction(() => !document.body.inert && MuseBridge.read().season === 3,
    null, { polling: 50 });
  assert.deepEqual((await read(401)).items, pinned.items);
  assert.deepEqual(await read(421), pinned);
  await menu(6);
  await click('[data-a=backup]');
  assert.equal(await season(), 1);
  await menu(6);
  await action("restore");
  assert.equal(await season(), 3);
  assert.equal((await read(411)).season, 1);
  assert.deepEqual((await read(401)).items, pinned.items);
  await open();
  await menu(6);
  await click("[data-a=backup]");
  assert.equal(await season(), 1);
  assert.deepEqual(await read(421), pinned);
  await menu(6);
  await click('[data-a=reset]');
  assert.deepEqual(await read(421), pinned);

  await menu(6);
  await click('[data-a=slot][data-i="1"]');
  await menu(6);
  assert.equal(await read(422), null);
  await action("save");
  const second = await read(422);
  const newer = { ...second, hour: 9, stamp: second.stamp + 1 };
  await p.evaluate((row) => setRow(422, row), newer);
  await action("restore");
  assert.equal(await read(412), null);
  assert.match(await p.locator(".cpNote").textContent(), /已变化/);
  await action("retry");
  const latest = { ...newer, stamp: newer.stamp + 1 };
  await p.evaluate((row) => setRow(422, row), latest);
  await action("save");
  assert.deepEqual(await read(422), latest);
  await action("retry");
  await action("save");
  assert.equal((await read(422)).hour, second.hour);
  await action("delete");
  assert.equal(await read(422), null);
  assert.deepEqual(await read(421), pinned);
  assert.equal(await read(423), null);
  // An invalid checkpoint is not an empty slot. Only a retry is offered.
  await p.evaluate(() => setRow(423, { version: 3, people: [] }));
  await click('[data-a=slot][data-i="2"]');
  await menu(6);
  assert.equal(await p.locator("[data-checkpoint=retry]").isVisible(), true);
  assert.equal(await p.locator("[data-checkpoint=save]").isVisible(), false);
  assert.deepEqual(await read(423), { version: 3, people: [] });
  // Exercise real slot reads. A failed migration backup must not replace
  // the active scene or change either the old garden or its manual pin.
  const legacy = structuredClone(pinned);
  delete legacy.pets;
  await p.evaluate(row=>setRow(402,row),legacy);
  await p.evaluate(()=>window.failKey=432);
  const secondSlot = '[data-a=slot][data-i="1"]';
  await click(secondSlot);
  assert.deepEqual(await read(402),legacy);
  assert.equal(await read(432),null);
  await p.evaluate(()=>window.failKey=null);
  await click(secondSlot);
  assert.deepEqual(await read(432),legacy);
  assert.deepEqual((await read(402)).pets,pinned.pets);
  const count = () => p.evaluate(()=>MuseBridge.read().petStatus.length);
  assert.equal(await count(),2);
  await p.evaluate(row=>setRow(401,row),{...pinned,pets:[]});
  await menu(6);
  await click('[data-a=slot][data-i="0"]');
  assert.equal(await count(),0);
  await menu(6);
  await action("restore");
  assert.equal(await count(),2);
  assert.deepEqual((await read(411)).pets,[]);
  await menu(6);
  await click("[data-a=backup]");
  assert.equal(await count(),0);
  const bad = {...pinned,pets:[pinned.pets[0],pinned.pets[0]]};
  await p.evaluate(row=>setRow(403,row),bad);
  await menu(6);
  await click('[data-a=slot][data-i="2"]');
  assert.equal(await count(),0);
  assert.deepEqual(await read(403),bad);
  await click(secondSlot);
  assert.equal(await count(),2);
  assert.deepEqual(await read(432),legacy);
  assert.deepEqual(errors, []);
  await p.context().close();
  console.log(local ? "localStorage" : "IndexedDB", "manual checkpoint, cancel, failed writes, export, restore, undo and independent slots OK");
}

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    await test(b, false);
    await test(b, true);
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
