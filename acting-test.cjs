const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const sample = require("./examples/Qiting-Palm-Light.json");
const compiled = buildSync({
  stdin: {
    resolveDir: __dirname,
    contents: `
import {studio} from "./src/stage";
import {veranda} from "./src/veranda";
import * as T from "three";
window.inspectShots=(sample,aspect)=>{
 const stage=studio(.36), set=veranda(stage,true);
 const lights=()=>stage.scene.children.filter(o=>o.isLight).map(l=>[...l.position,...l.color,l.intensity,l.groundColor?.getHex()]);
 const initial=lights();
 const bug=set.set.getObjectByName("PalmFirefly");
 const snapshot=()=>JSON.stringify([
  stage.cam.matrixWorld.elements,set.lens.focus,
  ...stage.pair.map(a=>a.rig.map(o=>[o.visible,...o.position,...o.rotation.toArray(),...o.scale])),
  bug.visible,...bug.position,lights()
 ]);
 const frames=[];
 let maxX=0,maxY=0,footY=0,maxDelta=0,prev=null;
 const palms=[0,1].map((i)=>stage.pair[i].p.getObjectByName(i?"Pochi_PawR":"Mochi_PawL"));
 const gaps=[[],[]];
 const capture=(n,measure=true)=>{
   set.pose(sample.shots,n/24,aspect,true);
   const p=bug.position.clone().project(stage.cam);
   if(measure && bug.visible && bug.scale.x>.45){
    maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));
    if(prev)maxDelta=Math.max(maxDelta,bug.position.distanceTo(prev));
    prev=bug.position.clone();
   }
   if((n>=32&&n<=46)||(n>=94&&n<=105)){
    const i=n<60?0:1;
    const anchor=palms[i].localToWorld(new T.Vector3(0,-.227,0));
    gaps[i].push(bug.position.distanceTo(anchor));
   }
   for(const a of stage.pair){
     const foot=new T.Vector3(a.p.position.x,0,0).project(stage.cam);
     footY=Math.max(footY,Math.abs(foot.y));
   }
   return snapshot();
 };
 for(let n=0;n<240;n++)frames.push(capture(n));
 let mismatches=[];
 for(let n=239;n>=0;n-=5)if(capture(n,false)!==frames[n])mismatches.push(n);
 set.pose([{season:2,act:2,camera:2,seconds:4}],1.5,aspect);
 const teaClean=!bug.visible && !stage.pair[1].p.visible;
 set.pose(sample.shots,1.5,aspect);
 const both=stage.pair.every(a=>a.p.visible);
 set.close();
 return {maxX,maxY,footY,maxDelta,mismatches,teaClean,both,
 restored:JSON.stringify(initial)===JSON.stringify(lights())&&!bug.visible,
 gaps:gaps.map(g=>[Math.min(...g),Math.max(...g)])};
};`,
  },
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
    });
    page.setDefaultTimeout(150000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addScriptTag({ content: compiled });
    for (const aspect of [16 / 9, 9 / 16]) {
      const r = await page.evaluate(
        ([s, a]) => window.inspectShots(s, a),
        [sample, aspect],
      );
      console.log("Projection", aspect, r);
      assert(r.maxX < 1 && r.maxY < 1 && r.footY < 1);
      assert(r.maxDelta < 0.16);
      assert.deepEqual(r.mismatches, []);
      assert(r.teaClean && r.both && r.restored);
      for (const [min, max] of r.gaps) assert(min > 0.1 && max < 0.14);
    }
    const seed = JSON.stringify({
      format: sample.format,
      shots: [{ season: 2, act: 2, camera: 2, seconds: 5 }],
    });
    await page.addInitScript(
      (data) => localStorage.setItem("qiting.storyboard.v1", data),
      seed,
    );
    await page.goto(
      pathToFileURL(process.cwd() + "/index.html").href + "#seasons+safe",
    );
    await page.waitForFunction(() => window.MuseBridge?.read().graphics.ready);
    const read = () => page.evaluate(() => MuseBridge.read().storyboard);
    const saved = () =>
      page.evaluate(() => localStorage.getItem("qiting.storyboard.v1"));
    const click = (id) => page.locator("#" + id).click();
    const seek = (n) =>
      page.evaluate((n) => {
        sbRange.value = String(n);
        sbRange.dispatchEvent(new Event("input"));
      }, n);
    await seek(53);
    const before = await read();
    await click("sbEdit");
    await click("sbPreview");
    await seek(100);
    assert((await read()).preview);
    assert.equal((await read()).total, 10);
    assert.equal(await saved(), seed);
    fs.mkdirSync("artifacts/acting", { recursive: true });
    await page.screenshot({ path: "artifacts/acting/preview.jpg" });
    await click("sbFilm");
    assert.match(await page.locator("#filmSpec").textContent(), /240 帧/);
    await click("filmBack");
    await click("sbEdit");
    assert.deepEqual(await read(), before);
    await click("sbEdit");
    await page.selectOption("#sb-act", "6");
    await page.selectOption("#sb-camera", "5");
    const custom = await saved();
    assert.equal(JSON.parse(custom).shots[0].camera, 5);
    await click("sbPreview");
    await click("sbLeave");
    assert.equal(await saved(), custom);
    assert(!(await read()).preview);
    assert.deepEqual(errors, []);
    console.log(
      "Trial, playhead restore, export length and custom board persistence OK",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
