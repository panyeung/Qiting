const { test } = require("node:test");
const assert = require("node:assert/strict");
const pkg = { exports: {} };
new Function("module", "exports", require("esbuild").buildSync({
  stdin: {
    contents: ["life", "travel", "mind-panel", "mind", "companionship"]
      .map(name => 'export * from "./src/' + name + '";').join("\n"),
    resolveDir: __dirname,
  },
  bundle: true, platform: "node", format: "cjs", write: false,
}).outputFiles[0].text)(pkg, pkg.exports);
const { start, valid, Travel, favorite, careSummary, mindPanel, requestPicnic, simulate } = pkg.exports;

function garden(guest = 0) {
  const v = start();
  v.hour = 15;
  v.routine.soon = 0;
  v.routine.round = guest; // A friend may offer care even out of turn.
  v.people[guest].fun = 28;
  return new Travel(v);
}
function until(t, condition) {
  for (let i = 0; i < 1200 && !condition(); i++) t.tick(.1);
  assert(condition(), JSON.stringify(t.state()));
}
function reload(t) {
  t.snapshot();
  const v = JSON.parse(JSON.stringify(t.v));
  assert(valid(v));
  return new Travel(v);
}

for (const [guest, key, activity] of [[0, "matcha", 7], [1, "pc", 3]]) {
  test("care follows the guest’s taste, only after a real visit at " + key, () => {
    const t = garden(guest), lead = 1 - guest;
    t.tick(.1);
    const v = t.v, s = v.companion.session;
    assert.equal(s.lead, lead);
    assert.equal(s.care, activity);
    assert.deepEqual(s.seats, [key + "0", key + "1"]);
    assert.equal(t.walkers[lead].accompanying, true);
    assert.equal(t.walkers[guest].accompanying, false);
    assert.equal(v.companion.care, undefined);
    assert.deepEqual(v.companion.initiated, [0, 0]);
    const copy = structuredClone(v);
    for (const [lang, label] of [["zh","想陪"], ["en","would like to"], ["ja","誘いました"]]) {
      const summary = careSummary(v, lang);
      assert(summary.includes(label), summary);
      assert(mindPanel(v, t, lang).includes(summary));
    }
    assert.deepEqual(v, copy, "reading the panel cannot advance an invitation");
    until(t, () => s.elapsed >= 4);
    assert.equal(v.companion.care, undefined);
    const next = reload(t);
    const before = next.v.people[guest].fun;
    until(next, () => !!next.v.companion.care);
    const done = next.v;
    assert(done.people[guest].fun >= before + 6);
    assert.deepEqual(done.companion.care, { lead, activity, count: 1, away: false });
    assert.equal(done.companion.initiated[lead], 1);
    assert.equal(done.companion.accepted[guest], 1);
    assert.equal(done.companion.shared[activity], 1);
    assert.equal(done.mind.habits[guest][activity], 1);
    assert.equal(done.mind.habits[lead][activity], 0);
    assert.equal(done.mind.diary.filter(e => e.who === 2).length, 1);
    assert.deepEqual(done.people.map(p => p.bond), [14, 14]);
    const again = reload(next);
    for (let i = 0; i < 70; i++) again.tick(.1);
    assert.deepEqual(again.v.companion.care, done.companion.care);
    assert(again.v.people[guest].fun < done.people[guest].fun + 4);
    assert.equal(again.v.mind.diary.length, 1);
    again.stop(lead);
    assert.match(careSummary(again.v, "en"), /Last time/);
    assert.match(careSummary(again.v, "ja"), /前回/);
    assert.match(careSummary(again.v, "zh"), /上次/);
  });
}

test("a familiar companion notices a smaller dip and suggests a learned favorite", () => {
  for (const [bond, expected] of [[12, false], [80, true]]) {
    const t = garden();
    t.v.people.forEach(p => { p.bond = bond; });
    t.v.people[0].fun = 48;
    t.v.mind.habits[0][0] = 4;
    assert.equal(favorite(t.v, 0), 0);
    t.tick(.1);
    const s = t.v.companion.session;
    assert.equal(s?.care !== undefined, expected);
    if (expected) {
      assert.deepEqual(s.seats, ["sofa0","sofa1"]);
      assert.equal(s.care, 0);
      assert.match(careSummary(t.v), /读书/);
      until(t, () => t.v.companion.care);
      assert.equal(t.v.companion.care.activity, 0);
      assert(valid(t.v));
    }
  }
});

test("an interrupted or postponed visit grants no care", () => {
  const t = garden();
  t.tick(.1);
  until(t, () => t.v.companion.session.elapsed >= 2);
  const paused = t.v.companion.session.elapsed;
  t.rhythm.filming = true;
  for (let i = 0; i < 70; i++) t.tick(.1);
  assert.equal(t.v.companion.session.elapsed, paused);
  t.rhythm.filming = false;
  t.v.speed = 0;
  t.tick(.1);
  assert.equal(t.v.companion.session.elapsed, paused);
  t.v.speed = 1;
  assert(t.use(1, "bed1"));
  for (let i = 0; i < 80; i++) t.tick(.1);
  assert.equal(t.v.companion.care, undefined);
  assert.equal(t.v.companion.session, undefined);
  assert.equal(careSummary(t.v), "");
  assert.deepEqual(t.v.people.map(p => p.bond), [12,12]);

  const tired = garden();
  tired.v.people[0].energy = 39;
  tired.tick(.1);
  assert.equal(tired.v.companion.deferred, 0);
  assert.equal(tired.v.companion.care, undefined);
  assert.equal(tired.v.companion.session, undefined);
});

test("urgent needs, shared low spirits, manual plans and photography take priority", () => {
  for (const setup of [
    t => { t.v.routine.hunger[1] = 85; },
    t => { t.v.people[1].fun = 30; },
    t => { t.v.routine.mode = 2; },
    t => { t.v.speed = 0; },
    t => { t.rhythm.filming = true; },
    t => { requestPicnic(t); },
    t => { assert(t.use(0, "film0")); },
  ]) {
    const t = garden();
    setup(t);
    t.tick(.1);
    assert.equal(t.v.companion?.session?.care, undefined);
    assert.equal(careSummary(t.v), "");
  }
});

test("an offline visit has a bounded record, and malformed care is rejected", () => {
  const t = garden();
  t.tick(.1);
  const pending = t.v.companion, s = pending.session;
  for (const care of [1, 5, -1, 0, 7.2, "7", {}, null]) {
    assert(!valid({...t.v, companion:{...pending, session:{...s, care}}}));
  }
  until(t, () => s.elapsed >= 3);
  t.snapshot();
  simulate(t.v, 120);
  const { care } = t.v.companion;
  assert.deepEqual(care, { lead: 1, activity: 7, count: 1, away: true });
  assert.match(careSummary(t.v), /离线/);
  assert(valid(t.v));
  for (const change of [
    { lead: 2 }, { activity: 5 }, { count: -1 }, { count: 1000001 },
    { count: 1.5 }, { away: 1 }, { note: "<img>" },
  ]) assert(!valid({...t.v, companion:{...t.v.companion, care:{...care,...change}}}));
});

test("restorative baths help a tired friend without teaching either resident a hobby", () => {
  for (const [weather, base, kind] of [[0,"spa",4],[1,"hinoki",8],[2,"hinoki",8]]) {
    const t = garden();
    const v = t.v;
    v.weather = weather;
    v.people.forEach(p => { p.fun = 80; p.bond = 24; });
    v.people[0].energy = 48;
    t.tick(.1);
    const s = v.companion.session;
    assert.deepEqual(s.seats, [base+"0",base+"1"]);
    assert.equal(s.lead, 1);
    assert.equal(s.care, kind);
    assert.equal(s.rest, true);
    assert.match(careSummary(v), /歇/);
    assert(!valid({...v, companion:{...v.companion, session:{...s, rest:"fake"}}}));
    until(t, () => s.elapsed >= 3);
    const again = reload(t);
    const before = again.v.people[0].energy;
    until(again, () => !!again.v.companion.care);
    assert(again.v.people[0].energy > before + 6);
    assert.deepEqual(again.v.mind.habits.map(row=>row[kind]), [0,0]);
    assert.equal(again.v.companion.shared[kind], 1);
    assert(valid(again.v));
  }
});

test("an ordinary new garden can develop care with no user intervention", () => {
  const v = start();
  v.hour = 15;
  v.season = 1;
  const t = new Travel(v);
  for (let i=0; i<9000 && !v.companion?.care; i++) t.tick(.2);
  assert(v.companion?.care);
  assert(v.people.every(p => p.bond >= 18));
  assert.equal(v.companion.care.count, 1);
  assert(valid(v));
});
