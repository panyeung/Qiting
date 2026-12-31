// npx-free browser check of the controls and the real estate render.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"],
  });
  try {
    const out = "artifacts/season-cycle";
    fs.mkdirSync(out, {recursive:true});
    const p = await b.newPage({viewport:{width:1024,height:640}});
    const errors = [];
    p.setDefaultTimeout(120000);
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", e => {
      if (e.type() === "error" || e.text().startsWith("Frame error")) errors.push(e.text());
    });
    await p.addInitScript(() => {
      const q = [];
      let now;
      window.requestAnimationFrame = cb => q.push(cb);
      window.step = () => {
        now = (now ?? performance.now()) + 650;
        q.splice(0).forEach(cb => cb(now));
        const { weather, weatherClock, graphics, people, season, hour, camera } = MuseBridge.read();
        return {weather, weatherClock, ready:graphics.ready, count:people.length, season, hour, camera};
      };
    });
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href + "#safe");
    await p.waitForFunction(() => !!window.MuseBridge, null, {polling:100});
    const click = (a,i=0) => p.evaluate(([a,i]) => {
      const s = a.startsWith("#") ? a : '[data-a="'+a+'"][data-i="'+i+'"]';
      document.querySelector(s).click();
    },[a,i]);
    const step = () => p.evaluate(() => window.step());
    const snap = async name => {
      const d = await p.evaluate(() => document.querySelector("main canvas").toDataURL().split(",")[1]);
      fs.writeFileSync(out + "/" + name + ".png", Buffer.from(d,"base64"));
    };
    await click("#time");
    await click("speed",0);
    await click("season",1);
    await click("hour",4);
    await click("seasonCycle");
    assert.match(await p.locator("#seasonOutlook").textContent(), /樱花灯会/);
    await click("festivalView");
    const first = await step();
    assert(first.ready && first.count === 2);
    assert.equal(first.weatherClock,0);
    assert.equal(first.weather,0);
    await snap("spring");
    await click("#time");
    await click("speed",7);
    await click("#close");
    await click("menu",0);
    await click("photo");
    const photo = await step();
    assert(photo.camera.photo.enabled);
    assert.equal(photo.weatherClock,0);
    await click("photo");
    await click("#close");
    for (let i=0; i<5; i++) await step();
    const rain = await step();
    assert.equal(rain.weather,1);
    assert(rain.weatherClock >= 180 && rain.weatherClock < 360);
    await snap("rain");
    await click("#time");
    assert.match(await p.locator("#seasonOutlook").textContent(), /下次灯会/);
    await click("season",4);
    assert.equal(await p.evaluate(() => MuseBridge.read().weather),2);
    await click("holdWeather");
    assert.equal(await p.evaluate(() => MuseBridge.read().weatherClock),undefined);
    assert.equal(await p.evaluate(() => MuseBridge.read().weather),2);
    await click("seasonCycle");
    await click("weather",1);
    assert.equal(await p.evaluate(() => MuseBridge.read().weatherClock),undefined);
    await click("speed",0);
    await click("seasonCycle");
    await click("festivalView");
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(() => document.querySelector("main canvas").style.width === "390px",
      null, {polling:100});
    const mobile = await step();
    assert(mobile.ready && mobile.count === 2);
    assert.equal(mobile.weatherClock,0);
    await snap("winter");
    await click("#time");
    await p.screenshot({path:out+"/menu.png"});
    await click("lakeside",1);
    assert.deepEqual(await p.evaluate(() => {
      const { hour, season, weather, weatherClock } = MuseBridge.read();
      return [hour,season,weather,weatherClock];
    }),[13,2,1,undefined]);
    await click("#time");
    await click("seasonCycle");
    await click("#close");
    await click("#islandOpen");
    await click("#weatherIsland");
    assert.equal(await p.evaluate(() => MuseBridge.read().weatherClock),undefined);
    await click("#islandExit");
    assert.equal(await p.evaluate(() => MuseBridge.read().weather), 1);
    assert.deepEqual(errors,[]);
    console.log("Pond lanterns OK: desktop and phone widths, pause, photo hold, rain, season change, island and preset overrides.");
  } finally {
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
