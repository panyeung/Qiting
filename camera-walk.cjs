const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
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
    p.on("pageerror", (e) => console.error(e));
    // Drive a frame explicitly so the software GPU cannot stretch the double tap past 300 ms.
    await p.addInitScript(() => {
      let tasks = [];
      window.requestAnimationFrame = (f) => tasks.push(f);
      window.frame = () => {
        const batch = tasks;
        tasks = [];
        for (const fn of batch) fn(performance.now());
      };
    });
    p.setDefaultTimeout(90000);
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 150 });
    await p.evaluate(() => {
      document.querySelector('[data-a=menu][data-i="0"]').click();
      document.querySelector('[data-a=view][data-i="2"]').click();
    });
    await p.waitForTimeout(850);
    const frame = () =>
      p.evaluate(() => {
        window.frame();
        return MuseBridge.read().camera;
      });
    const initial = await frame();
    assert.equal(initial.view, 2);
    const c = await p.context().newCDPSession(p);
    const send = (type, ...points) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    for (let i = 0; i < 2; i++) {
      await send("touchStart", [185, 640]);
      await send("touchEnd");
    }
    const pending = await p.evaluate(() => MuseBridge.read().camera.walking);
    console.log("first-person route length", pending);
    assert(pending > 0);
    const auto = await frame();
    assert(auto.position[2] < initial.position[2]);
    await send("touchStart", [100, 590]);
    await send("touchMove", [100, 640]);
    const manual = await frame();
    assert.equal(manual.walking, 0);
    assert(manual.position[2] > auto.position[2]);
    await send("touchEnd");
    assert(await p.locator("#joy").isHidden());
    console.log("walk route, joystick takeover and release passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
