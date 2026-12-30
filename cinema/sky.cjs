const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const d = process.argv[2] || "artifacts/v37";
  fs.mkdirSync(d, { recursive: true });
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    await p.addScriptTag({
      content: require("esbuild").buildSync({
        stdin: {
          resolveDir: process.cwd(),
          contents:
            'import {tableau} from "./src/film";window.images=tableau(.25).days.map(t=>t.image.toDataURL("image/png").split(",")[1]);',
        },
        write: false,
        bundle: true,
      }).outputFiles[0].text,
    });
    const images = await p.evaluate(() => window.images);
    for (const [i, v] of images.entries()) {
      const dest = path.join(d, "sky" + i + ".rgba");
      require("node:child_process").execFileSync(
        "ffmpeg",
        [
          "-nostdin",
          "-loglevel",
          "error",
          "-y",
          "-i",
          "pipe:0",
          "-pix_fmt",
          "rgba",
          "-f",
          "rawvideo",
          dest,
        ],
        { input: Buffer.from(v, "base64") },
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
