const assert = require("node:assert/strict");
const m = { exports: {} };
new Function("module", "exports", require("esbuild").buildSync({
  stdin: {
    contents: ["life", "travel", "homecoming","household"].map(name =>
      "export * from './src/" + name + "';").join("\n"),
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: "node", format: "cjs",
}).outputFiles[0].text)(m, m.exports);
const { start, Travel, Homecoming } = m.exports;
const fresh = () => new Travel(start());
function visit(t, seconds) {
  const welcome = new Homecoming();
  welcome.arrive(t, seconds, true);
  return welcome.take(t, true);
}

// A short absence uses wall time. A simulation multiplier must not turn it
// into a long visit, and a clock change cannot manufacture a return.
const garden = fresh();
const long = visit(garden, 7200);
assert.match(long, /Mochi/);
assert.match(long, /Pochi/);
assert.notEqual(visit(garden, 120), long);
garden.v.speed = 6;
assert.equal(visit(garden, 120), visit(fresh(), 120));
for (const seconds of [0, -1, 5, NaN, Infinity]) assert.equal(visit(garden, seconds), "");
garden.v.people[0].bond = 90;
assert.notEqual(visit(garden, 7200), long);
garden.v.speed = 0;
assert.equal(visit(garden, 7200), "");
garden.v.speed = 1;
garden.v.routine.mode = 2;
assert.equal(visit(garden, 7200), "");

// Use real activity reservations. Greeting must neither interrupt creation
// nor wake a companion, move a resident or credit a new experience.
const t = fresh();
assert(t.use(0, "atelier0", true));
assert(t.use(1, "bed1", true));
for (let i = 0; i < 1000 && !t.walkers.every(w => w.active && w.blend === 1); i++) t.tick(0.1);
assert.deepEqual(t.walkers.map(w => w.active?.key), ["atelier0", "bed1"]);
const before = structuredClone(t.v), poses = t.state();
const busy = visit(t, 7200);
assert.match(busy, /Mochi/);
assert.doesNotMatch(busy, /Pochi/);
assert.equal(visit(t, 120), "");
assert.deepEqual(t.state(), poses);
assert.deepEqual(t.v, before);
const manual = fresh();
assert(manual.pair(["atelier0","atelier1"]));
assert.equal(visit(manual, 7200), "");
for (let i = 0; i < 1000 && !manual.rhythm.credited; i++) manual.tick(0.1);
assert(manual.rhythm.credited);
assert.equal(visit(manual, 7200), "");

// Capture permission before camera/recording handlers reset on background.
// Refusing at departure, on return or at display consumes that visit.
for (const [leave, arrive, show] of [[false,true,true],[true,false,true],[true,true,false]]) {
  const welcome = new Homecoming();
  welcome.leave(leave);
  welcome.arrive(t, 7200, arrive);
  assert.equal(welcome.take(t, show), "");
  assert.equal(welcome.take(t, true), "");
  welcome.leave(true);
  welcome.arrive(t, 7200, true);
  assert.equal(welcome.take(t, true), busy);
  assert.equal(welcome.take(t, true), "");
}
const welcome = new Homecoming();
welcome.arrive(t, 7200, true);
assert.equal(welcome.take(fresh(), true), "", "never greet on a different save");
welcome.arrive(t, 7200, true);
welcome.leave(true);
assert.equal(welcome.take(t, true), "");
console.log("Homecoming OK: elapsed time, personality, activity, manual control and one-shot display.");

const art = fresh();
m.exports.household(art.v);
assert.doesNotMatch(visit(art,7200), /新作品/);
art.v.mind.elapsed=120;
art.v.mind.diary.push({who:1,activity:6,away:false,at:60,furniture:false});
assert.match(visit(art,7200), /新作品/);
assert.doesNotMatch(visit(new Travel(structuredClone(art.v)),7200), /新作品/);
assert(m.exports.valid(art.v));
art.v.mind.elapsed=90000;
art.v.mind.diary[0].at=120;
assert.doesNotMatch(visit(art,7200), /新作品/);
