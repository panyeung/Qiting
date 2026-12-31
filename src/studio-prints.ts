import * as T from "three";
import type { Walker } from "./travel";

// Reuse one drawing per resident, even in a garden with many desks.
// Parenting it to the occupied desk preserves scale, rotation and floor visibility.
export function deskSketch(resident: number) {
  let paper: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  return (items: T.Group[], w: Walker, elapsed: number) => {
    const key = w.active?.key;
    const desk = w.active?.mode === "work" && key.startsWith("user") &&
      w.blend === 1 && !w.leaving ? items[Number(key.slice(4))] : undefined;
    if (!desk) {
      if (paper?.parent) paper.removeFromParent();
      return;
    }
    if (!paper) {
      paper = new T.Mesh(landscape(resident), new T.MeshBasicMaterial({vertexColors:true}));
      paper.name = "Digital sketch";
      paper.position.set(0, 1.24, -.19);
      paper.scale.set(.24, .24, .24);
    }
    if (paper.parent !== desk) desk.add(paper);
    // Reveal complete triangles in drawing order up to the solo memory threshold.
    const geo = paper.geometry, total = geo.getAttribute("position").count;
    const progress = T.MathUtils.clamp(elapsed / 6, 0, 1);
    geo.setDrawRange(0, 12 + 3 * Math.floor((total - 12) / 3 * progress));
  };
}

// A fixed mount in front of the existing relief. Three colored paper prints
// share one material. Hiding this group reveals the unmodified original.
export function studioPrints(root: T.Group) {
  const holder = new T.Group();
  holder.name = "frame";
  holder.position.set(22, 1.86, -10.43);
  holder.visible = false;
  root.add(holder);
  const ink = new T.MeshStandardMaterial({vertexColors:true, roughness:.9});
  for (let theme = 0; theme < 3; theme++) {
    const geometry = landscape(theme);
    const sheet = new T.Mesh(geometry, ink);
    sheet.visible = false;
    sheet.receiveShadow = true;
    holder.add(sheet);
  }
  return (variant: number) => {
    holder.visible = variant > 0;
    holder.children.forEach((sheet,i)=>sheet.visible = variant === i+1);
  };
}

function landscape(theme: number) {
  const points: number[] = [], pigments: number[] = [];
  const tone = new T.Color();
  function tri(c:number, z:number, x:number, y:number, a:number, b:number, u:number, v:number) {
    tone.setHex(c);
    for(let i=0;i<3;i++) pigments.push(tone.r,tone.g,tone.b);
    if ((a-x)*(v-y)-(b-y)*(u-x)<0) points.push(x,y,z,u,v,z,a,b,z);
    else points.push(x,y,z,a,b,z,u,v,z);
  }
  function block(c:number,z:number,x:number,y:number,w:number,h:number) {
    tri(c,z,x,y,x+w,y,x,y+h);
    tri(c,z,x+w,y,x+w,y+h,x,y+h);
  }
  function disc(c:number,z:number,x:number,y:number,r:number,n=40) {
    for(let i=0;i<n;i++) {
      const a=2*Math.PI*i/n, b=2*Math.PI*(i+1)/n;
      tri(c,z,x,y,x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b));
    }
  }
  const night=theme===2, field=theme===1;
  const dark=night?0x11243a:0x244d4b;
  const cream=0xffedcc, sky=[0xaedbd3,0xffc59d,0x294367][theme];
  const sun=night?cream:field?0xffeb94:0xec7d53;
  block(cream,0,-1,-1.18,2,2.36);
  block(sky,.002,-.87,-.96,1.74,1.98);
  const xSun = field ? -.28 : .28;
  disc(sun,.004,xSun,.54,night?.21:.26);
  if (night) {
    for (let k=0;k<21;k++) {
      const x=Math.sin(k*41)*.77,y=.22+.73*((k*13)%23)/23;
      if (Math.hypot(x-xSun,y-.54)>.27) disc(cream,.006,x,y,k%2?.009:.015,6);
    }
  } else {
    for (let i=0;i<3;i++) {
      const x = (field ? .52 : -.52) + .14*i, y = .66-.07*i+.037*(i%2);
      for(const d of [-1,1]) tri(dark,.006,x,y,x+.085*d,y+.055,x,y+.027);
    }
  }
  for (let j=0;j<3;j++) {
    const hill=(x:number)=>.06-.14*j+.135*Math.sin(3.1*x+j*1.9+theme)+.035*Math.cos(6*x+theme);
    const color = [[0x83b5ad,0x497874,dark],[0xd7907f,0x93605e,0x416455],[0x686798,0x39466f,dark]][theme][j];
    const z=.008+j*.002;
    for(let i=0;i<32;i++) {
      const x=-.87+1.74*i/32, b=x+1.74/32;
      tri(color,z,x,-.96,b,-.96,b,hill(b));
      tri(color,z,x,-.96,b,hill(b),x,hill(x));
    }
  }
  if (field) {
    for(let i=0;i<23;i++) {
      const x=.78*Math.sin(i*13), y=-.54-.34*((i*7)%23)/23;
      const r=.026+.024*(i%4)/3;
      block(0x9bb26a,.014,x-.005,-.96,.01,y+.96);
      disc([0xffac8f,cream,0xf5be5e][i%3],.016,x,y,r,12);
      disc(0xa9522e,.018,x,y,r*.39,8);
    }
  } else {
    block(night?0x2b506f:0x68aaa6,.014,-.87,-.39,1.74,-.57);
    for(let i=0;i<10;i++) {
      const w=.27-.016*i+.08*Math.sin(i);
      block(i%2 ? sun : cream,.016,xSun-w/2+.055*Math.sin(i*2),-.45-i*.05,w,.013);
    }
    for(const x of [-.74,-.56,-.37,.75]) {
      const y=-.86, h=Math.abs(x)*.93;
      block(dark,.018,x-.015,y,.03,h);
      for(let k=0;k<3;k++) {
        const base=y+h*(.13+.2*k), r=.125-k*.018;
        tri(dark,.02,x-r,base,x+r,base,x,base+h*.51);
      }
    }
  }
  block(0xbc4d34,.022,.66,-1.112,.102,.102);
  block(cream,.024,.677,-1.074,.069,.012);
  block(cream,.024,.706,-1.097,.012,.068);
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(pigments,3));
  geo.computeVertexNormals();
  return geo;
}
