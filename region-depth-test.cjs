// Run after npm ci with CHROME pointing to a WebGL2 Chromium.
// Isolate walkable horizontal surfaces. For each sampled camera compare normal
// raster depth against the same fragments ordered by world height. For rays
// pointing down the highest covered horizontal face is always nearest.
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const paths = [
  ["east", 22, 3.35, 0.132, 4, 3, 0, 0.2],
  ["west", -16, -1.27, 0.16, 5, 2, 0, 0.2],
  ["tea", 12, 9.5, 0.328, 4.6, 4.1, 0.18, 0.34],
  ["studio", 22, -6, 0.28, 4.6, 5, 0.18, 0.3],
  ["bath", -20, 5, 0.28, 4.6, 5, 0.18, 0.3],
  ["bridge", -6, 7, 1.271, 1.25, 6.1, 0.3, 1.3],
  ["landing", 0, 14, 4.52, 1, 1, 4.4, 4.55],
  ["stairs", 0, 17, 3.16, 0.7, 2, 0.2, 4.54],
  ["balcony", 8, -2, 4.52, 2, 1, 4.46, 4.55],
];
const js = buildSync({
  stdin: {
    resolveDir: __dirname,
    contents: `
 import * as T from 'three';
 import {base,upper,garden,furniture} from './src/art';
 import {ready} from './src/estate';
 import {Plan,height} from './src/nav';
 const pieces=[{k:10,x:0,z:18,l:0},{k:6,x:0,z:14,l:1}].map(p=>({...p,a:0,size:1,col:'#956441'}));
 for(let z=12;z>=-2;z-=2)pieces.push({...pieces[1],z});
 for(let x=2;x<=8;x+=2)pieces.push({...pieces[1],x,z:-2});
 const plan=new Plan(pieces,false), custom=new T.Group();
 if(!plan.stair(pieces[0]))throw Error('invalid fixture');
 for(const p of pieces){
   const o=furniture(p.k===10?'楼梯':'地板',p.col,plan.stair(p),p);
   o.position.set(p.x,height(p)-(p.k===6?.1:0),p.z);custom.add(o);
 }
 window.fixture={T,base,upper,garden,custom,ready};
 `,
  },
  bundle: true,
  write: false,
}).outputFiles[0].text;
async function replay({ paths, rate, far, variants }) {
  const { T, upper, garden, custom } = window.fixture;
  const renderer = new T.WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
  });
  const gl = renderer.getContext(),
    results = [];
  const material = new T.ShaderMaterial({
    uniforms: { reference: { value: false } },
    vertexShader:
      "attribute vec3 label; varying vec3 id; varying float y; void main(){id=label; y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform bool reference; varying vec3 id; varying float y; void main(){gl_FragColor=vec4(id,1.); gl_FragDepth=reference ? .9-y*.1 : gl_FragCoord.z;}",
  });
  for (const [name, x, z, y, rx, rz, lo, hi] of paths) {
    const roots =
      name === "balcony"
        ? [upper, custom]
        : ["stairs", "landing"].includes(name)
          ? [custom]
          : [garden];
    const faces = [];
    for (const root of roots) {
      root.updateMatrixWorld(true);
      root.traverse((m) => {
        if (!m.isMesh || m.material.transparent || m.isInstancedMesh) return;
        const { position: p, normal: n, color: c } = m.geometry.attributes;
        if (!n) return;
        for (let i = 0; i < p.count; i += 3) {
          if (n.getY(i) < 0.99999) continue;
          const vs = [0, 1, 2].map((j) =>
            new T.Vector3()
              .fromBufferAttribute(p, i + j)
              .applyMatrix4(m.matrixWorld),
          );
          const h = vs[0].y;
          if (h < lo || h > hi || vs.some((v) => Math.abs(v.y - h) > 0.00001))
            continue;
          if (
            [1, -1].some(
              (s) =>
                vs.every((v) => (v.x - x) * s > rx) ||
                vs.every((v) => (v.z - z) * s > rz),
            )
          )
            continue;
          const a =
            vs[1].clone().sub(vs[0]).cross(vs[2].clone().sub(vs[0])).length() /
            2;
          if (a < 0.0001) continue;
          const tint = c
            ? new T.Color().fromBufferAttribute(c, i).getHexString()
            : m.material.name;
          faces.push({ vs, h: +h.toFixed(5), mat: m.material.id, tint });
        }
      });
    }
    faces.sort((a, b) => a.mat - b.mat);
    const ids = [],
      vertices = [],
      labels = [];
    for (const { vs, h, mat, tint } of faces) {
      const key = h + "/" + mat + "/" + tint;
      if (!ids.includes(key)) ids.push(key);
      const id = ids.indexOf(key) + 1;
      for (const v of vs) {
        vertices.push(...v.toArray());
        labels.push(id / 255, 0, 0);
      }
    }
    if (!faces.length || ids.length > 254)
      throw Error(name + " labels " + ids.length);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("label", new T.Float32BufferAttribute(labels, 3));
    const scene = new T.Scene();
    scene.add(new T.Mesh(g, material));
    for (const [w, h] of variants) {
      renderer.setSize(w, h);
      const cam = new T.PerspectiveCamera(25, w / h, 0.08, 420);
      const ref = new Uint8Array(w * h * 4),
        actual = new Uint8Array(w * h * 4);
      const draw = (mode, buf) => {
        material.uniforms.reference.value = mode;
        renderer.render(scene, cam);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      };
      for (const eye of [false, true]) {
        let seen = 0,
          wrong = 0,
          peak = 0,
          at = -1,
          unstable = 0,
          snapshot;
        const err = {};
        const counts = [];
        for (let i = 0; i < 30 * rate; i++) {
          const t = i / rate,
            pan = Math.max(0, Math.min(1, (t - 5) / 5));
          const turn = Math.max(0, Math.min(1, (t - 10) / 10));
          const zoom = Math.sin((Math.PI * Math.max(0, t - 20)) / 10) ** 2;
          const theta = 0.23 + turn * 2 * Math.PI;
          const range = eye ? 2 + zoom * 2 : 7 + zoom * (far - 7);
          const el = 0.98 - 0.73 * Math.sin(pan * Math.PI);
          const d = eye ? range : range * Math.cos(el);
          const xt = x + (pan - 0.5) * Math.min(rx, 1.4);
          cam.fov = eye ? 58 - zoom * 30 : 25;
          cam.updateProjectionMatrix();
          cam.position.set(
            xt + d * Math.sin(theta),
            y + (eye ? 1.42 : range * Math.sin(el)),
            z + d * Math.cos(theta),
          );
          cam.lookAt(xt, y, z);
          draw(false, actual);
          draw(true, ref);
          if (i === 0) snapshot = actual.slice();
          let pixels = 0;
          for (let k = 0; k < ref.length; k += 4) {
            if (t < 5 && actual[k] !== snapshot[k]) unstable++;
            if (!ref[k]) continue;
            seen++;
            if (ref[k] === actual[k]) continue;
            const key = ids[ref[k] - 1] + " -> " + ids[actual[k] - 1];
            err[key] = (err[key] || 0) + 1;
            pixels++;
          }
          counts.push(pixels);
          wrong += pixels;
          if (pixels > peak) {
            peak = pixels;
            at = i;
          }
        }
        results.push({
          name,
          w,
          h,
          eye,
          seen,
          wrong,
          unstable,
          peak,
          at,
          err,
          counts,
          faces: faces.length,
        });
      }
    }
    g.dispose();
  }
  if (gl.getError() !== gl.NO_ERROR) throw Error("WebGL error");
  const bits = gl.getParameter(gl.DEPTH_BITS);
  renderer.dispose();
  return { bits, results };
}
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
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addScriptTag({ content: js });
    const opts = {
      paths,
      rate: +process.env.RATE || 2,
      far: +process.env.RADIUS || 120,
      variants: [
        [320, 180],
        [180, 320],
      ],
    };
    const data = await p.evaluate(replay, opts);
    console.log(JSON.stringify({ browser: b.version(), ...opts, ...data }));
    assert.deepEqual(errors, []);
    for (const r of data.results) {
      assert(r.seen > 0);
      assert.equal(r.unstable, 0);
      assert.equal(r.wrong, 0, r.name + " " + JSON.stringify(r.err));
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
