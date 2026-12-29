const assert = require("node:assert"),
  m = { exports: {} };
const js = require("esbuild").buildSync({
  entryPoints: ["src/life.ts"],
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
}).outputFiles[0].text;
new Function("module", "exports", js)(m, m.exports);
const { start, simulate, valid } = m.exports;
let v = start();
assert(valid(v));
v.speed = 0;
let frozen = JSON.stringify(v);
simulate(v, 86400);
assert.equal(frozen, JSON.stringify(v));
v.speed = 6;
simulate(v, 3600 * 100);
assert(valid(v));
assert.equal(v.logs.length, 40);
assert(!valid({ ...v, items: [{ x: Infinity }] }));
console.log("simulation OK");
const old = start();
old.version = 2;
old.people[0].bond = 71;
assert.equal(m.exports.migrate(old).people[0].bond, 71);
assert(valid(m.exports.migrate(old)));
