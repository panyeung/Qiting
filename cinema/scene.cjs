// Export bind geometry once, then only cameras, bone transforms and visibility.
// Canvas drawing is unnecessary for this pass. The sky is baked by sky.cjs.
const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild");
const output = process.argv[2] || "artifacts/v37";
fs.mkdirSync(output, { recursive: true });
const noop = () => {},
  ctx = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
    },
    { get: (t, k) => t[k] || noop },
  );
global.document = { createElement: () => ({ getContext: () => ctx }) };
const src = esbuild.buildSync({
  stdin: {
    contents: 'export {tableau} from "./src/film";export * as T from "three";',
    resolveDir: process.cwd(),
  },
  format: "cjs",
  platform: "node",
  bundle: true,
  write: false,
}).outputFiles[0].text;
const m = { exports: {} };
new Function("module", "exports", "require", src)(m, m.exports, require);
const { tableau, T } = m.exports;
const f = tableau(1.04),
  scene = f.scene,
  cam = f.cam;
function update(i) {
  f.render({ render: noop }, i / 24, 16, 9);
  scene.updateMatrixWorld(true);
  cam.updateMatrixWorld(true);
}
update(610);
const file = fs.openSync(path.join(output, "lakeside.bin"), "w");
const send = (v) =>
  fs.writeSync(file, Buffer.from(v.buffer, v.byteOffset, v.byteLength));
const u = (...v) => send(Uint32Array.from(v));
const world = [];
scene.traverse((o) => {
  if (
    !o.isMesh ||
    o.material.transparent ||
    o.material.isShaderMaterial ||
    (o.material.isMeshBasicMaterial && o.material.map)
  )
    return;
  const mat = o.material,
    name = mat.name || "";
  let code = 0;
  if (name.endsWith("_Velour")) code = 1;
  else if (name.endsWith("_Down")) code = 2;
  else if (name.endsWith("_Cotton")) code = 3;
  else if (name.endsWith("_Obsidian")) code = 4;
  else if (o.parent.name.includes("Teabowl") || name.endsWith("glaze"))
    code = 5;
  else if (name === "Lantern") code = 6;
  else if (name === "Sakura") code = 7;
  else if (o.isInstancedMesh) code = 8;
  else if (mat.map) code = 9;
  else if (
    o.geometry.type === "RoundedBoxGeometry" ||
    mat.color?.getHex() === 0x384753
  )
    code = 10;
  else if (mat.isMeshBasicMaterial) code = 11;
  else if (mat.roughness < 0.4) code = 12;
  else if (o.parent === scene) code = 13;
  world.push({ o, code });
});
world.sort(
  (a, b) =>
    Number(a.o.parent === scene) - Number(b.o.parent === scene) ||
    a.code - b.code,
);
u(3701, world.length);
const mat = new T.Matrix4(),
  co = new T.Color();
for (const { o, code } of world) {
  const g = o.geometry,
    a = g.attributes,
    n = a.position.count,
    idx = g.index
      ? new Uint32Array(g.index.array)
      : Uint32Array.from({ length: n }, (_, i) => i);
  const instances = code === 7 ? o.count : 1;
  const buf = new Float32Array(n * 10 * instances),
    indices = new Uint32Array(idx.length * instances);
  const v = new T.Vector3(),
    normal = v.clone(),
    tint = new T.Color();
  for (let k = 0; k < instances; k++) {
    if (code === 7) {
      o.getMatrixAt(k, mat);
      o.getColorAt(k, co);
    } else {
      mat.identity();
      co.set(0xffffff);
    }
    co.multiply(o.material.color);
    const normMat = new T.Matrix3().getNormalMatrix(mat);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(mat);
      normal.fromBufferAttribute(a.normal, i).applyNormalMatrix(normMat);
      if (a.color) tint.fromBufferAttribute(a.color, i).multiply(co);
      else tint.copy(co);
      const j = (k * n + i) * 10;
      v.toArray(buf, j);
      normal.toArray(buf, j + 3);
      tint.toArray(buf, j + 6);
      buf[j + 9] = a.skinWeight ? a.skinWeight.getY(i) : 0;
    }
    idx.forEach((x, j) => (indices[k * idx.length + j] = k * n + x));
  }
  u(code, n * instances, indices.length, code === 8 ? o.count : 1);
  send(buf);
  send(indices);
}
const temp = new T.Matrix4(),
  vp = new T.Matrix4();
const frameSize =
  16 +
  3 +
  4 +
  world.reduce((n, { o, code }) => n + 1 + 32 * (code === 8 ? o.count : 1), 0);
console.log("meshes", world.length, "frame bytes", frameSize * 4);
const values = new Float32Array(frameSize);
for (let i = 0; i < 1440; i++) {
  update(i);
  let cur = 0;
  const matrix = (m) => {
    m.toArray(values, cur);
    cur += 16;
  };
  matrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  cam.position.toArray(values, cur);
  cur += 3;
  for (const a of f.pair) {
    values[cur++] = a.p.position.x;
    values[cur++] = a.p.position.z;
  }
  for (const { o, code } of world) {
    let on = true;
    for (let p = o; p; p = p.parent) on = on && p.visible;
    values[cur++] = +on;
    if (o.isSkinnedMesh) {
      for (let k = 0; k < 2; k++) {
        const sk = o.skeleton;
        matrix(
          temp
            .copy(o.matrixWorld)
            .multiply(o.bindMatrixInverse)
            .multiply(sk.bones[k].matrixWorld)
            .multiply(sk.boneInverses[k])
            .multiply(o.bindMatrix),
        );
      }
    } else if (code === 8) {
      for (let j = 0; j < o.count; j++) {
        o.getMatrixAt(j, temp);
        matrix(temp);
        matrix(temp);
      }
    } else {
      matrix(o.matrixWorld);
      matrix(o.matrixWorld);
    }
  }
  if (cur !== frameSize) throw Error("inconsistent camera tracks");
  send(values);
}
fs.closeSync(file);
