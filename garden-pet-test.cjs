const assert = require("node:assert/strict");
const out = require("esbuild").buildSync({
  stdin: {
    contents: `export * from "./src/life"; export {Plan} from "./src/nav";
      import { TextureLoader } from "three";
      TextureLoader.prototype.loadAsync = () => new Promise(() => {});
      export const {lawnObstacles} = require("./src/estate");
      export {exportGarden} from "./src/garden-export";
      export {createGardenPets} from "./src/garden-pets";`,
    resolveDir: __dirname,
  },
  bundle: true,
  platform: "node",
  write: false,
  mainFields: ["module", "main"],
});
const mod = { exports: {} };
// Run the actual seeded estate generator without fetching texture images.
global.window = { QitingBoot: { safe: true } };
new Function("module", "require", out.outputFiles[0].text)(mod, require);
const {
  start,
  valid,
  migrate,
  exportGarden,
  Plan,
  createGardenPets,
  lawnObstacles,
} = mod.exports;
const v = start();
assert.equal(v.pets.length, 2);
assert.deepEqual(
  v.people.map((p) => p.name),
  ["Mochi", "Pochi"],
);
const old = structuredClone(v);
delete old.pets;
assert(valid(old));
assert.deepEqual(migrate(old).pets, v.pets);
assert(!("pets" in old));
assert.deepEqual(migrate(migrate(old)).pets, v.pets);
assert.deepEqual(migrate({ ...v, pets: [] }).pets, []);
const cat = v.pets[0];
for (const pets of [
  null,
  {},
  [null],
  [cat, cat],
  [{ ...cat, version: 2 }],
  [{ ...cat, name: " " }],
  [{ ...cat, id: "" }],
  [{ ...cat, species: "bird" }],
  [{ ...cat, path: [] }],
  new Array(1),
  Array.from({ length: 5 }, (_, i) => ({ ...cat, id: "cat" + i })),
]) {
  assert(!valid(migrate({ ...v, pets })), JSON.stringify(pets));
}
assert.deepEqual(JSON.parse(exportGarden(v)).pets, v.pets);
assert.equal(
  lawnObstacles.filter((b) => b.z === 20.7 && b.radius === 0.06).length,
  16,
);
assert(
  lawnObstacles.some((b) => Math.hypot(b.x - 8.0054, b.z - 18.8643) < 0.001),
);
const yard = createGardenPets(lawnObstacles);
const plan = new Plan(v.items, false);
yard.load(v.pets);
yard.recheck(plan, v.items, []);
const ids = () => yard.group.children.filter((o) => o.visible);
assert.equal(ids().length, 2);
const [a, b] = ids();
const initial = a.position.clone();
const seen = new Set();
for (let i = 0; i < 1600; i++) {
  yard.tick(0.05, 1, [], null, false);
  seen.add(yard.status()[0]);
  assert(a.position.distanceTo(b.position) >= 1.44);
  for (const o of ids()) {
    // Reproduced on the original route at 48.0 s and 57.6 s.
    const { x, z } = o.position;
    assert(Math.hypot(x - 8.0054, z - 18.8643) > 0.8, "garden rock");
    assert(Math.hypot(x - 9.14, z - 20.7) > 0.8, "cedar post");
    assert(
      lawnObstacles.every(
        (b) => Math.hypot(x - b.x, z - b.z) >= b.radius + 0.78,
      ),
    );
    assert(plan.clear({ x: o.position.x, z: o.position.z, l: 0 }));
    assert(Math.abs(o.position.y - 0.01) < 0.001);
  }
}
assert(seen.has("sleep") && seen.has("walk") && seen.has("down"));
assert(a.position.distanceTo(initial) > 0.05);
const freeze = a.position.clone();
for (let i = 0; i < 120; i++) yard.tick(0.1, 0, [], null, false);
assert.deepEqual(freeze, a.position);
yard.stroke(0);
assert.equal(yard.status()[0], "pet");
yard.tick(0.1, 60, [], null, false);
assert.equal(yard.status()[0], "pet");
const item = { k: 10, x: a.position.x, z: a.position.z, l: 0, size: 1, a: 0.4 };
yard.recheck(new Plan([item], false), [item], []);
assert.equal(ids().length, 2);
assert(a.position.distanceTo(freeze) > 1.4);
const person = a.position.clone();
yard.tick(0.1, 1, [person], null, false);
assert(a.position.distanceTo(person) > 1);
yard.recheck({ clear: () => false, blocks: [] }, [], []);
assert.equal(ids().length, 0);
yard.recheck(plan, [], []);
assert.equal(ids().length, 2);
yard.load([]);
assert.equal(yard.group.children.length, 0);
yard.load(v.pets);
yard.load(v.pets);
yard.recheck(plan, v.items, []);
assert.equal(ids().length, 2);
console.log(
  "Pet data, autonomous poses, pause, fast time, avoidance, fallback and slot reset OK",
);
