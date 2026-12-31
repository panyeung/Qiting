const assert = require("node:assert/strict");
const { test } = require("node:test");
const box = {exports:{}};
const bundle = require("esbuild").buildSync({
  stdin:{contents:["life","mind","travel","day-plan"].map(m=>'export * from "./src/'+m+'";').join("\n"), resolveDir:process.cwd()},
  bundle:true, write:false, platform:"node", format:"cjs",
});
new Function("module","exports",bundle.outputFiles[0].text)(box,box.exports);
const { start, Travel, valid, migrate, setDayPlan, dayPeriod, dayAgenda, soloChoices, dayPlanPanel }=box.exports;

test("day plans opt in per resident, survive migration and honor the four time boundaries",()=>{
  const v=start();
  assert.deepEqual([5,6,10,11,16,17,21,22,0].map(dayPeriod),[3,0,0,1,1,2,2,3,3]);
  assert.equal(dayAgenda(v,0,13).activity,-1);
  assert(setDayPlan(v,0,1));
  assert(setDayPlan(v,1,1));
  assert.deepEqual([6,11,17,22].map(h=>dayAgenda(v,0,h).activity),[7,6,0,8]);
  assert.deepEqual([6,11,17,22].map(h=>dayAgenda(v,1,h).activity),[4,3,6,2]);
  v.mind.habits[0][2]=8;
  assert.equal(dayAgenda(v,0,11).activity,2,"an established self-chosen hobby shapes free time");
  const copy=migrate(JSON.parse(JSON.stringify(v)));
  assert(valid(copy)); assert.deepEqual(copy.mind.dayPlan,[1,1]);
  for(const bad of [[3],[1,4],[-1,1],[null,2],[1.5,3],{},false,"00",null])
    assert(!valid({...copy,mind:{...copy.mind,dayPlan:bad}}));
  assert(!setDayPlan(v,1,4)); assert(!setDayPlan(v,2,0));
  assert(setDayPlan(v,0,0)); assert.deepEqual(v.mind.dayPlan,[0,1]);
  assert(setDayPlan(v,1,0)); assert(!("dayPlan" in v.mind));
});
test("an actual independent visit follows the plan, meals, rest, filming and commands take priority",()=>{
  const v=start(); v.hour=13; v.routine.soon=999;
  const t=new Travel(v);
  const best=()=>soloChoices(v,0,t.options,13)[0].key;
  assert.notEqual(best(),"atelier0");
  setDayPlan(v,0,1); assert.equal(best(),"atelier0");
  v.people[0].energy=15; assert.equal(best(),"bed0");
  v.people[0].energy=90; v.routine.hunger[0]=90; assert.equal(best(),"meal0");
  v.routine.hunger[0]=10;
  v.people[0].left=0; v.people[1].left=240;
  v.routine.mode=2; t.tick(.1); assert(!t.walkers[0].target);
  v.routine.mode=0; t.rhythm.filming=true; t.tick(.1); assert(!t.walkers[0].target);
  t.rhythm.filming=false; t.tick(.1); assert.equal(t.walkers[0].target?.key,"atelier0");
  for(let n=0;n<1200&&!v.mind.habits[0][6];n++) t.tick(.1);
  assert.equal(v.mind.habits[0][6],1);
  assert.equal(v.mind.diary[0].activity,6);
  assert(t.use(0,"sofa0")); setDayPlan(v,0,3); t.tick(.1);
  assert.equal(t.walkers[0].target?.key,"sofa0");
  assert(valid(v));
});
test("planning never copies imported free text to markup or changes habits",()=>{
  const v=start(); setDayPlan(v,1,2);
  v.people[1].reason="<img src=x>";
  const before=JSON.stringify(v);
  for(const [lang,title] of [["zh","作息"],["en","Day plan"],["ja","一日の予定"]]){
    const html=dayPlanPanel(v,lang,18);
    assert(html.includes(title)); assert(!html.includes("<img"));
    assert.equal(html.match(/data-a="planRhythm"/g).length,8);
  }
  assert.equal(JSON.stringify(v),before);
});
