// Standalone paired close-ups, with the same actor code as the main scene.
// Pass an output directory to save the rendered frames.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");
const bundle = require("esbuild").buildSync({
  stdin: {
    contents: `
      import * as T from "three";
      import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";
      import {actor} from "./src/plush";
      const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
      const scene = new T.Scene();
      scene.background = new T.Color(0x495b62);
      const room = new RoomEnvironment();
      const pmrem = new T.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(room).texture;
      scene.environmentIntensity = 0.38;
      room.dispose();
      pmrem.dispose();
      renderer.toneMapping = T.ACESFilmicToneMapping;
      const cam = new T.PerspectiveCamera(29,1,.03,50);
      function lamp(x,y,z,c,p){
        const d = new T.DirectionalLight(c,p);
        d.position.set(x,y,z);
        scene.add(d);
      }
      scene.add(new T.HemisphereLight(0xfff5e4,0xffdbc8,1.15));
      lamp(4,5,4,0xffead8,2.1);
      lamp(-4,3,-3,0xffdfbc,3.8);
      lamp(-3,1,4,0xb3dfff,.6);
      const pair = [actor(0,.94),actor(1,.94)];
      pair.forEach(a=>scene.add(a.p));
      window.shot = ([name,mode,t,x,y,z,aim,w=1344,h=824,detail=.94,env=.38])=>{
        renderer.setSize(w,h);
        scene.environmentIntensity = env;
        cam.aspect=w/h;
        cam.updateProjectionMatrix();
        cam.position.set(x,y,z);
        cam.lookAt(0,aim,0);
        const stats = [];
        pair.forEach((a,i)=>{
          if (detail !== .94) {
            scene.remove(a.p);
            a = pair[i] = actor(i,detail);
            scene.add(a.p);
          }
          a.p.position.x = (i-.5)*1.39;
          a.p.rotation.y = (.5-i)*.53;
          a.pose(mode==='walk'?1:0,t%(mode==='walk'?1:4));
          a.contact(mode,mode==='tea'?1:0,t,()=>0,mode==='walk');
          a.p.updateMatrixWorld(true);
          let hand=[],rim;
          const cup=a.p.getObjectByName(a.p.name+"_Teabowl");
          if (cup) {
            hand=['L','R'].map(s=>a.p.getObjectByName(a.p.name+"_Paw"+s).localToWorld(new T.Vector3(0,-.242,0)).distanceTo(cup.getWorldPosition(new T.Vector3())));
            rim=cup.localToWorld(new T.Vector3(0,.066,-.106)).distanceTo(a.p.getObjectByName(a.p.name+"_Smile").localToWorld(new T.Vector3(0,-.018,0)));
          }
          stats.push({hand,rim,scale:cup?.scale.x,visible:cup?.visible});
        });
        renderer.render(scene,cam);
        const gl=renderer.getContext();
        return {name,stats,tris:renderer.info.render.triangles,err:gl.getError(),png:renderer.domElement.toDataURL().split(',')[1]};
      };
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
}).outputFiles[0].text;
async function verifyBakedProps(name) {
  const { GLTFLoader } = await import(
    "three/examples/jsm/loaders/GLTFLoader.js"
  );
  const { AnimationMixer, Vector3 } = await import("three");
  const data = fs.readFileSync("assets/" + name + ".glb");
  const { scene, animations } = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
  );
  const rim = scene.getObjectByName(name + "_Teabowl");
  const smile = scene.getObjectByName(name + "_Smile");
  const paws = ["L", "R"].map((s) => scene.getObjectByName(name + "_Paw" + s));
  const mixer = new AnimationMixer(scene);
  const distances = [];
  let sip;
  const tea = animations.find((a) => a.name === "Tea");
  assert.equal(animations.length, 14);
  for (const clip of [tea, ...animations.filter((a) => a !== tea)]) {
    const action = mixer.clipAction(clip).play();
    for (let n = 0; n < (clip === tea ? 240 : 1); n++) {
      mixer.setTime((clip.duration * n) / 240);
      scene.updateMatrixWorld(true);
      if (clip === tea) {
        assert.equal(rim.scale.x, 1);
        for (const paw of paws) {
          distances.push(
            paw
              .localToWorld(new Vector3(0, -0.242, 0))
              .distanceTo(rim.getWorldPosition(new Vector3())),
          );
        }
        if (n === 120)
          sip = rim
            .localToWorld(new Vector3(0, 0.066, -0.106))
            .distanceTo(smile.localToWorld(new Vector3(0, -0.018, 0)));
      } else assert.ok(rim.scale.x < 0.001);
    }
    action.stop();
  }
  console.log(
    name,
    "baked Tea",
    distances.length,
    "palm samples",
    Math.min(...distances),
    Math.max(...distances),
    "lip gap",
    sip,
  );
  assert.ok(distances.every((d) => d > 0.18 && d < 0.19));
  assert.ok(sip < 0.001);
}

async function run() {
  for (const name of ["Mochi", "Pochi"]) await verifyBakedProps(name);
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--ignore-gpu-blocklist",
      "--disable-dev-shm-usage",
    ],
  });
  const errors = [];
  try {
    const page = await b.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addScriptTag({ content: bundle });
    const out = process.argv[2];
    if (out) fs.mkdirSync(out, { recursive: true });
    let near;
    for (const v of [
      ["duo", "", 0.64, 0, 1.5, 3.29, 1.14],
      ["tea", "tea", 2, 0, 1.6, 3.24, 1.13],
      ["side", "tea", 2, -2.9, 1.42, 1.35, 1.13, 1176, 768],
      ["carry", "tea", 0.1, 0, 1.78, 3.45, 1.07],
      ["far", "", 0.64, 0, 1.6, 14, 1.14, 384, 216],
      ["phone", "walk", 0.65, 0, 1.45, 12.55, 1, 390, 844, 0.5, 0],
    ]) {
      const { png, ...info } = await page.evaluate((v) => window.shot(v), v);
      console.log(JSON.stringify(info));
      if (out)
        fs.writeFileSync(
          path.join(out, info.name + ".png"),
          Buffer.from(png, "base64"),
        );
      assert.equal(info.err, 0);
      assert.deepEqual(errors, []);
      if (info.name === "duo") near = info.tris;
      if (info.name === "far") assert.ok(info.tris < 0.7 * near);
      if (info.name === "phone") assert.ok(info.tris < 0.5 * near);
      for (const s of info.stats) {
        if (v[1] === "tea") {
          assert.equal(s.visible, true);
          assert.equal(s.scale, 1);
          if (v[2] === 2) assert.ok(s.rim < 0.019);
          for (const d of s.hand) assert.ok(d > 0.12 && d < 0.216);
        } else assert.ok(!s.visible && s.scale < 0.001);
      }
    }
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
