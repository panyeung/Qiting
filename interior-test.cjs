// Does not generate the static site, publish anything, or touch existing assets.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const esbuild = require("esbuild");

async function run() {
  const browser = await chromium.launch({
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
    const p = await browser.newPage(),
      issues = [];
    p.on("pageerror", (m) => issues.push(m.message));
    p.on("console", (m) => {
      if (
        ["error", "warning"].includes(m.type()) &&
        !m.text().includes("GPU stall") &&
        !m.text().includes("Merged metalnessMap and roughnessMap textures")
      )
        issues.push(m.text());
    });
    const maps = {};
    for (const f of fs.readdirSync("assets/materials"))
      maps[f] =
        "data:image/jpeg;base64," +
        fs.readFileSync("assets/materials/" + f).toString("base64");
    await p.evaluate((files) => (window.QitingMaps = files), maps);
    await p.addScriptTag({
      content: esbuild.buildSync({
        stdin: {
          resolveDir: process.cwd(),
          contents: `
      import * as T from "three";
      import {actor} from "./src/plush";
      import {world,walls,roof,upper,eaves,screen,furniture} from "./src/art";
      import {ready,animateEstate,pavilionFront,galleryHigh} from "./src/estate";
      import {activities} from "./src/activities";
      import {probe} from "./src/radiance";
      import {GLTFExporter} from "three/examples/jsm/exporters/GLTFExporter.js";
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1.6,.07,82);
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
      renderer.setSize(960,600);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      scene.add(world);
      scene.environment=probe();
      scene.environmentIntensity=.5;
      scene.background=new T.Color(0xa9bfcd);
      scene.add(new T.HemisphereLight(0xfff6e5,0xe7c6aa,1.64));
      const sun=new T.DirectionalLight(0xffe2c6,1.76);
      sun.position.set(-3,6,5);scene.add(sun);
      const pair=[actor(0,.5),actor(1,.5)];
      pair.forEach(a=>scene.add(a.p));
      const list=activities([]);
      window.validate=async bake=>{
        await Promise.all(ready);
        const extras=new T.Group();scene.add(extras);
        for(const type of ["沙发","床","门","楼梯","地板"]) extras.add(furniture(type,0x7aa1ac));
        const materials={},bad=[];
        scene.traverse(m=>{
          if(!m.isMesh) return;
          const a=m.geometry.attributes;
          if(!a.position||!a.normal||!a.position.array.every(Number.isFinite)) bad.push(m.name);
          if(m.material.map && !a.uv) bad.push("UV "+m.name);
          if(m.material.name) materials[m.material.name]=(materials[m.material.name]||0)+1;
        });
        scene.remove(extras);
        const size=bake?(await new GLTFExporter().parseAsync(world,{binary:true})).byteLength:0;
        return {materials,bad,size};
      };
      window.render=([kind,view,target,t,pressure])=>{
        roof.visible=eaves.visible=screen.visible=galleryHigh.visible=false;
        upper.visible=kind==="bed";
        walls.visible=kind==="drape";
        pavilionFront.visible=kind==="drape";
        const walkers=pair.map((actor,i)=>{
          const active=list.find(q=>q.key===kind+i);
          actor.p.visible=!!active;
          if(active){
            actor.p.position.set(active.target.x,active.y,active.target.z);
            actor.p.rotation.y=active.yaw;
            actor.pose(0,t);
            actor.contact(active.mode,1,t,()=>0,false);
          }
          return {active,blend:pressure};
        });
        for(let j=0;j<80;j++)animateEstate(t,.04,pair,35,0,null,walkers,1);
        cam.position.set(...view);cam.lookAt(...target);renderer.render(scene,cam);
        return {count:renderer.info.render.calls,tris:renderer.info.render.triangles,
          err:renderer.getContext().getError(),png:renderer.domElement.toDataURL().split(',')[1]};
      };
      `,
        },
        bundle: true,
        write: false,
      }).outputFiles[0].text,
    });
    const bake = process.argv.includes("--export");
    const report = await p.evaluate((b) => window.validate(b), bake);
    console.log(report, issues);
    assert.deepEqual(report.bad, []);
    if (bake) assert.ok(report.size > 1000000);
    for (const id of [
      "Woven noren",
      "Padded cotton",
      "Cedar satin",
      "Washed linen",
      "Hinoki spring",
    ])
      assert.ok(report.materials[id]);
    const out = process.argv[2];
    if (out && !out.startsWith("-")) fs.mkdirSync(out, { recursive: true });
    const frames = {};
    for (const [name, ...args] of [
      ["bath", "hinoki", [-19.3, 2.35, 9.35], [-20, 1.15, 6.6], 1.32, 1],
      ["still", "hinoki", [-19.3, 2.35, 9.35], [-20, 1.15, 6.6], 1.32, 0],
      ["sofa", "sofa", [0.6, 2.43, -6.9], [-0.29, 2.11, -10.35], 0.62, 1],
      ["empty", "sofa", [0.6, 2.43, -6.9], [-0.29, 2.11, -10.35], 0.62, 0],
      ["bed", "bed", [-2.22, 7.16, -9.1], [-0.72, 5.64, -11.54], 1.73, 1],
      ["tea", "matcha", [11.62, 1.89, 12.12], [12, 1.12, 9.14], 1.66, 1],
      ["drape", "drape", [-20, 2.2, -4], [-20, 2.31, 0.1], 1.42, 0],
      ["wind", "drape", [-20, 2.2, -4], [-20, 2.31, 0.1], 3.42, 0],
    ]) {
      const { png, ...report } = await p.evaluate(
        (v) => window.render(v),
        args,
      );
      console.log(name, report);
      assert.equal(report.err, 0);
      assert.deepEqual(issues, []);
      frames[name] = png;
      if (out && !out.startsWith("-"))
        fs.writeFileSync(
          path.join(out, name + ".png"),
          Buffer.from(png, "base64"),
        );
    }
    for (const [a, b] of [
      ["bath", "still"],
      ["sofa", "empty"],
      ["drape", "wind"],
    ])
      assert.ok(frames[a] !== frames[b]);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
