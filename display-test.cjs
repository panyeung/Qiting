const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const { pathToFileURL } = require("node:url");

async function embeddedViewport(browser) {
  const host = await browser.newPage({ viewport: { width: 900, height: 860 } });
  host.setDefaultTimeout(120000);
  const errors = [];
  host.on("pageerror", (e) => errors.push(e.message));
  await host.route("http://localhost/host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<iframe name="garden" src="/index.html" width="0" height="0"></iframe>',
    }),
  );
  await host.route("http://localhost/index.html", (route) =>
    route.fulfill({ path: "index.html" }),
  );
  await host.goto("http://localhost/host");
  const frame = host.frame({ name: "garden" });
  const iframe = host.locator("iframe");
  const resize = async (width, height) => {
    await iframe.evaluate(
      (el, [w, h]) => {
        el.width = w;
        el.height = h;
      },
      [width, height],
    );
    await frame.waitForFunction(
      ([w, h]) => innerWidth === w && innerHeight === h,
      [width, height],
      { polling: 100 },
    );
  };
  const canvas = frame.locator("main canvas");
  assert.equal(await canvas.count(), 0, "defer WebGL until the host has a size");
  await resize(390, 0);
  assert.equal(await canvas.count(), 0);
  await resize(1, 1);
  assert.equal(await canvas.count(), 0, "ignore a one-pixel placeholder");
  await resize(390, 844);
  await frame.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
  const before = await frame.evaluate(() => MuseBridge.read().graphics);
  assert.equal(before.restores, 0);
  assert.equal(before.profile, "auto");
  assert(before.pixels[0] > 0 && before.pixels[0] < before.pixels[1]);
  await iframe.screenshot({ path: "artifacts/display/embed-portrait.jpg" });
  await resize(0, 844);
  assert.deepEqual(
    await canvas.evaluate((c) => [c.clientWidth, c.clientHeight]),
    [390, 844],
  );
  await resize(844, 390);
  await frame.waitForFunction(() => {
    const { graphics } = MuseBridge.read();
    return graphics.ready && graphics.pixels[0] > graphics.pixels[1];
  });
  const state = await frame.evaluate(() => MuseBridge.read());
  assert(state.camera.position.every(Number.isFinite));
  assert.equal(state.people.length, 2);
  assert.equal(state.graphics.restores, 0);
  assert.equal(await canvas.count(), 1);
  await iframe.screenshot({ path: "artifacts/display/embed-landscape.jpg" });
  assert.deepEqual(errors, []);
  await host.close();
  console.log("Zero-size embed, portrait startup and landscape resume OK");
}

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
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 3,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 320));
    });
    p.setDefaultTimeout(120000);
    const base = pathToFileURL(process.cwd() + "/index.html").href;
    const state = () => p.evaluate(() => MuseBridge.read().graphics);
    const ready = () =>
      p.waitForFunction(
        () => window.MuseBridge?.read()?.graphics?.ready,
        null,
        { polling: 300 },
      );
    const click = (sel) =>
      p.evaluate((s) => document.querySelector(s).click(), sel);
    await p.goto(base);
    await ready();
    const start = await state();
    console.log("mobile", start);
    assert(start.pixels[0] * start.pixels[1] <= 860000);
    assert.equal(start.tier, "均衡");
    assert.equal(
      await p.locator("main canvas").evaluate((c) => c.clientWidth),
      390,
    );
    await click('[data-a=menu][data-i="0"]');
    await click('[data-a=quality][data-i="1"]');
    assert.equal((await state()).profile, "eco");
    await click("[data-a=meter]");
    assert.equal(
      await p.locator("#frameMeter").evaluate((el) => el.hidden),
      false,
    );
    fs.mkdirSync("artifacts/display", { recursive: true });
    await p
      .locator("#displayPanel")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await p.screenshot({ path: "artifacts/display/monitor.jpg" });
    await click('[data-a=quality][data-i="2"]');
    await click("#close");
    assert(await p.locator("#frameMeter").isVisible());
    const download = p.waitForEvent("download");
    await click('[data-a=menu][data-i="0"]');
    await click("[data-a=report]");
    const json = JSON.parse(
      fs.readFileSync(await (await download).path(), "utf8"),
    );
    assert.equal(json.profile, "balanced");
    for (const k of [
      "people",
      "positions",
      "audio",
      "sites",
      "camera",
      "memories",
      "token",
    ])
      assert(!(k in json));
    await click("#close");
    const lost = await p.evaluate(() => {
      const gl = document.querySelector("main canvas").getContext("webgl2");
      window.lose = gl.getExtension("WEBGL_lose_context");
      window.lose?.loseContext();
      return !!window.lose;
    });
    assert(lost);
    await p.waitForFunction(
      () =>
        document.querySelector("#launchGuard").dataset.state === "context-lost",
      null,
      { polling: 200 },
    );
    await p.evaluate(() => window.lose.restoreContext());
    await ready();
    const restored = await state();
    console.log("restored", restored);
    assert.equal(restored.reason, "context-restored");
    assert.equal(restored.profile, "eco");
    assert.equal(restored.restores, 1);
    await p.goto(base + "#safe");
    await p.reload();
    await ready();
    assert((await state()).safe);
    assert.deepEqual(errors, []);
    await p.screenshot({ path: "artifacts/display/safe.jpg" });
    await p.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype,
        orig = proto.readPixels;
      let samples = 0;
      proto.readPixels = function (...args) {
        if (
          args[2] === 1 &&
          args[3] === 1 &&
          args[6]?.length === 4 &&
          samples++ < 21
        ) {
          if (samples === 21) window.lastBlankAt = performance.now();
          args[6].fill(0);
          return;
        }
        return orig.apply(this, args);
      };
    });
    await p.goto(base);
    await p.reload();
    await ready();
    const retried = await state();
    assert.equal(retried.profile, "eco");
    assert.equal(retried.reason, "flat-frame");
    assert.equal(retried.restores, 1);
    assert.deepEqual(errors, []);
    console.log("First three frames blank, recovered");
    // Repeat the blank startup, but simulate a WebView that stops delivering
    // animation frames during the switch to eco. Timers still run.
    await p.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window);
      const pending = [];
      let stalled = false;
      window.requestAnimationFrame = (callback) =>
        request((now) => {
          if (
            document.querySelector("#launchGuard")?.dataset.state === "fallback"
          )
            stalled = true;
          if (stalled) pending.push(callback);
          else callback(now);
        });
      window.resumeFrames = () => {
        window.requestAnimationFrame = request;
        pending.forEach(request);
      };
    });
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("#launchGuard").dataset.state === "fallback",
      null,
      { polling: 100 },
    );
    assert.equal(await p.locator("#guardRetry").isVisible(), false);
    await p.locator("#guardRetry").waitFor({ state: "visible", timeout: 16000 });
    assert.equal(
      await p.locator("#launchGuard").getAttribute("data-state"),
      "resume-timeout",
    );
    // Allow for clock rounding without accepting a premature interruption.
    assert(
      await p.evaluate(() => performance.now() - window.lastBlankAt >= 11900),
    );
    assert(await p.locator("#guardCopy").isVisible());
    assert.equal((await state()).ready, false);
    await p.evaluate(() => window.resumeFrames());
    await ready();
    assert.equal(await p.locator("#launchGuard").isVisible(), false);
    assert.equal((await state()).restores, 1);
    assert.deepEqual(errors, []);
    console.log("Stalled eco switch offers retry and accepts a late frame");
    await p.close();
    const fail = await b.newPage({ viewport: { width: 390, height: 844 } });
    await fail.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === "webgl2" ? null : get.apply(this, [kind, ...args]);
      };
    });
    await fail.goto(base);
    await fail.waitForFunction(
      () => document.querySelector("#launchGuard").dataset.state !== "boot",
    );
    assert(await fail.locator("#guardRetry").isVisible());
    console.log("Unavailable GPU recovery screen OK");
    await fail.close();
    await embeddedViewport(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
