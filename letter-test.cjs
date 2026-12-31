const { test } = require("node:test");
const assert = require("node:assert/strict");
const mod = {exports:{}};
const {outputFiles} = require("esbuild").buildSync({
  stdin:{contents:["life","travel","mind","day-plan","revisit","chronicle","garden-letter","companionship","season-cycle","household","home-project","garden-export"].map(m=>'export * from "./src/'+m+'";').join("\n"), resolveDir:process.cwd()},
  bundle:true,platform:"node",format:"cjs",write:false,
});
new Function("module","exports",outputFiles[0].text)(mod,mod.exports);
const {start,valid,migrate,openCalendar,Travel,remember,requestPicnic,dayAgenda,setDayPlan,
  setRevisit,personalPick,letterMarkup,chooseCompany,inviteFromLetter,markRead,unread,setSeasonCycle}=mod.exports;
function garden(){
  const v=start(); v.hour=14; v.season=1;
  openCalendar(v,new Date(2026,3,7),true);
  v.routine.soon=999;
  return new Travel(v);
}
test("the letter uses only this garden's real activities and leaves raw imported text and dates out",()=>{
  const t=garden(), v=t.v;
  v.people[0].reason="<img onerror=alert(1)>";
  v.logs.unshift("fictional secret");
  v.chronicle.events[0].name="PRIVATE-DATE";
  const previous=JSON.stringify(v);
  for (const lang of ["zh","en","ja"]) {
    const html=letterMarkup(t,lang,false);
    for (const name of ["Mochi","Pochi"]) assert(html.includes(name));
    assert(!/PRIVATE-DATE|fictional secret|onerror/.test(html));
    assert(!html.includes("undefined"));
  }
  assert.equal(JSON.stringify(v),previous);
  assert.equal(unread(v).length,0);
  remember(v,2,6,false);
  assert.equal(unread(v).length,1);
  assert.match(letterMarkup(t,"zh",false),/协同创作/);
  markRead(v);
  assert.equal(unread(v).length,0);
  v.mind.elapsed+=60; remember(v,1,3,true);
  assert.equal(unread(v).length,1);
  assert.match(letterMarkup(t,"en",false),/Away/);
  assert.equal(unread(start()).length,0);
});
test("chosen companionship survives saves, can be removed, and admits only valid values",()=>{
  const v=garden().v;
  assert(chooseCompany(v,2)); markRead(v);
  const next=migrate(JSON.parse(JSON.stringify(v)));
  assert(valid(next)); assert.equal(next.mind.company,2);
  for(const value of [0,4,1.5,{},[],null,"1"])
    assert(!valid({...v,mind:{...v.mind,company:value}}));
  for(const value of [-1,null,"0",NaN,1,Infinity])
    assert(!valid({...v,mind:{...v.mind,readAt:value}}));
  assert(!chooseCompany(v,5));
  assert(chooseCompany(v,0)); assert(!("company" in v.mind));
  assert.equal(start().mind.company,undefined);
});
test("suggestions react to memory, plans, preferences, mood and needs without claiming an outcome",()=>{
  const t=garden(), v=t.v;
  setDayPlan(v,0,1);
  assert.equal(personalPick(v).activity,dayAgenda(v,0,v.hour).activity);
  remember(v,2,2,false);
  v.chronicle.memories[0].favorite=true;
  setRevisit(v,true); v.mind.elapsed=800;
  assert.equal(personalPick(v).activity,2);
  chooseCompany(v,1); assert.equal(personalPick(v).activity,7);
  v.weather=2; assert.equal(personalPick(v).activity,8);
  chooseCompany(v,2); assert.equal(personalPick(v).activity,6);
  chooseCompany(v,3); assert.equal(personalPick(v).activity,3);
  v.people[0].fun=29; assert.equal(personalPick(v).activity,7);
  v.routine.hunger[0]=85; assert.equal(personalPick(v).activity,1);
  v.people[1].energy=18; assert.equal(personalPick(v).activity,5);
  assert.equal(v.mind.diary.length,1);
  setSeasonCycle(v,true);
  assert.match(letterMarkup(t,"zh",false),/樱花灯会/);
});
test("choosing an invitation is explicit, stale or busy requests cannot displace an existing booking",()=>{
  const t=garden(), v=t.v;
  chooseCompany(v,2);
  assert.equal(inviteFromLetter(t,3,false),false);
  assert.equal(inviteFromLetter(t,6,true),false);
  assert.deepEqual(t.occupied,["",""]);
  assert.equal(inviteFromLetter(t,6,false),true);
  assert.deepEqual(t.occupied,["atelier0","atelier1"]);
  assert(t.walkers.every(w=>w.manual));
  assert.equal(inviteFromLetter(t,6,false),false);
  assert.equal(v.mind.diary.length,0);
  for(let i=0;i<1800&&!v.routine.counts[6];i++) t.tick(.1);
  assert.equal(v.routine.counts[6],1);
  assert.deepEqual(v.mind.habits.map(r=>r[6]),[0,0]);
  assert.equal(unread(v)[0].activity,6);
  assert(valid(v));
  const other=garden(); assert(requestPicnic(other));
  assert(!inviteFromLetter(other,personalPick(other.v).activity,false));
  assert(other.v.companion.picnic);
  const filming=garden(); filming.rhythm.filming=true;
  assert(!inviteFromLetter(filming,personalPick(filming.v).activity,false));
});
test("an unreachable seat rolls both reservations back",()=>{
  const t=garden(); chooseCompany(t.v,2);
  t.options=t.options.filter(a=>a.key!=="atelier1");
  const people=structuredClone(t.v.people);
  assert(!inviteFromLetter(t,6,false));
  assert.deepEqual(t.occupied,["",""]);
  assert.deepEqual(t.v.people,people);
});
test("at 60x the studio visit is still pending until both residents settle",()=>{
  const t=garden(),v=t.v;
  chooseCompany(v,2); mod.exports.setRate(v,60);
  assert(inviteFromLetter(t,6,false));
  let arrived=false;
  for(let i=0;i<30&&!v.routine.counts[6];i++) {
    t.tick(.65);
    const seated=t.walkers.every(w=>w.active && w.blend===1);
    if(!seated) {
      assert.equal(v.routine.counts[6],0);
      assert.equal(unread(v).length,0);
    }
    if(t.walkers.every(w=>w.active) && !seated) arrived=true;
  }
  assert(arrived);
  assert.equal(v.routine.counts[6],1);
  assert.equal(unread(v).length,1);
  assert.equal(unread(v)[0].activity,6);
  assert.deepEqual(v.mind.habits.map(r=>r[6]),[0,0]);
});
test("three absences preserve one garden's settings, star, receipt and reversible display",()=>{
  const {setSite,household,requestHomeProject,endHomeProject,simulate,exportGarden,advanceSeasonCycle}=mod.exports;
  let v=garden().v;
  const other=garden().v, untouched=structuredClone(other);
  setDayPlan(v,0,1); setDayPlan(v,1,3); setRevisit(v,true);
  chooseCompany(v,1); setSeasonCycle(v,true);
  advanceSeasonCycle(v,202);
  v.mind.elapsed=202;
  remember(v,2,6,false);
  const star=v.chronicle.memories[0];
  star.favorite=true;
  const h=household(v);
  for(const site of ["frame","fridge"]) assert(setSite(h,site,"allow"));
  assert(requestHomeProject(v,"art"));
  for(let day=0;day<3;day++) {
    markRead(v);
    const cursor=v.mind.elapsed;
    v=migrate(JSON.parse(exportGarden(v,()=>false)));
    assert(valid(v));
    assert.equal(unread(v).length,0);
    simulate(v,86400);
    assert(valid(v));
    assert.equal(v.mind.readAt,cursor);
    assert.equal(v.mind.elapsed,cursor+86400);
    assert.equal(v.weatherClock,202);
    assert.equal(v.weather,1);
    assert.equal(v.mind.company,1);
    assert.deepEqual(v.mind.dayPlan,[1,3]);
    assert.equal(v.mind.revisit,true);
    assert.equal(v.household.project.stage,2);
    assert.equal(v.household.project.idea,"art");
    assert.deepEqual(v.chronicle.memories.find(e=>e.favorite),star);
    assert(v.chronicle.memories.length<=240);
    assert(unread(v).length>0 && unread(v).length<=24);
    assert(unread(v).every(e=>e.away && e.at>cursor));
  }
  assert(endHomeProject(v.household,"undo"));
  for(const site of ["frame","fridge"]) assert.equal(v.household.decor[site].item,0);
  assert.deepEqual(other,untouched);
});
