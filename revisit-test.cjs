const {test} = require("node:test");
const assert = require("node:assert/strict");
const box = {exports:{}};
const bundle = require("esbuild").buildSync({
  stdin:{contents:["life","mind","travel","chronicle","revisit"].map(m=>'export * from "./src/'+m+'";').join("\n"),resolveDir:process.cwd()},
  bundle:true, write:false, platform:"node", format:"cjs",
});
new Function("module","exports",bundle.outputFiles[0].text)(box,box.exports);
const {start,valid,openCalendar,remember,Travel,sharedChoice,revisitChoice,revisitStory,setRevisit}=box.exports;
function sample(){
  const v=start();
  openCalendar(v,new Date(2026,1,12),true);
  v.hour=14;
  remember(v,2,2,false);
  v.chronicle.memories[0].favorite=true;
  v.mind.elapsed=601;
  v.mind.diary.length=0;
  return v;
}
test("starring is distinct from consent to use a shared memory",()=>{
  const v=sample();
  assert.equal(revisitChoice(v),-1);
  const baseline=sharedChoice(v,14);
  assert.notEqual(baseline,2);
  setRevisit(v,true);
  assert.equal(revisitChoice(v),2);
  assert.equal(sharedChoice(v,14),2);
  assert(valid(JSON.parse(JSON.stringify(v))));
  assert(!valid({...v,mind:{...v.mind,revisit:"yes"}}));
  setRevisit(v,false);
  assert.equal(sharedChoice(v,14),baseline);
  assert.equal(v.chronicle.memories[0].favorite,true);
  setRevisit(v,true);
  v.chronicle.memories[0].favorite=false;
  assert.equal(revisitChoice(v),-1);
  assert.equal(sharedChoice(v,14),baseline);
});
test("rest, meals and companion needs win, playing or viewing an idea earns no memory",()=>{
  const v=sample(); setRevisit(v,true);
  const before=JSON.stringify(v);
  for(const lang of ["zh","en","ja"]) assert(revisitStory(v,lang));
  assert.equal(JSON.stringify(v),before);
  v.people[1].energy=19; assert.equal(sharedChoice(v,14),5);
  v.people[1].energy=75; v.routine.hunger[0]=91; assert.equal(sharedChoice(v,14),1);
  v.routine.hunger[0]=10;
  v.people[0].fun=28; assert.equal(revisitChoice(v),-1);
  v.people[0].fun=75; v.routine.mode=2; assert.equal(revisitChoice(v),-1);
  v.routine.mode=0; v.speed=0; assert.equal(revisitChoice(v),-1);
});
test("only shared leisure qualifies, oldest outstanding favorite wins regardless of archive order",()=>{
  const v=sample(); setRevisit(v,true);
  const original=v.chronicle.memories[0];
  for(const who of [0,1,3,4]){
    original.who=who; assert.equal(revisitChoice(v),-1);
  }
  original.who=2;
  for(const activity of [1,5]){
    original.activity=activity; assert.equal(revisitChoice(v),-1);
  }
  original.activity=2; v.mind.elapsed=1000;
  v.chronicle.memories.unshift({...original,activity:7,at:200});
  assert.equal(revisitChoice(v),2);
  v.chronicle.memories.push({...original,at:900,favorite:false});
  assert.equal(revisitChoice(v),7);
  v.mind.elapsed=799; assert.equal(revisitChoice(v),-1,"newer activity and future stamps cannot trigger a visit");
});
test("a real invitation changes the route and records credit only after both sit down",()=>{
  const v=sample(); setRevisit(v,true); v.routine.soon=0;
  const t=new Travel(v); t.tick(.1);
  assert.deepEqual(t.walkers.map(w=>w.target?.key),["film0","film1"]);
  assert.equal(v.mind.diary.length,0);
  for(let n=0;n<1700&&!v.routine.counts[2];n++) t.tick(.1);
  assert.equal(v.routine.counts[2],1);
  assert.equal(v.mind.diary[0].activity,2);
  assert.equal(v.companion.shared[2],1);
  assert.equal(revisitChoice(v),-1);
  t.snapshot();
  const copy=JSON.parse(JSON.stringify(v));
  assert(valid(copy));
  assert.equal(revisitChoice(copy),-1);
  assert.equal(copy.chronicle.memories.filter(m=>m.favorite).length,1);
  copy.chronicle.memories.shift();
  assert.equal(revisitChoice(copy),-1,"recent diary also covers a full archive");
});
