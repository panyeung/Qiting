const assert = require("node:assert/strict"),
  fs = require("fs"),
  { pathToFileURL } = require("url");
const { chromium } = require("playwright-core");
const mod = { exports: {} };
new Function(
  "module",
  "exports",
  require("esbuild").buildSync({
    stdin: {
      contents: 'export * from "./src/life"; export * from "./src/travel";',
      resolveDir: process.cwd(),
    },
    platform: "node",
    bundle: true,
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(mod, mod.exports);
const { start, valid, Travel } = mod.exports;
function seat() {
  const v = start();
  v.hour = 13;
  v.season = 1;
  const t = new Travel(v);
  assert(t.pair(["atelier0", "atelier1"]));
  for (let i = 0; i < 1600 && !v.routine.counts[6]; i++) t.tick(0.1);
  assert.equal(v.routine.counts[6], 1);
  t.snapshot();
  v.speed = 0;
  assert(valid(v));
  return v;
}
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  const desktop = process.argv.includes("--desktop");
  const p = await b.newPage({
    viewport: desktop
      ? { width: 1200, height: 830 }
      : { width: 390, height: 844 },
    hasTouch: !desktop,
    isMobile: !desktop,
  });
  p.setDefaultTimeout(120000);
  try {
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("Frame error")) errors.push(m.text());
    });
    await p.addInitScript((v) => {
      const r = indexedDB.open("QitingEstate3", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("world").put(v, 401);
      const q = [];
      let now;
      window.requestAnimationFrame = (cb) => q.push(cb);
      window.draw = (rng, delta = 550) => {
        const old = Math.random;
        if (rng != null) Math.random = () => rng;
        now = (now ?? performance.now()) + delta;
        try {
          q.splice(0).forEach((cb) => cb(now));
        } finally {
          Math.random = old;
        }
        const m = MuseBridge.read(),
          c = m.camera;
        return [
          c.shot,
          c.view,
          c.theta,
          c.el,
          c.position,
          c.target,
          m.graphics.ready,
        ];
      };
    }, seat());
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href + "#safe");
    await p.waitForFunction(() => !!window.MuseBridge, null, { polling: 100 });
    assert.deepEqual(
      await p.evaluate(() => MuseBridge.read().travel.map((x) => x.action)),
      ["atelier0", "atelier1"],
    );
    const click = (a, i = 0) =>
      p.evaluate(
        ([a, i]) =>
          document
            .querySelector('[data-a="' + a + '"][data-i="' + i + '"]')
            .click(),
        [a, i],
      );
    await click("menu");
    await click("styleCam", 1);
    await click("driftCam", 0);
    await click("playCamera");
    const step = (n, dt) => p.evaluate(([n, d]) => window.draw(n, d), [n, dt]);
    // At this fixed angle the maple stands between the paired camera and
    // Pochi. Wait out the director blend and let the window material settle.
    assert.equal((await step(0.18))[0], "duo");
    await p.waitForTimeout(2600);
    for (let j = 0; j < 3; j++) assert((await step(null))[6]);
    const output = "artifacts/stability";
    fs.mkdirSync(output, { recursive: true });
    await p.screenshot({
      path: output + (desktop ? "/duo-desktop.png" : "/duo.png"),
    });
    const view = await p.evaluate(() => {
      const canvas = document.querySelector("main canvas");
      const gl = canvas.getContext("webgl2");
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      const data = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
      let cream = 0,
        pink = 0;
      // Count warm cream and pink fur on opposite sides of the image.
      for (let y = Math.floor(h * 0.415); y < Math.ceil(h * 0.6); y++) {
        for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x),
            r = data[i],
            g = data[i + 1],
            b = data[i + 2];
          if (x < w / 2 && r > 206 && g > 173 && b > 130 && r > g && g > b)
            cream++;
          if (
            x > w / 2 &&
            r > 155 &&
            g > 100 &&
            r - g > 26 &&
            Math.abs(b - g) < 10
          )
            pink++;
        }
      }
      return { cream, pink, w, h };
    });
    console.log(view);
    assert(view.cream > 3000, "Mochi obscured");
    assert(view.pink > 3000, "Pochi obscured");
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() => MuseBridge.read().camera.director),
      false,
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
