const assert=require("node:assert/strict");
const m={exports:{}};
new Function("module","exports",require("esbuild").buildSync({
 stdin:{contents:["life","household","keepsakes","studio-prints"].map(name=>'export * from "./src/'+name+'";').join("\n"),resolveDir:__dirname},
 bundle:true,write:false,platform:"node",format:"cjs"
}).outputFiles[0].text)(m,m.exports);
const {start,household,advanceHousehold,setSite,tidyHousehold,createKeepsakes}=m.exports;
const v=start();v.season=1;
const h=household(v), art=createKeepsakes();
const view=()=>art.root.children.filter(g=>g.visible).map(g=>g.name);
art.update(v);
assert.deepEqual(view(),[]);
for(const site of ["frame","fridge","vase","seasonal"])setSite(h,site,"allow");
advanceHousehold(v,100,false);
const before=structuredClone(v);
art.update(v);
for(const name of ["frame","fridge","vase","seasonal","parcel","book"])assert(view().includes(name),name);
assert.deepEqual(v,before,"drawing must not consume inventory");
for(const child of art.root.children) {
 assert(child.children.length>0);
 child.traverse(obj=>{
   if(!obj.isMesh)return;
   obj.geometry.computeBoundingBox();
   assert(Number.isFinite(obj.geometry.boundingBox.max.y));
 });
}
tidyHousehold(v);
art.update(v);
assert(!view().includes("book"));
assert(view().includes("frame"));
art.update(start());
assert.deepEqual(view(),[]);
console.log("3D displays OK: permissions, parcel, traces, tidy and garden isolation.");

// The print must cover the old relief, while the original wood frame remains
// visible. A smaller inset leaves the old mountain range floating underneath.
const prints=art.root.getObjectByName("frame");
const pictures=new Set();
for(const n of [1,2,3]){
 h.decor.frame.item=n;
 art.update(v);
 const meshes=prints.children.filter(o=>o.visible);
 assert.equal(meshes.length,1,"one print per display");
 const geo=meshes[0].geometry;
 geo.computeBoundingBox();
 const {min,max}=geo.boundingBox;
 assert(max.x-min.x>=1.95 && max.x-min.x<2.08,"fit the original frame width");
 assert(max.y-min.y>=2.30 && max.y-min.y<2.44,"old artwork fully covered");
 assert(prints.position.z+min.z > -10.455,"keep the original relief behind the print");
 pictures.add(geo);
}
assert.equal(pictures.size,3);
setSite(h,"frame","allow");
art.update(v);
assert(!prints.visible,"withdrawal exposes the original artwork");

// A digital drawing belongs to a resident's current workstation. The
// geometry advances with the logged creative activity, never a wall clock.
const { deskSketch } = m.exports;
const showSketch = deskSketch(0);
const desks = [new art.root.constructor(), new art.root.constructor()];
const painter = { active:{key:"user0",mode:"work"}, blend:0.2, leaving:false };
showSketch(desks,painter,1);
assert.equal(desks[0].children.length,0);
painter.blend=1;
showSketch(desks,painter,1);
const sheet=desks[0].children[0];
assert(sheet && sheet.isMesh);
const drawn=sheet.geometry.drawRange.count;
assert(drawn>0 && drawn%3===0);
showSketch(desks,painter,1);
assert.equal(sheet.geometry.drawRange.count,drawn,"pause keeps the same drawing");
showSketch(desks,painter,6);
assert.equal(sheet.geometry.drawRange.count,sheet.geometry.attributes.position.count);
assert(sheet.geometry.drawRange.count>drawn);
sheet.geometry.computeBoundingBox();
const bounds=sheet.geometry.boundingBox;
assert(bounds.max.x*sheet.scale.x<=.50 && bounds.max.y*sheet.scale.y<=.295);
assert(sheet.position.z>-.20,"screen is behind the drawing");
painter.active.key="user1";
showSketch(desks,painter,2);
assert(!desks[0].children.length && desks[1].children[0]===sheet);
painter.leaving=true;
showSketch(desks,painter,2);
assert(!desks[1].children.length);
painter.leaving=false;
painter.active={key:"pc0",mode:"type"};
showSketch(desks,painter,8);
assert(!desks[0].children.length);
console.log("Digital artwork OK: progression, pause, desk changes and departure.");
