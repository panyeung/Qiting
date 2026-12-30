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
    // Keep the app's animation frames, tap timeout and performance.now on
    // one clock. A slow CI renderer may block a single CDP round trip for
    // longer than the real 300 ms double-tap window.
    const start = Date.UTC(2026, 5, 1, 12);
    await p.clock.install({ time: start });
    await p.clock.pauseAt(start + 60000);
    p.setDefaultTimeout(90000);
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 150 });
    await p.evaluate(() => {
      document.querySelector('[data-a=menu][data-i="0"]').click();
      document.querySelector('[data-a=view][data-i="2"]').click();
    });
    const frame = async (ms = 48) => {
      await p.clock.fastForward(ms);
      return p.evaluate(() => MuseBridge.read().camera);
    };
    const initial = await frame(850);
    assert.equal(initial.view, 2);
    const c = await p.context().newCDPSession(p);
    const send = (type, ...points) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const tap = async () => {
      await send("touchStart", [185, 640]);
      await send("touchEnd");
    };
    // Two separate taps must not start a route.
    await tap();
    await frame(350);
    await tap();
    assert.equal((await frame(350)).walking, 0);
    await tap();
    await frame(100);
    await tap();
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
