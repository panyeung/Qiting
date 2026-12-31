// A multi-generation synthetic save round trip. No network or user profile.
const assert = require("node:assert/strict");
const pkg={exports:{}};
new Function("module","exports",require("esbuild").buildSync({
  stdin:{contents:["life","travel","chronicle","household","garden-export","mind"]
    .map(k=>'export * from "./src/'+k+'";').join("\n"),resolveDir:__dirname},
  bundle:true, write:false, platform:"node",format:"cjs",
}).outputFiles[0].text)(pkg,pkg.exports);
const {start,valid,migrate,openCalendar,exportGarden,simulate,household,setSite,collect,
  share,unwrap,Travel,setRate,rate,rememberWalk} = pkg.exports;
const old=structuredClone(require("./world/sample-v32.json"));
assert(!old.chronicle);
const gardens=[migrate(old),start(),start()];
for(const [n,world] of gardens.entries()){
  assert(valid(world));
  openCalendar(world,new Date(2026,0,12),n!==0);
}
assert.equal(gardens[0].chronicle.events[0].md,0);
const untouched=structuredClone(gardens[2]);
const v=gardens[1];
v.hour=15;
v.season=1;
setRate(v,60);
const h=household(v);
setSite(h,"frame","allow");
share(h,"wood",1);
rememberWalk(v,"东坡花田");
v.chronicle.memories[0].favorite=true;
const first=structuredClone(v.chronicle.memories[0]);
const t=new Travel(v);
for(let i=0;i<20;i++)t.tick(.1);
t.snapshot();
assert(collect(h,"frame"));
setSite(h,"frame","lock");
const artwork=h.decor.frame.item;
assert.equal(h.plan,"wrapped");
assert.equal(h.player.wood,4);
assert(valid(v));
let loaded=v;
for (const year of [2027,2028,2029]) {
  const file=exportGarden(loaded,()=>false);
  assert(Buffer.byteLength(file)<1000000);
  const fromFile=migrate(JSON.parse(file));
  assert(valid(fromFile));
  assert.equal(rate(fromFile),60);
  openCalendar(fromFile,new Date(year,1,28),false);
  simulate(fromFile,86400);
  assert.equal(fromFile.mind.lastAway.seconds,86400);
  assert.equal(fromFile.chronicle.events.find(e=>e.kind==="trip").due,year);
  assert(fromFile.chronicle.memories.length<=240);
  assert.deepEqual(fromFile.chronicle.memories.find(m=>m.favorite),first);
  assert.equal(fromFile.household.decor.frame.item,artwork);
  assert.equal(fromFile.household.player.wood,4);
  assert.equal(fromFile.household.plan,"wrapped");
  assert(valid(fromFile),"offline update must remain importable");
  loaded=fromFile;
}
assert.equal(loaded.mind.diary.length,24);
assert(loaded.chronicle.memories.length>24);
loaded.people.forEach(p=>p.energy=90);
assert(unwrap(loaded));
const last=migrate(JSON.parse(exportGarden(loaded,()=>false)));
assert(!unwrap(last),"a saved gift cannot be delivered twice");
assert(valid(last));
assert.deepEqual(gardens[2],untouched);
assert(!old.chronicle);
console.log("Three offline periods at 60x, annual milestones, privacy, locked art, old data, one gift and export round trips OK.");
