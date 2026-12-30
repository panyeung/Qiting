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
      viewport: { width: 800, height: 560 },
      hasTouch: true,
    });
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 400));
        errors.push(m.text().slice(0, 200));
      }
    });
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.setDefaultTimeout(150000);
    await p.goto(
      "file://" + require("path").resolve(process.argv[2] || "index.html"),
    );
    await p.waitForFunction(() => window.MuseBridge?.read().camera);
    const state = () => p.evaluate(() => MuseBridge.read().camera);
    const click = (a, i = 0) =>
      p.evaluate(
        ([a, i]) =>
          document
            .querySelector(
              '[data-a="' +
                a +
                '"]' +
                (i == null ? "" : '[data-i="' + i + '"]'),
            )
            .click(),
        [a, i],
      );
    const frame = () =>
      p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
    const start = await state();
    await p.mouse.move(385, 260);
    await p.mouse.down();
    await p.mouse.move(470, 260);
    await p.mouse.up();
    assert((await state()).target[0] < start.target[0]);
    await p.mouse.wheel(0, -150);
    await frame();
    assert((await state()).radius < start.radius);
    const c = await p.context().newCDPSession(p);
    const touch = (type, ...pts) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
      });
    const r = (await state()).radius;
    await touch("touchStart", [310, 245], [450, 245]);
    await touch("touchMove", [265, 245], [510, 245]);
    await touch("touchEnd");
    await frame();
    assert((await state()).radius < r);
    console.log("pan, wheel and pinch passed");
    const mode = async (i) => {
      await click("menu");
      await click("view", i);
      await frame();
      assert.equal((await state()).view, i);
    };
    await mode(1);
    const follow = await state();
    await p.mouse.move(330, 270);
    await p.mouse.down();
    await p.mouse.move(407, 310);
    await p.mouse.up();
    await frame();
    assert((await state()).theta < follow.theta);
    await mode(2);
    await p.waitForTimeout(900);
    await frame();
    const eye = await state();
    await p.keyboard.down("w");
    await frame();
    await p.keyboard.up("w");
    assert((await state()).position[2] < eye.position[2]);
    await mode(3);
    await mode(4);
    await mode(0);
    console.log("five modes, follow orientation, walking passed");
    await click("menu");
    await click("mark");
    assert.equal((await state()).marks, 1);
    await click("star");
    await click("recall");
    assert((await state()).pinned);
    await click("menu");
    await click("lockRig");
    assert((await state()).locked);
    const still = await state();
    await p.mouse.wheel(0, 120);
    await frame();
    assert.deepEqual((await state()).position, still.position);
    await click("menu");
    await click("lockRig");
    await click("menu");
    await click("photo");
    await p.evaluate(() => {
      for (const k of ["blur", "ev"]) {
        const t = document.querySelector("[data-lens=" + k + "]");
        t.value = "1";
        t.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await frame();
    assert.equal((await state()).photo.blur, 1);
    const dl = p.waitForEvent("download");
    await click("snap");
    const png = await (await dl).path();
    assert(require("fs").statSync(png).size > 10000);
    await click("photo");
    await click("close", null);
    console.log("marks, lock, depth pass and PNG passed");
    await click("menu");
    await click("styleCam", 3);
    await click("playCamera");
    await frame();
    assert.equal((await state()).shot, "fixed");
    const fixed = await state();
    await frame();
    assert.deepEqual((await state()).position, fixed.position);
    await p.mouse.click(382, 238);
    assert(!(await state()).director);
    await click("menu");
    await click("styleCam", 4);
    await click("playCamera");
    await frame();
    assert((await state()).director);
    await p.keyboard.press("Tab");
    assert(!(await state()).director);
    console.log("fixed, smart and user takeover passed");
    await p.setViewportSize({ width: 390, height: 844 });
    await click("menu", 4);
    await click("hour", 2);
    await click("season", 1);
    await click("menu", 4);
    await click("menu");
    await click("goHome");
    await p.waitForTimeout(900);
    await frame();
    await click("menu");
    await p.screenshot({ path: "/tmp/qiting-mobile-camera.png" });
    const ok = await p.evaluate(() => {
      const panel = document.querySelector("#info");
      return (
        panel.scrollWidth <= panel.clientWidth + 1 &&
        panel.getBoundingClientRect().bottom < innerHeight
      );
    });
    assert(ok, "phone menu fits the viewport");
    await click("recall");
    await p.reload();
    await p.waitForFunction(() => window.MuseBridge?.read().camera);
    assert.equal((await state()).marks, 1);
    console.log("mobile panel and local bookmark reload passed");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
