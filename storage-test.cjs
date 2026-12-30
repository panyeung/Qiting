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
    if (mode === "blocked") {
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
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForFunction(
      () =>
        !!window.MuseBridge &&
        document.querySelectorAll("footer button").length === 7,
      null,
      { polling: 100 },
    );
    const elapsed = Date.now() - started;
    await p.waitForTimeout(400);
    const state = await p.evaluate(() => {
      const s = MuseBridge.read(),
        c = document.querySelector("canvas"),
        gl = c.getContext("webgl2"),
        px = new Uint8Array(4);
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
          if (px[3] > 0 && (px[0] || px[1] || px[2])) painted++;
        }
      return {
        people: s.people.map((x) => x.name),
        sites: s.sites.length,
        travel: s.travel.length,
        footer: document.querySelectorAll("footer button").length,
        painted,
        canvas: [c.width, c.height],
      };
    });
    assert.deepEqual(state.people, ["Mochi", "Pochi"]);
    assert.equal(state.sites, 20);
    assert.equal(state.travel, 2);
    assert.equal(state.footer, 7);
    assert(state.painted > 5, mode + ": scene did not render: " + state.painted);
    assert.deepEqual(errors, []);
    console.log(mode, "storage fallback OK", state, elapsed + "ms");
  } finally {
    await b.close();
  }
}

(async () => {
  await check("blocked");
  await check("hung");
  console.log("Storage recovery OK");
})();
