const assert = require("node:assert/strict");
const bundle = require("esbuild").buildSync({
  stdin: {
    contents:
      'export * from "./roam-nav";export * from "./island-map";export {landscape} from "./island-land"; export {Journey} from "./roam-life"; export {start,valid,setRate} from "./life";',
    resolveDir: __dirname + "/src",
  },
  bundle: true,
  platform: "node",
  write: false,
});
const m = {};
new Function("module", "require", bundle.outputFiles[0].text)(m, require);
const { Paths, Forest, elevation, stops, landscape, distance } = m.exports;
const forest = new Forest();
landscape(new (require("three").Group)(), forest.add);
const paths = new Paths(
  { height: elevation, blocked: () => false, deck: () => false },
  forest,
);
const at = (x, z) => ({ x, z });
function check(p, a, b) {
  const path = p.route(a, b);
  assert(path?.length, JSON.stringify({ a, b }));
  let prev = a;
  for (const pt of path) {
    assert(p.line(prev, pt));
    prev = pt;
  }
  assert(distance(prev, b) < 0.001);
}
for (const end of stops) check(paths, stops[0], end);
for (const [x, z] of [
  [285, 55],
  [-162, 261],
  [18, -175],
  [82, -296],
  [-310, -160],
  [-173, -259],
  [247, -160],
  [-162, -52],
]) {
  const end = paths.near(at(x, z));
  check(paths, stops[0], end);
}
assert(!paths.clear(0, -85));
assert(!paths.clear(0, 0));
assert(!paths.clear(-2.4, 443));
assert(!paths.clear(514, 514));
const p = new Paths(
  {
    height: () => 1,
    blocked: (x, z) => Math.abs(x) < 1 && z > 40 && z < 65,
    deck: () => false,
  },
  new Forest(),
);
check(p, at(18, 52), at(-10, 51));
assert(!p.line(at(18, 52), at(-10, 51)));
assert.equal(p.route(at(18, 52), at(0, 51)), null);
const bridge = new Paths(
  {
    height: (x, z) => Math.max(elevation(x, z), 1.3),
    blocked: () => false,
    deck: (x, z) => Math.abs(x) < 2 && z > -128 && z < -41,
  },
  new Forest(),
);
assert(bridge.clear(0, -85));
console.log(
  "Island walks across varied terrain, pond, building and bridge tests passed",
);
const { start, valid, Journey } = m.exports;
const state = start();
state.hour = 13;
state.routine.mode = 2;
const crew = new Journey(paths, state, stops[0], () => {});
const [me, mochi, pochi] = crew.hikers;
const tick = (n) => {
  for (let i = 0; i < n; i++) crew.tick(0.2, 0, at(0, 0));
};
tick(28);
assert(crew.go(1, stops[1]));
assert(crew.go(2, stops[3]));
assert(crew.go(0, at(12, 55)));
tick(500);
for (const [actor, goal] of [
  [me, at(12, 55)],
  [mochi, stops[1]],
  [pochi, stops[3]],
])
  assert(distance(actor, goal) < 1.5);
crew.set(1, "invite");
crew.set(2, "follow");
tick(480);
for (const h of [mochi, pochi]) assert(distance(me, h) < 4);
assert.equal(mochi.mode, "wait");
assert.equal(pochi.mode, "follow");
crew.set(1, "wander");
tick(20);
assert(mochi.stride > 120);
assert(valid(state));
console.log(
  "Independent travel, invitations, follow, autonomy and save validation passed",
);
for (const speed of [0,1,3,5,6,10,30,60]) {
  const garden = start();
  m.exports.setRate(garden,speed);
  const walk = new Journey(paths,garden,stops[0],()=>{});
  for(let i=0; i<10; i++) walk.tick(.1,0,at(0,0));
  assert(Math.abs(garden.mind.elapsed-speed)<1e-6, "Island rate " + speed);
  if (speed===60) assert.equal(garden.household.step,2);
}
