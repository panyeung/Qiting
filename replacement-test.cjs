// Exercise the application's storage callbacks without rendering or altering
// a user's real slots. The fake transaction exposes separate request/commit
// phases so aborts and autosave races are deterministic.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("src/main.ts","utf8");
const start = source.indexOf("const STORAGE_TIMEOUT =");
const end = source.indexOf("function refresh()", start);
assert(start >= 0 && end > start);
const editStart = source.indexOf("function coversResident(");
const editEnd = source.indexOf("function place(", editStart);
assert(editStart >= 0 && editEnd > editStart);
const fixture = `
import {start, migrate, valid, simulate, log} from "./src/life";
import {openCalendar} from "./src/chronicle";
import {commitReplacement, writeWorld} from "./src/sync";
import {inside, furnitureBoxes as movables} from "./src/nav";
export {commitReplacement,writeWorld};
export function app(db, localStorage, initial) {
  let v = initial, slot = 1, outdoors = false, refreshes = 0;
  const document = {body:{inert:false}};
  const travel = {
    v, snapshot(){}, safeLayout(){return true;},
    walkers:[{pos:{x:-18,z:3,l:0}}],
  };
  let chosen = -1, history = [], future = [];
  function changed(){}
  function rebuild(){}
  const toast = () => {};
  function refresh(){ refreshes++; store(); }
  ${source.slice(start, end)}
  ${source.slice(editStart, editEnd)}
  return {
    store, restore, replaceWorld, enable(){writable=true;},
    edit, history, get future(){return future;},
    read:()=>({v,slot,refreshes,inert:document.body.inert}),
  };
}
export const world = start;
`;
const m = {exports:{}};
const bundle=require("esbuild").buildSync({
  stdin:{contents:fixture,resolveDir:process.cwd(),loader:"ts"},
  platform:"node",bundle:true,write:false,format:"cjs",
}).outputFiles[0].text;
new Function("module","exports",bundle)(m,m.exports);
const {app,world,commitReplacement} = m.exports;

// Simulate a long, synchronous first WebGL draw without slowing down the suite.
// Pending IndexedDB callbacks must get a chance to run before a late watchdog
// cancels them. A real hang still has a bounded deadline.
async function delayedCommit() {
  const m={exports:{}}, timers=new Set();
  let clock=0, tx, aborted=0;
  const schedule=(fn,ms)=>{const timer={fn,ms};timers.add(timer);return timer};
  const fire=late=>{
    assert.equal(timers.size,1);
    const [timer]=timers;
    timers.delete(timer);
    clock+=timer.ms+late;
    timer.fn();
    return timer.ms;
  };
  const db={transaction(){
    return tx={objectStore:()=>({}),abort(){aborted++;tx.onabort()}};
  }};
  new Function("module","exports","performance","setTimeout","clearTimeout",bundle)(
    m,m.exports,{now:()=>clock},schedule,t=>timers.delete(t));
  const write=()=>m.exports.writeWorld(db,8000,()=>{});
  const result=write().then(()=>true,()=>false);
  assert.equal(fire(1100),8000);
  assert.equal(aborted,0,"a late timeout raced the pending commit");
  tx.oncomplete();
  assert(await result);
  assert.equal(timers.size,0);
  const hung=assert.rejects(write());
  fire(1100);
  assert(fire(1200)<=1000);
  await hung;
  assert.equal(aborted,1);
  assert.equal(timers.size,0);
  const onTime=assert.rejects(write());
  fire(0);
  await onTime;
  assert.equal(aborted,2);
  assert.equal(timers.size,0);
  console.log("Storage watchdog OK: delayed commit, one bounded grace period, normal timeout.");
}
async function test() {
  await delayedCommit();
  const old = world(), next = world();
  old.people[1].bond = 74;
  next.people[1].bond = 33;
  let tx, fail = false, attempts = 0;
  const db = {transaction(table,mode){
    assert.equal(table,"world");
    assert.equal(mode,"readwrite");
    attempts++;
    return tx = {
      writes:new Map(),
      objectStore(){return {put(value,key){
        if (fail && key === 401) throw Error("quota");
        tx.writes.set(key,structuredClone(value));
      }};},
      abort(){this.writes.clear(); this.onabort();},
    };
  }};
  const a = app(db,null,old);
  a.store();
  await assert.rejects(a.replaceWorld(next),/重新读取/);
  assert.equal(attempts,0);
  a.enable();
  const aborted = a.replaceWorld(next);
  assert.deepEqual([...tx.writes.keys()],[411,401]);
  assert.equal(a.read().v,old);
  assert.equal(a.read().inert,true);
  // A queued autosave, slot switch or second import must not race the write.
  a.store();
  await a.restore(2);
  await assert.rejects(a.replaceWorld(next),/重新读取/);
  assert.equal(attempts,1);
  tx.abort();
  await assert.rejects(aborted,/未替换/);
  assert.deepEqual(a.read(),{v:old,slot:1,refreshes:0,inert:false});
  fail = true;
  await assert.rejects(a.replaceWorld(next),/未替换/);
  assert.equal(tx.writes.size,0);
  assert.equal(a.read().v,old);
  fail = false;
  await assert.rejects(commitReplacement(db,1,old,next,2));
  assert.equal(tx.writes.size,0);
  const done = a.replaceWorld(next);
  assert.equal(a.read().v,old);
  tx.oncomplete();
  await done;
  assert.equal(a.read().refreshes,1);
  assert.equal(a.read().v.people[1].bond,33);
  assert.equal(a.read().v.chronicle.events.find(e=>e.kind==="met").md,0);
  assert.equal(tx.writes.get(411).people[1].bond,74);
  assert.equal(tx.writes.get(401).people[1].bond,33);
  assert.equal(a.read().inert,false);
  assert.equal(attempts,4);

  // Exercise the localStorage fallback with quota errors on each individual key.
  const primary="qitingEstate3401", backup="qitingEstate3411";
  for (const broken of [backup,primary,null]) {
    const slots = new Map([[primary,"original"],[backup,"earlier"]]);
    globalThis.localStorage = {
      getItem:key=>slots.get(key)??null,
      setItem(key,value){if(key===broken)throw Error("quota"); slots.set(key,value);},
      removeItem:key=>slots.delete(key),
    };
    const b = app(undefined,globalThis.localStorage,old);
    b.enable();
    if (broken) {
      await assert.rejects(b.replaceWorld(next),/未替换/);
      assert.equal(b.read().v,old);
      assert.equal(slots.get(primary),"original");
      assert.equal(slots.get(backup),"earlier");
    } else {
      await b.replaceWorld(next);
      assert.equal(JSON.parse(slots.get(primary)).people[1].bond,33);
      assert.equal(JSON.parse(slots.get(backup)).people[1].bond,74);
    }

    // Restore protects live progress even if the second write fails.
    const saved = JSON.stringify(world()), checkpoint = JSON.stringify(next);
    slots.set(primary,saved);
    slots.set(backup,checkpoint);
    const garden = app(undefined,globalThis.localStorage,old);
    garden.enable();
    await garden.restore(1,true);
    assert.equal(garden.read().inert,false);
    if (broken) {
      assert.equal(garden.read().v,old);
      assert.equal(garden.read().refreshes,0);
      assert.equal(slots.get(primary),saved);
      assert.equal(slots.get(backup),checkpoint);
    } else {
      assert.equal(JSON.parse(slots.get(primary)).people[1].bond,33);
      assert.equal(JSON.parse(slots.get(backup)).people[1].bond,74);
      await garden.restore(1,true);
      assert.equal(garden.read().v.people[1].bond,74);
      assert.equal(JSON.parse(slots.get(backup)).people[1].bond,33);
    }
  }
  // Switching slots must preserve progress even if quota is exceeded. Keep
  // the exact 76 (live) vs 20 (stored) regression, including retry and return.
  const live = world(), stale = world(), second = world();
  live.people[1].bond = 76;
  stale.people[1].bond = 20;
  second.people[1].bond = 10;
  const slots = new Map([[primary, JSON.stringify(stale)], ["qitingEstate3402",JSON.stringify(second)]]);
  let full = true, reads = 0;
  const local = {
    getItem(key){reads++;return slots.get(key) ?? null;},
    setItem(key,value){
      if (full && key === primary) throw Error("quota");
      slots.set(key,value);
    },
  };
  const switching = app(undefined,local,live);
  switching.enable();
  await switching.restore(2);
  assert.equal(switching.read().slot,1,"failed save switched away from live progress");
  assert.equal(switching.read().v.people[1].bond,76);
  assert.equal(switching.read().inert,false);
  assert.equal(reads,0);
  full = false;
  await switching.restore(2);
  assert.equal(switching.read().v.people[1].bond,10);
  await switching.restore(1);
  assert.equal(switching.read().v.people[1].bond,76);
  // A temporary world must be able to retry an unread slot without first writing it.
  const retry = app(undefined,local,world());
  await retry.restore(1);
  assert.equal(retry.read().v.people[1].bond,76);
  // An IDB put can be accepted but the surrounding transaction can still abort.
  const aborting = app(db,null,live);
  aborting.enable();
  const pending = aborting.restore(2);
  assert.equal(tx.writes.get(401).people[1].bond,76);
  assert.equal(aborting.read().inert,true);
  assert.equal(attempts,5,"read began before the write committed");
  tx.abort();
  await pending;
  assert.equal(attempts,5);
  assert.deepEqual(aborting.read(),{v:live,slot:1,refreshes:0,inert:false});

  // Moving furniture onto a resident must not consume the last good backup.
  const room = world(), prior = structuredClone(room.items);
  const editing = app(undefined,local,room);
  editing.enable();
  assert(editing.edit(() => { room.items[0].x = -16; }));
  assert.deepEqual(JSON.parse(slots.get(backup)).items,prior);
  assert.deepEqual(JSON.parse(slots.get(primary)).items,room.items);
  const savedBackup = slots.get(backup), savedMain = slots.get(primary);
  const accepted = structuredClone(room.items);
  editing.future.push(prior);
  assert.equal(editing.edit(() => Object.assign(room.items[0],{x:-18,z:3})),false);
  assert.deepEqual(room.items,accepted);
  assert.equal(slots.get(backup),savedBackup,"rejected edit overwrote the backup");
  assert.equal(slots.get(primary),savedMain);
  assert.deepEqual(editing.history,[prior]);
  assert.deepEqual(editing.future,[prior]);
  assert(editing.edit(() => { room.items[0].x = -15; }));
  assert.deepEqual(JSON.parse(slots.get(backup)).items,accepted);
  assert.deepEqual(editing.future,[]);
  console.log("Rejected furniture edit preserved both slots and undo/redo history.");
  console.log("Slot switch OK: quota, interrupted transaction, retry, read-only temporary world, and round trip.");
  console.log("Replacement OK: protected unread slot, aborted writes, timeout, quota, concurrent UI and pagehide, committed backup.");
}
test().catch(error=>{console.error(error);process.exitCode=1;});
