// Real, isolated IndexedDB and canvas. No garden boot, WebGL or network.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");

(async () => {
  const script = buildSync({
    stdin: { contents: 'export { savePhoto } from "./src/photo-album"; export { mountChronicle } from "./src/chronicle-panel";', resolveDir: __dirname },
    bundle: true, write: false, globalName: "album", format: "iife",
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-gpu", "--disable-webgl"],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    await page.route("http://localhost/**", route => route.fulfill({
      contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><section style="width:275px"></section>',
    }));
    await page.goto("http://localhost/photo-test");
    await page.addScriptTag({content:script});
    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 768; canvas.height = 384;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ec5734"; ctx.fillRect(0, 0, 768, 384);
      window.shot = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      window.scene = { mind:{diary:[],walks:0}, routine:{counts:Array(9).fill(0)} };
      window.confirm = () => true;
      window.mount = (slot) => {
        album.mountChronicle(document.querySelector("section"), scene, "zh",
          () => { throw Error("Album touched the main save"); }, slot);
        document.querySelector("[data-album=panel]").open = true;
      };
    });
    assert.equal(await page.evaluate(() => album.savePhoto(1,shot)),false);
    assert.deepEqual(await page.evaluate(() => indexedDB.databases()),[]);
    const selector = key => "[data-album="+key+"]";
    const click = key => page.locator(selector(key)).first().click();
    const mount = async slot => {
      await page.evaluate(i => mount(i),slot);
      await page.waitForSelector("[data-album=panel][aria-busy=false]");
    };
    const wait = () => page.waitForSelector("[data-album=panel][aria-busy=false]");
    const toggle = async key => { await click(key); await wait(); };
    const count = () => page.locator("[data-album=panel] img").count();
    await mount(1);
    assert.equal(await count(),0);
    const original = await page.evaluate(() => JSON.stringify(scene));
    await toggle("enable");
    assert.equal(await page.evaluate(() => album.savePhoto(1,shot)),true);
    assert.equal(await page.evaluate(() => album.savePhoto(2,shot)),false);
    await assert.rejects(page.evaluate(() => album.savePhoto(1, new Blob(["not PNG"],{type:"image/png"}))));
    await assert.rejects(page.evaluate(() => album.savePhoto(4,shot)));
    await mount(2);
    assert.equal(await count(),0);
    await mount(1);
    assert.equal(await count(),1);
    assert.deepEqual(await page.locator("img").evaluate(async image => {
      await image.decode(); return [image.naturalWidth,image.naturalHeight];
    }), [384,192]);
    await toggle("star");
    await mount(1);
    assert.equal(await page.locator(selector("remove")).count(),0);
    const link = page.waitForEvent("download");
    await click("export");
    const file = await link;
    assert.match(file.suggestedFilename(), /\.png$/);
    assert.equal(await file.failure(),null);
    await toggle("disable");
    assert.equal(await page.evaluate(() => album.savePhoto(1,shot)),false);
    await mount(1);
    assert.equal(await count(),1);
    await toggle("enable");
    await page.evaluate(() => {
      // Simulate disabling the album while the PNG decoder is still busy.
      const decode = window.createImageBitmap;
      const delayed = new Promise(resolve => { window.resumeDecode = resolve; });
      window.createImageBitmap = async (...args) => {
        window.createImageBitmap = decode;
        window.decoding = true;
        await delayed;
        return decode(...args);
      };
      window.inFlight = album.savePhoto(1,shot);
    });
    await page.waitForFunction(() => window.decoding);
    await toggle("disable");
    assert.equal(await page.evaluate(() => { resumeDecode(); return inFlight; }),false);
    await toggle("enable");
    assert.equal(await count(),1);
    await page.evaluate(() => {
      window.space = navigator.storage.estimate;
      navigator.storage.estimate = async () => ({usage:0,quota:0});
    });
    await assert.rejects(page.evaluate(() => album.savePhoto(1,shot)), /album-full/);
    await page.evaluate(() => { navigator.storage.estimate = space; });
    // Abort after the add request succeeds: only a committed transaction counts.
    await page.evaluate(() => {
      window.add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function(...args) {
        const req = add.apply(this, args);
        req.onsuccess = () => this.transaction.abort();
        return req;
      };
    });
    await assert.rejects(page.evaluate(() => album.savePhoto(1,shot)));
    await page.evaluate(() => { IDBObjectStore.prototype.add = add; });
    const batch = await page.evaluate(async () => {
      const saves = await Promise.allSettled(Array.from({length:12},() => album.savePhoto(1,shot)));
      return saves.map(x=>x.status==="fulfilled" ? x.value : x.reason.message);
    });
    assert.equal(batch.filter(x => x===true).length,11);
    assert.equal(batch.filter(x => x==="album-full").length,1);
    await mount(1);
    assert.equal(await count(),12);
    assert.equal(await page.locator(selector("unstar")).count(),1);
    await toggle("unstar");
    await toggle("remove");
    assert.equal(await count(),11);
    await mount(3);
    assert.equal(await count(),0);
    assert.equal(await page.evaluate(() => JSON.stringify(scene)),original);
    assert.deepEqual(errors,[]);
    console.log("Album OK: opt-in, PNG, slots, favorites, download, abort, concurrent capacity, deletion.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
