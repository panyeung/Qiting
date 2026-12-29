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
    const p = await browser.newPage({ viewport: { width: 1320, height: 884 } });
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
 v=start();levels(0);v.hour=18;v.season=2;actors();rebuild();home();climate()
 requestAnimationFrame=()=>0
 together(key)
 for(let i=0;i<1200;i++){travel.tick(.05);if(travel.rhythm.jointTime>3.42)break}
 v.routine.tea=70;climate()
 console.log(JSON.stringify(travel.state()))
 travel.walkers.forEach(w=>{if(w.blend<.99)throw Error('seat')})
 v.speed=0;time=1.96
 loop(performance.now()+33)
 const lookup={sofa:[-.31,2.28,-10,.82,1.32,7.95,1],meal:[11.8,2,-6.4,.8,2.45,-7.38,1],bed:[-.72,6,-11.55,3.8,4.8,5.5,2],film:[-6.7,2.2,-11.28,.55,2.18,7.7,1],spa:[-16,.96,-6.5,1,2.8,6.5,0],pc:[10.1,5.6,-6.42,2.5,3.1,6.8,2]}
 const [x,y,z,dx,dy,dz,n]=lookup[key]
 levels(n);folk.forEach(a=>{a.p.visible=true;a.fuzz.forEach(h=>h.visible=true)});cam.position.set(x+dx,y+dy,z+dz);cam.lookAt(x,y,z)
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
    for (let key of ["sofa", "meal"]) {
      let data = await p.evaluate((k) => window.capture(k), key);
      fs.writeFileSync(
        "Qiting-3.2-" + key + ".jpg",
        Buffer.from(data, "base64"),
      );
    }
  } finally {
    await browser.close();
  }
})();
