const assert = require("node:assert/strict");
const lib = {};
const bundle = require("esbuild").buildSync({
  stdin: {
    contents:
      'export {gridIndices} from "./src/detail";export {Budget} from "./src/display";export {FollowThrough} from "./src/secondary"',
    resolveDir: __dirname,
  },
  platform: "node",
  format: "cjs",
  bundle: true,
  write: false,
});
new Function("module", bundle.outputFiles[0].text)(lib);
const { Budget, FollowThrough } = lib.exports;
function frames(q, count, ms) {
  for (let i = 0; i < count; i++) q.add(ms);
}
for (const mobile of [true, false]) {
  const q = new Budget(mobile, "bogus");
  assert.equal(q.profile, "auto");
  const initial = q.tier;
  frames(q, 22, 100);
  assert.equal(q.scale, 1);
  frames(q, 22, 100);
  assert.equal(q.scale, 0.8);
  assert.equal(q.slow, 100);
  frames(q, 44, 100);
  assert.equal(q.tier, initial - 1);
  frames(q, 220 * 3, 10);
  assert.equal(q.tier, initial - 1);
  frames(q, 220 * 25, 10);
  assert.equal(q.scale, 1);
  assert.equal(q.tier, initial);
  for (const tier of ["eco", "balanced", "cinema"]) {
    q.choose(tier);
    const level = q.tier;
    frames(q, 300, 100);
    assert.equal(q.tier, level);
    assert.equal(q.scale, 1);
  }
  for (const dpr of [1, 1.25, 2, 3]) {
    for (const [w, h] of [
      [390, 844],
      [896, 414],
      [3840, 2160],
      [1920, 1080],
    ]) {
      q.choose("auto");
      let prior = q.ratio(w, h, dpr, "home");
      for (let j = 0; j < 8; j++) {
        frames(q, 44, 100);
        const next = q.ratio(w, h, dpr, "home");
        assert(next <= prior, "slower frames must not increase pixel count");
        prior = next;
      }
    }
  }
  const safe = new Budget(mobile, "cinema", true);
  safe.choose("cinema");
  assert.equal(safe.tier, 0);
  assert(safe.ratio(390, 844, 3, "home") ** 2 * 390 * 844 <= 350001);
  assert(safe.ratio(5000, 100, 2, "home", 2048) * 5000 <= 2048);
}
const sample = (fps) => {
  const m = new FollowThrough(0);
  m.update(1 / fps, 0, 0);
  for (let j = 1; j <= fps; j++) m.update(1 / fps, j / fps, 1);
  return m.lean;
};
assert(Math.abs(sample(30) - sample(60)) < 0.0001);
const m = new FollowThrough(1);
m.update(1 / 30, Math.PI - 0.001, 0);
m.update(1 / 30, -Math.PI + 0.001, 0);
assert(Math.abs(m.lean) < 0.002);
m.update(1 / 30, 0, 1);
for (let i = 0; i < 90; i++) m.update(1 / 30, 0, 0);
assert(Math.abs(m.lean) < 0.00001);
console.log(
  "Frame timing, adaptation, pixel limits, fixed tiers and plush damping OK",
);

for (const [w, h] of [
  [108, 96],
  [72, 64],
  [44, 40],
  [28, 26],
  [128, 58],
  [84, 38],
]) {
  for (const step of [1, 2, 4]) {
    for (const face of [false, true]) {
      const ix = lib.exports.gridIndices(w, h, step, face);
      assert.equal(ix.length, Math.ceil(w / step) * Math.ceil(h / step) * 6);
      assert(ix.every((i) => i >= 0 && i < w * (h + 1)));
      assert(ix.includes(h * w));
      assert.deepEqual(
        ix.slice(0, 3),
        face ? [0, w * step, w * step + step] : [0, step, w * step],
      );
    }
  }
}
console.log("Closed surface indices, seam and pole coverage OK");
