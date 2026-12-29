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
const { start, valid, migrate, simulate } = load("life"),
  { Travel } = load("travel"),
  { lightingPlan, nextPair } = load("routine");
const v = start();
const old = structuredClone(v);
delete old.routine;
old.lamps = [1, 2, 0, 1, 0, 0];
assert(valid(migrate(old)));
assert.equal(migrate(old).lamps.length, 14);
assert.equal(migrate(old).lamps[1], 2);
assert(!valid({ ...v, routine: {} }));
assert(!valid({ ...v, routine: { ...v.routine, volume: 103 } }));
assert(!valid({ ...v, routine: { ...v.routine, counts: [] } }));
v.hour = 13;
v.routine.hunger = [81, 5];
assert.equal(nextPair(v), 1);
v.people[1].energy = 10;
assert.equal(nextPair(v), 5);
v.lamps[2] = 2;
v.lamps[7] = 1;
let light = lightingPlan(v, [0], 22);
assert(light[0] > light[1] && light[2] === 0 && light[7] === 12);
v.routine.scene = 2;
assert(lightingPlan(v, [6], 22)[6] < 1);
function run(t, secs, dt = 0.1) {
  for (let i = 0; i < Math.round(secs / dt); i++) t.tick(dt);
}
const x = new Travel(start());
x.v.hour = 12;
x.v.routine.mode = 1;
run(x, 48);
assert.equal(x.rhythm.label, "共进晚餐");
assert.equal(x.v.routine.counts[1], 1);
assert(x.v.routine.plates.every((n) => n > 0));
assert(x.v.routine.hunger.every((n) => n < 30));
assert(x.v.logs.some((a) => a.includes("邀请")));
assert(x.v.people.every((p) => p.bond >= 14));
x.snapshot();
let resumed = new Travel(structuredClone(x.v));
run(resumed, 12);
assert.equal(resumed.v.routine.counts[1], 1);
assert(x.pair(["sofa0", "sofa1"]));
run(x, 96);
assert.equal(x.v.routine.counts[0], 1);
assert(x.v.routine.tea > 0);
assert(x.v.routine.round === 1);
x.v.routine.mode = 2;
run(x, 330);
assert.equal(x.rhythm.label, "沙发小坐");
assert(x.v.routine.plates.every((n) => n === 0));
assert(x.v.routine.counts[0] === 1);
x.v.speed = 0;
const frozen = JSON.stringify(x.v);
run(x, 10);
assert.equal(JSON.stringify(x.v), frozen);
const independent = new Travel(start());
independent.v.hour = 16;
assert(independent.use(0, "bed0"));
run(independent, 90);
assert.equal(independent.state()[0].action, "bed0");
assert.equal(independent.v.routine.round, 0);
for (const mode of [0, 1]) {
  const m = new Travel(start());
  m.v.routine.mode = mode;
  m.v.hour = 17;
  run(m, 1200, 0.2);
  assert(valid(m.v));
  console.log("20min mode", mode, m.v.routine.counts, m.v.routine.round);
  assert(m.v.routine.round >= 5);
  assert(m.v.routine.counts.reduce((a, b) => a + b, 0) >= 4);
}
console.log("routine checks OK");
let failures = [];
for (let a of ["bed0", "pc0"])
  for (let b of [
    "sofa1",
    "meal1",
    "film1",
    "spa1",
    "atelier1",
    "matcha1",
    "hinoki1",
  ]) {
    const c = new Travel(start());
    c.v.routine.mode = 2;
    assert(c.use(0, a));
    run(c, 30);
    assert(c.use(1, b));
    run(c, 30);
    assert.deepEqual(
      c.state().map((w) => w.action),
      [a, b],
    );
    assert(c.use(0, b.replace("1", "0")));
    assert(c.use(1, a.replace("0", "1")));
    const outbuilding = /^(atelier|matcha|hinoki)/.test(b);
    let crossed = 0;
    const done = () =>
      c.walkers.every(
        (w, i) =>
          w.active?.key === (i ? a.slice(0, -1) + "1" : b.slice(0, -1) + "0") &&
          w.blend === 1,
      );
    for (; crossed < (outbuilding ? 900 : 580) && !done(); crossed++)
      c.tick(0.1);
    if (outbuilding) console.log(a, b, "seconds", crossed / 10);
    if (!done())
      failures.push([
        a,
        b,
        c.state().map((p) => [p.phase, p.location.x, p.location.z]),
      ]);
  }
console.log("opposing routes", JSON.stringify(failures));
assert.equal(failures.length, 0);
const { room } = load("routine");
const legacy = start();
legacy.lamps = [1, 2, 0, 1, 0, 2, 1, 0, 0, 1];
legacy.routine.counts = [7, 3, 1, 4, 2, 5];
legacy.routine.volume = 63;
const backup = structuredClone(legacy);
const current = migrate(legacy);
assert(valid(current));
assert.deepEqual(current.lamps, [...legacy.lamps, 0, 0, 0, 0]);
assert.deepEqual(current.routine.counts, [...legacy.routine.counts, 0, 0, 0]);
assert.equal(current.routine.volume, 63);
assert.deepEqual(legacy, backup);
assert.deepEqual(migrate(current), current);
const route = new Travel(current);
current.routine.mode = 2;
for (const [key, zone] of [
  ["atelier", 10],
  ["matcha", 11],
  ["hinoki", 12],
]) {
  assert(route.pair([key + "0", key + "1"]));
  run(route, 63);
  assert(
    route.walkers.every(
      (w, i) => w.active?.key === key + i && room(w.actual) === zone,
    ),
  );
  assert.equal(current.routine.counts[zone - 4], 1);
  current.lamps[zone] = 1;
  assert.equal(lightingPlan(current, [], 10)[zone], 12);
  current.lamps[zone] = 2;
  assert.equal(lightingPlan(current, [zone], 20)[zone], 0);
  route.snapshot();
  assert.deepEqual(
    new Travel(structuredClone(current)).state().map((p) => p.action),
    [key + "0", key + "1"],
  );
}
for (const [x, z] of [
  [-15, -1.27],
  [22, 2],
  [13, 4.55],
])
  assert.equal(room({ x, y: 0.14, z }), 13);
console.log(
  "v3.2 migration, room lights, memories, seated reload and corridor OK",
);
