// WebViews can deliver multiple layout changes between animation callbacks.
// Control the animation clock and simulate lifecycle events. Read real WebGL pixels.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => {
      if (m.text().startsWith("Frame error")) errors.push(m.text());
    });
    await page.addInitScript(() => {
      const queue = [];
      let time;
      window.addEventListener("resize", event => {
        window.lastLayout = [innerWidth, innerHeight];
        if (window.dropResize) event.stopImmediatePropagation();
      }, true);
      window.requestAnimationFrame = fn => queue.push(fn);
      window.advance = () => {
        time = (time ?? performance.now()) + 33;
        queue.splice(0).forEach(fn => fn(time));
      };
      window.view = () => {
        const { graphics, storyboard } = MuseBridge.read();
        const gl = document.querySelector("main canvas").getContext("webgl2");
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const data = new Uint8Array(w*h*4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
        const colors = new Set();
        for (let i=0; i<data.length; i+=256)
          colors.add((data[i]<<16) | (data[i+1]<<8) | data[i+2]);
        return { ready:graphics.ready, area:graphics.area, restores:graphics.restores,
          pixels:[w,h], colors:colors.size, storyboard };
      };
    });
    const mode = process.argv.includes("--safe") ? "#safe" : "";
    await page.goto(pathToFileURL(process.cwd()+"/index.html").href+mode);
    await page.waitForFunction(() => !!window.MuseBridge, null, {polling:100});
    const resize = async (width, height) => {
      await page.setViewportSize({width, height});
      await page.waitForFunction(([w,h]) => {
        const canvas = document.querySelector("main canvas");
        return window.lastLayout?.[0]===w && window.lastLayout[1]===h &&
          canvas.style.width===w+"px" && canvas.style.height===h+"px";
      }, [width,height], {polling:50});
    };
    const click = selector => page.evaluate(s => document.querySelector(s).click(), selector);
    const paint = () => page.evaluate(() => { advance(); return view(); });
    async function backgroundRotation() {
      // Simulate a WebView that changed layout while suspended and only
      // delivers visibilitychange when the application returns.
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {value:true, configurable:true});
        document.dispatchEvent(new Event("visibilitychange"));
        window.dropResize = true;
      });
      await page.setViewportSize({width:844,height:390});
      await page.waitForFunction(() => window.lastLayout[0]===844, null, {polling:50});
      assert.equal(await page.locator("main canvas").evaluate(el=>el.clientWidth),390);
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      const restored = await paint();
      await page.evaluate(() => { window.dropResize=false; });
      console.log("background rotation",restored.pixels,restored.colors);
      assert(restored.ready && restored.colors>64);
      assert(restored.pixels[0]>restored.pixels[1], "resumed landscape with a portrait buffer");
      assert.deepEqual(await page.locator("main canvas").evaluate(el=>[el.clientWidth,el.clientHeight]),
        [844,390]);
      await resize(390,844);
      const upright = await paint();
      assert.deepEqual(upright.storyboard, restored.storyboard);
    }
    async function roundTrip(area) {
      const before = await paint();
      assert.equal(before.area, area);
      assert(before.ready && before.colors>64, "initial shot was not rendered");
      await resize(844,390);
      const sideways = await page.evaluate(() => MuseBridge.read().graphics);
      await resize(390,844);
      const pending = await page.evaluate(() => MuseBridge.read().graphics);
      const after = await paint();
      console.log(area, "sampled colors", before.colors, after.colors, "pending ready", pending.ready);
      assert(after.colors>64, "paused image stayed blank after a rapid resize");
      assert(!sideways.ready && !pending.ready, "cleared drawing buffer advertised as ready");
      assert(after.ready);
      assert.equal(after.restores, before.restores);
      assert.deepEqual(after.pixels, before.pixels);
      assert.deepEqual(after.storyboard, before.storyboard);
    }
    await click("#movieDoor");
    await click('[data-shot="1"]');
    await roundTrip("seasons");
    const board = await page.evaluate(() => MuseBridge.read().storyboard);
    assert(board.active && !board.playing && board.time===4);
    await backgroundRotation();
    // A cached page can return while the host still exposes a placeholder.
    // Its timeout should measure a visible stall, not time spent folded away.
    await page.setViewportSize({width:1, height:1});
    await page.waitForFunction(() => window.lastLayout?.[0]===1 && window.lastLayout[1]===1,
      null, {polling:50});
    const collapsed = await page.evaluate(() => {
      const state = MuseBridge.read().graphics;
      window.dispatchEvent(new PageTransitionEvent("pageshow", {persisted:true}));
      return state;
    });
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 12200)));
    const guard = page.locator("#launchGuard");
    console.log("collapsed", collapsed.ready, await guard.getAttribute("data-state"));
    assert(await guard.isHidden(), "recovery offered a reload before the host expanded");
    assert(!collapsed.ready, "a collapsed host is not ready for capture");
    await resize(390,844);
    assert(await guard.isHidden(), "retry should not appear immediately on expansion");
    await guard.waitFor({state:"visible", timeout:16000});
    assert.equal(await guard.getAttribute("data-state"), "resume-timeout");
    const resumed = await paint();
    assert(resumed.ready && resumed.colors>64, "failed to resume the paused shot");
    assert(await guard.isHidden());
    assert.deepEqual(resumed.storyboard, board);
    await click('[data-sb="leave"]');
    await click("#launch");
    await click('#stage [data-a="pause"]');
    await roundTrip("studio");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode=1;});
