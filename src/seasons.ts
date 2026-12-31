import * as T from "three";
import type { CameraSubject } from "./camera/spatial";
// Leaves sample the real crowns, so trunk layout and seasonal colour changes stay aligned.
export function atmosphere(
  scene: T.Scene,
  garden: T.Group,
  roof: T.Group,
  cam: T.PerspectiveCamera,
  mobile: boolean,
  subjects: readonly CameraSubject[],
) {
  const sky = new T.Mesh(
    new T.SphereGeometry(325, 36, 22),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: {
        high: { value: new T.Color() },
        low: { value: new T.Color() },
        mist: { value: new T.Color() },
        sun: { value: new T.Vector3() },
        power: { value: 0 },
        skyTime: { value: 0 },
        dusk: { value: 0 },
      },
      vertexShader: `varying vec3 path;
   void main(){path=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 path;uniform vec3 high,low,mist,sun;uniform float power,skyTime,dusk;
   float hash21(vec2 p){
      vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
      h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
   }
   float noise2(vec2 p){
      vec2 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash21(k),hash21(k+vec2(1,0)),f.x),mix(hash21(k+vec2(0,1)),hash21(k+1.),f.x),f.y);
   }
   void main(){vec3 d=normalize(path);float a=atan(d.z,d.x);
    float fade=1.-smoothstep(.15,.9,-d.y);
    float r=dot(d,sun);
    vec3 color=mix(low,high,smoothstep(-.08,.61,d.y));
    color+=power*vec3(1.,.78,.48)*(.64*pow(max(r,0.),20.)+2.5*pow(max(r,0.),1400.));
    if(d.y>.02){
      vec2 p=d.xz*vec2(2.7,4.6)/(d.y+.17)+vec2(.011*skyTime,0.);
      float vapour=.62*noise2(p)+.26*noise2(p*2.3)+.12*noise2(p*5.6);
      vec3 veil=mix(low,vec3(1.,.75,.49),power*.42);
      color=mix(color,veil,smoothstep(.49,.78,vapour)*.46*smoothstep(.02,.2,d.y));
      if(dusk>.1){
        vec2 coord=d.xz/(.5+d.y)*280.;
        float star=smoothstep(.995,1.,hash21(floor(coord)));
        color+=vec3(.76,.85,1.)*dusk*star*(1.-smoothstep(.08,.46,length(fract(coord)-.5)))*smoothstep(.12,.44,d.y);
      }
    }
    for(int i=0;i<4;i++){
      float t=float(i),f=4.+t*2.;
      float h=.105-.051*t+.044*sin(f*a+t*3.)+.026*cos(a*17.+t)+.009*sin(a*51.+1.3*t)+.003*cos(114.*a);
      color=mix(color,mix(low,mist,.46+.15*t),(1.-smoothstep(h-.005,h+.005,d.y))*fade);
    }
    color=mix(color,mix(mist,low,.52)*(.95+.017*sin(d.z*340.+a*18.)),1.-smoothstep(-.12,-.09,d.y));
    color=mix(color,low,smoothstep(.15,.92,-d.y)*.75);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const u = sky.material.uniforms;
  const climate = { value: new T.Vector3() },
    t = { value: 0 };
  let seed = 1043;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A full resolution 2K greyscale tile, generated offline from the same seed on each load.
  const n = mobile ? 512 : 2048,
    tile = new Uint8Array(n * n);
  for (let i = 0; i < tile.length; i++) tile[i] = rand() * 255;
  const micro = new T.DataTexture(tile, n, n, T.RedFormat);
  micro.wrapS = micro.wrapT = T.RepeatWrapping;
  micro.magFilter = T.LinearFilter;
  micro.minFilter = T.LinearMipmapLinearFilter;
  micro.generateMipmaps = micro.needsUpdate = true;
  let last = 0;
  for (const root of [garden, roof]) {
    for (const item of root.children as any[]) {
      if (!item.isMesh || !item.material.vertexColors || item.material.map)
        continue;
      const m = (item.material = item.material.clone());
      m.customProgramCacheKey = () => "GardenWeather3";
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, {
          conditions: climate,
          grain: { value: micro },
        });
        s.vertexShader =
          "varying vec3 terrainPoint;varying float cap;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nterrainPoint=(modelMatrix*vec4(position,1.)).xyz; cap=normal.y;",
          );
        s.fragmentShader =
          "varying vec3 terrainPoint;varying float cap;uniform vec3 conditions;uniform sampler2D grain;\n" +
          s.fragmentShader.replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
      vec2 coord=terrainPoint.xz;
      float bright=texture2D(grain,coord/54.).r;
      float speckle=texture2D(grain,coord/781.).r;
      float tufts=.35*cos(coord.x*2.5+sin(coord.y*1.2))*sin(coord.y*2.3)+.39*speckle+.32*bright;
      float turf=1.-step(.035,abs(terrainPoint.y-.01));
      float openSky=smoothstep(.15,.8,cap);
      diffuseColor.rgb*=1.+(tufts-.34)*mix(.18,.66,turf);
      float rain=conditions.x*openSky;
      roughnessFactor=mix(roughnessFactor,.19,rain*(.52+.48*speckle));
      diffuseColor.rgb*=1.-rain*.24;
      float ice=smoothstep(.42,.91,conditions.y+.12*tufts)*openSky;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.86,.89),ice);
      `,
          );
      };
    }
  }
  const atlas = document.createElement("canvas");
  atlas.width = atlas.height = 192;
  const g = atlas.getContext("2d")!;
  g.translate(96, 96);
  for (let i = 0; i < 9; i++) {
    g.rotate(2.39996);
    const length = 45 + rand() * 34;
    g.strokeStyle = "#9a9a9a";
    g.lineWidth = 1.7;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(7, -length * 0.45, 0, -length);
    g.stroke();
    for (let k = 0; k < 7; k++) {
      g.save();
      g.translate(3, -length * (0.25 + 0.118 * k));
      g.rotate((k % 2 ? 1 : -1) * (0.46 + rand() * 0.81));
      g.scale(0.74 + 0.42 * rand(), 0.83 + 0.38 * rand());
      g.fillStyle = ["#eee", "#b9b9b9", "#fff", "#929292"][
        Math.floor(rand() * 4)
      ];
      g.beginPath();
      g.moveTo(0, 1);
      g.quadraticCurveTo(-14, -8, 1, -26);
      g.quadraticCurveTo(13, -7, 0, 1);
      g.fill();
      g.strokeStyle = "#ffffff77";
      g.lineWidth = 0.95;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(1, -20);
      g.stroke();
      g.restore();
    }
  }
  const leaves = new T.CanvasTexture(atlas);
  const sprays: Array<{
    obj: T.Points<T.BufferGeometry, T.ShaderMaterial>;
    src: T.BufferAttribute;
    indices: number[];
  }> = [];
  garden.traverse((part: any) => {
    const low = part.parent.name === "Waterfront planting";
    if (!part.isMesh || (!low && !part.parent.name.startsWith("Canopy_season")))
      return;
    const input = part.geometry.attributes.position,
      colors = part.geometry.attributes.color;
    const indices = [],
      points = [];
    const speckle = (part.material = part.material.clone());
    speckle.customProgramCacheKey = () => "foliage-depth";
    speckle.onBeforeCompile = (s: any) => {
      s.uniforms.fogTree = { value: micro };
      s.vertexShader =
        "varying vec3 crown;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n crown=position;",
        );
      s.fragmentShader =
        "varying vec3 crown;uniform sampler2D fogTree;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
       vec2 q=crown.xz+crown.y*vec2(.71,.41);
       float shape=texture2D(fogTree,q/(${n}.0*.088)).r*.47+texture2D(fogTree,q/(${n}.0*.028)).r*.53;
       diffuseColor.rgb*=.41+.7*shape;
       if(shape<.245)discard;`,
        );
    };
    for (
      let i = 0;
      i < input.count;
      i += low ? (mobile ? 6 : 3) : mobile ? 18 : 6
    ) {
      const j = i + Math.floor(rand() * 3),
        k = j - (j % 3);
      if (k + 2 >= input.count) break;
      const a = rand(),
        b = (1 - a) * rand(),
        c = 1 - a - b;
      for (let u = 0; u < 3; u++)
        points.push(
          input.array[3 * k + u] * a +
            input.array[3 * (k + 1) + u] * b +
            input.array[3 * (k + 2) + u] * c +
            (rand() - 0.5) * 0.24,
        );
      indices.push(j);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(points.length), 3),
    );
    const material = new T.ShaderMaterial({
      uniforms: {
        leaf: { value: leaves },
        subjects: { value: [new T.Vector3(), new T.Vector3()] },
        clock: t,
        light: { value: 1 },
        vh: { value: innerHeight },
        leafSize: { value: low ? 0.59 : 1 },
        conditions: climate,
      },
      vertexColors: true,
      vertexShader: `uniform float clock,vh,leafSize;uniform vec3 conditions;varying vec3 rgb;
     uniform vec3 subjects[2];
     // Match each sightline in camera space. Leave background leaves intact.
     bool obscures(vec3 p, vec3 actor, float radius) {
       if (actor.z >= -.5 || p.z <= actor.z + .48 || p.z >= 0.) return false;
       float scale = p.z / actor.z;
       return distance(p.xy, actor.xy * scale) < radius + .95 * scale;
     }
     void main(){vec3 p=position;float k=sin(p.x*7.2+p.z*9.);p.x+=(.048+.096*conditions.x)*sin(clock*1.7+p.x*.8+p.z*.32+k*.5);
     vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
     float radius=leafSize*(.36+.13*k);
     gl_PointSize=clamp(vh*projectionMatrix[1][1]*radius/(-v.z),1.,110.);
     if(obscures(v.xyz,subjects[0],radius) || obscures(v.xyz,subjects[1],radius))
       gl_Position=vec4(2.,2.,2.,1.);
     rgb=mix(color,vec3(.85,.92,.97),.8*conditions.y)*(.93+k*.34);}`,
      fragmentShader: `uniform sampler2D leaf;uniform float light;varying vec3 rgb;
     void main(){vec4 l=texture2D(leaf,gl_PointCoord);if(l.a<.5)discard;
     gl_FragColor=vec4(l.rgb*rgb*light,1.);
     #include <colorspace_fragment>
     }`,
    });
    const obj = new T.Points(geo, material);
    obj.onBeforeRender = (renderer, _scene, camera) => {
      const centers = material.uniforms.subjects.value;
      for (let i = 0; i < centers.length; i++) {
        if (camera === cam && subjects[i])
          centers[i].copy(subjects[i].position).applyMatrix4(camera.matrixWorldInverse);
        else centers[i].set(0, 0, 0);
      }
      material.uniforms.vh.value =
        renderer.getRenderTarget()?.height || renderer.domElement.height;
    };
    obj.name = "Seasonal sprays";
    obj.raycast = () => {};
    sprays.push({ obj, src: colors, indices });
  });
  sprays.forEach(({ obj }) => garden.add(obj));
  let wet = 0,
    snow = 0,
    age = 0;
  return (
    time: number,
    dt: number,
    season: number,
    hour: number,
    weather: number,
    sun: T.Vector3,
  ) => {
    const dark = hour >= 19 || hour < 6,
      late = hour >= 16 && hour < 19;
    const rainy = weather === 1;
    wet = T.MathUtils.damp(wet, +rainy, rainy ? 2 : 0.14, dt);
    snow = T.MathUtils.damp(
      snow,
      weather === 2 ? 1 : season === 4 ? 0.72 : 0,
      weather === 2 ? 0.53 : 0.15,
      dt,
    );
    climate.value.set(wet, snow, season);
    sky.position.copy(cam.position);
    u.sun.value.copy(sun).normalize();
    u.sun.value.y *= 0.31;
    u.sun.value.normalize();
    u.skyTime.value = time;
    u.dusk.value = dark && !weather ? 0.73 : 0;
    u.power.value = dark || weather ? 0 : late ? 1.2 : 0.62;
    u.high.value.set(
      dark ? 0x112342 : rainy ? 0x778890 : late ? 0x759bb3 : 0x5b9ec9,
    );
    u.low.value.set(
      dark ? 0x394867 : rainy ? 0xd4ded9 : late ? 0xffd4a1 : 0xf7eee3,
    );
    u.mist.value.set(
      dark ? 0x172c3a : rainy ? 0x849992 : late ? 0x647e7f : 0x749d92,
    );
    t.value = time;
    age += dt;
    for (const { obj, src, indices } of sprays) {
      if (last !== season) {
        const target = obj.geometry.attributes.color;
        indices.forEach((k, i) =>
          target.setXYZ(i, src.getX(k), src.getY(k), src.getZ(k)),
        );
        target.needsUpdate = true;
      }

      obj.material.uniforms.light.value = dark ? 0.28 : rainy ? 0.86 : 1.21;
    }
    last = season;
  };
}
