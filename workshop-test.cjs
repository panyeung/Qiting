// Run after npm run build. Use a fresh browser context and the public game controls.
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 320 } });
    // SwiftShader can still have the previous scene queued during navigation.
    p.setDefaultNavigationTimeout(120000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("Frame error")) errors.push(m.text().slice(0, 160));
    });
    // Step real scene frames on demand. Keep shader compilation and test-runner
    // delays out of the simulation; the game still controls travel and seating.
    await p.addInitScript(() => {
      let now;
      const callbacks = [];
      window.requestAnimationFrame = (callback) => callbacks.push(callback);
      window.advance = (ms) => {
        now = (now ?? performance.now()) + ms;
        for (const callback of callbacks.splice(0)) callback(now);
      };
    });
    async function firstFrame() {
      await p.waitForFunction(() => !!window.MuseBridge, null, {
        polling: 100, timeout: 90000,
      });
      const graphics = await p.evaluate(() => {
        for (let i = 0; i < 4 && !MuseBridge.read().graphics.ready; i++)
          window.advance(16);
        return MuseBridge.read().graphics;
      });
      assert.deepEqual(errors, []);
      assert(graphics.ready && graphics.drawCalls > 0, JSON.stringify(graphics));
      assert.equal(graphics.area, "home");
    }
    const click = (selector) => p.evaluate((s) => document.querySelector(s).click(), selector);
    async function mind() {
      await click("#daily");
      await click('[data-a="dailyTab"][data-i="3"]');
      assert(await p.locator("#mindPanel").isVisible());
      return p.locator("#mindPanel article").allInnerTexts();
    }
    async function verify() {
      const cards = await mind();
      const state = await p.evaluate(() => MuseBridge.read());
      assert.deepEqual(errors, []);
      assert.deepEqual(state.travel.map((w) => w.action), ["atelier0", "atelier1"]);
      assert.equal(state.routine.counts[6], 1);
      assert.equal(state.mind.diary.filter((e) => e.who === 2 && e.activity === 6).length, 1);
      const notes = p.locator("#mindPanel .m-memo").filter({ hasText: "两只 · 协同创作" });
      assert.equal(await notes.count(), 1);
      assert.deepEqual(state.mind.habits.map((h) => h[6]), [0, 0],
        "A player-arranged session must not become a personal preference");
      assert.match(cards[0], /Mochi[\s\S]*喜欢品茶/);
      assert.match(cards[1], /Pochi[\s\S]*喜欢游戏/);
      return state.mind.diary;
    }
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href + "#safe");
    await firstFrame();
    const initial = await mind();
    assert.match(initial[0], /喜欢品茶/);
    assert.match(initial[1], /喜欢游戏/);
    await click("#time");
    await click('[data-a="speed"][data-i="3"]');
    assert(await p.evaluate(() => MuseBridge.routine("只听安排")));
    assert(await p.evaluate(() => MuseBridge.together("atelier")));
    await p.evaluate(() => {
      for (let i = 0; i < 40 && !MuseBridge.read().routine.counts[6]; i++)
        window.advance(650);
    });
    const diary = await verify();

    // Persist through the real settings action. Wait for the queued slot write
    // before reloading so the test cannot race an in-flight IndexedDB transaction.
    await click("#time");
    await click('[data-a="speed"][data-i="3"]');
    const saved = await p.evaluate(() => new Promise((resolve, reject) => {
      const open = indexedDB.open("QitingEstate3");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const req = db.transaction("world").objectStore("world").get(401);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(req.result?.mind?.diary);
        db.close();
      };
    }));
    assert.deepEqual(saved, diary);
    await p.reload();
    await firstFrame();
    // At 6x, three frames cover over eight simulated seconds. Prove that
    // time really moved forward rather than merely reading a frozen snapshot.
    const elapsed = await p.evaluate(() => {
      const before = MuseBridge.read().mind.elapsed;
      for (let i = 0; i < 3; i++) window.advance(500);
      return MuseBridge.read().mind.elapsed - before;
    });
    assert(elapsed >= 8, "Simulation did not advance after reload");
    assert.deepEqual(await verify(), diary);
    console.log("Workshop OK: rendered, one shared memory, original tastes, seated reload.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
