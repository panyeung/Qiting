// Fail if an instant photo is full size but shows an uninitialised fog-coloured island.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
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
    const page = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    page.setDefaultTimeout(180000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await page.goto("file://" + process.cwd() + "/index.html");
    await page.waitForFunction(() => !!window.MuseBridge);
    const pending = page.waitForEvent("download");
    await page.evaluate(() => {
      // Set the season explicitly. Natural winter snow is not green.
      document.querySelector('[data-a=menu][data-i="4"]').click();
      document.querySelector('[data-a=hour][data-i="3"]').click();
      document.querySelector('[data-a=season][data-i="1"]').click();
      document.getElementById("close").click();
      document.getElementById("islandOpen").click();
      document.getElementById("islandShot").click();
    });
    const file = await pending;
    const dir = "artifacts/qa";
    fs.mkdirSync(dir, { recursive: true });
    const path = dir + "/island-instant.png";
    await file.saveAs(path);
    const png = fs.readFileSync(path);
    assert.equal(png.readUInt32BE(16), 2160);
    assert.equal(png.readUInt32BE(20), 3840);
    const result = await page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 216;
      c.height = 384;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, c.width, c.height);
      const { data: pix } = g.getImageData(0, 0, 216, 384);
      let land = 0,
        ocean = 0;
      const colors = new Set();
      for (let i = 0; i < pix.length; i += 4) {
        const x = (i / 4) % 216,
          y = Math.floor(i / 4 / 216);
        const r = pix[i],
          green = pix[i + 1],
          b = pix[i + 2];
        if (x > 70 && x < 146 && y > 171 && y < 221) {
          if (green > b + 26) land++;
          colors.add((r >> 3) * 1024 + (green >> 3) * 32 + (b >> 3));
        }
        if (y < 18 && b > r + 35) ocean++;
      }
      return { land, colors: colors.size, ocean };
    }, png.toString("base64"));
    console.log("Instant island portrait", result);
    assert(
      result.land > 1100 && result.colors > 34,
      "terrain or foliage missing",
    );
    assert(result.ocean > 3700, "ocean clipped");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
