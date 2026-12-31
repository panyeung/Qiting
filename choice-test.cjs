const assert = require("node:assert/strict");
const { test } = require("node:test");
const pkg = { exports: {} };
const { outputFiles } = require("esbuild").buildSync({
  stdin: {
    contents: ["life", "travel", "mind", "mind-panel"].map(name =>
      'export * from "./src/' + name + '";').join("\n"),
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: "node", format: "cjs",
});
new Function("module", "exports", outputFiles[0].text)(pkg, pkg.exports);
const { start, valid, Travel, favorite, soloChoices, sharedChoice, simulate, mindPanel } = pkg.exports;

function garden() {
  const v = start();
  v.hour = 15;
  v.routine.soon = 240;
  v.routine.hunger.fill(0);
  v.people.forEach(p => { p.left = 240; });
  return new Travel(v);
}

function until(t, check) {
  for (let j = 0; j < 1200 && !check(); j++) t.tick(0.1);
  assert(check(), "Activity never reached the expected stage");
}
function reload(t) {
  t.snapshot();
  const v = JSON.parse(JSON.stringify(t.v));
  assert(valid(v));
  return new Travel(v);
}

for (const [auto, expected] of [
  [[false, false], [0, 0]],
  [[false, true], [0, 1]],
  [[true, false], [1, 0]],
  [[true, true], [1, 1]],
]) {
  test("only each resident's own choices affect favorites, automatic = " + auto, () => {
    const t = garden();
    assert(t.use(0, "atelier0", auto[0]));
    assert(t.use(1, "atelier1", auto[1]));
    until(t, () => t.rhythm.jointTime >= 4);
    assert.equal(t.v.mind.diary.length, 0);
    assert.equal(t.v.routine.counts[6], 0);
    until(t, () => t.rhythm.jointTime >= 5);
    for (const s of [t, reload(t)]) {
      if (s !== t) for (let j = 0; j < 80; j++) s.tick(.1);
      const v = s.v;
      assert.equal(v.routine.counts[6], 1);
      assert.deepEqual(v.mind.diary.map(e => [e.who, e.activity]), [[2,6]]);
      assert.deepEqual(v.mind.habits.map(row => row[6]), expected);
      assert.deepEqual(v.people.map((_, i) => favorite(v, i)),
        [auto[0] ? 6 : 7, auto[1] ? 6 : 3]);
      assert.match(mindPanel(v,s), /两只 · 协同创作/);
      assert(valid(v));
    }
  });
}
for (const auto of [false,true]) {
  test("solo reading survives reload without double credit, automatic = " + auto, () => {
    const t = garden();
    t.v.mind.habits[1][0] = 8;
    assert(t.use(1, "sofa1", auto));
    until(t, () => t.walkers[1].active?.key === "sofa1" && t.rhythm.elapsed[1] >= 5);
    assert.equal(t.v.mind.diary.length, 0);
    const resumed = reload(t);
    until(resumed, () => resumed.v.mind.diary.length > 0);
    const again = reload(resumed);
    for (let j = 0; j < 80; j++) again.tick(.1);
    assert.equal(again.v.mind.habits[1][0], auto ? 9 : 8);
    assert.equal(again.v.mind.habits[0][0], 0);
    assert.deepEqual(again.v.mind.diary.map(e => [e.who,e.activity]), [[1,0]]);
  });
}
test("offline completion keeps the source of each seated request", () => {
  const t = garden();
  assert(t.pair(["atelier0", "atelier1"]));
  until(t, () => t.rhythm.jointTime > 1);
  t.snapshot();
  simulate(t.v, 120);
  assert.equal(t.v.routine.counts[6], 1);
  assert.equal(t.v.mind.lastAway.events, 1);
  assert.equal(t.v.mind.diary[0].away, true);
  assert.deepEqual(t.v.mind.habits.map(row => row[6]), [0,0]);
});
test("personal low-fun choices change at 42 without changing joint choice", () => {
  const t = garden(), v = t.v;
  function scores(i, fun) {
    v.people[i].fun = fun;
    return Object.fromEntries(soloChoices(v, i, t.options, 15).map(c => [c.key, c.score]));
  }
  const calm = scores(0,42), mochi = scores(0,41);
  const normal = scores(1,42), pochi = scores(1,41);
  assert(mochi.sofa0 > calm.sofa0 && mochi.matcha0 > calm.matcha0);
  assert.equal(mochi.pc0,calm.pc0);
  assert.equal(mochi.film0,calm.film0);
  assert(pochi.pc1 > normal.pc1 && pochi.film1 > normal.film1);
  assert.equal(pochi.matcha1,normal.matcha1);
  assert.equal(pochi.atelier1,normal.atelier1);
  assert.equal(sharedChoice(v,15),6, "joint activity still uses shared interests");
  for (let i = 0; i < 2; i++) {
    v.people[i].energy = 10;
    assert.equal(soloChoices(v,i,t.options,15)[0].key, "bed"+i);
    v.people[i].energy = 95;
    v.routine.hunger[i] = 90;
    assert.equal(soloChoices(v,i,t.options,15)[0].key, "meal"+i);
  }
});

test("a late companion at the other desk avoids double credit after a seat swap", () => {
  const t = garden();
  assert(t.use(0, "atelier1", true));
  until(t, () => t.walkers[0].blend === 1 && t.rhythm.elapsed[0] >= 4);
  assert(t.use(1, "atelier0", true));
  until(t, () => t.v.routine.counts[6] === 1);
  assert.deepEqual(t.v.mind.diary.map(e => [e.who, e.activity]), [[2,6]]);
  assert.deepEqual(t.v.mind.habits.map(row => row[6]), [1,1]);
});

test("walking away before the individual or joint time threshold creates no entry", () => {
  for (const pair of [true,false]) {
    const t=garden();
    if(pair) assert(t.pair(["atelier0","atelier1"]));
    else assert(t.use(0,"atelier0",true));
    until(t,()=>pair?t.rhythm.jointTime>=4:t.rhythm.elapsed[0]>=5);
    t.stop(0);
    if (pair) t.stop(1);
    for(let i=0;i<100;i++) t.tick(.1);
    assert.equal(t.v.mind.diary.length,0);
    assert.equal(t.v.routine.counts[6],0);
    assert.deepEqual(t.v.mind.habits.map(h=>h[6]),[0,0]);
  }
});
