// Diagnostic close-ups. Use the production meshes and hand poses with a
// fixed, neutral light, camera and synthetic garden. No saves or network.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");

const shots = {
  wall:[[22,1.9,-6.7],[22,1.86,-10.4],41],
  meadow:[[22,1.9,-6.7],[22,1.86,-10.4],41],
  moon:[[22,1.9,-6.7],[22,1.86,-10.4],41],
  table:[[14.45,1.86,11.75],[13.45,1.12,10.22],41],
  kitchen:[[15,2.48,-10.7],[15.42,2.5,-12.57],38],
  door:[[5.95,3.15,-2.1],[5.35,3.43,-4.85],47],
  studio:[[22,2.34,-2.6],[22,1.57,-6.26],43],
  supply:[[21.92,1.25,-5.7],[22,1.20,-8.2],55],
};
const motion = {};
for(const prefix of ["joint","quiet","nearby","sleep"]) {
  for (let i=0;i<3;i++) motion[prefix+i] = prefix==="sleep" ?
    [[12.22,7.18,-6.45],[12.2,5.50,-9.83],53] : prefix==="nearby" ?
    [[10.36,2.62,-.28],[10.47,1.64,-3.6],43] : shots.studio;
  if(prefix==="nearby") motion.drawing=[[8.55,3.05,-5.9],[10.52,1.66,-3.36],42];
}
const source = `
import * as T from "three";
import { world, furniture } from "./src/art";
import { lighting,ready } from "./src/estate";
import { start,kinds } from "./src/life";
import { point,height } from "./src/nav";
import { Travel, walkPace } from "./src/travel";
import { companionGlance,invite } from "./src/companionship";
import { actor } from "./src/plush";
import { studioGlance } from "./src/studio-glance";
import { household, setSite, sites, advanceHousehold } from "./src/household";
import { deskSketch } from "./src/studio-prints";
import { createKeepsakes } from "./src/keepsakes";

const scene = new T.Scene(), cam = new T.PerspectiveCamera(42,16/10,.045,14);
const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(640,400);
const sun = new T.DirectionalLight(0xfff4e2,1.9);
sun.position.set(-2,5,3);
scene.add(world, sun, new T.HemisphereLight(0xfff8ed,0xe2b68c,1.9));
scene.background=new T.Color(0xc7dede);
lighting(false,false,1);
const v=start();
v.season=1;
v.hour=14;
const h=household(v);
for(const k of sites)setSite(h,k,"allow");
advanceHousehold(v,105,false);
const keepsakes=createKeepsakes();
scene.add(keepsakes.root);
keepsakes.update(v);
const t=new Travel(v);
v.routine.mode=2;
t.pair(["atelier0","atelier1"]);
for(let i=0;i<1400 && t.rhythm.jointTime<2.4;i++)t.tick(.1);
if(t.rhythm.joint!==6)throw Error("No paired studio visit");
let visit;
let desk;
const sketch=deskSketch(1);
function take(prefix,n) {
  if(!n) {
    if(desk) scene.remove(desk);
    const life=start();
    life.routine.mode=2;
    life.hour=15;
    if(prefix==="nearby"){
      life.routine.mode=0;
      life.routine.soon=120;
      const item = { k:3,x:11,z:-3.5,l:0,a:Math.PI,col:"#b16b43",size:.6 };
      life.items.push(item);
      desk=furniture(kinds[item.k],item.col);
      desk.position.set(item.x,height(point(item.x,item.z,item.l)),item.z);
      desk.rotation.y=item.a;
      desk.scale.setScalar(item.size);
      scene.add(desk);
      const seats=new Travel(life).options;
      const chosen=[seats.find(a=>a.key==="tea"),seats.at(-1)];
      life.people.forEach((person,i)=>{
        person.location={...chosen[i].dock,seat:chosen[i].key,manual:false};
        person.left=60;
      });
    }
    visit=new Travel(life);
    if(prefix==="sleep") {
      visit.use(1,"bed1",true);
      for(let k=0;k<1200 && visit.walkers[1].blend<1;k++)visit.tick(.1);
      if(visit.walkers[1].active?.mode!=="lie")throw Error("No sleeper");
      visit.walkers[0].pos={x:10.7,z:-8.85,l:1};
      if(!visit.request(0,8,null,{x:14.2,z:-8.85,l:1},true))throw Error("No free path");
    } else {
      if(prefix==="nearby"){
        for(let k=0;k<10;k++)visit.tick(.1);
        if(!invite(visit,7,()=>{}))throw Error("No tea and drawing visit");
      }
      else if(prefix==="quiet") invite(visit,6,()=>{});
      else visit.pair(["atelier1","atelier0"]);
      for(let k=0;k<1200 && !visit.walkers.every(w=>w.blend===1);k++) visit.tick(.1);
      if(!visit.walkers.every(w=>w.blend===1))throw Error("Missing partner");
    }
  }
  const frames=prefix==="sleep"?[20,70,64]:prefix==="joint"?[64,80,145]:[49,66,137];
  for(let i=0;i<frames[n];i++)visit.tick(1/60);
  const [a,b]=visit.walkers;
  if(prefix==="sleep" && (!a.walk || walkPace(a,b,false)>=1 || b.active?.mode!=="lie"))
    throw Error("Expected soft footsteps");
  if(prefix==="quiet" && visit.v.companion?.session?.kind!=="desks")
    throw Error("Expected independent desk activities");
  if(prefix==="nearby" && visit.v.companion?.session?.kind!=="nearby")
    throw Error("Expected tea and drawing");
  return visit;
}
const residents=[actor(0,.5),actor(1,.5)];
for (const a of residents) scene.add(a.p);
window.proof=async (name,[eye,target,fov])=>{
 await Promise.all(ready);
 h.decor.frame.item = name==="moon" ? 3 : name==="meadow" ? 2 : 1;
 keepsakes.update(v);
 const targetShot=/^(joint|quiet|nearby|sleep)([0-2])$/.exec(name==="drawing"?"nearby2":name);
 const trip=name==="drawing" ? visit : targetShot ? take(targetShot[1],Number(targetShot[2])) : t;
 if(targetShot?.[1]==="nearby") {
   const desks=[];
   desks[trip.v.items.length-1]=desk;
   sketch(desks,trip.walkers[1],trip.rhythm.elapsed[1]);
 }
 residents.forEach((a,i)=>{
  const w=trip.walkers[i], q=w.actual;
  if (targetShot) {
    const time=trip.v.mind.elapsed;
    a.p.visible=true;
    a.p.position.set(q.x,q.y,q.z);
    a.p.rotation.y=w.heading;
    a.pose(w.walk?1:0,w.walk?(w.stride/.78)%1:time%4,1,true);
    a.contact(w.active?.mode||"",w.blend,time+i*.36,()=>0,w.walk);
    const turn=studioGlance(trip,i,false)||companionGlance(trip,i);
    if(turn)a.glance(turn,trip.v.companion?.session?.elapsed??trip.rhythm.jointTime);
    return;
  }
  const walk=name==="supply" && i===1;
  a.p.visible=walk || name==="studio";
  if(!a.p.visible)return;
  a.p.position.set(q.x,q.y,q.z);
  if(walk)a.p.position.set(22,.28,-8.2);
  a.p.rotation.y=walk ? -.28 : w.heading;
  a.pose(walk?1:0,walk ? .32 : .23,1,true);
  a.contact(walk?"carry":"type",1,2.4+i*.36,()=>0,walk);
  if(!walk)a.glance(studioGlance(t,i,false),t.rhythm.jointTime);
 });
 cam.position.fromArray(eye);
 cam.lookAt(...target);
 cam.fov=fov;
 cam.updateProjectionMatrix();
 renderer.render(scene,cam);
 return renderer.domElement.toDataURL("image/png").split(",")[1];
};
`;
(async()=>{
  const out=process.env.QITING_EVIDENCE || "artifacts/fixtures";
  fs.mkdirSync(out,{recursive:true});
  const bundle=buildSync({stdin:{contents:source,resolveDir:__dirname},bundle:true,write:false}).outputFiles[0].text;
  const b=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",
    args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
  try{
    const p=await b.newPage();
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.route("**/*",r=>{
      const u=new URL(r.request().url());
      if (u.origin!=="http://localhost") return r.abort();
      if (u.pathname==="/") return r.fulfill({contentType:"text/html",body:"<!doctype html><title>Fixture check</title>"});
      if(/^\/maps\/[a-z0-9_]+\.jpg$/.test(u.pathname))return r.fulfill({path:path.join("dist",u.pathname)});
      return r.abort();
    });
    await p.goto("http://localhost/");
    await p.evaluate(()=>window.QitingBoot={mobile:true,safe:true});
    await p.addScriptTag({content:bundle});
    assert.deepEqual(errors,[]);
    const hashes = new Set();
    for(const pair of Object.entries(process.argv.includes("--motion") ? motion : shots)){
      const png=Buffer.from(await p.evaluate(args=>window.proof(...args),pair),"base64");
      assert.equal(png.readUInt32BE(16),640);
      assert(png.length>7000);
      const hash=require("node:crypto").createHash("sha256").update(png).digest("hex");
      assert(!hashes.has(hash), "Duplicate diagnostic view " + pair[0]);
      hashes.add(hash);
      fs.writeFileSync(path.join(out,pair[0]+".png"),png);
      console.log(pair[0],png.length);
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
