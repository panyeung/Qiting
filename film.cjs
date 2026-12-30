const { chromium } = require("playwright-core"),
  fs = require("fs"),
  path = require("path");
(async () => {
  const [w = 1280, start = 0, end = 1440, stride = 1, q = 0.62] = process.argv
      .slice(2)
      .map(Number),
    h = (w * 9) / 16;
  const base = process.env.REEL || "artifacts/reel";
  if (
    ![w, h, start, end, stride].every(Number.isSafeInteger) ||
    w < 320 ||
    w > 7680 ||
    start < 0 ||
    end > 1440 ||
    start >= end ||
    stride < 1 ||
    !(q >= 0.2 && q <= 2)
  )
    throw Error(
      "Use a 16:9 size, [start,end) within 0..1440 and a positive stride",
    );
  fs.mkdirSync(base, { recursive: true });
  const spec = path.join(base, "render.json"),
    stamp = JSON.stringify({ w, h, q, fps: 24 });
  if (!fs.existsSync(spec)) {
    if (fs.readdirSync(base).some((name) => name.endsWith(".jpg")))
      throw Error("Unmarked frames found. Set REEL to a fresh directory.");
    fs.writeFileSync(spec, stamp, { flag: "wx" });
  } else if (fs.readFileSync(spec, "utf8") !== stamp)
    throw Error("Render settings changed. Set REEL to a fresh directory.");
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      ...(process.env.GPU === "1"
        ? []
        : ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]),
      "--disable-dev-shm-usage",
      "--ignore-gpu-blocklist",
    ],
  });
  try {
    const p = await b.newPage();
    p.on("pageerror", console.error);
    p.on("console", (m) => m.type() === "error" && console.error(m.text()));
    await p.addScriptTag({
      content: require("esbuild").buildSync({
        stdin: {
          resolveDir: process.cwd(),
          contents: `
import * as T from 'three'; import {tableau} from './src/film';
const f=tableau(${q}),r=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
r.setSize(${w},${h});
window.draw=n=>{f.render(r,n/24,${w},${h});if (r.getContext().isContextLost()) throw Error('context lost');return r.domElement.toDataURL('image/jpeg',.958).split(',')[1]}`,
        },
        bundle: true,
        write: false,
      }).outputFiles[0].text,
    });
    const clock = Date.now();
    for (let i = start; i < end; i += stride) {
      const out = path.join(base, String(i).padStart(4, "0") + ".jpg");
      if (fs.existsSync(out)) continue;
      const data = await p.evaluate((n) => window.draw(n), i);
      const bytes = Buffer.from(data, "base64");
      if (
        bytes.length < 2048 ||
        bytes.readUInt16BE(0) !== 0xffd8 ||
        bytes.readUInt16BE(bytes.length - 2) !== 0xffd9
      )
        throw Error("Failed to render frame " + i);
      fs.writeFileSync(out + ".partial", bytes);
      fs.renameSync(out + ".partial", out);
      if (i % 48 === 0 || i === start) console.log(i, Date.now() - clock);
    }
    console.log("done", start, end, Date.now() - clock);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
