const assert = require('node:assert/strict');
const m = {exports:{}};
new Function('module', 'exports', require('esbuild').buildSync({
  stdin:{contents:['life','chronicle','chronicle-panel'].map(name =>
    'export * from "./src/'+name+'";').join('\n'), resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'cjs',
}).outputFiles[0].text)(m,m.exports);
const {start, openCalendar, recordMemory, validChronicle, mountChronicle,
  hasPrivateDates, withoutPrivateDates, mergeLocalDates} = m.exports;
const date = (y,m,d) => new Date(y,m-1,d,12);
const old = start();
old.mind.diary.push({at:0,who:4,activity:1,away:false,furniture:false});
old.mind.walks++;
openCalendar(old,date(2027,1,1),false);
const before = structuredClone(old.chronicle);
assert.equal(before.memories[0].date,null);
assert(before.events.every(e => !e.md && e.due === null));
openCalendar(old,date(2027,1,1),false);
assert.deepEqual(old.chronicle,before);
const v = start();
openCalendar(v,date(2028,2,29),true);
const c = v.chronicle;
assert.equal(c.events.filter(e=>e.md===229).length,2);
assert(c.events.every(e=>e.due===null));
const note = (who,activity,away=false)=>{
  const entry={who,activity,away,furniture:false,at:++v.mind.elapsed};
  v.mind.diary.unshift(entry);
  if (who===2) v.routine.counts[activity]++;
  if (who===4) v.mind.walks++;
  recordMemory(v,entry);
  if(v.mind.diary.length>24)v.mind.diary.pop();
};
note(4,1);
const trip = c.events.find(e=>e.kind==='trip');
assert.equal(trip.md,229);
note(2,6,true);
assert.equal(c.memories[0].date,null);
assert.equal(c.events.find(e=>e.kind==='art').md,0);
openCalendar(v,date(2029,2,27),false);
assert.equal(trip.due,null);
openCalendar(v,date(2029,2,28),false);
assert.equal(trip.due,2029);
note(4,3);
assert.equal(c.events.filter(e=>e.kind==='trip').length,1);
assert.equal(trip.md,229);
assert.equal(c.events.filter(e=>e.due===2029).length,3);
const pinned=c.memories[0];
pinned.favorite=true;
for(let i=0;i<350;i++)note(1,i%9);
assert.equal(c.memories.length, c.capacity);
assert(c.memories.includes(pinned));
assert.equal(v.mind.diary.length,24);
c.memories.forEach(e=>e.favorite=true);
const full=structuredClone(c.memories);
note(0,1);
assert.deepEqual(c.memories,full);
assert(validChronicle(JSON.parse(JSON.stringify(c))));
assert(!validChronicle({...c,memories:[...full,full[0]]}));
for (const invalid of [null,{},42,{...c,today:20290229},{...c,events:[null]},
  {...c,events:[...c.events,trip]}, {...c,memories:[{...pinned,who:99}]},
  {...c,memories:[{...pinned,date:20271301}]}])assert.equal(validChronicle(invalid),false);
assert(!hasPrivateDates(v));
assert(!validChronicle({...c,today:"20291201"}));
assert(!validChronicle({...c,events:[{...trip,extra:"secret"}]}));
assert(!validChronicle({...c,memories:[{...pinned,unknown:"untrusted"}]}));

// Exercise actual calendar controls without loading WebGL or real save data.
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.style={}; this.value=''; }
  set innerHTML(_) { throw Error("never parse calendar names as HTML"); }
  set textContent(value) { this.text=value; }
  get textContent() { return (this.text || '') + this.children.map(c=>c.textContent).join(''); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children=children; }
  setAttribute(key,value) { this[key]=value; }
  all() { return [this,...this.children.flatMap(x=>x.all())]; }
}
global.document={createElement:tag=>new Element(tag)};
global.confirm=()=>true;
let saves=0;
const host=new Element('section'), garden=start();
const mount=lang=>mountChronicle(host,garden,lang,()=>{saves++;});
const click=text=>{
  const b=host.all().find(x=>x.tag==='button'&&x.textContent===text);
  assert(b,'Missing button: '+text);
  b.onclick();
};
const fields=()=>host.all().filter(n=>n.tag==='input');
mountChronicle(host,v,'zh',()=>{},null);
assert(!host.all().some(n=>n['data-album']==='panel'));
mountChronicle(host,v,'zh',()=>{});
assert(host.textContent.includes('2029/2/28'));
assert(!host.textContent.includes('2029/2/29'));
click('只看收藏');
click('★ 取消收藏');
assert.equal(c.memories.filter(m=>m.favorite).length,c.capacity-1);
click('全部');
click('删除归档');
assert.equal(c.memories.length,c.capacity-1);
assert(c.memories.every(m=>m.favorite));
openCalendar(garden,date(2028,12,30),true);
mount('zh');
const privateName='<img src=x onerror=alert(1)>';
click('添加纪念日');
host.all().find(x=>x.tag==='select').value='custom';
const fill=(title,m,d)=>{
  const inputs=fields();
  inputs[0].value=title;
  inputs[1].value=String(m);
  inputs[2].value=String(d);
  click('保存');
};
fill(privateName,2,30);
assert.equal(saves,0);
fill(privateName,12,31);
assert.equal(saves,1);
assert(hasPrivateDates(garden));
assert(host.textContent.includes(privateName));
let custom=garden.chronicle.events.find(x=>x.kind==='custom');
openCalendar(garden,date(2029,1,2),false);
assert.equal(custom.due,2028);
mount('zh');
click('稍后');
assert.equal(custom.due,2028);
mount('zh');
click('修改');
fill('我的日子',12,31);
custom=garden.chronicle.events.find(x=>x.kind==='custom');
assert.equal(custom.due,2028);
click('补庆');
assert.equal(custom.due,null);
assert.deepEqual(custom.celebrations,[2028]);
openCalendar(garden,date(2028,12,31),false);
assert.equal(custom.due,null);
openCalendar(garden,date(2033,1,1),false);
assert.equal(custom.due,2032);
mount('zh');
click('跳过');
assert.equal(garden.chronicle.events.filter(x=>x.due!==null).length,2);
const redacted=withoutPrivateDates(garden);
assert(!hasPrivateDates(redacted));
assert(!JSON.stringify(redacted).includes('我的日子'));
assert(validChronicle(redacted.chronicle));
assert(hasPrivateDates(garden));
// Merging from a foreign device never imports dates or mutates the source,
// including a v3 cloud save created before the calendar existed.
const remote=structuredClone(garden);
remote.chronicle.events.find(e=>e.kind==='custom').name='REMOTE';
const original=structuredClone(garden);
for(const incoming of [remote,start()]){
  const merged=mergeLocalDates(incoming,garden);
  assert(validChronicle(merged.chronicle));
  const localOnly=merged.chronicle.events.filter(e=>e.kind==='custom');
  assert.equal(localOnly.length,1);
  assert.equal(localOnly[0].name,'我的日子');
  localOnly[0].celebrations.push(2035);
  assert.deepEqual(garden,original);
}
assert(!hasPrivateDates(mergeLocalDates(remote,start())));
assert.equal(remote.chronicle.events.find(e=>e.kind==='custom').name,'REMOTE');
mount('zh');
click('修改');
fill('另一日',6,1);
assert.equal(garden.chronicle.events.find(x=>x.kind==='custom').due,null);
click('删除日期');
assert(!hasPrivateDates(garden));
assert(validChronicle(garden.chronicle));
mount('en');assert(host.textContent.includes('Memories'));
mount('ja');assert(host.textContent.includes('思い出'));

// A legacy birthday has no preparation fields. The two residents make a
// surprise based on a real tea session. Neither the date nor the gift enters
// the public diary, including when a year boundary elapses offline.
const party=start();
openCalendar(party,date(2030,12,27),false);
recordMemory(party,{at:0,who:2,activity:7,furniture:false,away:false});
const birthday={kind:"birthday",name:"",md:101,firstYear:2031,last:0,due:null,celebrations:[]};
party.chronicle.events.push(birthday);
assert(validChronicle(party.chronicle));
const publicBefore=structuredClone(party.chronicle.memories);
const showParty=(world=party,lang='zh')=>mountChronicle(host,world,lang,()=>{});
openCalendar(party,date(2030,12,30),false);
assert.equal(birthday.due,null);
assert.equal(birthday.preparation.wrapped,false);
assert.equal(birthday.preparation.motif,'tea');
showParty();
assert(host.textContent.includes('彩纸'));
assert(!host.textContent.includes('茶杯贺卡'));
openCalendar(party,date(2030,12,31),false);
assert(birthday.preparation.wrapped);
showParty();
assert(host.textContent.includes('丝带'));
assert(!JSON.stringify(withoutPrivateDates(party)).includes('preparation'));
openCalendar(party,date(2031,1,5),false);
assert.equal(birthday.due,2031);
assert.equal(birthday.gifts,undefined);
showParty();
click('稍后');
assert.equal(birthday.gifts,undefined);
showParty();
const participate=host.all().find(n=>n.tag==='button'&&n.textContent==='补庆');
participate.onclick();
participate.onclick();
assert.equal(birthday.preparation,undefined);
assert.deepEqual(birthday.gifts,[{year:2031,motif:'tea',received:20310105}]);
assert.deepEqual(birthday.celebrations,[2031]);
assert.deepEqual(party.chronicle.memories,publicBefore);
assert(host.textContent.includes('茶杯贺卡'));
assert(!JSON.stringify(withoutPrivateDates(party)).includes('"gifts"'));
const afterParty=JSON.parse(JSON.stringify(party));
assert(validChronicle(afterParty.chronicle));
const birthday2=afterParty.chronicle.events.find(e=>e.kind==='birthday');
for (const day of [date(2031,1,5),date(2030,12,29),date(2031,1,5)]) {
  openCalendar(afterParty,day,false);
  assert.equal(birthday2.due,null);
  assert.equal(birthday2.gifts.length,1);
}
showParty(afterParty,'en');
assert(host.textContent.includes('Teacup card'));
assert(!validChronicle({...party.chronicle,events:[{...birthday,gifts:[...birthday.gifts,...birthday.gifts]}]}));
assert(!validChronicle({...party.chronicle,events:[{...birthday,preparation:{year:2032,motif:'<img>',wrapped:true}}]}));
// Erasing one gift must not grant another present on the same occasion.
showParty();
click('删除这次回忆');
openCalendar(party,date(2031,1,6),false);
assert.equal(birthday.due,null);
assert.equal(birthday.gifts,undefined);
assert.deepEqual(birthday.celebrations,[]);
assert(hasPrivateDates(party));
// Old saves may already have a pending party. Do not generate retroactive
// presents for celebrations that happened before this feature existed.
const legacy=structuredClone(party);
Object.assign(legacy.chronicle.events.at(-1), {due:2031,last:2030,celebrations:[2030]});
showParty(legacy);
click('补庆');
assert.deepEqual(legacy.chronicle.events.at(-1).gifts.map(g=>g.year),[2031]);
openCalendar(afterParty,date(2034,1,7),false);
assert.equal(birthday2.preparation.year,2034);
assert(birthday2.preparation.wrapped);
showParty(afterParty);
click('跳过');
openCalendar(afterParty,date(2034,1,8),false);
assert.equal(birthday2.preparation,undefined);
assert.equal(birthday2.gifts.length,1);
showParty(afterParty);
click('删除日期');
assert(!JSON.stringify(afterParty.chronicle).includes('gifts'));
console.log('Chronicle OK: bounded favorites, privacy, leap days, preparation, catch-up gifts and editing.');

const simultaneous=start();
openCalendar(simultaneous,date(2029,5,15),true);
const three=['mochi','pochi','birthday'].map(kind=>({
  kind,name:'',md:517,firstYear:2029,last:0,due:null,celebrations:[],
}));
simultaneous.chronicle.events.push(...three);
openCalendar(simultaneous,date(2029,5,16),false);
assert(three.every(e=>e.preparation.wrapped && e.due===null));
openCalendar(simultaneous,date(2029,5,17),false);
showParty(simultaneous);
for (let i=0;i<3;i++) {
  click('庆祝');
  assert.deepEqual(three[i].celebrations,[2029]);
  assert.equal(three[i].gifts[0].motif,'stars');
  assert.equal(three.filter(e=>e.due).length,2-i);
}
for (const day of [date(2029,5,16),date(2029,5,17)]) {
  openCalendar(simultaneous,day,false);
  assert(three.every(e=>!e.due && e.gifts.length===1));
}
recordMemory(simultaneous,{at:42,who:2,activity:6,furniture:false,away:false});
openCalendar(simultaneous,date(2030,5,17),false);
assert(three.every(e=>e.due===2030 && e.preparation.motif==='art'));
assert(validChronicle(simultaneous.chronicle));
assert(!hasPrivateDates(withoutPrivateDates(simultaneous)));
console.log("Coincident birthdays, independent celebrations and next year's new artwork OK.");
