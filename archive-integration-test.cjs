const assert = require("node:assert/strict");
const pkg = {exports:{}};
new Function("module","exports",require("esbuild").buildSync({
  stdin:{contents:["life","travel","chronicle","sync","garden-export"].map(k=>'export * from "./src/'+k+'";').join("\n"),resolveDir:__dirname},
  bundle:true,write:false,platform:"node",format:"cjs",
}).outputFiles[0].text)(pkg,pkg.exports);
const {start,valid,migrate,Travel,openCalendar,hasPrivateDates,syncOnce} = pkg.exports;
const old=start();
assert(!valid({...old,chronicle:{events:[]}}),"do not accept malformed history");
assert(valid(migrate(old)));
const v=start();
openCalendar(v,new Date(2026,3,17),true);
const t=new Travel(v);
v.routine.mode=2;
assert(t.pair(["atelier0","atelier1"]));
for(let i=0;i<1200 && !v.routine.counts[6];i++)t.tick(.1);
assert.equal(v.chronicle.memories.length,1);
assert.equal(v.chronicle.memories[0].date,20260417);
assert.equal(v.chronicle.events.filter(e=>e.kind==="art").length,1);
assert(!old.chronicle);
v.chronicle.events.push({kind:"custom",name:"Private test date",md:917,firstYear:2026,last:0,due:null,celebrations:[]});
assert(valid(v));
const local=JSON.parse(JSON.stringify(v));
assert(hasPrivateDates(local));
assert(!hasPrivateDates(JSON.parse(pkg.exports.exportGarden(local,()=>false))));
assert.deepEqual(JSON.parse(pkg.exports.exportGarden(local,()=>true)),local);
async function roundtrip() {
  let remote;
  const previous=global.fetch;
  global.fetch=async (url,init)=>{
    if(init.method==="PUT") remote=JSON.parse(init.body);
    return new Response(init.method==="PUT"?null:JSON.stringify(remote),{
      status:init.method==="PUT"?204:200,
      headers:{"Content-Type":"application/json",etag:'"00000000-0000-0000-0000-000000000001"'}});
  };
  try {
    let restored;
    const run=upload=>syncOnce("https://example.invalid/backup",1,"x".repeat(40),upload,()=>v,
      async data=>{restored=data},()=>true);
    await run(true);
    assert(valid(remote));
    assert(!hasPrivateDates(remote));
    assert(!JSON.stringify(remote).includes('Private test date'));
    await run(false);
    assert(hasPrivateDates(restored));
    assert.deepEqual(restored.chronicle.memories,local.chronicle.memories);
    assert.deepEqual(v,local);
  } finally { global.fetch=previous; }
}
roundtrip().then(()=>console.log("Archive integration OK: real activity, slot isolation and private date retention."));
