const assert = require("node:assert/strict"),
  T = require("three");
const source = require("esbuild").buildSync({
  entryPoints: ["src/pond-mirror.ts"],
  platform: "node",
  bundle: true,
  external: ["three"],
  format: "cjs",
  write: false,
});
const lib = {};
new Function("module", "require", source.outputFiles[0].text)(lib, require);
const { pondHeight: h, surface, lakeMirror } = lib.exports;
const scene = new T.Scene(),
  pond = new T.Mesh(new T.BoxGeometry(8, 0.07, 5));
pond.position.y = h - 0.035;
scene.add(pond);
let buffer,
  saved = {},
  target = saved,
  fail = false,
  calls = 0;
const r = {
  shadowMap: { needsUpdate: true },
  getRenderTarget() {
    return target;
  },
  setRenderTarget(t) {
    target = t;
  },
  clear() {},
  render(s, c) {
    assert.equal(s, scene);
    assert(!pond.visible);
    assert(!this.shadowMap.needsUpdate);
    assert(target.isWebGLRenderTarget);
    buffer = target;
    assert(Math.abs(c.position.y - (2 * h - camera.position.y)) < 1e-6);
    const above = new T.Vector3(0, h + 1, 0).project(c),
      below = new T.Vector3(0, h - 0.5, 0).project(c);
    assert(above.z >= -1 && above.z < 1 && below.z < -1);
    calls++;
    if (fail) throw Error("lost");
  },
};
const mirror = lakeMirror(r, scene, pond);
const camera = new T.PerspectiveCamera(42, 16 / 9, 0.08, 420);
camera.position.set(-3, 2, 9);
camera.lookAt(0, h, 0);
const pass = () => mirror.render(camera, 2, true);
pass();
assert.equal(calls, 1);
assert.equal(surface.lakeMix.value, 1);
const project = (p) => p.clone().applyMatrix4(surface.lakeVP.value);
const tracked = new T.Vector3(0.9, h, -0.7);
const ndc = tracked.clone().project(camera),
  mirrored = project(tracked);
assert(Math.abs(Math.abs(mirrored.x) - Math.abs(ndc.x)) < 1e-6);
assert(Math.abs(Math.abs(mirrored.y) - Math.abs(ndc.y)) < 1e-6);
camera.position.x += 3;
camera.lookAt(0, h, 0);
pass();
assert(Math.abs(project(tracked).x - mirrored.x) > 1e-4);
camera.lookAt(0, 2, 16);
pass();
assert.equal(calls, 2);
camera.lookAt(0, h, 0);
fail = true;
assert.throws(pass, /lost/);
assert.equal(target, saved);
assert(pond.visible);
assert(r.shadowMap.needsUpdate);
let disposed = 0;
buffer.addEventListener("dispose", () => disposed++);
mirror.render(camera, 0);
mirror.release();
assert.equal(disposed, 1);
assert.equal(surface.lakeMix.value, 0);
assert.equal(surface.lakeImage.value, null);
console.log(
  "Mirror plane, projection, camera movement, culling, failure recovery and disposal OK",
);
