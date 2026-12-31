const assert = require("node:assert/strict");
const out = require("esbuild").buildSync({
  stdin: {
    contents: `export * from "./src/life"; export {Plan} from "./src/nav";
      export {exportGarden} from "./src/garden-export";
      export {createGardenPets} from "./src/garden-pets";`,
    resolveDir: __dirname,
  },
  bundle: true,
  platform: "node",
  write: false,
  external: ["three"],
});
const mod = { exports: {} };
new Function("module", "require", out.outputFiles[0].text)(mod, require);
const { start, valid, migrate, exportGarden, Plan, createGardenPets } =
  mod.exports;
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
const yard = createGardenPets([]);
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
