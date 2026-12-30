const assert = require("node:assert/strict");
const code = require("esbuild").buildSync({
  entryPoints: ["src/island-map.ts"],
  bundle: true,
  platform: "node",
  write: false,
});
const m = {};
new Function("module", "require", code.outputFiles[0].text)(m, require);
const { length, stops, trail, elevation, sea, shore } = m.exports;
assert(length > 1200 && length < 1600);
assert(trail(length).distanceTo(trail(0)) < 1e-4);
for (const stop of stops) {
  const p = trail(stop.s);
  assert(Math.hypot(p.x - stop.x, p.z - stop.z) < 0.3);
  console.log(stop.name, stop.s.toFixed(1), p.y.toFixed(2));
}
let minShore = Infinity,
  maxGrade = 0;
for (let s = 0; s < length; s += 0.25) {
  const p = trail(s);
  maxGrade = Math.max(maxGrade, 4 * Math.abs(trail(s + 0.25).y - p.y));
  for (const lateral of [-1.45, -0.7, 0, 0.7, 1.45]) {
    const q = trail(s, lateral);
    assert(Number.isFinite(q.y) && q.y > sea + 0.2, "submerged at " + s);
    assert(Math.abs(q.x) > 30 || Math.abs(q.z) > 25, "entered estate at " + s);
    minShore = Math.min(minShore, shore(q.x, q.z));
  }
}
assert(maxGrade < 0.7);
assert(elevation(0, -85) < 0 && elevation(0, -134) > 6);
assert(elevation(0, 0) < 0);
assert(elevation(-79, -83) > 2.8 && elevation(66, -18) > 1.9);
console.log({ length, minShore, maxGrade });
