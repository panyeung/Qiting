const { test } = require("node:test");
const assert = require("node:assert/strict");
const m = { exports: {} };
new Function("module", "exports", require("esbuild").buildSync({
  stdin: {
    contents: ["life", "travel", "mind", "studio-glance", "companionship", "household"]
      .map(name => 'export * from "./src/' + name + '";').join("\n"),
    resolveDir: __dirname,
  },
  bundle: true, platform: "node", format: "cjs", write: false,
}).outputFiles[0].text)(m, m.exports);
const { start, valid, Travel, favorite, simulate, kindOf, studioGlance, setRate, share, donate, advanceHousehold,
  invite, requestPicnic, cancelPicnic, household, validCompanion, companionActivity, companionGlance, companionStories, companionSummary } = m.exports;

function garden() {
  const v = start();
  v.hour = 15;
  v.routine.soon = 0;
  return new Travel(v);
}
function run(t, seconds) {
  for (let i = 0; i < Math.round(10 * seconds); i++) t.tick(0.1);
}
function until(t, done) {
  for (let i = 0; i < 1000 && !done(); i++) t.tick(0.1);
  assert(done(), JSON.stringify(t.state()));
}
function reload(t) {
  t.snapshot();
  const v = JSON.parse(JSON.stringify(t.v));
  assert(valid(v));
  return new Travel(v);
}

test("joining Mochi's tea invitation grows companionship, not Pochi's tea preference", () => {
  const t = garden();
  until(t, () => t.v.routine.counts[7] === 1);
  assert.deepEqual(t.v.mind.habits.map(h => h[7]), [1, 0]);
  assert.equal(favorite(t.v, 1), 3);
  assert.deepEqual(t.v.companion.initiated, [1, 0]);
  assert.deepEqual(t.v.companion.accepted, [0, 1]);
  assert.equal(t.v.companion.shared[7], 1);
  assert.deepEqual(companionStories(t.v, "zh"), []);
  const restored = reload(t);
  run(restored, 10);
  assert.deepEqual(restored.v.companion, t.v.companion);
  assert.equal(restored.v.mind.diary.length, 1);
});

test("fatigue defers the visit with no loss of affection or shared memory", () => {
  const t = garden();
  t.v.people[1].energy = 10;
  t.tick(0.1);
  assert.equal(t.v.routine.round, 0);
  assert(!t.walkers[0].target);
  assert.equal(t.walkers[1].target?.key, "bed1");
  assert.deepEqual(t.v.people.map(p => p.bond), [12,12]);
  assert.deepEqual(t.v.companion.accepted, [0, 0]);
  assert.match(companionSummary(t.v, "en"), /Pochi/);
  assert.equal(t.v.mind.diary.length, 0);
});

test("personality and experience can change a willing reply at moderate energy", () => {
  const shy = garden();
  shy.v.people[0].energy = 43;
  shy.v.routine.round = 1;
  shy.tick(0.1);
  assert(!shy.v.companion.session);
  const outgoing = garden();
  outgoing.v.people[1].energy = 43;
  outgoing.tick(0.1);
  assert(outgoing.v.companion.session);
  const close = garden();
  close.v.people[0].energy = 43;
  close.v.people[0].bond = 99;
  close.v.routine.round = 1;
  close.tick(0.1);
  assert(close.v.companion.session);
});

test("an aborted trip does not count as a successful invitation", () => {
  const t = garden();
  t.tick(0.1);
  t.stop(0);
  run(t, 36);
  assert.equal(t.v.routine.counts[7], 0);
  assert.equal(t.v.mind.habits[1][7], 0);
  assert.deepEqual(t.v.companion.accepted, [0,0]);
  assert(!t.v.companion.session);
  assert(!t.v.mind.diary.some(e => e.who === 2));
});

test("the studio can host separate voluntary activities without crediting a joint project", () => {
  const t = garden();
  t.v.people.forEach(p => p.fun = 30);
  t.tick(0.1);
  assert.equal(t.v.companion.session.kind, "desks");
  const activities = x => x.walkers.map((w,i) => kindOf(companionActivity(x.v,i,w.active || w.target)));
  assert.deepEqual(activities(t), [6,6], "no reinterpretation of seats while travelling");
  until(t, () => t.v.companion.session.elapsed >= 2);
  assert.deepEqual(activities(t), [6,3]);
  assert.equal(t.rhythm.joint, -1);
  assert.equal(studioGlance(t,0,false), 0);
  assert(companionGlance(t,0) > 0 && companionGlance(t,1) < 0);
  assert.equal(t.v.companion.quiet.length, 0);
  const resumed = reload(t);
  assert.equal(companionGlance(resumed, 0), companionGlance(t, 0));
  const before = resumed.v.routine.together;
  resumed.v.speed = 0;
  run(resumed, 5);
  assert.equal(resumed.v.routine.together, before);
  resumed.v.speed = 1;
  run(resumed, 6);
  assert(Math.abs(resumed.v.routine.together - before - 6) < 0.0001);
  assert.deepEqual(resumed.v.routine.counts, Array(9).fill(0));
  assert.deepEqual(resumed.v.mind.habits.map(row => [row[6], row[3]]), [[1,0],[0,1]]);
  assert.equal(resumed.v.companion.quiet.length, 1);
  assert.deepEqual(resumed.v.companion.shared, Array(9).fill(0));
  assert.match(companionStories(resumed.v,"zh")[0], /创作.*游戏/);
  const again = reload(resumed);
  run(again, 4);
  assert.equal(again.v.companion.quiet.length, 1);
  assert.equal(companionGlance(again,0), 0);
  again.stop(0);
  const ended = again.v.routine.together;
  run(again, 1);
  assert(!again.v.companion.session);
  assert.equal(again.v.routine.together, ended);
  assert.equal(activities(again)[1], 6);
});

test("no social invitation from manual, direct auto, or camera control", () => {
  for (const auto of [false, true]) {
    const t = garden();
    t.v.routine.soon = 240;
    assert(t.pair(["atelier0","atelier1"],auto));
    until(t, () => t.v.routine.counts[6] === 1);
    assert.deepEqual(t.v.mind.habits.map(h => h[6]), auto ? [1,1] : [0,0]);
    assert(!t.v.companion?.session);
    assert.equal(companionGlance(t,1),0);
  }
  const t = garden();
  t.rhythm.filming = true;
  run(t, 5);
  assert(!t.v.companion?.session);
  assert.equal(t.v.routine.round, 0);
});

test("offline companionship is bounded and accepts only validated stored state", () => {
  const t = garden();
  simulate(t.v, 86400);
  assert(t.v.companion);
  assert(valid(t.v));
  assert(validCompanion(t.v.companion));
  assert(t.v.companion.initiated.some(n => n > 0));
  assert(t.v.companion.quiet.length <= 8);
  assert(!validCompanion({ ...t.v.companion, shared: [1] }));
  assert(!validCompanion({ ...t.v.companion, initiated: [0, -1] }));
  assert(!validCompanion({ ...t.v.companion, quiet: Array(9).fill({ activities:[0,3], away:false }) }));
  assert(!validCompanion({ ...t.v.companion, session: {kind:"desks", seats:["<script>","atelier1"], lead:0,elapsed:0} }));
});

function inTheLivingRoom() {
  const v = start();
  v.hour = 15;
  v.routine.soon = 240;
  v.items.push(
    { k:1, x:0, z:-8, l:0, a:0, col:"#aaaaaa", size:1 },
    { k:3, x:2.3, z:-8, l:0, a:0, col:"#aaaaaa", size:1 },
  );
  const seats = new Travel(v).options.slice(-2);
  v.people.forEach((p,i) => {
    p.location = { ...seats[i].dock, seat:seats[i].key, manual:false };
  });
  return new Travel(v);
}
test("nearby activities stay independent until both choose quiet company", () => {
  const t = inTheLivingRoom();
  run(t, 7);
  assert.deepEqual(t.occupied, ["user5", "user6"]);
  assert.equal(t.v.routine.together, 0);
  assert(!t.v.companion?.session);
  const habits = structuredClone(t.v.mind.habits);
  assert.equal(habits[0][0], 1);
  assert.equal(habits[1][6], 1);
  t.v.routine.soon = 0;
  run(t, 6);
  assert.deepEqual(t.occupied, ["user5", "user6"]);
  assert.equal(t.v.companion.session.kind, "nearby");
  assert.deepEqual(t.v.companion.quiet, [{ activities: [0,6], away:false }]);
  assert.deepEqual(t.v.mind.habits, habits);
  assert.match(companionStories(t.v,"en")[0], /reading.*art/);
  assert.match(companionStories(t.v,"ja")[0], /読書.*創作/);
  assert(t.use(1, "bed1"));
  assert(!t.v.companion.session, "manual requests end a visit immediately");
  const together = t.v.routine.together;
  run(t, 10);
  assert.equal(t.v.routine.together, together);
  assert.equal(t.walkers[0].active.key, "user5");
});

test("an occupied desk is not reassigned while its resident is concentrating", () => {
  const t = inTheLivingRoom();
  t.v.people[1].fun = 25;
  t.v.routine.soon = 0;
  run(t, 6);
  assert(!t.v.companion.session);
  assert.equal(t.v.routine.together, 0);
  assert.deepEqual(t.occupied, ["user5","user6"]);
  assert.equal(t.v.companion.quiet.length, 0);
});

test("the same two desks can switch from quiet work to an actual shared project", () => {
  const t = garden();
  t.v.people.forEach(p => p.fun = 30);
  until(t, () => t.v.companion?.quiet.length);
  const quietTime = t.v.routine.together;
  assert(t.pair(["atelier0", "atelier1"], true));
  until(t, () => t.v.routine.counts[6] > 0);
  assert.equal(t.v.companion.quiet.length, 1);
  assert.equal(t.v.companion.shared[6], 0);
  assert.equal(t.v.mind.diary.filter(e=>e.who===2).length,1);
  assert(Math.abs(t.v.routine.together - quietTime - t.rhythm.jointTime) < 0.01);
});

test("early reload, deferred reply and a second completed invitation", () => {
  const t = garden();
  until(t, () => t.rhythm.jointTime > 3);
  const second = reload(t);
  run(second, 3);
  assert.equal(second.v.routine.counts[7], 1);
  assert.equal(second.v.companion.shared[7], 1);
  assert.equal(second.v.mind.habits[1][7], 0);
  // A new day with the same preferences and a fresh set of recent actions.
  const later = garden();
  later.v.companion = structuredClone(second.v.companion);
  delete later.v.companion.session;
  until(later, () => later.v.routine.counts[7] === 1);
  assert.equal(later.v.companion.shared[7], 2);
  assert.match(companionStories(later.v, "en")[0], /tea.*2/);
});

test("quiet visits keep their cumulative count and only eight recent stories", () => {
  const t = inTheLivingRoom();
  t.v.routine.soon = 0;
  run(t, 6);
  const c = t.v.companion;
  assert.equal(c.quietTotal, 1);
  assert(!t.pair(["user5", "unavailable"]));
  assert.equal(c.session.kind, "nearby", "a rejected reservation leaves the visit intact");
  delete c.session;
  c.quiet = Array.from({length:8}, () => ({ activities:[7,6], away:true }));
  c.quietTotal = 10;
  t.v.routine.soon = 0;
  run(t, 6);
  assert.equal(c.quietTotal, 11);
  assert.equal(c.quiet.length, 8);
  assert.deepEqual(c.quiet[0].activities, [0,6]);
  assert(!validCompanion({...c, quietTotal:1}));
  assert(valid(t.v));
});

test("an invitation due on arrival cannot displace two independent choices", () => {
  const t = garden();
  assert(t.pair(["atelier0", "atelier1"], true));
  run(t, 44);
  assert.equal(t.v.routine.counts[6], 1);
  assert.deepEqual(t.v.mind.habits.map(h => h[6]), [1,1]);
  assert(!t.v.companion?.session);
});

test("filming after a real invitation credits neither social nor personal experience", () => {
  for (const activity of [7,6]) {
    const t = garden();
    assert(invite(t,activity,()=>{}));
    t.rhythm.filming = true;
    run(t, 48);
    assert(t.walkers.every(w=>w.active && w.blend===1));
    assert.deepEqual(t.v.companion.initiated,[0,0]);
    assert.deepEqual(t.v.companion.accepted,[0,0]);
    assert.deepEqual(t.v.companion.shared,Array(9).fill(0));
    assert.equal(t.v.companion.quietTotal,0);
    assert.equal(t.v.routine.together,0);
    assert(t.v.mind.habits.flat().every(n=>n===0));
    assert(!t.v.mind.diary.some(e=>e.who<3));
    t.rhythm.filming = false;
    run(t, 4);
    assert.equal(t.v.companion.accepted[1], 0);
    run(t, 3);
    assert.equal(t.v.companion.accepted[1], 1);
  }
});

function basket() {
  const t = garden();
  t.v.routine.mode = 2;
  const h = household(t.v);
  h.stock.tea = 2;
  h.stock.fruit = 2;
  return t;
}
test("one picnic requires arrival and five seated seconds, including a mid-visit reload", () => {
  const t = basket();
  assert(requestPicnic(t));
  assert(!requestPicnic(t));
  run(t,1);
  assert.equal(t.v.companion.picnic.phase,"going");
  assert.equal(t.v.household.picnics,0);
  assert.equal(t.v.household.stock.tea,2);
  until(t, () => t.v.companion.picnic?.elapsed >= 3);
  assert(t.walkers.every((w,i)=>w.active?.key==="matcha"+i && w.blend===1));
  const resumed = reload(t);
  resumed.rhythm.filming = true;
  run(resumed,12);
  assert.equal(resumed.v.household.picnics,0);
  assert.equal(resumed.v.routine.counts[7],0);
  resumed.rhythm.filming = false;
  run(resumed,1);
  assert.equal(resumed.v.household.picnics,0);
  run(resumed,2);
  assert(!resumed.v.companion.picnic);
  const again = reload(resumed);
  run(again,10);
  assert.equal(again.v.household.picnics,1);
  assert.equal(again.v.household.stock.tea,1);
  assert.equal(again.v.household.stock.fruit,1);
  assert.equal(again.v.routine.counts[7],1);
  assert.equal(again.v.mind.diary.filter(e=>e.who===2 && e.activity===7).length,1);
  assert.deepEqual(again.v.mind.habits.map(h=>h[7]), [0,0]);
  assert.deepEqual(again.v.companion.accepted, [0,0]);
});

test("a winter picnic spends the last shared fruit only after the pair sit down at high speed", () => {
  for (const speed of [30, 60]) {
    const t = garden(), v = t.v, h = household(v);
    v.season = 4;
    v.weather = 0;
    setRate(v, speed);
    assert(share(h, "tea", 1));
    assert(share(h, "fruit", 1));
    assert(requestPicnic(t));
    run(t, 1);
    assert.deepEqual([h.player.tea, h.player.fruit, h.picnics], [1, 1, 0]);
    until(t, () => h.picnics === 1);
    assert.deepEqual(t.occupied, ["matcha0", "matcha1"]);
    assert.deepEqual([h.player.tea, h.player.fruit, h.shared.tea, h.shared.fruit], [0, 0, 0, 0]);
  }
});

test("a shared winter basket can still be withdrawn in transit", () => {
  const t = garden(), v = t.v, h = household(v);
  v.season = 4;
  setRate(v, 60);
  assert(share(h, "tea", 1));
  assert(share(h, "fruit", 1));
  assert(requestPicnic(t));
  run(t, 1);
  assert.equal(v.companion.picnic.phase, "going");
  assert(share(h, "fruit", 0));
  t.tick(0.1);
  assert.equal(v.companion.picnic.phase, "waiting");
  assert(cancelPicnic(t));
  assert.deepEqual([h.player.fruit, h.player.tea, h.shared.fruit, h.picnics], [1, 1, 0, 0]);
});

test("the last fruit already handed to Pochi lasts through a postponed picnic", () => {
  const t = garden(), v = t.v, h = household(v);
  v.season = 4;
  v.weather = 1;
  assert(donate(h, "fruit"));
  advanceHousehold(v, 30, false);
  assert.equal(h.snack, 1);
  assert(share(h, "tea", 1));
  assert(requestPicnic(t));
  advanceHousehold(v, 120, true);
  assert.deepEqual([h.snack, h.player.tea, h.picnics], [1, 1, 0]);
  v.weather = 0;
  until(t, () => h.picnics === 1);
  assert.deepEqual([h.snack, h.player.tea], [0, 0]);
});

test("a picnic waits for rest and sun and checks inventory again on arrival", () => {
  const t = basket();
  t.v.people[1].energy = 15;
  assert(requestPicnic(t));
  run(t,5);
  assert.equal(t.v.companion.picnic.phase,"waiting");
  t.v.people[1].energy = 85;
  t.v.weather = 1;
  run(t,5);
  assert.equal(t.v.companion.picnic.phase,"waiting");
  t.v.weather = 0;
  until(t, () => t.v.companion.picnic?.elapsed >= 4);
  t.v.household.stock.fruit = 0;
  run(t,3);
  assert.equal(t.v.companion.picnic.phase,"waiting");
  assert.equal(t.v.routine.counts[7], 0);
  assert.equal(t.v.household.stock.tea,2);
  assert.equal(t.v.household.picnics,0);
  t.v.household.stock.fruit = 1;
  until(t, () => t.v.household.picnics === 1);
  assert.equal(t.v.household.stock.tea,1);
  assert.equal(t.v.household.stock.fruit,0);
});

test("cancel a picnic during travel or on arrival without spending the basket", () => {
  for (const onArrival of [true,false]) {
    const t = basket();
    assert(requestPicnic(t));
    if (onArrival) until(t, () => t.v.companion.picnic?.elapsed >= 1);
    else run(t,1);
    assert(cancelPicnic(t));
    assert(!cancelPicnic(t));
    run(t,40);
    assert.equal(t.v.household.picnics,0);
    assert.equal(t.v.household.stock.fruit,2);
    assert.equal(t.v.routine.counts[7],0);
    assert(!t.v.companion.picnic);
  }
});

test("a picnic retries a lost route after reload and respects a new player command", () => {
  const t = basket();
  assert(requestPicnic(t));
  run(t,2);
  const restored = reload(t);
  until(restored, () => restored.v.companion.picnic?.phase === "seated");
  assert(restored.use(0,"bed0"));
  run(restored,45);
  assert.equal(restored.v.companion.picnic.phase,"waiting");
  assert.equal(restored.occupied[0],"bed0");
  assert.equal(restored.v.household.picnics,0);
  assert.equal(restored.v.routine.counts[7],0);
  assert(cancelPicnic(restored));
  assert.equal(restored.occupied[0],"bed0");
  assert(!validCompanion({...restored.v.companion,picnic:{phase:"seated",elapsed:500,retry:-2}}));
});

test("solo studio time during recording does not turn into a hobby on resume", () => {
  const t = garden();
  t.v.routine.mode = 2;
  t.rhythm.filming = true;
  assert(t.use(0, "atelier0", true));
  run(t, 50);
  assert.equal(t.occupied[0], "atelier0");
  assert.equal(t.v.mind.habits[0][6], 0);
  assert.equal(t.v.mind.diary.length, 0);
  t.rhythm.filming = false;
  run(t, 5);
  assert.equal(t.v.mind.habits[0][6], 0);
  run(t, 2);
  assert.equal(t.v.mind.habits[0][6], 1);
});

test("a booked picnic stays pending offline and needs real time together on return", () => {
  const t = basket();
  t.v.routine.mode = 0;
  assert(requestPicnic(t));
  until(t, () => t.v.companion.picnic?.elapsed >= 2);
  const initial = t.v.companion.picnic.elapsed;
  t.snapshot();
  simulate(t.v, 120);
  assert.equal(t.v.companion.picnic.elapsed, initial);
  assert.equal(t.v.household.picnics, 0);
  assert.equal(t.v.routine.counts[7], 0);
  const restored = new Travel(structuredClone(t.v));
  run(restored, 4);
  assert.equal(restored.v.household.picnics, 1);
  assert.equal(restored.v.routine.counts[7], 1);
  assert(!restored.v.companion.picnic);
});

test("Pochi can set out tea for Mochi without developing a personal taste for tea", () => {
  const t=garden(), v=t.v;
  v.routine.round=1;
  v.routine.soon=180;
  assert(invite(t,7,()=>{}));
  assert.match(companionSummary(v,"zh"), /Pochi.*Mochi.*茶/);
  assert.deepEqual(v.companion.shared,Array(9).fill(0));
  until(t,()=>v.companion.session.elapsed>1);
  assert(v.routine.tea>0);
  assert.equal(v.companion.shared[7],0);
  const again=reload(t);
  until(again,()=>again.rhythm.credited);
  assert.deepEqual(again.v.mind.habits.map(h=>h[7]), [1,0]);
  assert.deepEqual(again.v.companion.initiated,[0,1]);
  assert.equal(again.v.companion.shared[7],1);
});
test("soft footsteps near a sleeping resident preserve manual controls and film pace", () => {
  const t=garden();
  t.v.routine.soon=600;
  assert(t.use(1,"bed1",true));
  until(t,()=>t.walkers[1].active && t.walkers[1].blend===1);
  const [visitor,sleeper]=t.walkers;
  visitor.pos={...sleeper.pos,x:sleeper.pos.x+1};
  visitor.manual=false;
  assert(m.exports.walkPace(visitor,sleeper,false)<1);
  visitor.manual=true;
  assert.equal(m.exports.walkPace(visitor,sleeper,false),1);
  visitor.manual=false;
  assert.equal(m.exports.walkPace(visitor,sleeper,true),1);
  visitor.pos.x+=10;
  assert.equal(m.exports.walkPace(visitor,sleeper,false),1);
  assert.equal(sleeper.active.mode,"lie");
});
test("an autonomous solo game is a personal preference only", ()=>{
 const t=garden();
 t.v.routine.soon=600;
 t.v.people[0].left=600;
 assert(t.use(1,"pc1",true));
 t.v.people[1].left=120;
 until(t,()=>t.v.mind.habits[1][3]===1);
 assert.equal(t.v.routine.together,0);
 assert(!t.v.companion?.shared.some(Boolean));
});

test("a tea date arranged by the player earns one shared note, with no autonomous habit",()=>{
  const t=garden();
  t.v.routine.mode=2;
  assert(t.pair(["matcha0","matcha1"]));
  until(t,()=>t.rhythm.credited);
  const after=reload(t);
  run(after,9);
  assert.equal(after.v.routine.counts[7],1);
  assert.deepEqual(after.v.mind.diary.map(e=>[e.who,e.activity]),[[2,7]]);
  assert.deepEqual(after.v.mind.habits.map(h=>h[7]),[0,0]);
  assert(!after.v.companion?.accepted.some(Boolean));
  assert(!after.v.companion?.shared.some(Boolean));
});

test("a tea seat and a player-placed creative workstation can host one quiet visit",()=>{
  const v=start();
  v.hour=15;
  v.routine.soon=120;
  v.items.push({ k:3,x:11,z:-3.5,l:0,a:Math.PI,col:"#b16b43",size:.6 });
  const seats=new Travel(v).options;
  const chosen=[seats.find(a=>a.key==="tea"),seats.at(-1)];
  v.people.forEach((person,i)=>{
    person.location={...chosen[i].dock,seat:chosen[i].key,manual:false};
    person.left=60;
  });
  const t=new Travel(v);
  assert.deepEqual(t.occupied,chosen.map(s=>s.key));
  run(t,1);
  assert.equal(v.routine.together,0);
  assert(invite(t,7,()=>{}));
  assert.equal(v.companion.session.kind,"nearby");
  run(t,2);
  assert(companionGlance(t,0)*companionGlance(t,1)!==0);
  run(t,5);
  assert(Math.abs(v.routine.together-7)<1e-6);
  assert.deepEqual(v.companion.quiet,[{activities:[7,6],away:false}]);
  assert.deepEqual(v.mind.habits.map(row=>[row[7],row[6]]),[[1,0],[0,1]]);
  assert(valid(v));
});
