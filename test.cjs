const { chromium } = require("playwright-core"),
  assert = require("node:assert");
(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1240, height: 840 } });
    p.setDefaultTimeout(120000);
    let errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning")
        console.log(m.text().slice(0, 220));
    });
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(() => window.MuseBridge);
    const run = async (a, i = 0) =>
      p.evaluate(
        ([a, i]) =>
          document
            .querySelector('[data-a="' + a + '"][data-i="' + i + '"]')
            .click(),
        [a, i],
      );
    const shot = async (name) => {
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
      await p.screenshot({ path: "/tmp/review3" + name + ".png" });
      console.log(name);
    };
    let state = await p.evaluate(() => MuseBridge.read());
    assert.deepEqual(
      state.people.map((x) => x.name),
      ["Mochi", "Pochi"],
    );
    await run("menu", 4);
    await run("hour", 2);
    await run("season", 1);
    await run("menu", 4);
    await shot("day");
    for (let i of [12, 13, 14, 15, 3, 7, 6, 5]) {
      await run("tour", i);
      await shot(i);
    }
    await run("tour", 0);
    await run("menu", 4);
    await run("door", 1);
    await run("lamp", 0);
    assert.equal(await p.evaluate(() => MuseBridge.read().door), 1);
    await run("hour", 4);
    await run("menu", 4);
    await shot("night");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("phone");
    await run("floor", 1);
    await shot("floor");
    assert(await p.evaluate(() => MuseBridge.go("Pochi", "厨房")));
    assert(!(await p.evaluate(() => MuseBridge.go("缺席", "厨房"))));
    assert(await p.evaluate(() => MuseBridge.play("Mochi", "挥手")));
    p.on("dialog", (d) => d.accept());
    assert(await p.evaluate(() => MuseBridge.propose("盆栽", -18, 3)));
    await run("undo");
    assert.equal(errors.length, 0);
    console.log("passed");
  } finally {
    await b.close();
  }
})();
