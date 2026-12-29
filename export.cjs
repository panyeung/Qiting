const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await b.newPage();
    page.on("pageerror", (e) => console.log(e));
    page.on("console", (m) => console.log(m.text().slice(0, 120)));
    const maps = {};
    for (let f of fs.readdirSync("assets/materials"))
      maps[f] =
        "data:image/jpeg;base64," +
        fs.readFileSync("assets/materials/" + f).toString("base64");
    await page.evaluate((m) => (window.QitingMaps = m), maps);
    const js = require("esbuild").buildSync({
      stdin: {
        contents: `
 import {world} from './src/art'
 import {ready} from './src/estate'
 import {homeDetails} from './src/home'
 homeDetails([])
 import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
 window.bake=async()=>{await Promise.all(ready);let bytes=await new GLTFExporter().parseAsync(world,{binary:true})
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download='Estate.glb';a.click()}
 `,
        resolveDir: process.cwd(),
      },
      write: false,
      bundle: true,
    }).outputFiles[0].text;
    await page.addScriptTag({ content: js });
    let file = page.waitForEvent("download", { timeout: 180000 });
    await page.evaluate(() => window.bake());
    await (await file).saveAs("assets/Estate.glb");
  } finally {
    await b.close();
  }
})();
