const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--ignore-gpu-blocklist",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    let p = await b.newPage();
    p.on("pageerror", (e) => console.log(e));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await p.addScriptTag({
      content: require("esbuild").buildSync({
        entryPoints: ["src/render.ts"],
        write: false,
        bundle: true,
      }).outputFiles[0].text,
    });
    if (process.argv[2] === "glb") {
      for (let i = 0; i < 2; i++) {
        let d = p.waitForEvent("download");
        await p.evaluate((i) => window.save(i), i);
        await (await d).saveAs("assets/" + (i ? "Pochi" : "Mochi") + ".glb");
      }
      return;
    }
    let [from, to, step] = process.argv.slice(2).map(Number);
    for (let i = from; i < to; i += step) {
      let k = await p.evaluate((t) => window.shot(t), i / 24);
      fs.writeFileSync(
        "/tmp/frames/" + String(i).padStart(4, "0") + ".jpg",
        Buffer.from(k, "base64"),
      );
      if (i % 20 === 0) console.log(i, Date.now());
    }
  } finally {
    await b.close();
  }
})();
