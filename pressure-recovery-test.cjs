// Use a fresh throwaway Chromium profile and a synthetic world. The controller
// targets only the renderer created by this test. Never attach to a user tab.
require("node:fs").mkdirSync("artifacts/stability", { recursive: true });
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      deviceScaleFactor: 2,
      serviceWorkers: "block",
    });
    const base = "https://qiting-memory.invalid/";
    const errors = [];
    await ctx.route("**/*", (r) =>
      r.request().url() === base
        ? r.fulfill({
            contentType: "text/html; charset=utf-8",
            path: "index.html",
          })
        : r.abort(),
    );
    await ctx.addInitScript(() => {
      const queue = [];
      let tick = 0;
      window.requestAnimationFrame = (fn) => queue.push(fn);
      window.paint = () => {
        tick = (tick || performance.now()) + 250;
        queue.splice(0).forEach((fn) => fn(tick));
        const { release, people, season, hour, speed, mind, graphics } =
          MuseBridge.read();
        const gl = document.querySelector("main canvas").getContext("webgl2"),
          w = gl.drawingBufferWidth,
          h = gl.drawingBufferHeight;
        const data = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
        const colors = new Set();
        for (let i = 0; i < data.length; i += 256)
          colors.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2]);
        return {
          ready: graphics.ready,
          count: colors.size,
          pixels: [w, h],
          snapshot: [
            release,
            people.map((p) => p.name),
            season,
            hour,
            speed,
            mind.company,
          ],
        };
      };
    });
    const open = async (hash) => {
      const p = await ctx.newPage();
      p.setDefaultTimeout(120000);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(base + hash);
      await p.waitForFunction(() => !!window.MuseBridge, null, {
        polling: 100,
      });
      return p;
    };
    const expected = [
      require("./package.json").version,
      ["Mochi", "Pochi"],
      1,
      13,
      0,
      2,
    ];
    const draw = async (page, when) => {
      const readout = await page.evaluate(() => paint());
      console.log(when, JSON.stringify(readout));
      assert(readout.ready && readout.count > 64);
      assert.deepEqual(readout.snapshot, expected);
    };
    const p = await open("");
    await p.evaluate(() => {
      const tap = (s) => document.querySelector(s).click();
      tap("#time");
      for (const [a, i] of [
        ["season", 1],
        ["hour", 2],
        ["speed", 0],
      ])
        tap('[data-a="' + a + '"][data-i="' + i + '"]');
      tap("#close");
      tap("#daily");
      tap("#openLetter");
      tap('[data-a="company"][data-i="2"]');
      tap("#close");
    });
    await draw(p, "Before notification");
    const session = await ctx.newCDPSession(p);
    await session.send("Memory.simulatePressureNotification", {
      level: "critical",
    });
    await draw(p, "After critical notification");
    const saved = await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("QitingEstate3");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const db = req.result,
              get = db.transaction("world").objectStore("world").get(401);
            get.onerror = () => reject(get.error);
            get.onsuccess = () => {
              const v = get.result;
              resolve([v.season, v.hour, v.speed, v.mind.company]);
            };
            db.close();
          };
        }),
    );
    assert.deepEqual(saved, expected.slice(2));
    // A renderer exit is different from WebGL context loss. Do not depend on
    // pagehide firing. Reopen the last committed save in the same profile.
    const died = p.waitForEvent("crash", { timeout: 10000 });
    session.send("Page.crash").catch(() => {});
    await died;
    await p.close();
    const after = await open("#safe");
    await draw(after, "Reopened in safe mode following renderer exit");
    await after.screenshot({ path: "artifacts/stability/reopened.png" });
    assert.deepEqual(errors, []);
    console.log(
      "Synthetic critical pressure, abrupt renderer exit and committed save recovery OK",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 640));
  process.exitCode = 1;
});
