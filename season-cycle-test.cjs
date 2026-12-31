const assert = require("node:assert/strict");
const bundle = { exports: {} };
new Function("module", "exports", require("esbuild").buildSync({
  stdin: {
    contents: 'export * from "./src/life"; export * from "./src/season-cycle"; ' +
      'export { pondLanterns } from "./src/pond-lanterns"; export { Scene } from "three";',
    resolveDir: __dirname,
  },
  bundle: true, write: false, platform: "node", format: "cjs",
}).outputFiles[0].text)(bundle, bundle.exports);
const { start, valid, migrate, setRate, simulate, setFixedWeather, setSeasonCycle,
  advanceSeasonCycle, seasonOutlook, currentSeason, lanternFestival } = bundle.exports;

const old = start();
old.weather = 2;
assert(valid(old) && valid(migrate(structuredClone(old))));
assert.equal(seasonOutlook(old, "en").enabled, false);
assert.equal(seasonOutlook(old, "en").festival, "");
const fixed = structuredClone(old);
advanceSeasonCycle(old, 200);
assert.deepEqual(old, fixed);
for (const weatherClock of [-1, 720, Infinity, NaN, "4", null, false, {}]) {
  assert(!valid({ ...old, weatherClock }), "Invalid clock " + weatherClock);
}

const names = new Set();
for (const season of [1, 2, 3, 4]) {
  const v = { ...start(), season };
  setSeasonCycle(v, true);
  assert.equal(v.weatherClock, 0);
  assert.equal(v.weather, 0);
  assert(lanternFestival(v));
  for (const lang of ["zh", "en", "ja"]) {
    const summary = seasonOutlook(v, lang);
    assert(summary.enabled && summary.season && summary.weather && summary.forecast);
    assert(summary.festival);
    names.add(summary.festival);
  }
  advanceSeasonCycle(v, 179.875);
  const replay = migrate(JSON.parse(JSON.stringify(v)));
  assert(valid(replay) && lanternFestival(replay));
  advanceSeasonCycle(replay, .125);
  assert(!lanternFestival(replay));
  assert.equal(seasonOutlook(replay, "zh").festival, "");
  const weather = [replay.weather];
  for (const seconds of [180, 180, 180]) {
    advanceSeasonCycle(replay, seconds);
    weather.push(replay.weather);
  }
  assert.equal(replay.weatherClock, 0);
  assert(lanternFestival(replay));
  assert(weather.includes(0));
  assert(weather.includes(season === 4 ? 2 : 1));
  assert(!weather.includes(season === 4 ? 1 : 2));
  assert(valid(replay));
  const single = structuredClone(v);
  advanceSeasonCycle(v, 1500);
  for (let i = 0; i < 60; i++) advanceSeasonCycle(single, 25);
  assert.deepEqual(single, v);
  setFixedWeather(v, 1);
  assert.equal(v.weatherClock, undefined);
  advanceSeasonCycle(v, 1100);
  assert.equal(v.weather, 1);
}
assert.equal(names.size, 12);

const v = start();
for (const [month, season] of [[0,4],[1,4],[2,1],[4,1],[5,2],[7,2],[8,3],[10,3],[11,4]])
  assert.equal(currentSeason(v, new Date(2026, month, 15)), season);
v.season = 4;
setSeasonCycle(v, true);
advanceSeasonCycle(v, 200);
assert.equal(v.weather, 2);
const paused = () => {
  const before = structuredClone(v);
  advanceSeasonCycle(v, 600);
  assert.deepEqual(v, before);
};
setRate(v, 0);
paused();
setRate(v, 60);
v.routine.mode = 2;
paused();
v.routine.mode = 0;
const snap = structuredClone(v);
for (const invalid of [0, -1, NaN, Infinity]) advanceSeasonCycle(v, invalid);
advanceSeasonCycle(v, 550, true);
assert.deepEqual(v, snap);
setRate(v, 1);
simulate(v, 600);
assert.equal(v.weatherClock, 200);
assert.equal(v.weather, 2);
setSeasonCycle(v, false);
assert.equal(v.weather, 2);
assert.equal(v.weatherClock, undefined);
assert(valid(v));

const { Scene, pondLanterns, syncSeason } = bundle.exports;
const scene = new Scene();
const update = pondLanterns(scene);
update(v, 1);
assert.equal(scene.children.length, 0);
setSeasonCycle(v,true);
update(v, 0);
const [lamps, pools] = scene.children;
assert.equal(scene.children.length, 2);
assert(lamps.isInstancedMesh && pools.isInstancedMesh);
assert.equal(lamps.count, 16);
const firstTint = Array.from(lamps.instanceColor.array);
v.season = 1;
update(v, 0);
assert.notDeepEqual(Array.from(lamps.instanceColor.array),firstTint);
assert.equal(lamps.instanceMatrix.array.length, lamps.count * 16);
for (let tick = 0; tick < 120; tick++) {
  update(v, .12);
  const a = lamps.instanceMatrix.array;
  assert(a.every(Number.isFinite));
  for (let j = 0; j < a.length; j+=16) {
    const x = a[j+12] + 6, z = a[j+14] - 7;
    assert(Math.abs(x) > 1.8, "Lantern encroached on the bridge");
    assert((x/8.2)**2 + (z/5.3)**2 < .55, "Lantern reached the lily pads");
    assert(Math.abs(a[j+13] - .185) < .03, "Lamp base left the water");
  }
}
advanceSeasonCycle(v, 180);
assert.equal(v.weather, 1);
assert.match(seasonOutlook(v, "en").forecast,/Clear in 180 simulated seconds/);
update(v, 0);
assert(!lamps.visible && !pools.visible);
v.season = 4;
syncSeason(v);
assert.equal(v.weather, 2);
advanceSeasonCycle(v, 540);
update(v, 0);
assert(lamps.visible && pools.visible);
assert.equal(scene.children.length,2);
setFixedWeather(v,0);
update(v,0);
assert(!lamps.visible && !pools.visible);

console.log("Season cycle OK: manual defaults, forecast, lanterns, rollover, pause, slot validation and offline freeze.");
