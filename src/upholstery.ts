import { surface } from "./pond-mirror";
import * as T from "three";
import { teabowl } from "./fur";
import type { Walker } from "./travel";

const ticks = { value: 0 },
  rain = { value: 0 },
  breeze = { value: 1 };
const seats = { value: [new T.Vector4(), new T.Vector4()] };
const baths = { value: [new T.Vector4(), new T.Vector4()] };

// Compact tiling albedo + relief for linen and varnished cedar. Both are
// authored locally and remain ordinary embedded textures in static exports.
function finish(wood: boolean) {
  const n = 512,
    data = new Uint8Array(n * n * 4),
    normals = new Uint8Array(data.length);
  const wave = Math.sin,
    tau = Math.PI * 2;
  let seed = 2203;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * tau,
        v = (y / n) * tau,
        i = (x + y * n) * 4;
      let z;
      if (wood) {
        const grain =
          v * 31 + 3 * wave(u + 3 * wave(v * 2)) + 0.8 * wave(3 * u + 6 * v);
        z =
          220 +
          15 * wave(grain) +
          9 * wave(2 * grain + 0.7 * wave(3 * u)) +
          13 * wave(11 * v + 2 * wave(u)) +
          4 * wave(5 * grain + 2 * wave(7 * u)) +
          noise() * 13;
      } else {
        const weft = wave(u * 64),
          warp = wave(v * 64),
          lift = wave(u * 32) * wave(v * 32);
        z =
          221 +
          noise() * 19 +
          6 * wave(128 * u + wave(128 * v)) +
          14 * (lift < 0 ? weft : warp) +
          6 * wave(3 * v + wave(4 * u)) -
          20 * Math.max(0, -weft) * Math.max(0, -warp);
      }
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, z);
      data[i + 3] = 255;
    }
  const height = (x: number, y: number) =>
    data[((x & (n - 1)) + n * (y & (n - 1))) * 4];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (x + n * y) * 4;
      normals[i] = 128 + height(x - 1, y) - height(x + 1, y);
      normals[i + 1] = 128 + height(x, y - 1) - height(x, y + 1);
      normals[i + 2] = 252;
      normals[i + 3] = 255;
    }
  function tile(bytes: Uint8Array) {
    const t = new T.DataTexture(bytes, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.setScalar(wood ? 0.58 : 1.9);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 2;
    t.needsUpdate = true;
    return t;
  }
  const m = new T.MeshPhysicalMaterial({
    name: wood ? "Cedar satin" : "Washed linen",
    vertexColors: true,
    map: tile(data),
    normalMap: tile(normals),
    roughness: wood ? 0.56 : 0.89,
    clearcoat: wood ? 0.18 : 0,
    clearcoatRoughness: 0.45,
    sheen: wood ? 0 : 0.26,
    sheenColor: 0xffead5,
    sheenRoughness: 0.8,
  });
  m.map.colorSpace = T.SRGBColorSpace;
  m.normalScale.setScalar(wood ? 0.37 : 0.54);
  return m;
}

export const timber = finish(true),
  linen = finish(false);
export const woods = new Set([
  0x673e2b, 0xb67a4f, 0xb57544, 0x573825, 0xc98e58, 0x995330, 0xd69960,
  0x54352c,
]);

// A bowl on its saucer is replaced by the matching hand prop once seated.
const saucers: T.Group[] = [];
export function placeTea(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  side: number,
) {
  const g = new T.Group();
  g.name = "Matcha setting " + side;
  g.position.set(x, y, z);
  teabowl(g, side === 1);
  parent.add(g);
  saucers[side] = g;
}

// Use eased contact weights from Travel. A resting body loads a longer strip
// of mattress than a seated one. An empty cushion regains its shape gradually.
export function surfaceFrame(
  t: number,
  dt: number,
  walkers: Walker[] = [],
  weather = 0,
) {
  ticks.value = t;
  rain.value +=
    ((weather === 1 ? 1 : 0) - rain.value) * (1 - Math.exp(-3 * dt));
  breeze.value = weather === 1 ? 1.55 : weather === 2 ? 0.75 : 1;
  saucers.forEach((g, side) => {
    const use = walkers.find((w) => w.active?.key === "matcha" + side);
    const hand = use ? T.MathUtils.smoothstep(use.blend, 0, 1) : 0;
    const size = 1 - T.MathUtils.smoothstep(hand, 0.62, 0.8);
    g.visible = size > 0.001;
    g.scale.setScalar(Math.max(0.001, size));
  });
  for (let i = 0; i < 2; i++) {
    const actor = walkers[i],
      active = actor?.active;
    const seat = seats.value[i],
      bath = baths.value[i];
    const w = active ? T.MathUtils.smoothstep(actor.blend, 0.52, 1) : 0;
    const contact = active?.mode === "soak";
    const seated =
      active && ["sit", "tea", "eat", "type", "lie"].includes(active.mode);
    if (seated) {
      const offset = active.mode === "lie" ? 0.98 : 0;
      seat.set(
        active.target.x - offset * Math.sin(active.yaw),
        active.y,
        active.target.z - offset * Math.cos(active.yaw),
        seat.w,
      );
    }
    seat.w +=
      ((seated ? w : 0) - seat.w) * (1 - Math.exp(-dt * (seated ? 9 : 4)));
    if (contact) {
      bath.x = active.target.x;
      bath.y = active.target.z;
      bath.z = active.y;
    }
    bath.w +=
      ((contact ? w : 0) - bath.w) * (1 - Math.exp(-dt * (contact ? 5 : 1.65)));
  }
}

export const upholstery = linen.clone();
upholstery.name = "Padded cotton";
upholstery.onBeforeCompile = (s) => {
  s.uniforms.loads = seats;
  s.vertexShader =
    "uniform vec4 loads[2]; varying float contactAO;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    vec3 here=(modelMatrix*vec4(transformed,1.)).xyz;
    contactAO=0.;
    for(int k=0;k<2;k++){
      vec3 delta=here-loads[k].xyz;
      float bed=step(.38,loads[k].y-here.y);
      vec2 spread=delta.xz*mix(1.,.78,bed);
      float pressure=exp(-dot(spread,spread)*3.95)*
        (1.-smoothstep(.36,.78,abs(delta.y)))*loads[k].w;
      contactAO+=pressure;
    }
    transformed.y-=.042*contactAO/max(.6,length(modelMatrix[1].xyz));`,
    );
  s.fragmentShader =
    "varying float contactAO;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    diffuseColor.rgb*=1.-.56*min(contactAO,1.);`,
    );
};

// Cuboid topology with a softly rounded perimeter and a convex upper pad.
// Retain vertices across flat faces so compression reaches the centre.
export function padGeometry() {
  const g = new T.BoxGeometry(1, 1, 1, 16, 5, 12),
    p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k) * 2,
      y = p.getY(k) * 2,
      z = p.getZ(k) * 2;
    const a = Math.pow(
      Math.pow(x, 8) + Math.pow(y, 8) + Math.pow(z, 8),
      -1 / 8,
    );
    const crown = 0.17 * Math.max(0, y) * (1 - x * x) * (1 - z * z);
    const wrinkles = 0.014 * Math.sin(19 * x + 6 * z) * (x * x + z * z);
    p.setXYZ(k, 0.5 * x * a, 0.5 * y * a + crown + wrinkles, 0.5 * z * a);
  }
  g.computeVertexNormals();
  return g;
}

// A folded plane with a weighted top rail. The white crest and lower hem
// are vertex dyed, so they move with each split panel and survive GLB export.
const drape = linen.clone();
drape.name = "Woven noren";
drape.side = T.DoubleSide;
drape.onBeforeCompile = (s) => {
  s.uniforms.ticks = ticks;
  s.uniforms.breeze = breeze;
  s.vertexShader =
    "uniform float ticks,breeze;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    float loose=pow(max(0.,1.-uv.y),1.7);
    float wind=sin(ticks*1.5 + modelMatrix[3].x*1.4 + uv.x*2.5 - loose*.9);
    transformed.z+=loose*breeze*(.043*wind+.017*sin(3.*ticks+uv.x*9.));
    transformed.x+=loose*breeze*.014*wind;
    transformed.y+=loose*.014*wind*wind;`,
    );
};

export function panel(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tint: number,
  noren = false,
) {
  const g = new T.PlaneGeometry(w, h, noren ? 74 : 20, noren ? 30 : 16);
  const p = g.attributes.position,
    uv = g.attributes.uv;
  const colors = new Float32Array(3 * p.count),
    base = new T.Color(tint),
    trim = new T.Color(0xffecc7);
  for (let k = 0; k < p.count; k++) {
    const u = uv.getX(k),
      v = uv.getY(k),
      a = p.getX(k),
      b = p.getY(k);
    const fold = Math.sin(Math.PI * 8 * u + 0.32 * v);
    p.setZ(k, 0.038 * fold + (0.029 + 0.013 * fold) * (1 - v) ** 2);
    p.setY(k, b + 0.014 * fold * (1 - v));
    const crest = noren
      ? 1 -
        T.MathUtils.smoothstep(Math.abs(Math.hypot(a, b) - 0.121), 0.009, 0.026)
      : 0;
    const hem = v > 0 && v < 0.065;
    base
      .clone()
      .lerp(trim, hem ? 0.46 : 0.98 * crest)
      .multiplyScalar(0.93 + 0.07 * fold)
      .toArray(colors, 3 * k);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, drape);
  mesh.position.set(x, y, z);
  mesh.name = noren ? "Split noren" : "Window linen";
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export function waterSurface(mat: T.MeshStandardMaterial, thermal: boolean) {
  mat.name = thermal ? "Hinoki spring" : "Garden lake";
  mat.roughness = thermal ? 0.17 : 0.21;
  mat.metalness = thermal ? 0.24 : 0.19;
  mat.envMapIntensity = 1.2;
  mat.customProgramCacheKey = () => (thermal ? "spring2" : "lake43");
  mat.onBeforeCompile = (s) => {
    s.uniforms.ticks = ticks;
    s.uniforms.baths = baths;
    if (!thermal) Object.assign(s.uniforms, surface);
    s.uniforms.rain = rain;
    s.vertexShader =
      "varying vec3 lakePoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlakePoint=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      (thermal
        ? ""
        : "uniform sampler2D lakeImage;uniform mat4 lakeVP; uniform float lakeMix;\n") +
      "varying vec3 lakePoint; uniform vec4 baths[2];uniform float ticks,rain;\n" +
      s.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
      vec2 pool=lakePoint.xz;
      float t=ticks;
      float a=sin(dot(pool,vec2(1.9,10.3))+1.4*t+sin(pool.x*4.+.72*t));
      float b=sin(dot(pool,vec2(6.2,4.1))-.95*t+1.1*cos(pool.y*2.2));
      float c=cos(dot(pool,vec2(-2.3,23.4))+2.3*t);
      vec2 slope=vec2(.026*b+.014*a, .034*a+.012*c);
      diffuseColor.rgb*=.94+.057*(a+b)+.028*c;
      ${
        thermal
          ? `
      for(int k=0;k<2;k++){
        vec2 d=pool-baths[k].xy;
        float r=length(d);
        float wave=sin(18.*r-4.*t+float(k)*1.7+.34*a);
        float fall=baths[k].w*exp(-1.08*max(r-.48,0.));
        slope+=d/max(r,.01)*wave*.115*fall;
        diffuseColor.rgb*=1.+fall*(.21*wave-.24*exp(-r*r*2.7));
      }`
          : `
      // Ring radius stays within its cell. Filter distant ripples before shading.
      float fine=1.-smoothstep(.025,.095,length(fwidth(pool)));
      if(rain>.005 && fine>.001){
        vec2 cell=pool*1.24;
        vec2 key=floor(cell);
        vec3 seed=fract(vec3(key.xyx)*vec3(.1031,.1030,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        vec3 rnd=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 dr=fract(cell)-.5-.32*(rnd.xy-.5);
        float r=length(dr);
        float age=fract(t*(1.1+rnd.y*.6)+rnd.z);
        float band=r-.32*age;
        float ring=sin(band*105.)*exp(-420.*band*band)*(1.-age);
        slope+=.13*rain*fine*ring*dr/max(r,.007);
      }`
      }
      vec3 wetN=normalize(vec3(slope.x,1.,slope.y));
      if(dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.))>.6) normal=normalize(mat3(viewMatrix)*wetN);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      // Intersect a reflected view ray with a simplified silhouette of each
      // bather. Distortion follows the very same normals as the environment map.
      ${
        thermal
          ? `
      vec3 ray=reflect(normalize(lakePoint-cameraPosition),wetN);
      for(int k=0;k<2;k++){
        vec2 aim=baths[k].xy-pool;
        float along=dot(aim,ray.xz)/max(dot(ray.xz,ray.xz),.001);
        float height=ray.y*along+lakePoint.y-baths[k].z;
        float side=length(aim-ray.xz*along);
        float profile=length(vec2(side,max(0.,height-1.32)));
        float shape=1.-smoothstep(.34,.51,profile);
        float mask=shape*smoothstep(0.,.42,along)*(1.-smoothstep(.5,2.4,along))*baths[k].w;
        vec3 tint=k==0?vec3(.96,.80,.55):vec3(.95,.51,.62);
        float lit=dot(outgoingLight,vec3(.33,.49,.18));
        outgoingLight=mix(outgoingLight,tint*(.17+lit*1.24),mask*.42);
      }`
          : `
       vec3 vista=normalize(cameraPosition-lakePoint);
       float rim=pow(1.-clamp(dot(vista,wetN),0.,1.),5.);
       if(lakeMix>.0 && lakePoint.y>.183){
         vec4 projected=lakeVP*vec4(lakePoint,1.);
         vec2 st=projected.xy/max(.001,projected.w)*.5+.5;
         st+=slope*vec2(.088,.19)*(.5+.5*fine);
         vec2 margin=min(st,1.-st);
         float fade=smoothstep(0.,.035,min(margin.x,margin.y))*step(.001,projected.w);
         vec3 mirror=texture2D(lakeImage,st).rgb;
         outgoingLight=mix(outgoingLight*vec3(.68,.78,.84),mirror*vec3(.91,.98,1.),
            fade*(.31+.57*rim+.13*(1.-vista.y)));
       }
       float crest=smoothstep(.78,1.,.5+.23*a+.17*b+.15*c);
       outgoingLight*=vec3(1.)+vec3(.09,.18,.24)*rim+.09*crest*(1.-rain);
      `
      }
      #include <opaque_fragment>`,
        );
  };
}
