const assert = require("node:assert/strict");
const out = require("esbuild").buildSync({
  stdin: {
    contents: `export * from "./src/life"; export { Plan, point, stairs } from "./src/nav";
      export { Travel } from "./src/travel";
      export { PetLife } from "./src/pet-life";
      export { petGrid, surface } from "./src/pet-routes";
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
    // The entrance and bridge approach sit above the adjoining grass.
    const ground =
      Math.abs(x + 1) < 5.55 && Math.abs(z - 15) < 0.81
        ? 0.168
        : Math.abs(x - 4) < 1.5
          ? 0.12
          : 0.01;
    assert(Math.abs(o.position.y - ground) < 0.001, JSON.stringify(o.position));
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
const sealed = plan.restricted([{ x: 12, z: 18, l: 0, w: 24, d: 16, a: 0 }]);
yard.recheck(sealed, [], []);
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

// Route against the real seeded estate. Only move the fixture residents,
// never grant a pet a resident slot, destination, dock or reservation.
const { point, Travel, stairs } = mod.exports;
const day = { hour: 13, weather: 0, opening: 1 };
const walker = (x, z, l = 0) => ({
  ...point(x, z, l),
  y: plan.height(point(x, z, l)),
});
const people = [walker(12, 7.8), walker(22, -3.2)];
const pair = createGardenPets(lawnObstacles);
const reset = (layout = plan, items = v.items) => {
  pair.load(v.pets);
  pair.recheck(layout, items, people);
};
reset();
const pos = (i = 0) => pair.group.children[i].position;
const run = (seconds, env = day, check = () => {}) => {
  for (let i = 0; i < Math.round(seconds * 10); i++) {
    const before = pos().clone();
    pair.tick(0.1, 1, people, null, false, env);
    assert(
      pos().distanceTo(before) < 0.36,
      "no jumps " + JSON.stringify([before, pos(), people]),
    );
    check();
  }
};
const near = (i, d) =>
  Math.hypot(pos(i).x - d.x, pos(i).z - d.z) < 2.6 &&
  Math.abs(pos(i).y - d.y) < 0.55;
pair.order(0, "mochi");
pair.order(1, "pochi");
run(65);

assert(near(0, people[0]), "tea room");
assert(near(1, people[1]), "studio");
console.log("Tea and studio", pos().toArray(), pos(1).toArray());
pair.order(1, "rest");
people[0] = walker(-20, 2.6);
run(90);
assert(near(0, people[0]), "bath wing via west walk");
assert.equal(pair.status()[1], "sleep");
people[0] = walker(4, -7);
run(55);
assert(near(0, people[0]), "main house");
people[0] = walker(4, -11, 1);
people[1] = walker(6, -8.6);
run(12, day, () =>
  assert(!stairs(pos().x, pos().z), "resident has stair priority"),
);
people[1] = walker(22, -3.2);
let climbed = false;
run(45, day, () => {
  climbed ||= stairs(pos().x, pos().z);
});
assert(climbed && near(0, people[0]), "resume across both levels");
const frozen = pos().clone();
people[0] = walker(4, 6);
pair.tick(0.65, 0, people, null, false, day);
assert.deepEqual(pos(), frozen);
run(55);
assert(near(0, people[0]), "return to entrance");
console.log("Bath, house, stair yield, restart and return OK");
reset();
pair.order(0, "mochi");
people[0] = walker(3, -7);
pair.recheck(new Plan(v.items, true), v.items, people);
run(23, day, () =>
  assert(!(Math.abs(pos().z + 5) < 0.5 && Math.abs(pos().x - 4) < 1.4)),
);
pair.recheck(plan, v.items, people);
run(40);
assert(near(0, people[0]), "retry when door unlocked");
reset();
pair.order(0, "mochi");
run(32, { ...day, opening: 0 }, () =>
  assert(pos().z > -4.8, "wait for the sliding door"),
);
assert(pair.info(0).waiting);
run(18);
assert(near(0, people[0]), "resume after the door opens");
reset();
run(45, { ...day, weather: 1 });
for (let i = 0; i < 2; i++) assert(pair.info(i).sheltered, "dry spot in rain");
run(20, { ...day, hour: 23 });
assert(pair.status().every((s) => s === "sleep"));
pair.order(0, "pochi");
run(3, { ...day, hour: 23, weather: 2 });
assert.equal(pair.info(0).order, "pochi");
assert.notEqual(pair.status()[0], "sleep");
pair.load(v.pets);
assert.equal(pair.info(0).order, "free");
const home = start();
const travel = new Travel(home);
assert(travel.pair(["atelier0", "atelier1"]));
const reserved = travel.walkers.map((w) => [
  w.goal,
  w.target?.key,
  w.route.length,
]);
pair.recheck(
  travel.plan,
  home.items,
  travel.walkers.map((w) => w.actual),
);
pair.order(0, "mochi");
for (let i = 0; i < 15; i++)
  pair.tick(
    0.2,
    1,
    travel.walkers.map((w) => w.actual),
    null,
    false,
    day,
  );
assert.deepEqual(
  travel.walkers.map((w) => [w.goal, w.target?.key, w.route.length]),
  reserved,
);
console.log("Door, rain, night, orders, reset and reservations OK");
const solo = createGardenPets(lawnObstacles);
solo.load([v.pets[0]]);
solo.recheck(plan, v.items, []);
const motivations = new Set();
let low = 100,
  ate = false,
  previous = 100;
for (let i = 0; i < 600; i++) {
  solo.tick(0.5, 1, [], null, true, day);
  const { purpose, food } = solo.info(0);
  low = Math.min(low, food);
  ate ||= food > previous && purpose === "meal";
  previous = food;
  motivations.add(purpose);
}
assert(motivations.has("explore"));
assert(low < 23 && ate, "hunger triggers a trip and a meal");
console.log("Free exploration and local needs OK");

// A resident can turn onto a flight after the pet has entered it. The pet
// must retreat before a collision, without pausing or redirecting the walker.
const { PetLife, petGrid, surface } = mod.exports;
const paths = petGrid(plan, v.items, lawnObstacles);
const flight = new PetLife(0, true);
flight.reset(point(6, -8));
flight.command("mochi");
const upcoming = [walker(4, -11, 1), walker(6, -10.4)];
const descending = Array.from({ length: 12 }, (_, i) =>
  point(6, -10.2 + i * 0.2),
);
for (let i = 0; i < 20; i++) {
  flight.step(paths, 0.1, upcoming, [], {
    ...day,
    approaches: [[], descending],
  });
  assert(flight.pos.z >= -8.001);
}
assert(flight.pos.z > -7.2 && flight.order === "mochi");
assert.equal(surface(paths, point(6, -6.22), true).toFixed(2), "1.09");
assert.equal(surface(paths, point(6, -6.53), true).toFixed(2), "1.27");
assert.equal(surface(paths, point(6, -12.2), true).toFixed(2), "4.51");
assert.equal(surface(paths, point(12, 7)), 0.328);
assert.equal(surface(paths, point(9, 4.8)), 0.132);
assert.notEqual(plan.blocked, paths.blocked);
const free = new PetLife(0, true);
free.reset(point(7.3, 14.99));
for (let i = 0; i < 600; i++)
  free.step(paths, 0.1, [], [], { ...day, weather: 2 });
assert(free.info().sheltered && free.action === "down");
const approach = new PetLife(0, true);
approach.reset(point(9.4, 4.8));
approach.command("rest");
const coming = [point(7.4, 4.8)];
const traffic = Array.from({ length: 12 }, (_, i) => point(7.6 + 0.2 * i, 4.8));
approach.step(paths, 0.1, coming, [], { ...day, approaches: [traffic] });
assert.equal(approach.order, "rest");
console.log(
  "Oncoming stairs, deck and tread contacts, snow and command retention OK",
);

// Move the two real walkers all the way from the entrance to their distinct
// workstations. The pets should arrive nearby, without stealing either dock.
home.routine.mode = 2;
pair.order(1, "pochi");
for (let k = 0; k < 800; k++) {
  travel.tick(0.1, 1);
  const visitors = travel.walkers.map((w) => w.actual);
  pair.tick(0.1, 1, visitors, null, true, {
    ...day,
    approaches: travel.walkers.map((w) => w.route.slice(0, 12)),
  });
}
for (let i = 0; i < 2; i++) {
  const walker = travel.walkers[i];
  assert.equal(walker.active?.key, "atelier" + i);
  assert(
    Math.hypot(pos(i).x - walker.actual.x, pos(i).z - walker.actual.z) < 3.4,
    "stays near a seated resident",
  );
}
console.log(
  "Following both seated residents without displacing reservations OK",
);

// A second pet must be able to leave the flight even when the first
// follower's resident is stationary beside the upper landing.
people[0] = walker(4, -11, 1);
people[1] = walker(11, -9.2, 1);
reset();
pair.order(0, "mochi");
pair.order(1, "pochi");
run(80);
for (let i = 0; i < 2; i++) {
  assert(
    near(i, people[i]) && !pair.info(i).waiting,
    "both followers clear the upper landing",
  );
  assert.equal(pair.info(i).level, 1);
}
pair.showFloor(1);
assert.equal(pair.targets(-1).length, 2);
assert.equal(pair.targets(1)[0].visible, false);
assert.equal(pair.stroke(1), false);
assert.equal(
  pair.pick(
    {
      intersectObjects(roots) {
        assert.equal(roots.length, 0);
        return [];
      },
    },
    {},
  ),
  -1,
);
assert(!pair.status().includes("waiting"));
pair.showFloor(2);
assert(pair.targets(-1).every((o) => o.visible));
pair.showFloor(1);
people[0] = walker(4, 6);
run(65, day, () => pair.showFloor(1));
assert(near(0, people[0]) && pair.targets(0)[0].visible);
assert(!pair.targets(1)[0].visible);

function passStairs(starts, opposite) {
  const crossing = [new PetLife(0, true), new PetLife(1, false)];
  crossing[0].reset(starts[0]);
  crossing[1].reset(starts[1]);
  crossing[0].command("mochi");
  crossing[1].command("pochi");
  for (let n = 0; n < 800; n++) {
    for (let i = 0; i < 2; i++)
      crossing[i].step(paths, 0.1, opposite, [crossing[1 - i].pos], day);
    assert(
      crossing.filter(({ pos: p }) => !p.l && stairs(p.x, p.z)).length <= 1,
    );
  }
  for (const [i, pet] of crossing.entries()) {
    assert.equal(pet.pos.l, opposite[i].l);
    assert(
      !pet.waiting &&
        Math.hypot(pet.pos.x - opposite[i].x, pet.pos.z - opposite[i].z) < 2.6,
    );
  }
}
const lower = point(4, -7),
  upper = point(4, -11, 1);
passStairs([lower, upper], [walker(3.8, -11, 1), walker(3.8, -7)]);
// Include simultaneous starts at the two ends, entry mid-flight, both
// turns on the upper landing and both possible simulation orders.
for (const a of [
  lower,
  point(5.6, -5.6),
  point(6, -6),
  point(6, -7.4),
  point(6, -9.6),
])
  for (const b of [
    upper,
    point(5.6, -13, 1),
    point(6, -12.6, 1),
    point(7.6, -12.6, 1),
  ])
    for (const dst of [upper, point(11, -9.2, 1)]) {
      passStairs([a, b], [dst, lower]);
      passStairs([b, a], [lower, dst]);
    }
console.log("81 opposing stair encounters cleared both exits");
people[0] = walker(22, -3.2);
reset();
pair.order(0, "mochi");
pair.order(1, "mochi");
run(70);
assert(near(0, people[0]) && near(1, people[0]));
assert(pos(0).distanceTo(pos(1)) > 1.48);
console.log(
  "Two-way and shared stair access, hidden floors and shared follow OK",
);
const nap = new PetLife(0, true);
nap.reset(point(5.6, -12.4, 1));
nap.command("rest");
for (let i = 0; i < 150; i++) nap.step(paths, 0.1, [], [], day);
assert.equal(nap.action, "sleep");
assert(Math.hypot(nap.pos.x - 6, nap.pos.z + 12.4) > 1.85);
console.log("Clearing the upper landing before a nap OK");
