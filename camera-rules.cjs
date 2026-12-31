const assert = require("node:assert/strict");
const T = require("three");
const { buildSync } = require("esbuild");
const bundle = buildSync({
  stdin: {
    contents: `export {input} from './src/camera/input';export {Director} from './src/camera/director'; export {Rig} from './src/camera/rig'; export {Occlusion} from './src/camera/spatial'`,
    resolveDir: __dirname,
  },
  platform: "node",
  bundle: true,
  format: "cjs",
  external: ["three"],
  write: false,
});
const lib = {};
new Function("exports", "module", "require", bundle.outputFiles[0].text)(
  lib,
  lib,
  require,
);
const { Director, Rig, Occlusion } = lib.exports;
global.matchMedia = () => ({ matches: false });
global.innerWidth = 900;
global.innerHeight = 600;
const d = new Director();
d.lastInput = 0;
for (const i of [2, 4]) assert.equal(d.due(61000, i, false), false);
assert.equal(d.due(59999, 0, false), false);
assert.equal(d.due(60000, 0, false), true);
assert.equal(d.due(60000, 1, true), false);
assert.equal(d.due(119999, 1, false), false);
assert.equal(d.due(120000, 1, false), true);
d.prefs.delay = 0;
assert.equal(d.due(999999, 0, false), false);
const context = {
  preferred: -1,
  energy: [50, 70],
  fun: [50, 75],
  marks: [1, 4],
  active: false,
  night: false,
};
for (const [style, lo, hi] of [
  [0, 60, 180],
  [1, 30, 90],
  [2, 10, 30],
]) {
  d.prefs.style = style;
  for (let i = 0; i < 20; i++) {
    const before = d.shot;
    assert.notEqual(
      d.choose(0, context, () => 0.52),
      before,
    );
    assert(d.next >= lo * 1000 && d.next <= hi * 1000);
  }
}
d.prefs.style = 3;
assert.equal(d.choose(0, context), "fixed");
assert.equal(d.next, Infinity);
d.prefs.style = 4;
d.choose(0, { ...context, night: true });
assert.equal(d.style, 0);
d.choose(0, context);
assert.equal(d.style, 1);
d.choose(0, { ...context, active: true, close: true });
assert.equal(d.style, 2);
d.stop();
d.start(1);
assert.equal(d.choose(0, { ...context, preferred: 1 }), "actor1");
const camera = new T.PerspectiveCamera(25, 1.5, 0.08, 420),
  center = new T.Vector3(0, 1, 0);
const rig = new Rig(camera, center);
rig.draw();
const before = rig.ground(510, 340);
rig.zoom(510, 340, -0.25);
assert(before.distanceTo(rig.ground(510, 340)) < 1e-6);
rig.pan(100, 0);
assert(center.x < 0);
rig.rotate(0, -10);
assert(camera.position.y > 0);
const f = new Occlusion(),
  mat = new T.MeshBasicMaterial(),
  box = new T.Mesh(new T.BoxGeometry(1, 2, 1), mat);
box.position.set(0, 1, 3);
box.updateMatrixWorld();
camera.position.set(0, 1, 6);
f.update(camera, new T.Vector3(0, 1, 0), [box], 0.1, 1);
assert(box.material !== mat && box.material.opacity < 0.6 && mat.opacity === 1);
f.update(camera, center, [], 0.1, 3);
assert.equal(box.material, mat);
console.log(
  "idle gates, shot durations, fixed/automatic styles, non-repetition, zoom anchor, bounds and material restoration passed",
);

// Each resident has a sightline. A vertical frame at x=.6 misses the
// midpoint ray yet crosses the right-hand line halfway to the desk.
const framing = new Occlusion(),
  group = new T.Group();
const frame = (x) => {
  const mesh = new T.Mesh(new T.BoxGeometry(0.22, 2, 0.15), mat);
  mesh.position.set(x, 1, 3);
  group.add(mesh);
  return mesh;
};
const left = frame(-0.6),
  right = frame(0.6),
  outside = frame(1.8),
  lamp = frame(-0.92);
lamp.position.z = 1.4;
group.updateMatrixWorld(true);
const focus = new T.Vector3(0, 1, 0);
const friends = [
  { position: new T.Vector3(-1.2, 1, 0), clearance: 1.8 },
  { position: new T.Vector3(1.2, 1, 0), clearance: 0.48 },
];
framing.update(camera, focus, [group], 0.12, 1, friends);
for (const object of [left, right]) {
  assert(
    object.material.opacity < 0.5,
    "a window frame still covers a resident",
  );
  assert(!object.material.depthWrite);
}
assert.equal(outside.material, mat);
assert.equal(lamp.material, mat, "the nearby work light should stay visible");
framing.update(camera, focus, [], 0.01, 3);
assert([left, right, outside].every((o) => o.material === mat));
console.log("Two separate actor sightlines and off-axis material isolation OK");

global.window = new EventTarget();
const surface = Object.assign(new EventTarget(), {
  style: {},
  setPointerCapture() {},
});
const taps = [],
  drags = [],
  combos = [];
const gestures = lib.exports.input(surface, {
  enabled: () => true,
  begin() {},
  release() {},
  stick: () => false,
  hold() {},
  zoom() {},
  drag: (...args) => drags.push(args),
  tap: (...args) => taps.push(args),
  two: (...args) => combos.push(args),
});
function emit(type, pointerId, x, y) {
  surface.dispatchEvent(
    Object.assign(new Event("pointer" + type), {
      pointerId,
      clientX: x,
      clientY: y,
      button: 0,
    }),
  );
}
for (let i = 0; i < 2; i++) {
  emit("down", 1, 100, 100);
  emit("up", 1, 100, 100);
}
assert.deepEqual(taps, [[100, 100, true]]);
emit("down", 1, 100, 100);
emit("move", 1, 106, 100);
assert.equal(drags.length, 0);
emit("move", 1, 110, 100);
assert.equal(drags.length, 1);
emit("up", 1, 100, 100);
emit("down", 1, 100, 100);
emit("down", 2, 200, 100);
emit("move", 2, 201, 101);
assert.deepEqual(combos.at(-1).slice(3), [0, 0, 0]);
emit("move", 2, 250, 110);
assert(combos.at(-1)[5] < 0);
emit("up", 2, 250, 110);
emit("move", 1, 103, 100);
assert.equal(drags.length, 1);
emit("cancel", 1, 103, 100);
assert.equal(gestures.busy(), false);
assert.equal(taps.length, 1);
console.log(
  "double-tap, drag threshold, pinch isolation, two-to-one and cancel passed",
);
