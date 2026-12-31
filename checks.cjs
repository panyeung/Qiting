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
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => console.log(m.text().slice(0, 140)));
    p.setDefaultTimeout(110000);
    await p.goto("file://" + process.cwd() + "/index.html");
    // Before the first verified frame the launch guard owns pointer events.
    await p.waitForFunction(
      () => window.MuseBridge?.read().graphics.ready,
      null,
      { polling: 250 },
    );
    let snapshot = await p.evaluate(() => {
      const click = (s) => document.querySelector(s).click();
      const M = window.MuseBridge,
        r = () => M.read();
      const button = document.querySelector("#daily"),
        box = button.getBoundingClientRect();
      const top =
        document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        ) === button;
      click("#daily");
      let labels = Array.from(
        document.querySelectorAll("[data-a=both]"),
        (n) => n.textContent,
      );
      click("[data-a=both]");
      let seats = r().travel.map((s) => s.seat);
      let rejected =
        !M.use("Pochi", "sofa0") &&
        !M.together("unknown") &&
        !M.use("unknown", "tea");
      click("#daily");
      click("[data-a=lines]");
      click("[data-a=ball]");
      return { labels, seats, rejected, top, sites: r().sites.length };
    });
    console.log(snapshot);
    assert.equal(snapshot.sites, 20);
    const extension = await p.evaluate(() => {
      const m = window.MuseBridge;
      return [
        m.read().release,
        m.read().interactions.length,
        ...["atelier", "matcha", "hinoki"].map((key) =>
          m.together(key) ? m.read().travel.map((x) => x.seat) : false,
        ),
      ];
    });
    console.log(extension);
    assert.deepEqual(extension, [
      require("./package.json").version,
      19,
      ["atelier0", "atelier1"],
      ["matcha0", "matcha1"],
      ["hinoki0", "hinoki1"],
    ]);
    assert.equal(snapshot.labels.length, 9);
    assert.deepEqual(snapshot.seats, ["sofa0", "sofa1"]);
    assert(snapshot.rejected && snapshot.top);
    await p.waitForFunction(() => window.MuseBridge.read().balls === 1, null, {
      polling: 250,
    });
    console.log("ball spawned");
    await p.screenshot({ path: "/tmp/mobile31.png" });
    let n = await p.evaluate(() => {
      document.querySelector("#daily").click();
      document.querySelector("[data-a=clearballs]").click();
      return MuseBridge.read().balls;
    });
    assert.equal(n, 0);
    assert.deepEqual(errors, []);
    console.log("UI + WASM OK");
  } finally {
    await b.close();
  }
})();
