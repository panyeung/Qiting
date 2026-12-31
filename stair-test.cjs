const assert = require("node:assert/strict");
const m = {};
const out = require("esbuild").buildSync({
  stdin: {
    contents:
      'export * from "./nav";export {furniture} from "./art";export {Travel} from "./travel";export {start,valid} from "./life";',
    resolveDir: __dirname + "/src",
  },
  platform: "node",
  bundle: true,
  write: false,
});
new Function("module", "require", out.outputFiles[0].text)(m, require);
const { Plan, point, start, Travel, valid } = m.exports;
const part = (k, x, z, l = 0, a = 0) => ({
  k,
  x,
  z,
  l,
  a,
  size: 1,
  col: "#966442",
});
const stair = part(10, 0, 18),
  deck = part(6, 0, 14, 1),
  lower = point(0, 22),
  upper = point(0, 14, 1);
const original = start().items;
const plan = new Plan([...original, stair, deck], false);
assert(plan.stair(stair));
function walk(plan, a, b) {
  let path = plan.path(a, b);
  assert(path, "path " + JSON.stringify({ a, b }));
  let prev = a;
  for (const p of path) {
    assert(plan.clear(p));
    assert(Math.abs(plan.height(p) - plan.height(prev)) < 0.245);
    prev = p;
  }
  assert.equal(prev.l, b.l);
  return path;
}
walk(plan, lower, upper);
walk(plan, upper, lower);
console.log("Custom staircase connects upper deck in both directions");
// Continuous motion uses the same crossing rule as the first-person camera.
let eye = lower;
for (let i = 1; i <= 160; i++) {
  const next = plan.step(eye, 0, 22 - i * 0.05);
  assert(next, "climbing step " + i);
  eye = next;
}
assert.equal(eye.l, 1);
for (let i = 1; i <= 160; i++) {
  const next = plan.step(eye, 0, 14 + i * 0.05);
  assert(next, "descending step " + i);
  eye = next;
}
assert.equal(eye.l, 0);
const v = start();
v.items.push(stair, deck);
v.routine.mode = 2;
v.people[0].location = lower;
const t = new Travel(v);
assert(t.request(0, 5, undefined, upper));
let prev = t.walkers[0].actual.y;
for (let i = 0; i < 190; i++) {
  t.tick(0.05);
  const y = t.walkers[0].actual.y;
  assert(y >= prev - 0.001 && y - prev < 0.14);
  prev = y;
}
assert.equal(t.walkers[0].pos.l, 1);
assert(!t.safeLayout([...original, stair]));
assert(!t.safeLayout([...original, deck]));
assert(t.safeLayout([...original, stair, deck]));
t.snapshot();
assert(valid(v));
const resumed = new Travel(structuredClone(v));
assert.equal(resumed.walkers[0].pos.l, 1);
assert(resumed.request(0, 5, undefined, lower));
for (let i = 0; i < 190; i++) resumed.tick(0.05);
assert.equal(resumed.walkers[0].pos.l, 0);
assert(resumed.safeLayout(original));
for (const items of [
  [stair],
  [stair, deck, part(5, 0, 14, 1)],
  [stair, deck, part(5, 0, 21.5)],
  [stair, deck, part(6, 0, 16, 1)],
  [{ ...stair, a: Math.PI / 4 }, deck],
  [{ ...stair, size: 0.8 }, deck],
]) {
  const p = new Plan(items, false);
  assert(!p.stair(items[0]));
  assert(!p.clear(point(0, 18)));
}
console.log(
  "Camera, resident, save, unsafe edits and decorative fallback checks passed",
);
const bridge = [];
for (let z = 12; z >= -2; z -= 2) bridge.push(part(6, 0, z, 1));
for (let x = 2; x <= 8; x += 2) bridge.push(part(6, x, -2, 1));
const crossing = new Plan([...original, stair, deck, ...bridge], false);
assert(crossing.stair(stair));
const balcony = point(11, -2, 1);
const dynamic = walk(crossing, lower, balcony);
assert(
  dynamic.some((q) => crossing.flightAt(q)),
  "must use new stairs",
);
walk(crossing, balcony, lower);
walk(crossing, point(4, -3.8), point(6, -13, 1));
console.log(
  "Second route into the house via the open west edge of the balcony",
);
for (let i = 0; i < 4; i++) {
  const a = (i * Math.PI) / 2,
    s = Math.round(Math.sin(a)),
    c = Math.round(Math.cos(a));
  const run = part(10, -15, 18, 0, a),
    floor = part(6, -15 - s * 4, 18 - c * 4, 1);
  const p = new Plan([run, floor], false);
  assert(p.stair(run), "direction " + i);
  walk(p, point(-15 + s * 4, 18 + c * 4), floor);
  walk(p, floor, point(-15 + s * 4, 18 + c * 4));
}
console.log("All four staircase orientations passed");
const duo = start();
duo.items.push(stair, deck, ...bridge.slice(0, 4));
duo.routine.mode = 2;
duo.people[0].location = point(-2, 22);
duo.people[1].location = point(0, 10, 1);
const both = new Travel(duo);
assert(both.request(0, 5, undefined, point(0, 7, 1)));
assert(both.request(1, 5, undefined, point(1, 21.8)));
for (let i = 0; i < 1600; i++) both.tick(0.05);
assert(both.walkers.every((w) => !w.route.length && w.phase === "已抵达"));
assert.equal(both.walkers[0].pos.l, 1);
assert.equal(both.walkers[1].pos.l, 0);
console.log("Opposing traffic reached both destinations");
const placement = start();
placement.items.push(stair);
placement.people[0].location = point(0, 15.4);
const guard = new Travel(placement);
assert(!guard.safeLayout([...placement.items, deck]));
console.log("A new staircase may not expand through a resident");
const T = require("three");
function verifyGeometry(plan, item) {
  const flight = plan.stair(item);
  assert(flight);
  const mesh = m.exports.furniture("楼梯", item.col, flight);
  mesh.position.set(item.x, flight.bottom, item.z);
  mesh.scale.setScalar(item.size);
  mesh.updateMatrixWorld(true);
  for (let n = 0; n < 22; n++) {
    const z = item.z + item.size * (3 - ((n + 0.5) * 6) / 22);
    const ray = new T.Raycaster(
      new T.Vector3(item.x, 7, z),
      new T.Vector3(0, -1, 0),
    );
    const hit = ray.intersectObject(mesh, true)[0];
    assert(
      hit &&
        Math.abs(hit.point.y - plan.height(point(item.x, z), true)) < 0.001,
      "tread " + n,
    );
  }
}
verifyGeometry(plan, stair);
const large = { ...stair, x: -15, z: 17.5, size: 1.5 };
const expanded = new Plan([large, part(6, -15, 12, 1)], false);
verifyGeometry(expanded, large);
walk(expanded, point(-15, 22.8), point(-15, 12, 1));
console.log("22 tread surfaces agree with the foot sampler at 1x and 1.5x");

// Passing a placement for the balcony join must never replace the slate
// colour on a desk monitor, keyboard or teapot.
for (const kind of ["电脑桌", "茶桌"]) {
  const placement = part(6, 8, -2, 1);
  for (const item of [undefined, placement]) {
    const mesh = m.exports.furniture(kind, placement.col, undefined, item).children[0];
    const colors = mesh.geometry.attributes.color;
    const c = mesh.material.color.clone();
    let slate = 0;
    for (let i = 0; i < colors.count; i++)
      if (c.fromBufferAttribute(colors, i).getHex() === 0x344958) slate++;
    assert(slate > 0, kind + " lost its slate accents");
  }
}
