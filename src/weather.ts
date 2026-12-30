import * as T from "three";
import { covered, wingAt } from "./layout";

// Shared clock freezes with the estate during tiled captures.
const air = { value: new T.Vector4() };
export function finish(
  m: T.MeshStandardMaterial,
  kind: "oak" | "stone" | "glass" | "plaster",
) {
  m.customProgramCacheKey = () => "estate43-" + kind;
  m.onBeforeCompile = (s) => {
    s.uniforms.air = air;
    s.vertexShader =
      "varying vec3 site;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsite=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "varying vec3 site;uniform vec4 air;\n" +
      s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
      float wet=air.y;
      ${
        kind === "stone"
          ? `
        float damp=(1.-smoothstep(.02,.74,site.y))*.38+wet*.55;
        diffuseColor.rgb*=1.-damp*vec3(.47,.38,.32);
        roughnessFactor=mix(roughnessFactor,.22,damp);
      `
          : kind === "plaster"
            ? `
        float rise=mod(site.y-.85,3.6);
        float seam=smoothstep(0.,.63,min(rise,3.6-rise));
        diffuseColor.rgb*=mix(vec3(.63,.54,.49),vec3(1.),.65*seam+.35);
      `
            : kind === "oak"
              ? `
        bool deck=(site.z>0. && site.z<2. && site.x>7.4 && site.x<16.8) ||
            (site.z> -2.91 && site.z<0. && site.x>1.5 && site.x<6.4) ||
            (site.x< -5.5 && site.x> -7.7 && abs(site.z+4.)<1.15);
        float coat=deck?wet:0.;
        diffuseColor.rgb*=vec3(.96,.91,.86)*(1.-.25*coat);
        roughnessFactor=clamp(roughnessFactor*(.75-.37*coat),.18,.82);
      `
              : `
        // Beads and staggered trails anchored in pane coordinates.
        float facing=abs(dot(normalize(vViewPosition),normalize(vNormal)));
        float edge=pow(1.-clamp(facing,0.,1.),3.);
        diffuseColor.a+=edge*.28;
        diffuseColor.rgb+=mix(vec3(.25,.44,.56),vec3(.09,.12,.18),air.z)*edge;
        bool interiorPane=(abs(site.x-12.)<.1 && site.z<-.1 && site.z> -4.4) ||
            (abs(site.x-13.24)<.1 && abs(site.z+5.31)<2. && site.y>4.5);
        if(wet>.001 && !interiorPane){
          vec2 pane=vec2(site.x+site.z,site.y);
          vec2 grid=pane*vec2(12.,2.9);
          float lane=fract(sin(floor(grid.x)*7.613)*1234.78);
          grid.y+=lane*39.+air.x*(.3+lane*.51);
          vec2 p=fract(grid)-.5;
          p.x+=.15*sin(5.*site.y+lane*17.);
          float bead=1.-smoothstep(.04,.145,length(p*vec2(1.,3.3)));
          float trail=(1.-smoothstep(.0,.061,abs(p.x)))*(1.-smoothstep(.06,.48,abs(p.y-.18)));
          float rainMark=wet*(bead+.39*trail)*(1.-smoothstep(.2,.83,length(fwidth(grid))));
          diffuseColor.a+=.33*rainMark;
          diffuseColor.rgb+=vec3(.29,.45,.6)*rainMark;
          roughnessFactor+=wet*.085;
        }
      `
      }
      `,
      );
  };
}

export function precipitation(scene: T.Scene, rand: () => number) {
  const count = 1450,
    seeds = new Float32Array(count * 3);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const x = rand() * 54 - 27,
      z = rand() * 37 - 18,
      phase = rand();
    // Reserve space for the maximum sideways drift and eaves at cutaways.
    if (
      wingAt(x, z, 0.71) >= 0 ||
      covered(x, z) ||
      covered(x - 0.51, z) ||
      covered(x + 0.51, z) ||
      (z > -14.8 && z < -2.36 && x > -6.6 && x < 16.68) ||
      (z >= -2.36 && z < 2.4 && x > 6.9 && x < 17.2)
    )
      continue;
    seeds.set([x, phase, z], 3 * n++);
  }
  const g = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry();
  g.setIndex(quad.index);
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 3));
  const mat = new T.ShaderMaterial({
    uniforms: { air, tint: { value: new T.Color() } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `attribute vec3 seed;uniform vec4 air;varying vec2 xy;varying float alpha;
      void main(){
        float rain=air.y,t=air.x;
        float y=12.*fract(seed.y-t*mix(.045+seed.y*.018,.69,rain));
        vec3 p=vec3(seed.x+.46*sin(t*.82+seed.z+y*.16),y,seed.z+.16*cos(seed.x+t*.53));
        vec4 v=modelViewMatrix*vec4(p,1.);
        float w=mix(.095,.012,rain)+min(.055,.0016*abs(v.z));
        vec3 axis=mix(vec3(0.,1.,0.),mat3(viewMatrix)*vec3(-.13,1.,0.),rain);
        v.xyz+=axis*position.y*mix(.12,.48,rain);
        v.xy+=normalize(vec2(axis.y+.0001,-axis.x))*position.x*w;
        xy=position.xy*2.;
        alpha=smoothstep(0.,.56,y)*(1.-smoothstep(10.,12.,y))*smoothstep(.75,3.,-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `uniform vec4 air;uniform vec3 tint;varying vec2 xy;varying float alpha;
      void main(){
        float a=(1.-smoothstep(.02,1.,dot(xy,xy)))*alpha*mix(.84,.5,air.y);
        gl_FragColor=vec4(tint*(1.-.48*air.z),a);
        #include <colorspace_fragment>
      }`,
  });
  const field = new T.Mesh(g, mat);
  field.frustumCulled = false;
  scene.add(field);
  return {
    climate(weather: number, season: number, night: boolean) {
      air.value.y = +(weather === 1);
      air.value.z = +night;
      field.visible = !!weather || season !== 2;
      mat.uniforms.tint.value.set(
        weather === 1
          ? 0xcbe5fa
          : weather === 2 || season === 4
            ? 0xffffff
            : season === 3
              ? 0xff983b
              : 0xffa4b8,
      );
    },
    tick(t: number, tier: number) {
      air.value.x = t;
      g.instanceCount = Math.floor(
        n *
          (tier === 0 ? 0.31 : tier === 1 ? 0.63 : 1) *
          (air.value.y ? 1 : 0.61),
      );
    },
  };
}
