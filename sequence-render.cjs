const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const bundled = require("esbuild").buildSync({
  stdin: {
    resolveDir: __dirname,
    contents: `
import * as T from 'three';
import {studio} from './src/stage';
import {veranda} from './src/veranda';
import {probe} from './src/radiance';
import {original,at,duration} from './src/sequence';
window.take=(w,h,quality)=>{
 const r=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false});
 const stage=studio(quality); stage.scene.environment=probe();
 const set=veranda(stage,false);
 r.setSize(w,h);
 const list=original();
 window.paint=(time,override)=>{
   const shots=override||list;
   set.pose(shots,time,w/h);
   set.lens.render(r,stage.scene,stage.cam);
   return r.domElement.toDataURL('image/jpeg',.97).split(',')[1];
 };
 return duration(list);
}`,
  },
  write: false,
  bundle: true,
  minify: true,
}).outputFiles[0].text;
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
    const p = await b.newPage();
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.error(m.text().slice(0, 1000));
      }
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addScriptTag({ content: bundled });
    const movie = process.argv.includes("--movie");
    const width = Number(process.env.WIDTH || 960),
      height = Number(process.env.HEIGHT || 540);
    const dir = process.env.FRAMES || "artifacts/takes";
    fs.mkdirSync(dir, { recursive: true });
    const dur = await p.evaluate(
      ([w, h, q]) => window.take(w, h, q),
      [width, height, Number(process.env.DETAIL || 0.76)],
    );
    const times = movie
      ? Array.from({ length: dur * 24 }, (_, i) => i / 24)
      : [1.6, 5.9, 9.65, 14.8, 2.4, 2.8];
    for (let i = 0; i < times.length; i++) {
      const override =
        !movie && i >= 4
          ? [
              {
                season: i === 4 ? 3 : 2,
                act: i === 4 ? 4 : 2,
                camera: i === 4 ? 3 : 1,
                seconds: 5,
              },
            ]
          : null;
      const data = await p.evaluate(
        ([t, o]) => window.paint(t, o),
        [times[i], override],
      );
      assert.deepEqual(errors, []);
      const bytes = Buffer.from(data, "base64");
      assert(bytes.length > 4000);
      fs.writeFileSync(dir + "/" + String(i).padStart(4, "0") + ".jpg", bytes);
      if (i % 12 === 0) console.log("frame", i, new Date().toISOString());
    }
    console.log("Rendered", times.length);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 750));
  process.exitCode = 1;
});
