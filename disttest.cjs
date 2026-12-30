const { chromium } = require("playwright-core"),
  assert = require("node:assert"),
  http = require("http"),
  fs = require("fs");
const server = http.createServer((req, res) => {
  let name = req.url.slice(1) || "index.html";
  if (
    !/^maps\/[a-z0-9_]+\.jpg$/.test(name) &&
    ![
      "audio/spring.mp3",
      "audio/dusk.mp3",
      "index.html",
      "seal.svg",
      "sw.js",
      "manifest.webmanifest",
    ].includes(name)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    name.endsWith("mp3")
      ? "audio/mpeg"
      : name.endsWith("jpg")
        ? "image/jpeg"
        : name.endsWith("html")
          ? "text/html"
          : name.endsWith("js")
            ? "text/javascript"
            : name.endsWith("svg")
              ? "image/svg+xml"
              : "application/manifest+json",
  );
  res.end(fs.readFileSync("dist/" + name));
});
server.listen(0, "127.0.0.1", async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 680 } });
    p.setDefaultTimeout(90000);
    await p.goto("http://127.0.0.1:" + server.address().port + "/");
    await p.waitForFunction(() => window.MuseBridge);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.reload();
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForFunction(() => window.MuseBridge);
    assert.equal(await p.evaluate(() => MuseBridge.read().people.length), 2);
    await p.evaluate(() => {
      document.querySelector("#daily").click();
      document.querySelector('[data-a=dailyTab][data-i="2"]').click();
      document.querySelector("[data-a=music]").click();
    });
    await p.waitForFunction(() => MuseBridge.read().audio.music, null, {
      polling: 250,
    });
    await p.evaluate(() => document.querySelector("[data-a=ambient]").click());
    await p.waitForFunction(() => MuseBridge.read().audio.ambient, null, {
      polling: 250,
    });
    console.log("Offline OK + both sound channels");
    await p.evaluate(() => {
      location.hash = "island";
    });
    await p.reload();
    await p.waitForFunction(() => window.MuseBridge?.read().island.active);
    await p.evaluate(() => document.querySelector('[data-stop="4"]').click());
    await p.waitForFunction(() => MuseBridge.read().island.loaded > 0);
    const coast = await p.evaluate(() => {
      const canvas = document.querySelector("main canvas");
      const gl = canvas.getContext("webgl2");
      const pixels = new Uint8Array(64 * 64 * 4);
      gl.readPixels(
        canvas.width / 2 - 32,
        canvas.height / 2 - 32,
        64,
        64,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
      return [
        MuseBridge.read().island.station,
        new Set(new Uint32Array(pixels.buffer)).size,
      ];
    });
    assert.equal(coast[0], "海岸");
    assert(coast[1] > 12, "offline coast did not render");
    console.log("Offline #island + 3D coast OK", coast);
  } finally {
    await b.close();
    server.close();
  }
});
