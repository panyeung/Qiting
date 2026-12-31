const { test } = require("node:test");
const assert = require("node:assert/strict");
const m = { exports: {} };
const build = require("esbuild").buildSync({
  stdin: {
    contents: [
      'export { start, valid, migrate, simulate } from "./src/life";',
      'export { remember, rememberWalk } from "./src/mind";',
      'export { openCalendar } from "./src/chronicle";',
      'export * from "./src/household";',
      'export * from "./src/home-project";',
      'export { createKeepsakes } from "./src/keepsakes";',
    ].join("\n"),
    resolveDir: __dirname,
  },
  bundle: true, write: false, platform: "node", format: "cjs",
});
new Function("module", "exports", build.outputFiles[0].text)(m, m.exports);
const {
  start, valid, migrate, simulate, remember, rememberWalk, openCalendar,
  household, advanceHousehold, setSite, collect, exhibit, setHouseholdFilming,
  homeProjectIdea, homeProjectSummary, requestHomeProject, pauseHomeProject,
  endHomeProject, createKeepsakes,
} = m.exports;
const reload = (v) => migrate(JSON.parse(JSON.stringify(v)));
function garden() {
  const v = start(), h = household(v);
  remember(v, 2, 6, false);
  setSite(h, "frame", "allow");
  setSite(h, "fridge", "allow");
  h.decor.frame.item = 1;
  h.decor.fridge.item = 3;
  assert(requestHomeProject(v, "art"));
  return v;
}
const pair = h => [h.decor.frame.item, h.decor.fridge.item];

test("only a real experience suggests an arrangement, without opening a slot or exposing private dates", () => {
  const v = start(), before = structuredClone(v);
  assert.equal(homeProjectIdea(v), undefined);
  for (const lang of ["zh", "en", "ja"]) assert(homeProjectSummary(v, lang).length);
  assert.deepEqual(v, before, "the overview is read-only");
  openCalendar(v, new Date(2026, 0, 15), true);
  v.chronicle.events.push({
    kind: "custom", name: "PRIVATE_SENTINEL", md: 115, firstYear: 2026, last: 0, due: 2026, celebrations: [],
  });
  remember(v, 1, 6, false);
  remember(v, 2, 5, false);
  assert.equal(homeProjectIdea(v), undefined);
  remember(v, 2, 2, true);
  assert.equal(homeProjectIdea(v), "film");
  rememberWalk(v, "海岸");
  assert.equal(homeProjectIdea(v), "walk");
  remember(v, 2, 7, false);
  assert.equal(homeProjectIdea(v), "tea");
  for (let i = 0; i < 25; ++i) remember(v, 0, 3, false);
  assert.equal(homeProjectIdea(v), "tea", "the archive outlives the short diary");
  assert.match(homeProjectSummary(v, "zh"), /品茶/);
  assert.match(homeProjectSummary(v, "en"), /tea/i);
  assert.match(homeProjectSummary(v, "ja"), /お茶/);
  assert(!requestHomeProject(v, "tea"));
  const h = household(v);
  setSite(h, "frame", "allow");
  assert(!requestHomeProject(v, "tea"));
  setSite(h, "fridge", "allow");
  advanceHousehold(v, 60, false);
  assert(!h.project, "ordinary rotation is not consent to a project");
  setSite(h, "fridge", "lock");
  assert(!requestHomeProject(v, "tea"));
  setSite(h, "fridge", "lock");
  assert(!requestHomeProject(v, "walk"), "do not accept an outdated idea");
  assert(requestHomeProject(v, "tea"));
  assert(!requestHomeProject(v, "tea"));
  remember(v, 2, 6, false);
  assert.equal(homeProjectIdea(v), "tea", "a new diary entry must not change the agreed design");
  assert(!JSON.stringify(h.project).includes("PRIVATE_SENTINEL"));
  assert(!homeProjectSummary(v).includes("PRIVATE_SENTINEL"));
});

test("each memory produces its own pair and no permission changes outside the two slots", () => {
  for (const [idea, activity, expected] of [
    ["art", 6, [2, 2]], ["walk", null, [1, 2]], ["tea", 7, [1, 1]], ["film", 2, [3, 3]],
  ]) {
    const v = start(), h = household(v);
    if (activity === null) rememberWalk(v, "海岸");
    else remember(v, 2, activity, false);
    setSite(h, "frame", "allow");
    setSite(h, "fridge", "allow");
    assert(requestHomeProject(v, idea));
    setSite(h, "seasonal", "allow");
    advanceHousehold(v, 60, false);
    assert.deepEqual(pair(h), expected);
    assert(h.decor.seasonal.item, "unrelated displays continue to rotate");
    assert(!h.decor.vase.allowed);
    assert(!h.decor.vase.item);
    assert.equal(h.project.stage, 2);
    assert(valid(v));
    assert(endHomeProject(h, "undo"));
    assert.deepEqual(pair(h), [0, 0]);
  }
});

test("two contributors wait their turns, can pause through reload and finish once", () => {
  let v = garden(), h = v.household;
  const before = structuredClone({ player: h.player, items: v.items, counts: v.routine.counts });
  v.people[1].energy = 10;
  advanceHousehold(v, 30, false);
  assert.equal(h.project.stage, 0);
  assert.deepEqual(pair(h), [1, 3]);
  v.people[1].energy = 80;
  advanceHousehold(v, 30, false);
  assert.equal(h.project.stage, 1);
  assert.deepEqual(pair(h), [2, 3]);
  assert(pauseHomeProject(h, true));
  v = reload(v);
  h = v.household;
  assert(valid(v));
  advanceHousehold(v, 120, true);
  assert.deepEqual(pair(h), [2, 3]);
  assert(pauseHomeProject(h, false));
  v.people[0].energy = 0;
  advanceHousehold(v, 30, false);
  assert.equal(h.project.stage, 1);
  v.people[0].energy = 80;
  advanceHousehold(v, 30, true);
  assert.equal(h.project.stage, 2);
  assert.deepEqual(pair(h), [2, 2]);
  assert(!pauseHomeProject(h, true));
  advanceHousehold(v, 86400, true);
  assert.deepEqual(pair(h), [2, 2], "the approved pair stays together until released");
  assert.deepEqual({ player: h.player, items: v.items, counts: v.routine.counts }, before);
  assert(valid(v));
  const restored = reload(v).household;
  assert(endHomeProject(restored, "undo"));
  assert.deepEqual(pair(restored), [1, 3]);
  assert(!endHomeProject(restored, "undo"));
  assert(endHomeProject(h, "release"));
  assert.deepEqual(pair(h), [2, 2]);
  advanceHousehold(v, 90, false);
  assert.notDeepEqual(pair(h), [2, 2]);
});

test("manual mode, stopped clock and filming prevent work; cancellation restores only a completed step", () => {
  const v = garden(), h = v.household;
  v.speed = 0;
  advanceHousehold(v, 60, false);
  v.speed = 1;
  v.routine.mode = 2;
  advanceHousehold(v, 60, true);
  v.routine.mode = 0;
  setHouseholdFilming(v, true);
  advanceHousehold(v, 60, false);
  simulate(v, 90);
  assert.equal(h.project.stage, 0);
  assert(!endHomeProject(h, "release"));
  setHouseholdFilming(v, false);
  advanceHousehold(v, 30, false);
  assert(collect(h, "frame"));
  assert(endHomeProject(h, "undo"));
  assert.deepEqual(pair(h), [1, 3]);
  assert.deepEqual(h.decor.frame.saved, [2]);
  assert(!h.project);
  assert(valid(v));
});

test("pinning, withdrawing permission or redisplaying a favorite stops work and preserves the player edit", () => {
  for (const action of ["lock", "hide", "exhibit"]) {
    const v = garden(), h = v.household;
    advanceHousehold(v, 60, true);
    if (action === "lock") {
      assert(setSite(h, "frame", "lock"));
      assert.deepEqual(pair(h), [2, 3]);
      assert(h.decor.frame.locked);
    } else if (action === "hide") {
      assert(setSite(h, "fridge", "allow"));
      assert.deepEqual(pair(h), [1, 3]);
      assert(!h.decor.fridge.allowed);
    } else {
      h.decor.frame.saved = [3];
      assert(exhibit(h, "frame", 3));
      assert.deepEqual(pair(h), [3, 3]);
    }
    assert(!h.project);
    assert(!endHomeProject(h, "undo"));
    assert(valid(v));
  }
  const v = garden(), h = v.household;
  advanceHousehold(v, 60, false);
  h.decor.frame.item = 3;
  assert(endHomeProject(h, "undo"));
  assert.deepEqual(pair(h), [3, 3], "never overwrite a newer item");
});

test("a finished note includes a matching miniature, hidden on undo and across gardens", () => {
  const v = garden(), mesh = createKeepsakes();
  const print = mesh.root.getObjectByName("project-print");
  const frame = mesh.root.getObjectByName("frame");
  const visible = group => group.children.filter(obj => obj.visible);
  assert(print);
  advanceHousehold(v, 30, false);
  mesh.update(v);
  assert(!print.visible);
  advanceHousehold(v, 30, false);
  const before = structuredClone(v);
  mesh.update(v);
  assert.deepEqual(v, before);
  assert(print.visible);
  assert.equal(visible(print).length, 1);
  const paper = visible(print)[0];
  assert.equal(paper.geometry, visible(frame)[0].geometry);
  print.updateMatrixWorld();
  paper.geometry.computeBoundingBox();
  const { min, max } = paper.geometry.boundingBox.clone().applyMatrix4(paper.matrixWorld);
  assert(min.x > 14.46 && max.x < 15.05, "print fits to the left of the handle");
  assert(min.y > 0.915 && max.y < 3.365 && min.z > -12.555, "print sits on the fridge door");
  mesh.update(start());
  assert(!print.visible);
  endHomeProject(v.household, "undo");
  mesh.update(v);
  assert(!print.visible);
});

test("v3 compatibility, real offline progress, malformed metadata and contradictory displays", () => {
  const original = start();
  household(original);
  assert(valid(reload(original)));
  const v = garden();
  simulate(v, 120);
  assert(valid(v));
  assert.equal(v.household.project.stage, 2);
  for (const mutate of [
    h => h.project = null, h => h.project = [], h => h.project.private = "ignored",
    h => h.project.idea = "__proto__", h => h.project.stage = 8,
    h => h.project.stage = 1.2, h => h.project.paused = true,
    h => h.project.frame = -1, h => h.project.fridge = 4,
    h => h.decor.frame.allowed = false, h => h.decor.fridge.locked = true,
    h => h.decor.frame.item = 1,
  ]) {
    const corrupt = structuredClone(v);
    mutate(corrupt.household);
    assert(!valid(corrupt), String(mutate));
  }
});
