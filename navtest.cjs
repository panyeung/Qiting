const assert = require("node:assert");
function load(entry) {
  let m = { exports: {} };
  new Function(
    "module",
    "exports",
    require("esbuild").buildSync({
      entryPoints: ["src/" + entry + ".ts"],
      platform: "node",
      format: "cjs",
      bundle: true,
      write: false,
    }).outputFiles[0].text,
  )(m, m.exports);
  return m.exports;
}
const { Plan, point, height } = load("nav"),
  { sites, start } = load("life");
let v = start(),
  plan = new Plan(v.items, false);
let goals = sites.map((s) => plan.closest(point(s.x, s.z, +(s.y > 3))));
console.log(goals);
let src = point(4, -3.8);
for (let p of goals) console.log(p, p ? plan.path(src, p)?.length : "missing");
module.exports = { load };
let n = 0;
for (let a of goals)
  for (let b of goals) {
    if (a === b) continue;
    let path = plan.path(a, b);
    assert(path, "unreachable " + JSON.stringify([a, b]));
    assert(path.every((q) => plan.clear(q)));
    n++;
  }
console.log("connected", n);
let closed = new Plan(v.items, true);
assert(!closed.path(src, goals[1]), "closed entry bypass");
console.log("door OK");
const { activities } = load("activities");
for (let a of activities(v.items)) {
  let dst = plan.closest(a.dock, 0.43);
  console.log(a.key, dst);
  assert(dst && plan.path(src, dst));
}
let test = new Plan(
  [...v.items, { k: 1, x: 4, z: -7, size: 1, a: 1.1, l: 0 }],
  false,
);
assert(!test.clear(point(4, -7)));
assert(plan.clear(point(4, -7)));
console.log("furniture OK");
const { Travel } = load("travel");
// Two residents crossing the covered walk can be closer than the planning
// margin when the collision handler requests a detour. It must still avoid
// the other resident, even when the start rounds onto the adjacent grid cell.
const crossing = [point(16.2, 4), point(17.241382386916214, 4)];
for (const [i, from] of crossing.entries()) {
  const other = crossing[1-i];
  const detour = plan.path(from, point(i ? 15 : 18.6, 4), other);
  assert(detour?.length);
  const gap = p => Math.hypot(p.x-other.x,p.z-other.z);
  assert(detour.every(p=>gap(p)>=1.02), "detour enters the other resident");
}
const t = new Travel(start());
for (let pair of [
  "sofa",
  "bed",
  "meal",
  "spa",
  "pc",
  "film",
  "atelier",
  "matcha",
  "hinoki",
]) {
  const x = new Travel(start());
  assert(x.pair([pair + "0", pair + "1"]), x.notice);
  for (let i = 0; i < 900; i++) x.tick(0.05);
  assert(
    x.walkers.every((w, i) => w.active?.key === pair + i && w.blend === 1),
  );
  console.log(
    pair,
    x.state().map((p) => [p.phase, p.location.x, p.location.z]),
  );
}
let count = 0;
const pairs = [
  "sofa",
  "meal",
  "film",
  "pc",
  "bed",
  "spa",
  "atelier",
  "matcha",
  "hinoki",
];
for (let dt of [0.05, 0.16, 0.4]) {
  for (let src of pairs) {
    let x = new Travel(start());
    x.v.speed = dt === 0.4 ? 6 : 1;
    let go = (y, z) => {
      if (!y.pair([z + "0", z + "1"])) {
        console.log(src, z, "DENIED", y.notice);
        throw Error("failed");
      }
      for (let f = 0; f < 65 / dt; f++) {
        y.tick(dt);
        if (y.walkers.every((w) => w.blend === 1 && !w.leaving)) break;
      }
      if (
        !y.walkers.every((w, i) => w.active?.key === z + i && w.blend === 1)
      ) {
        console.log(
          dt,
          src,
          "=>",
          z,
          JSON.stringify(
            y.state().map((a) => [a.phase, a.location.x, a.location.z]),
          ),
        );
        throw Error("failed");
      }
      return true;
    };
    if (!go(x, src)) continue;
    x.snapshot();
    for (let dst of pairs)
      if (dst !== src) {
        let y = new Travel(structuredClone(x.v));
        assert(y.walkers.every((w, i) => w.active?.key === src + i));
        assert(go(y, dst));
        count++;
      }
  }
}
assert.equal(count, 216);
console.log("paired transitions", count);
assert(t.use(0, "sofa0"));
assert(!t.use(1, "sofa0"));
let state = t.state();
assert(!t.pair(["spa0", "unknown"]));
assert.deepEqual(t.state(), state);
for (let j = 0; j < 16; j++) t.tick(0.05, 0);
assert.equal(t.walkers[0].phase, "等待开门");
t.v.door = 2;
t.replan();
assert(!t.walkers[0].target && !t.walkers[0].route.length);
assert(!t.use(0, "sofa0"));
t.v.door = 0;
t.replan();
assert(t.use(0, "sofa0"));
for (let i = 0; i < 28; i++) t.tick(0.05);
assert(t.use(0, "pc0"));
for (let i = 0; i < 580; i++) t.tick(0.05);
assert.equal(t.state()[0].action, "pc0");
t.stop(0);
for (let i = 0; i < 25; i++) t.tick(0.05);
assert(!t.walkers[0].active);
console.log("reservations, rollback, door, stop, reroute OK");
