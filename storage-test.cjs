const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
const executablePath = process.env.CHROME || "/usr/bin/chromium";

async function check(mode) {
  const b = await chromium.launch({
    executablePath,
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
      if (m.type() === "error") console.log(m.text().slice(0, 120));
    });
    if (mode === "read-timeout") {
      // Seed a real slot, then lose only the first get() callback on reload.
      await p.goto("file://" + process.cwd() + "/index.html");
      await p.waitForFunction(() => !!window.MuseBridge);
      await p.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const r = indexedDB.open("QitingEstate3");
          r.onsuccess = () => resolve(r.result);
        });
        const tx = db.transaction("world", "readwrite");
        const store = tx.objectStore("world");
        const req = store.get(401);
        req.onsuccess = () => {
          const data = req.result;
          data.speed = 0;
          data.people[1].bond = 76;
          store.put(data, 401);
          store.put(data, 411);
        };
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve;
          tx.onabort = () => reject(tx.error);
        });
        db.close();
        window.onpagehide = document.onvisibilitychange = null;
      });
      await p.addInitScript(() => {
        const get = IDBObjectStore.prototype.get;
        let first = true;
        IDBObjectStore.prototype.get = function (key) {
          if (key === 401 && first) {
            first = false;
            return {};
          }
          return get.call(this, key);
        };
        window.writes = [];
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (value, key) {
          window.writes.push({ key, bond: value?.people?.[1]?.bond });
          return put.call(this, value, key);
        };
      });
    } else if (mode === "blocked") {
      await p.addInitScript(() => {
        for (const key of ["indexedDB", "localStorage"])
          Object.defineProperty(window, key, {
            configurable: true,
            get() {
              throw new DOMException("storage disabled", "SecurityError");
            },
          });
      });
    } else {
      await p.addInitScript(() => {
        Object.defineProperty(window, "indexedDB", {
          configurable: true,
          value: { open: () => ({}) },
        });
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get() {
            throw new DOMException("storage disabled", "SecurityError");
          },
        });
      });
    }
    p.setDefaultTimeout(45000);
    const started = Date.now();
    // With storage blocked, WebGL can draw several frames before load.
    // Split the same two deadlines at DOMContentLoaded. Require both the
    // full page and the usable garden before checking the drawing buffer.
    await p.goto("file://" + process.cwd() + "/index.html", {
      waitUntil: "domcontentloaded",
    });
    await Promise.all([
      p.waitForLoadState("load"),
      p.waitForFunction(
        () =>
          window.MuseBridge?.read().graphics.ready &&
          document.querySelectorAll("footer button").length === 7,
        null,
        { polling: 100 },
      ),
    ]);
    const elapsed = Date.now() - started;
    await p.waitForTimeout(400);
    const state = await p.evaluate(() => {
      const s = MuseBridge.read(),
        c = document.querySelector("canvas"),
        gl = c.getContext("webgl2"),
        px = new Uint8Array(4);
      const colors = new Set();
      let painted = 0;
      for (let y = 0.15; y <= 0.85; y += 0.1)
        for (let x = 0.15; x <= 0.85; x += 0.1) {
          gl.readPixels(
            Math.floor(c.width * x),
            Math.floor(c.height * y),
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            px,
          );
          if (px[3] > 0 && (px[0] || px[1] || px[2])) {
            painted++;
            colors.add((px[0] >> 4) * 256 + (px[1] >> 4) * 16 + (px[2] >> 4));
          }
        }
      return {
        people: s.people.map((x) => x.name),
        sites: s.sites.length,
        travel: s.travel.length,
        footer: document.querySelectorAll("footer button").length,
        painted,
        colors: colors.size,
        canvas: [c.width, c.height],
      };
    });
    assert.deepEqual(state.people, ["Mochi", "Pochi"]);
    assert.equal(state.sites, 20);
    assert.equal(state.travel, 2);
    assert.equal(state.footer, 7);
    assert(
      state.painted > 5,
      mode + ": scene did not render: " + state.painted,
    );
    assert(state.colors >= 3, mode + ": uniform canvas");
    await p.evaluate(() => document.querySelector('[data-a="menu"][data-i="6"]').click());
    assert.equal(await p.locator("#checkpointPanel").count(), 0,
      mode + ": temporary world exposed manual checkpoints");
    if (mode === "read-timeout") {
      const writes = await p.evaluate(() => {
        window.dispatchEvent(new Event("pagehide"));
        return window.writes;
      });
      assert.deepEqual(writes, [], "temporary world overwrote an unread slot");
      await p.evaluate(() => {
        document.querySelector('[data-a="slot"][data-i="0"]').click();
      });
      await p.waitForFunction(
        () =>
          MuseBridge.read().people[1].bond === 76 &&
          window.writes.some((w) => w.key === 401),
      );
      // Slow software renderers can cross the next 15s autosave tick.
      // Every write, including autosaves, must use the recovered slot and data.
      const recovered = await p.evaluate(() => window.writes);
      assert.ok(recovered.length);
      for (const w of recovered) assert.deepEqual(w, { key: 401, bond: 76 });
    }
    assert.deepEqual(errors, []);
    console.log(mode, "storage fallback OK", state, elapsed + "ms");
  } finally {
    await b.close();
  }
}

(async () => {
  await check("read-timeout");
  await check("blocked");
  await check("hung");
  console.log("Storage recovery OK");
})();
