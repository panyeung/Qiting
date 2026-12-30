const assert = require("node:assert/strict"),
  build = require("esbuild");
const code = build.buildSync({
  entryPoints: ["src/settlement.ts"],
  platform: "node",
  bundle: true,
  write: false,
  format: "cjs",
}).outputFiles[0].text;
const m = { exports: {} };
new Function("module", "exports", "require", code)(m, m.exports, require);
const { validVillage, landModel, canBuild, removePart } = m.exports;
const item = (k, x, z, q = 0, parts = []) => ({
  k,
  x,
  z,
  q,
  size: 1,
  tone: 0,
  born: 0,
  level: landModel(parts).surface(x, z),
});
const valid = (...parts) => validVillage({ version: 1, parts });
const home = item(0, 42, 3),
  stairs = item(1, 50, 4);
assert(valid(home));
assert(!valid({ ...home, level: 100 }));
assert(!valid({ ...home, born: Date.now() + 600000 }));
assert(!valid(home, item(0, 47, 3)));
assert(!valid(item(0, 66, -18)));
assert(!valid(item(0, 3, -7)));
assert(!valid({ ...home, q: 2.03 }));
assert(!valid({ ...home, size: 4 }));
assert(!valid({ ...home, k: 34 }));
const ground = landModel([home]);
assert(ground.blocked(45.72, 3));
assert(!ground.blocked(42, 6.1));
assert(ground.deck(42, 3));
const turned = landModel([{ ...home, q: 1 }]);
assert(turned.blocked(42, 6.72));
assert(!turned.blocked(45.1, 3));
const tower = landModel([stairs]);
assert(tower.height(50, 2) > tower.height(50, 8) + 2.45);
const raise = item(7, 108, 12),
  h = item(0, 108, 12, 0, [raise]);
assert(valid(raise, h));
assert.deepEqual(removePart([raise, h], 108, 12), [raise]);
assert.equal(removePart([raise, h], 118, 12), null);
const bridge = landModel([item(2, 100, 32, 1)]);
assert(bridge.deck(106, 32));
assert(bridge.blocked(106, 33.56));
assert(!bridge.blocked(106, 32));
console.log(
  "Village OK: height validation, reserved land, overlap, walkable door, rotated bridge, steps, safe removal.",
);
