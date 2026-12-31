const { chromium } = require("playwright-core");

const assert = require("node:assert/strict");
const dir = "artifacts/pet-views";
require("node:fs").mkdirSync(dir, { recursive: true });
const build = require("./pet-preview.cjs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 720, height: 620 },
      offline: true,
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    // Use the real scene with a fixed clock, drawing only the sampled frames.
    await p.setContent(
      build(`
 import {advance,draw} from './src/pet-preview';
 advance(1);
 window.advance=advance;
 window.step=n=>{for(let i=0;i<n;i++)advance(.05);draw()};
`),
    );
    async function view(name, n = 24) {
      await p.evaluate(
        ([name, n]) => {
          document.querySelector('[data-action="' + name + '"]')?.click();
          window.step(n);
        },
        [name, n],
      );
      await p.screenshot({ path: dir + "/" + name + ".png", timeout: 90000 });
      console.log(name);
    }
    await view("front", 2);
    await p.touchscreen.tap(227, 302);
    assert.match(await p.locator("output").innerText(), /蜜柑/);
    await view("pet", 14);
    const beforeDrag = await p.locator("output").innerText();
    await p.mouse.move(110, 300);
    await p.mouse.down();
    await p.mouse.move(480, 290, { steps: 3 });
    await p.mouse.up();
    assert.equal(await p.locator("output").innerText(), beforeDrag);
    await p.touchscreen.tap(480, 290);
    assert.match(await p.locator("output").innerText(), /栗子/);
    await p.setViewportSize({ width: 390, height: 844 });
    await view("side");
    await view("back");
    await view("light", 2);
    await p.evaluate(() => {
      document.querySelector("[data-action=light]").click();
      document.querySelector("[data-action=front]").click();
    });
    await view("mobile");
    await p.setViewportSize({ width: 720, height: 620 });
    for (const a of ["sit", "down", "sleep", "walk", "trot"]) await view(a, 36);
    if (process.env.REEL) {
      await p.setViewportSize({ width: 512, height: 464 });
      await p.evaluate(() =>
        document.querySelector("[data-action=walk]").click(),
      );
      for (let i = 0; i < 80; i++)
        await view("turn-" + String(i).padStart(2, "0"), 2);
    }
    // Stop at different points of the orbit, including the side-view
    // regression after 2.9 seconds. Check every intermediate frame.
    const gap = await p.evaluate(() => {
      const click = (a) =>
        document.querySelector('[data-action="' + a + '"]').click();
      let closest = Infinity;
      const frames = (n) => {
        for (let i = 0; i < n; i++)
          closest = Math.min(closest, window.advance(1 / 60));
      };
      for (const angle of ["side", "front", "back"]) {
        click(angle);
        for (const steps of [174, 52, 240]) {
          click("stand");
          frames(240);
          click("walk");
          frames(steps);
          click("stand");
          frames(180);
        }
      }
      return closest;
    });
    console.log("closest pair", gap);
    assert(gap >= 0.92);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
