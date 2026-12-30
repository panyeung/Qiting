const assert = require("node:assert/strict");
const lib = {};
new Function(
  "module",
  require("esbuild").buildSync({
    entryPoints: ["src/sequence.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(lib);
const { parseBoard, encodeBoard, original, at, duration, start, normalize } =
  lib.exports;
const base = original();
assert.deepEqual(parseBoard(encodeBoard(base)), base);
for (const v of [
  null,
  [],
  {},
  Array(6).fill(base[0]),
  [null],
  [{ ...base[0], act: 8 }],
  [{ ...base[0], season: -1 }],
  [{ ...base[1], camera: 1.5 }],
  [{ ...base[2], seconds: "4" }],
])
  assert.equal(normalize(v), null);
for (const v of ["not-json", "{}", "[]", '{"__proto__":{}}', "0".repeat(8193)])
  assert.equal(parseBoard(v), null);
for (let i = 0; i < base.length; i++) {
  assert.equal(at(base, start(base, i)).i, i);
  if (i) assert.equal(at(base, start(base, i) - 1 / 24).i, i - 1);
}
assert.equal(at(base, Infinity).i, 0);
assert.equal(at(base, 100).i, 3);
assert.equal(duration(base), 17);
assert.equal(duration(Array(5).fill({ ...base[0], seconds: 6 })), 30);
assert.deepEqual(normalize([{ ...base[0], personal: "unused" }]), [base[0]]);
console.log(
  "Season timeline, time boundaries, validation and scene-only export OK",
);
const premiere = require("./examples/Qiting-Palm-Light.json");
const featured = parseBoard(JSON.stringify(premiere));
assert.deepEqual(featured, premiere.shots);
assert.equal(duration(featured), 10);
assert.equal(at(featured, 143 / 24).shot.act, 6);
assert.equal(at(featured, 144 / 24).shot.act, 7);
assert.equal(normalize([{ ...base[0], camera: 6 }]), null);
assert.equal(lib.exports.shots.length, 6);
assert.equal(lib.exports.scenes.length, 8);
const direction = {};
new Function(
  "module",
  require("esbuild").buildSync({
    entryPoints: ["src/acting.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(direction);
const { performanceCue, flight } = direction.exports;
for (const seconds of [4, 5, 6]) {
  for (let act = 0; act < 8; act++) {
    for (let n = 0; n < 24 * seconds; n++) {
      const u = n / (24 * seconds);
      for (const i of [0, 1]) {
        const cue = performanceCue(act, u, i);
        assert(Object.values(cue).every(Number.isFinite));
        for (const key of ["reach", "lift", "bow", "eyes", "joy"])
          assert(cue[key] >= 0 && cue[key] <= 1);
        if (act !== 6) assert.equal(cue.reach, 0);
        if (act !== 7) assert.equal(cue.bow, 0);
        if (act === 2) assert.equal(cue.pitch, 0);
      }
    }
  }
}
const a = { x: -0.3, y: 1, z: 0.4 },
  b = { x: 0.3, y: 1, z: 0.4 };
assert.equal(flight(0.26, a, b).x, a.x);
assert.equal(flight(0.68, a, b).x, b.x);
assert.equal(flight(0, a, b).glow, 0);
assert.equal(flight(1, a, b).glow, 0);
assert(flight(0.5, a, b).y > 1.5);
assert(performanceCue(7, 0.325, 0).bow > performanceCue(7, 0.325, 1).bow);
assert(performanceCue(7, 0.58, 1).bow > performanceCue(7, 0.58, 0).bow);
console.log(
  "Eight performances, six camera choices, timed palm exchange and delayed bows OK",
);
