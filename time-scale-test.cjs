const assert = require("node:assert/strict");
const pkg = { exports: {} };
new Function("module", "exports", require("esbuild").buildSync({
  stdin: { contents: ["life","travel"].map(s => 'export * from "./src/'+s+'";').join("\n"),resolveDir:__dirname },
  bundle:true, write:false, platform:"node", format:"cjs"
}).outputFiles[0].text)(pkg,pkg.exports);
const { start, valid, migrate, Travel, simulate, setRate, rate } = pkg.exports;

for (const speed of [0,1,3,6]) {
  const old = migrate({ ...start(), speed });
  assert(valid(old));
  const t = new Travel(old);
  t.tick(.5);
  assert.equal(old.mind.elapsed, speed/2);
}
assert(!valid({ ...start(), fastRate: -1 }), "Reject an invalid accelerated rate");
assert(!valid({ ...start(), fastRate: 100000 }));
assert(!valid({ ...start(), fastRate: 30, speed: 0 }));
for (const speed of [0,1,3,5,6,10,30,60]) {
  const v = start();
  v.hour = 15;
  setRate(v,speed);
  const loaded = migrate(JSON.parse(JSON.stringify(v)));
  assert(valid(loaded));
  assert.equal(rate(loaded),speed);
  assert([0,1,3,6].includes(loaded.speed), "Old clients can still open the save");
  const t = new Travel(loaded);
  t.tick(.5);
  assert(Math.abs(loaded.mind.elapsed - speed/2) < .0001);
  setRate(loaded,0);
  const before = structuredClone(loaded);
  t.tick(.5);
  simulate(loaded,180);
  assert.deepEqual(loaded,before);
  setRate(loaded,1);
  assert.equal(rate(loaded),1);
}
const fast = start();
fast.hour = 15;
setRate(fast,60);
simulate(fast,60);
assert.equal(fast.mind.elapsed,3600);
assert.equal(fast.mind.lastAway.seconds,3600);
assert(valid(fast));
console.log("Time scale OK: legacy saves, speed range, pause, offline duration.");

for (const oldSpeed of [0,3,6]) {
  const restored = migrate({...fast, speed:oldSpeed});
  assert(valid(restored), "A speed changed by v4.3 must stay readable");
  assert.equal(rate(restored), oldSpeed);
  assert.equal(restored.fastRate, undefined);
}
assert(!valid(migrate({...fast, speed:3, fastRate:200})));
