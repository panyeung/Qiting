// Encoder stress test only. Use film-export-test for actual WebGL shots.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const bundle = require("esbuild").buildSync({
  entryPoints: ["src/film-encoder.ts"],
  write: false,
  bundle: true,
  format: "iife",
  globalName: "film",
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(process.cwd() + "/README.md").href);
    await page.addScriptTag({ content: bundle });
    const download = page.waitForEvent("download", { timeout: 120000 });
    const progress = await page.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 90;
      const g = c.getContext("2d");
      const format = await film.formatFor({ width: c.width, height: c.height });
      if (!format) throw Error("No WebCodecs encoder");
      let n = 0;
      const blob = await film.encodeFilm(
        c,
        format,
        720,
        new AbortController().signal,
        (t) => {
          if (t !== n / 24) throw Error("time drift");
          g.fillStyle = ["#225566", "#552266", "#667744", "#336688", "#773322"][
            Math.floor(t / 6)
          ];
          g.fillRect(0, 0, c.width, c.height);
          g.fillStyle = "#fff";
          g.fillRect(n % 144, 12, 16, 60);
        },
        (index) => {
          if (index !== ++n) throw Error("frame order");
        },
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "limit." + format.ext;
      a.click();
      return n;
    });
    assert.equal(progress, 720);
    const file = await download;
    const path = "artifacts/film/" + file.suggestedFilename();
    fs.mkdirSync("artifacts/film", { recursive: true });
    await file.saveAs(path);
    require("node:child_process").execFileSync(
      process.execPath,
      ["film-verify.cjs", path, "30"],
      { stdio: "inherit" },
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
