const { test } = require("node:test");
const assert = require("node:assert/strict");
const m = { exports: {} };
const pkg = require("esbuild").buildSync({
  stdin: {
    contents: [
      'export * from "./src/household";',
      'export { giftStory } from "./src/household-panel";',
      'export { start, simulate, valid, migrate } from "./src/life";',
    ].join("\n"),
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: "node", format: "cjs",
});
new Function("module", "exports", pkg.outputFiles[0].text)(m, m.exports);
const {
  household, validHousehold, advanceHousehold, displayItems, setHouseholdFilming,
  share, donate, changePlan, unwrap, setSite, collect, exhibit, tidyHousehold,
  picnic, lockTrace, giftStory, start, simulate, valid, migrate,
} = m.exports;
const garden = () => ({
  speed: 1, weather: 0, season: 1, routine: { mode: 0 }, islandGarden: 3,
  people: [{ energy: 75 }, { energy: 75 }], items: [{ k: 4, x: 2 }],
});
const reload = v => JSON.parse(JSON.stringify(v));
test("private flowers and furniture stay intact even when the vase site is open", () => {
  const v = garden(), h = household(v);
  assert.deepEqual(displayItems(v), { frame: false, vase: false, fridge: false, seasonal: false });
  setSite(h, "vase", "allow");
  advanceHousehold(v, 90, false);
  assert(displayItems(v).vase);
  assert.equal(v.islandGarden, 3);
  assert.equal(h.player.flower, 1);
  assert.deepEqual(v.items, [{ k: 4, x: 2 }]);
  assert.equal(garden().household, undefined);
  assert(validHousehold(h));
});
test("shared wood is limited to the grant and consumed only on crafting", () => {
  const v = garden(), h = household(v);
  assert(share(h, "wood", 2));
  assert(!share(h, "wood", 6));
  assert(!share(h, "wood", -1));
  advanceHousehold(v, 29, false);
  assert.equal(h.player.wood, 5);
  advanceHousehold(v, 1, true);
  assert.equal(h.player.wood, 3);
  assert.equal(h.shared.wood, 0);
  assert.equal(h.plan, "wrapped");
  assert.equal(h.gift.usedShared, 2);
  assert.equal(h.gift.away, true);
  assert.equal(h.gift.openedAt, null);
  const saved = reload(v);
  advanceHousehold(saved, 86400, true);
  assert.deepEqual(saved.household.gift, h.gift);
  assert(unwrap(saved));
  assert(!unwrap(saved));
  const after = reload(saved);
  assert(!unwrap(after));
  assert.equal(after.household.player.wood, 3);
  assert.equal(after.household.plan, "given");
  assert(validHousehold(after.household));
});
test("withdrawal, pause, cancellation and restart preserve real materials", () => {
  const v = garden(), h = household(v);
  share(h, "wood", 2);
  advanceHousehold(v, 25, false);
  share(h, "wood", 0);
  advanceHousehold(v, 5, true);
  assert.equal(h.stock.wood, 1);
  assert.equal(h.player.wood, 5);
  assert(changePlan(h, "paused"));
  advanceHousehold(v, 180, true);
  assert.equal(h.stock.wood, 1);
  assert(changePlan(h, "cancelled"));
  advanceHousehold(v, 60, false);
  assert.equal(h.plan, "cancelled");
  assert(changePlan(h, "gathering"));
  assert(donate(h, "wood"));
  advanceHousehold(v, 30, false);
  assert.equal(h.gift.usedGift, 1);
  assert.equal(h.player.wood, 4);
  assert.equal(h.stock.wood, 0);
  assert(!changePlan(h, "cancelled"));
  assert.equal(h.player.wood, 4);
});
test("pauses, fatigue and winter stop work; rain helps flowers grow", () => {
  const v = garden(), h = household(v);
  const frozen = reload(h);
  v.speed = 0;
  advanceHousehold(v, 90, false);
  v.speed = 1;
  v.routine.mode = 2;
  advanceHousehold(v, 90, true);
  assert.deepEqual(h, frozen);
  v.routine.mode = 0;
  v.people[1].energy = 5;
  v.season = 4;
  advanceHousehold(v, 90, true);
  assert.equal(h.stock.wood + h.stock.flower, 0);
  v.season = 2;
  v.weather = 1;
  advanceHousehold(v, 60, false);
  assert.equal(h.stock.flower, 1);
});
test("a gift of fruit moves to Pochi once; a picnic waits for both participants", () => {
  const v = garden(), h = household(v);
  assert(donate(h, "fruit"));
  assert(!donate(h, "fruit"));
  advanceHousehold(v, 30, false);
  assert.deepEqual([h.player.fruit, h.stock.fruit, h.snack], [0, 0, 1]);
  advanceHousehold(v, 30, false);
  assert.equal(h.snack, 0);
  assert(donate(h, "tea"));
  assert(share(h, "fruit", 0));
  advanceHousehold(v, 90, false);
  v.people[1].energy = 0;
  const before = reload(h);
  assert(!picnic(v));
  assert.deepEqual(h, before);
  v.people[1].energy = 70;
  assert(picnic(v));
  assert.equal(h.picnics, 1);
  assert(!picnic(v));
});
test("permissions can be withdrawn mid-cycle and filming suppresses rotation", () => {
  const v = garden(), h = household(v);
  setSite(h, "vase", "allow");
  share(h, "flower", 1);
  advanceHousehold(v, 29, false);
  setSite(h, "vase", "allow");
  advanceHousehold(v, 1, false);
  assert.equal(h.player.flower, 1);
  assert(!displayItems(v).vase);
  setSite(h, "vase", "allow");
  setHouseholdFilming(v, true);
  advanceHousehold(v, 30, false);
  assert.equal(h.player.flower, 1);
  setHouseholdFilming(v, false);
  advanceHousehold(v, 30, false);
  assert(displayItems(v).vase);
});
test("locked sites and traces survive rotation and cleanup; saved work can be restored", () => {
  const v = garden(), h = household(v);
  for (const spot of ["frame","fridge","seasonal"]) setSite(h, spot, "allow");
  advanceHousehold(v, 90, false);
  const frame = h.decor.frame.item, note = h.decor.fridge.item;
  assert(frame && note);
  assert(collect(h, "fridge"));
  assert(!collect(h, "fridge"));
  assert(setSite(h, "frame", "lock"));
  assert(setSite(h, "seasonal", "lock"));
  assert(lockTrace(h, "book"));
  const after = reload(v);
  after.season = 3;
  advanceHousehold(after, 90, true);
  const a = after.household;
  assert.equal(a.decor.frame.item, frame);
  assert.notEqual(a.decor.fridge.item, note);
  assert.equal(a.decor.seasonal.item, 1);
  assert(exhibit(a, "fridge", note));
  assert.equal(a.decor.fridge.item, note);
  tidyHousehold(after);
  assert.equal(a.traces.book, 2);
  assert.equal(a.traces.cup + a.traces.toy, 0);
  assert.equal(a.decor.frame.item, frame);
  assert.deepEqual(a.decor.fridge.saved, [note]);
  assert(validHousehold(a));
});
test("invalid inventories, slots and gift claims are rejected on import", () => {
  const h = household(garden());
  assert(validHousehold(h));
  for (const value of [null, {}, 0, "item", undefined]) assert(!validHousehold(value));
  for (const change of [
    x => x.player.wood = -1, x => x.shared.wood = 6, x => x.stock.wood = 0.5,
    x => x.decor.frame.item = "<script>", x => x.decor.fridge.saved = [1, 1],
    x => x.decor.vase = null, x => x.remainder = Infinity, x => x.plan = "given",
    x => x.gift = {}, x => x.traces.book = 3,
  ]) {
    const broken = reload(h);
    change(broken);
    assert(!validHousehold(broken));
  }
});
test("localized clues hide the recipient until a real delivery and credit only real help", () => {
  const summary = lang => giftStory(v, lang);
  const v = garden(), h = household(v);
  for (const lang of ["zh", "en", "ja"])
    assert.doesNotMatch(summary(lang), /相框|Mochi|frame|写真立て/i);
  advanceHousehold(v, 60, true);
  for (const lang of ["zh", "en", "ja"])
    assert.doesNotMatch(summary(lang), /相框|Mochi|frame|写真立て/i);
  assert(unwrap(v));
  assert.match(summary("zh"), /Mochi.*相框/);
  assert.match(summary("en"), /frame/);
  assert.match(summary("ja"), /写真立て/);
  assert.doesNotMatch(summary("zh"), /你送|你分享/);
  const b = garden(), direct = household(b);
  donate(direct, "wood");
  share(direct,"wood",1);
  advanceHousehold(b, 30, false);
  assert(unwrap(b));
  assert.match(giftStory(b, "zh"), /你送.*1.*你分享.*1/);
});
test("old optional v3 fields survive real offline simulation and subsequent reload", () => {
  const v = start();
  delete v.household;
  assert(valid(v));
  simulate(v, 65);
  assert(valid(v));
  assert.equal(v.household.plan, "wrapped");
  assert.equal(v.household.gift.away, true);
  assert(unwrap(v));
  const restored = migrate(reload(v));
  simulate(restored, 65);
  assert(valid(restored));
  assert.deepEqual(restored.household.gift, v.household.gift);
  assert(!unwrap(restored));
  restored.household.stock.flower = -1;
  assert(!valid(restored));
});

test("season changes put away ordinary ornaments; saved ones may be redisplayed and pinned", () => {
  const v = garden(), h = household(v);
  setSite(h, "seasonal", "allow");
  advanceHousehold(v, 30, false);
  collect(h, "seasonal");
  v.season = 2;
  advanceHousehold(v, 1, true);
  assert.equal(h.decor.seasonal.item, 0);
  advanceHousehold(v, 29, true);
  assert.equal(h.decor.seasonal.item, 2);
  assert(exhibit(h, "seasonal", 1));
  advanceHousehold(v, 0.1, false);
  assert.equal(h.decor.seasonal.item, 1);
  assert(setSite(h, "seasonal", "lock"));
  advanceHousehold(v, 3600, true);
  assert.equal(h.decor.seasonal.item, 1);
});

test("a lens session cannot bring a new parcel or decorations into the shot, even after backgrounding", () => {
  const v = start(), h = household(v);
  setSite(h,"frame","allow");
  const before = reload(h);
  setHouseholdFilming(v,true);
  advanceHousehold(v,120,false);
  assert.deepEqual(h,before);
  simulate(v,120);
  assert.deepEqual(v.household,before);
  setHouseholdFilming(v,false);
  advanceHousehold(v,120,false);
  assert(v.household.decor.frame.item > 0);
});

test("a hand-picked island flower comes home privately and can only be picked once", ()=>{
 const v=garden(), h=household(v);
 assert(m.exports.pickIslandFlower(v));
 assert.equal(h.player.flower,2);
 assert.equal(h.shared.flower,0);
 assert(!m.exports.pickIslandFlower(v));
 v.islandGarden=3; h.player.flower=99;
 assert(!m.exports.pickIslandFlower(v));
 assert.equal(v.islandGarden,3);
});

test("leaving Pochi to work ends the request without cancelling or spending the player's supplies", ()=>{
 const v=garden(), h=household(v);
 assert(m.exports.declineHelp(h));
 assert(!m.exports.declineHelp(h));
 assert(!giftStory(v,"zh").includes("你可以帮忙"));
 const next=reload(v);
 advanceHousehold(next,65,true);
 assert.equal(next.household.plan,"wrapped");
 assert.equal(next.household.player.wood,5);
 assert(validHousehold(next.household));
});
