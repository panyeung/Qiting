// Controlled WebView lifecycle with real WebGL contexts. All documents and
// saves belong to this ephemeral profile. No outbound requests or real dates.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium, webkit } = require(
  process.env.PLAYWRIGHT_CORE || "playwright-core",
);
const wk = process.argv.includes("--webkit");
const safe = process.argv.includes("--safe");
const normalStart = process.argv.includes("--expanded");
const label = (wk ? "webkit" : "chromium") + (safe ? "-safe" : "");
const output = "artifacts/stability";
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = wk
    ? await webkit.launch({ executablePath: process.env.WEBKIT })
    : await chromium.launch({
        executablePath: process.env.CHROME || "/usr/bin/chromium",
        args: [
          "--no-sandbox",
          "--enable-unsafe-swiftshader",
          "--use-angle=swiftshader",
          "--disable-dev-shm-usage",
        ],
      });
  try {
    const page = await browser.newPage({
      viewport: { width: 880, height: 880 },
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.text().includes("Frame error")) errors.push(m.text());
    });
    const base = "https://qiting-stability.invalid/";
    await page.route("**/*", (r) => {
      if (r.request().url() === base)
        return r.fulfill({
          contentType: "text/html",
          body:
            '<style>*{margin:0;border:none}</style><iframe name="garden" width="' +
            (normalStart ? 390 : 1) +
            '" height="' +
            (normalStart ? 844 : 1) +
            '" src="index.html' +
            (safe ? "#safe" : "") +
            '"></iframe>',
        });
      if (r.request().url().split(/[?#]/)[0] === base + "index.html")
        return r.fulfill({
          path: "index.html",
          contentType: "text/html; charset=utf-8",
        });
      return r.abort();
    });
    await page.addInitScript(() => {
      if (window === window.top) return;
      const queue = [];
      let time;
      window.requestAnimationFrame = (cb) => queue.push(cb);
      window.advance = () => {
        time = (time ?? performance.now()) + 150;
        queue.splice(0).forEach((cb) => cb(time));
      };
      addEventListener(
        "resize",
        (e) => {
          e.stopImmediatePropagation();
        },
        true,
      );
      window.visualViewport?.addEventListener(
        "resize",
        (e) => {
          e.stopImmediatePropagation();
        },
        true,
      );
    });
    await page.goto(base);
    const frame = page.frame({ name: "garden" });
    const resize = async (w, h) => {
      await page.locator("iframe").evaluate(
        (el, [w, h]) => {
          el.width = w;
          el.height = h;
        },
        [w, h],
      );
      await frame.waitForFunction(
        ([w, h]) => innerWidth === w && innerHeight === h,
        [w, h],
        { polling: 100 },
      );
    };
    if (!normalStart) {
      assert.equal(await frame.locator("main canvas").count(), 0);
      await resize(390, 844);
      // Check each wake-up path independently, then replay both notifications.
      await frame.evaluate((visibility) => {
        if (visibility) document.dispatchEvent(new Event("visibilitychange"));
        else
          dispatchEvent(
            new PageTransitionEvent("pageshow", { persisted: true }),
          );
      }, safe);
      assert.equal(
        await frame.locator("main canvas").count(),
        1,
        "an expanded host without a resize notification must start",
      );
      await frame.evaluate(() => {
        dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        document.dispatchEvent(new Event("visibilitychange"));
      });
      assert.equal(
        await frame.locator("main canvas").count(),
        1,
        "an expanded host without a resize notification must start once",
      );
    }
    await frame.waitForFunction(() => !!window.MuseBridge, null, {
      polling: 100,
    });
    await frame.evaluate(() => {
      const click = (s) => document.querySelector(s).click();
      click("#time");
      for (const [a, i] of [
        ["speed", 0],
        ["season", 1],
        ["hour", 2],
      ])
        click('[data-a="' + a + '"][data-i="' + i + '"]');
      click("#close");
      click("#daily");
      click("#openLetter");
      click('[data-a="company"][data-i="2"]');
      click("#close");
    });
    const paint = async (index, w, h) => {
      const result = await frame.evaluate(() => {
        window.advance();
        const canvas = document.querySelector("main canvas");
        const gl = canvas.getContext("webgl2"),
          pixels = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const c = new Uint8Array(pixels[0] * pixels[1] * 4);
        gl.readPixels(0, 0, ...pixels, gl.RGBA, gl.UNSIGNED_BYTE, c);
        const colors = new Set();
        for (let i = 0; i < c.length; i += 256)
          colors.add(c[i] * 65536 + c[i + 1] * 256 + c[i + 2]);
        const { graphics, people, season, hour, speed, mind } =
          MuseBridge.read();
        return {
          pixels,
          css: [canvas.clientWidth, canvas.clientHeight],
          colors: colors.size,
          ready: graphics.ready,
          profile: graphics.profile,
          restores: graphics.restores,
          names: people.map((p) => p.name),
          saved: [season, hour, speed, mind.company],
          guard: document.querySelector("#launchGuard").hidden,
        };
      });
      console.log(label, index, JSON.stringify(result));
      assert(
        result.ready && result.guard && result.colors > 64,
        "recovery must show a real frame",
      );
      assert.deepEqual(result.css, [w, h]);
      assert.deepEqual(result.names, ["Mochi", "Pochi"]);
      assert.deepEqual(result.saved, [1, 13, 0, 2]);
      assert.equal(result.restores, index);
      assert.equal(result.profile, safe || index ? "eco" : "auto");
      const [pw, ph] = result.pixels;
      assert(pw * ph <= (safe ? 350000 : index ? 460000 : 860000));
      assert(Math.abs(pw / ph - w / h) < 0.01);
      assert.equal(await frame.locator("main canvas").count(), 1);
      await page.screenshot({
        path: output + "/" + label + "-" + index + ".png",
        clip: { x: 0, y: 0, width: w, height: h },
      });
    };
    await paint(0, 390, 844);
    for (const [index, w, h] of [
      [1, 844, 390],
      [2, 390, 844],
    ]) {
      const available = await frame.evaluate(() => {
        const gl = document.querySelector("main canvas").getContext("webgl2");
        window.loss = gl.getExtension("WEBGL_lose_context");
        window.loss?.loseContext();
        return !!window.loss;
      });
      assert(available, "WebGL context loss extension required");
      await frame.waitForFunction(
        () =>
          document.querySelector("#launchGuard").dataset.state ===
          "context-lost",
        null,
        { polling: 100 },
      );
      assert.equal(
        await frame.evaluate(() => MuseBridge.read().graphics.ready),
        false,
      );
      await resize(1, 1);
      await frame.evaluate(() => window.loss.restoreContext());
      await frame.waitForFunction(
        (count) =>
          MuseBridge.read().graphics.restores === count &&
          document.querySelector("#launchGuard").dataset.state === "restoring",
        index,
        { polling: 100 },
      );
      await resize(w, h);
      await frame.evaluate(() =>
        dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
      );
      await paint(index, w, h);
    }
    await frame.evaluate(() => {
      document.querySelector("#daily").click();
      document.querySelector("#openLetter").click();
    });
    assert.equal(
      await frame
        .locator('[data-a="company"][data-i="2"]')
        .getAttribute("aria-pressed"),
      "true",
    );
    // Reload the document from the same origin: a live bridge alone does not
    // establish that the user's settings have made it to persistent storage.
    await frame.goto(base + "index.html?reload" + (safe ? "#safe" : ""));
    await frame.waitForFunction(() => !!window.MuseBridge, null, {
      polling: 100,
    });
    const reloaded = await frame.evaluate(() => {
      const { release, season, hour, speed, mind, graphics } = MuseBridge.read();
      return [release, season, hour, speed, mind.company, graphics.restores];
    });
    assert.deepEqual(reloaded, [
      require("./package.json").version,
      1,
      13,
      0,
      2,
      0,
    ]);
    assert.deepEqual(errors, []);
    console.log(
      label,
      browser.version(),
      "repeated collapse, rotation and two WebGL recoveries and reload OK",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
