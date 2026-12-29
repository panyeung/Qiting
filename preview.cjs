const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  try {
    let p = await browser.newPage({ viewport: { width: 1650, height: 1100 } });
    p.on("pageerror", (e) => console.log(e));
    p.on("console", (m) => console.log(m.text().slice(0, 200)));
    const maps = {};
    for (let f of fs.readdirSync("assets/materials"))
      maps[f] =
        "data:image/jpeg;base64," +
        fs.readFileSync("assets/materials/" + f).toString("base64");
    await p.setContent(fs.readFileSync("src/page.html", "utf8"));
    await p.evaluate((m) => (window.QitingMaps = m), maps);
    let source = fs.readFileSync("src/main.ts", "utf8").replace(
      /init\(\);\s*$/,
      `
window.capture=async function(){
 await Promise.all(ready)
 scene.background=new T.Color(0xece9de)
 v.hour=16;v.season=1;v.speed=0;actors();rebuild();home();climate()
 cam.position.copy(V(-16,19.5,34).normalize().multiplyScalar(68)).add(control.target)
 control.target.set(1,2.7,-3.9);control.update()
 requestAnimationFrame=()=>0
 time=1.96
 loop(performance.now()+33)
 folk[0].pose(2,.97);folk[1].pose(0,.6)
 animateEstate(time,1,folk,65,1)
 shadow()
 renderer.render(scene,cam)
 return canvas.toDataURL('image/jpeg',.968).split(',')[1]
}`,
    );
    let js = require("esbuild").buildSync({
      stdin: {
        contents: source,
        resolveDir: process.cwd() + "/src",
        loader: "ts",
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text;
    await p.addScriptTag({ content: js });
    let data = await p.evaluate(() => window.capture());
    fs.writeFileSync("Lake-House.jpg", Buffer.from(data, "base64"));
  } finally {
    await browser.close();
  }
})();
