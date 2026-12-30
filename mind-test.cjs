const assert = require("node:assert/strict");
const m = {exports:{}};
new Function("module", "exports", require("esbuild").buildSync({
  stdin: {contents: ["life","travel","mind","mind-panel"].map(name =>
    "export * from './src/" + name + "';").join("\n"),resolveDir:process.cwd()},
  bundle:true, write:false, platform:"node", format:"cjs",
}).outputFiles[0].text)(m, m.exports);
const {start, valid, migrate, simulate, Travel, rememberWalk, mindPanel, favorite, passTime} = m.exports;

const old = require("./world/sample-v32.json");
const migrated = migrate(old);
assert(valid(migrated));
assert(!old.mind);
assert.deepEqual(migrated.mind, start().mind);
assert(!valid({...migrated, mind:{...migrated.mind, elapsed:NaN}}));
assert(!valid({...migrated, mind:{...migrated.mind, habits:[[1]]}}));
assert(!valid({...migrated, mind:{...migrated.mind, diary:[{who:99}]}}));
assert(!valid({...migrated, settlement:{version:1,parts:[{}]}}));
assert(valid({...migrated, settlement:{version:1,parts:[]}}));

for (const k of [1,2,3]) {
  const v = start();
  v.routine.soon = 210;
  v.hour = 16;
  v.people[0].left = 0;
  v.people[1].left = 200;
  if (k === 2) v.people[0].energy = 10;
  v.items.push({k,x:4,z:5,l:0,col:"#ae6941",a:0,size:1});
  const t = new Travel(v);
  for(let j=0; j<160; j++) t.tick(0.2);
  assert.equal(t.state()[0].action, "user5", "furniture type "+k);
  assert(v.mind.diary.some(e => e.furniture && e.who === 0));
  assert(valid(v));
  const saved = structuredClone(v);
  simulate(v,0);
  assert.deepEqual(v,saved);
}

const v = start();
v.season = 1;
v.hour = 17;
assert.equal(favorite(v,0),7);
assert.equal(favorite(v,1),3);
v.mind.habits[0][2] = 42;
assert.equal(favorite(v,0),2);
v.speed = 0;
const snapshot = structuredClone(v);
simulate(v,6000);
assert.deepEqual(v, snapshot);
v.speed = 1;
v.routine.mode = 2;
const manual = structuredClone(v);
simulate(v,6000);
assert.deepEqual(v,manual);
v.routine.mode = 0;
v.speed = 6;
simulate(v,100000);
assert.equal(v.speed,6);
assert.equal(v.mind.lastAway.seconds,86400);
assert.equal(v.mind.lastAway.events,v.routine.counts.reduce((a,b)=>a+b,0));
assert(v.mind.lastAway.events > 0);
assert(v.routine.together > 5);
assert.equal(v.mind.diary.length,24);
assert(v.mind.diary.some(e=>e.away && e.who===2));
assert.equal(v.islandGarden,3);
assert.equal(v.mind.lastAway.blooms,3);
assert(valid(v));
const t = new Travel(v);
rememberWalk(v,"东坡花田");
v.people[0].reason = "<script>alert()</script>";
assert.match(mindPanel(v,t),/同行 · 东坡花田/);
assert(!mindPanel(v,t).includes("<script>"));
assert(valid(v));
const a = start();
a.season = 4;
passTime(a,8000,false,()=>{});
assert.equal(a.islandGarden,undefined);
a.season = 1;
a.weather = 1;
passTime(a,3600,false,()=>{});
assert.equal(a.islandGarden,1);

const s = new Travel(start());
assert(s.pair(["sofa0","sofa1"]));
for(let j=0;j<150;j++)s.tick(0.2);
s.snapshot();
assert.equal(s.v.routine.counts[0],1);
simulate(s.v,120);
assert.equal(s.v.routine.counts[0],1);
assert.equal(s.v.mind.lastAway.events,0);
assert(new Travel(s.v).walkers.every(w => w.active?.key.startsWith("sofa")));
console.log("Mind OK: migration, seats, traits, furniture, walk diary, seasons and offline memories.");
