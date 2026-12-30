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
    const p = await browser.newPage({ viewport: { width: 1500, height: 990 } });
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
window.capture=async function(key){
 await Promise.all(ready)
 scene.background=new T.Color(0xece9de)
 v=start();levels(0);v.hour=key==="gallery"?18:key==="garden"?14:17;v.season=2;actors();rebuild();home();climate()
 requestAnimationFrame=()=>0
 together(["gallery","garden"].includes(key)?"matcha":key)
 for(let i=0;i<1200;i++){travel.tick(.05);if(travel.rhythm.jointTime>3.42)break}
 v.routine.tea=70;climate()
 console.log(JSON.stringify(travel.state()))
 travel.walkers.forEach(w=>{if(w.blend<.99)throw Error('seat')})
 v.speed=0;time=1.96
 loop(performance.now()+33)
 const lookup={gallery:[14,1.35,4.55,8.83,.53,.07,0],matcha:[12,1.29,9.53,0.69,1.69,8.77,1],atelier:[22,1.58,-6.04,1.06,2.06,8.91,1],hinoki:[-20,1.24,6.3,1.25,2.12,8.7,1],garden:[0,1,0,-26,54,76,0]}
 const [x,y,z,dx,dy,dz,n]=lookup[key]
 levels(n);pavilionFront.visible=galleryHigh.visible=n===0;folk.forEach(a=>{a.p.visible=true;a.fuzz.forEach(h=>h.visible=true)});cam.position.set(x+dx,y+dy,z+dz);cam.lookAt(x,y,z)
 shadow();renderer.render(scene,cam)
 return canvas.toDataURL('image/jpeg',.965).split(',')[1]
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
    for (let key of process.argv.length > 2
      ? process.argv.slice(2)
      : ["matcha", "atelier", "hinoki", "garden", "gallery"]) {
      let data = await p.evaluate((k) => window.capture(k), key);
      fs.writeFileSync(
        "Qiting-v3.3-" + key + ".jpg",
        Buffer.from(data, "base64"),
      );
    }
  } finally {
    await browser.close();
  }
})();
