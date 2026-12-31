const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const m = { exports: {} };
new Function("module", "exports", buildSync({
  stdin: {
    contents: ["life", "travel", "plush", "studio-glance"]
      .map(name => 'export * from "./src/' + name + '";').join("\n"),
    resolveDir: __dirname,
  },
  bundle: true, write: false, platform: "node", format: "cjs",
}).outputFiles[0].text)(m, m.exports);
const { start, Travel, actor, studioGlance } = m.exports;

function seated(keys) {
  const v = start();
  v.hour = 16;
  v.routine.mode = 2;
  const travel = new Travel(v);
  assert(travel.pair(keys));
  for (let n = 0; n < 1200 && travel.rhythm.jointTime === 0; n++) {
    assert.equal(studioGlance(travel, 0, false), 0);
    travel.tick(0.1);
  }
  assert.deepEqual(travel.occupied, keys);
  assert(travel.rhythm.jointTime > 0);
  return travel;
}
function sample(t) {
  return [studioGlance(t, 0, false), studioGlance(t, 1, false)];
}
const seats = ["atelier0", "atelier1"];
const t = seated(seats);
for (let n = 0; n < 9; n++) t.tick(0.1);
assert(sample(t)[0] > 0 && sample(t)[1] === 0, "Mochi starts before Pochi");
for (let n = 0; n < 14; n++) t.tick(0.1);
const [left, right] = sample(t);
assert(left > 0 && right < 0, "both turn toward their partner");
assert.equal(studioGlance(t, 0, true), 0, "suppress during capture");
assert.equal(studioGlance(t, 1, true), 0);
t.v.speed = 0;
t.tick(0.6);
assert.deepEqual(sample(t), [left, right], "pause holds pose");
t.v.speed = 1;

// Sample the actual typing rig at the same animation instant, with and
// without the glance. A shoulder swing must not pull the paws off the keys.
for (const i of [0, 1]) {
  const a = actor(i, 0.36);
  const head = a.p.getObjectByName(a.p.name + "_Head");
  const paws = ["L", "R"].map(side => a.p.getObjectByName(a.p.name + "_Paw" + side));
  const hands = () => paws.map(p => p.localToWorld(p.position.clone().set(0, -0.31, 0)));
  a.pose(0, 0, 1, true);
  a.contact("type", 1, t.rhythm.jointTime, () => 0, false);
  const before = hands(), yaw = head.rotation.y;
  a.glance(sample(t)[i], t.rhythm.jointTime);
  assert((head.rotation.y - yaw) * (i ? -1 : 1) > 0.1);
  hands().forEach((p, j) => assert(p.distanceTo(before[j]) < 0.025));
}
for (let n = 0; n < 40; n++) t.tick(0.1);
assert.deepEqual(sample(t), [0, 0], "back to typing");
t.snapshot();
const restored = new Travel(structuredClone(t.v));
assert.deepEqual(restored.occupied, seats);
for (let n = 0; n < 160; n++) {
  t.tick(0.1);
  restored.tick(0.1);
  assert.deepEqual(sample(t), [0, 0], "no repeated cycle");
  assert.deepEqual(sample(restored), [0, 0], "no replay after reloading a credited session");
}
const swapped = seated(["atelier1", "atelier0"]);
for (let n = 0; n < 19; n++) swapped.tick(0.1);
assert(sample(swapped)[0] < 0 && sample(swapped)[1] > 0);
swapped.stop(1);
assert.deepEqual(sample(swapped), [0, 0], "both stop immediately when one leaves");
for (let n = 0; n < 20; n++) swapped.tick(0.1);
assert.deepEqual(swapped.occupied, ["atelier1", ""]);
assert.deepEqual(sample(swapped), [0, 0], "no glance while typing alone");
const pc = seated(["pc0", "pc1"]);
for (let n = 0; n < 19; n++) pc.tick(0.1);
assert.deepEqual(sample(pc), [0, 0], "other typing seats keep their own animation");
console.log("Studio OK: stagger, direction, typing pose, departure, pause, camera, reload.");

const carrier=actor(1,.5);
for(const phase of [0,.22,.55,.84]) {
 carrier.pose(1,phase);
 carrier.contact("carry",1,phase,()=>0,true);
 const beam=carrier.p.getObjectByName("Pochi_Supplies");
 assert(beam?.visible, "Pochi carries a plain piece of wood");
 carrier.p.updateMatrixWorld(true);
 const wrists=carrier.rig.filter(o=>o.name.includes("Paw"));
 assert.equal(wrists.length,2);
 for(const arm of wrists){
   const hand=arm.localToWorld(arm.position.clone().set(0,-.28,0));
   const point=beam.worldToLocal(hand);
   assert(Math.abs(Math.abs(point.x)-.21)<.03);
   assert(Math.abs(point.z)<.03 && Math.abs(point.y)<.09);
 }
}
carrier.pose(0,0);
carrier.contact("",0,0,()=>0,false);
assert(!carrier.p.getObjectByName("Pochi_Supplies").visible);
