import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { State } from "./life";
import { displayItems, sites } from "./household";
import { studioPrints } from "./studio-prints";

// These small objects sit on fixed fixtures. They never enter the editable
// furniture list, the navigation grid or the character animation timeline.
export function createKeepsakes() {
  const root = new T.Group();
  root.name = "Garden keepsakes";
  const palette = [0xf5d99c, 0xe98680, 0x62b6ae, 0xd58838, 0xa7d8ef];
  const wood = 0x784c35, paper = 0xffedcc, ink = 0x274746, green = 0x5b9264;
  const accent = -1;
  function object(name:string, x:number, y:number, z:number, draw: (
    box: Shape, oval: Shape,
  ) => void) {
    const group = new T.Group();
    group.position.set(x,y,z);
    group.name = name;
    group.visible = false;
    const base: T.BufferGeometry[] = [], colored: T.BufferGeometry[] = [];
    const shape = (round:boolean): Shape => (c,x,y,z,w,h,d,roll=0) => {
      const g:T.BufferGeometry = round ? new T.SphereGeometry(.5,12,8) : new T.BoxGeometry(1,1,1);
      g.scale(w,h,d).rotateZ(roll).translate(x,y,z);
      if (c===accent) colored.push(g);
      else {
        const tint = new T.Color(c);
        const count=g.getAttribute("position").count;
        const values=new Float32Array(3*count);
        for(let i=0;i<count;i++) tint.toArray(values,i*3);
        g.setAttribute("color",new T.BufferAttribute(values,3));
        base.push(g);
      }
    };
    draw(shape(false),shape(true));
    const tint = new T.MeshStandardMaterial({roughness:.67});
    for (const parts of [base,colored]) {
      if (!parts.length) continue;
      const geo = mergeGeometries(parts);
      const material = parts===base ? new T.MeshStandardMaterial({vertexColors:true,roughness:.76}) : tint;
      const mesh = new T.Mesh(geo, material);
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const p of parts) p.dispose();
    }
    root.add(group);
    return (variant:number) => {
      group.visible=!!variant;
      if (variant) tint.color.setHex(palette[variant] ?? palette[0]);
    };
  }
  type Shape = (color:number,x:number,y:number,z:number,w:number,h:number,d:number,roll?:number)=>void;
  const frame=studioPrints(root);
  // Miniature paper print for the left fridge door. Cloning the group
  // keeps the three paper geometries and their material shared with the wall.
  const postcard = root.getObjectByName("frame")!.clone();
  postcard.name = "project-print";
  postcard.position.set(14.78, 2.61, -12.525);
  postcard.scale.setScalar(.2);
  postcard.rotation.z = .075;
  root.add(postcard);
  const vase=object("vase",13.68,.83,10.2,(b,o)=>{
    o(0x94c1bc,0,.17,0,.29,.39,.27);
    o(ink,0,.32,0,.2,.071,.19);
    for (const i of [-1,0,1]) {
      const x=i*.18,y=.75-.09*Math.abs(i);
      b(green,x/2,.5,0,.017,.47,.02,-i*.42);
      o(green,x*.62,.48,0,.18,.07,.065,i*.62);
      for(let n=0;n<5;n++){
        const a=n*Math.PI*2/5;
        o(i?accent:paper,x+Math.sin(a)*.056,y+Math.cos(a)*.056,0,.09,.12,.06,-a);
      }
      o(0xf1bd54,x,y,.04,.081,.081,.039);
    }
  });
  const fridge=object("fridge",15.43,2.61,-12.525,(b,o)=>{
    b(paper,0,0,0,.4,.48,.021,-.1);
    b(accent,0,.04,.016,.32,.28,.02,-.1);
    for(const i of [-1,1]){
      const x=.073*i,c=i<0?paper:0xf1aca1;
      for(const j of [-1,1]) o(c,x+j*.041,.094,.035,.048,.048,.022);
      o(c,x,.04,.036,.135,.14,.033);
      for(const j of [-1,1]) o(ink,x+j*.027,.035,.055,.015,.022,.01);
    }
    o(0xba5a46,0,.222,.038,.093,.093,.054);
    b(wood,0,-.165,.021,.16,.012,.012,-.1);
  });
  const seasonal=object("seasonal",5.42,3.52,-4.70,(b,o)=>{
    b(wood,0,.19,0,.024,.43,.03);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      o(i%3 ? green:accent,.205*Math.cos(a),.205*Math.sin(a),.025,.17,.11,.1,a+.66);
    }
    o(accent,0,-.22,.1,.17,.13,.1);
    for(const i of [-1,1])b(accent,i*.065,-.33,.065,.06,.24,.024,i*.36);
  });
  const parcel=object("parcel",22,1.12,-5.25,(b,o)=>{
    b(accent,0,.17,0,.56,.34,.42);
    b(paper,0,.17,0,.075,.35,.426);
    b(paper,0,.17,0,.565,.354,.07);
    for(const i of [-1,1])o(paper,i*.08,.396,0,.2,.09,.085,i*.39);
  });
  const book=object("book",20.02,1.125,-5.55,b=>{
    b(wood,0,.048,0,.39,.09,.51);
    b(paper,.015,.048,0,.38,.055,.515);
    b(accent,0,.096,0,.39,.018,.51);
    b(paper,.03,.11,0,.205,.01,.065);
  });
  const cup=object("cup",12.97,1.81,-6.8,(b,o)=>{
    o(paper,0,.015,0,.39,.035,.39);
    o(accent,0,.14,0,.25,.26,.25);
    o(wood,0,.24,0,.19,.04,.19);
  });
  const toy=object("toy",11.5,2.04,-10.75,(b,o)=>{
    o(accent,0,.125,0,.28,.27,.28);
    for(const i of [-1,1]){
      o(accent,i*.09,.23,0,.108,.11,.11);
      o(ink,i*.05,.15,.128,.028,.032,.023);
    }
    o(paper,0,.091,.128,.096,.066,.042);
  });
  const displays={frame,vase,fridge,seasonal};
  function update(v:State) {
    const h=v.household, visible=displayItems(v);
    for(const key of sites) displays[key](visible[key] ? h!.decor[key].item : 0);
    postcard.visible = visible.frame && visible.fridge && h?.project?.stage === 2;
    if (postcard.visible)
      postcard.children.forEach((sheet, i) => sheet.visible = i + 1 === h.decor.frame.item);
    parcel(h?.plan==="wrapped"?1:0);
    book(h?.traces.book?2:0);
    cup(h?.traces.cup?3:0);
    toy(h?.traces.toy?1:0);
  }
  return {root,update};
}
