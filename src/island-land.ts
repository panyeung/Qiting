import * as T from "three";
import {
  elevation,
  shore,
  lake,
  sea,
  random,
  smooth,
  trail,
  length,
} from "./island-map";

const { sin, cos, min, max, abs, floor, hypot } = Math;
const palettes = [
  [0xe98f9b, 0xffc2bc, 0xf6dbce, 0x9dbc68, 0x75a975, 0x447e60],
  [0x307359, 0x629642, 0x98bf47, 0x509957, 0x74a645, 0x286952],
  [0xb94125, 0xdb5725, 0xf08c29, 0xeabc38, 0xb55323, 0x637c44],
  [0xc7d7dc, 0xf5f8f6, 0xb0c6ce, 0xfaf8e8, 0x9ebcbd, 0x638f86],
];
const grass = [0x92b963, 0x719e47, 0xb4a04d, 0xe5f2f3];
const vec = (x, y, z) => new T.Vector3(x, y, z);
const makeMesh = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => {
  const o = new T.Mesh(g, m);
  p.add(o);
  return o;
};
function surface() {
  // Adaptive grid. The central lake and gate use metre spacing.
  const axis = (z: boolean) => {
    const a: number[] = [];
    for (let v = -520; v <= 520; ) {
      a.push(v);
      v +=
        v >= (z ? -153 : -90) && v < (z ? 50 : 90)
          ? 1
          : v >= (z ? 402 : -120) && v < (z ? 460 : 120)
            ? 2
            : 5;
    }
    return a;
  };
  const xs = axis(false),
    zs = axis(true),
    n = xs.length;
  const pos: number[] = [],
    idx: number[] = [],
    base: number[] = [];
  for (const [j, z] of zs.entries())
    for (const [i, x] of xs.entries()) {
      const k = j * n + i,
        h = elevation(x, z);
      pos.push(x, h, z);
      base.push(
        0.96 +
          0.062 * sin(x * 0.078 + cos(z * 0.081)) +
          0.035 * cos(z * 0.13) +
          0.035 * sin(z * 1.81 + x * 2.93),
      );
      if (i && j) idx.push(k - n - 1, k - 1, k - n, k - n, k - 1, k);
    }
  const g = new T.BufferGeometry(),
    rgb = new T.BufferAttribute(new Float32Array(pos.length), 3);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", rgb);
  g.setIndex(idx);
  g.computeVertexNormals();
  function paint(season: number) {
    const lawn = new T.Color(grass[season - 1]),
      rock = new T.Color(season === 4 ? 0x889da4 : 0x797567);
    const c = new T.Color(),
      sand = new T.Color(season === 4 ? 0xcedbd9 : 0xefd49c);
    for (let k = 0; k < base.length; k++) {
      const h = pos[3 * k + 1],
        x = pos[3 * k],
        z = pos[3 * k + 2];
      const slope = g.attributes.normal.getY(k);
      c.copy(lawn).lerp(
        rock,
        max(1 - smooth(0.72, 0.94, slope), 0.75 * smooth(32, 81, h)),
      );
      c.lerp(sand, 1 - smooth(10, 27, shore(x, z)));
      if (h > 47)
        c.lerp(
          new T.Color(0xf0f5f0),
          smooth(season === 4 ? 45 : 78, season === 4 ? 69 : 97, h),
        );
      c.multiplyScalar(base[k]);
      rgb.setXYZ(k, c.r, c.g, c.b);
    }
    rgb.needsUpdate = true;
  }
  return { g, paint };
}
function water(p: T.Object3D, ocean: boolean) {
  const g = new T.PlaneGeometry(
    ocean ? 3600 : 134,
    ocean ? 3600 : 86,
    ocean ? 300 : 1,
    ocean ? 300 : 1,
  );
  g.rotateX(-Math.PI / 2);
  const a = g.attributes.position,
    depth = [];
  // Extend just the deep ocean, keeping the original shoreline tessellation.
  if (ocean) {
    const extend = (x: number) =>
      x + Math.sign(x) * Math.max(0, Math.abs(x) - 840) * 5;
    for (let i = 0; i < a.count; i++)
      a.setXYZ(i, extend(a.getX(i)), a.getY(i), extend(a.getZ(i)));
  }
  for (let i = 0; i < a.count; i++)
    depth.push(ocean ? shore(a.getX(i), a.getZ(i)) : 0);
  g.setAttribute("coast", new T.Float32BufferAttribute(depth, 1));
  const m = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      ice: { value: 0 },
      day: { value: 1 },
      ocean: { value: +ocean },
    },
    vertexShader: `attribute float coast; varying vec3 coord;void main(){
      coord=vec3(position.xz,coast);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `varying vec3 coord;uniform float clock,ice,day,ocean;
    void main(){
      vec2 p=coord.xy;
      float t=clock*.62;
      float w=sin(p.y*1.6+sin(p.x*.8+t)+t)+sin(p.x*.25-p.y*2.9+t*1.6);
      float detail=1.-smoothstep(.14,1.8,length(fwidth(p)));
      w*=detail;
      float edge=coord.z+1.35*w;
      vec3 col=mix(vec3(.025,.19,.275),vec3(.07,.61,.58),smoothstep(-76.,0.,edge));
      col=mix(vec3(.045,.38,.365),col,ocean);
      float swell=sin(dot(p,vec2(.018,.012))+1.76*sin(.024*p.y+t*.23)+t*.33);
      float shoal=cos(.014*p.x-.023*p.y+1.4*cos(.03*p.x)+.25*t);
      col+=vec3(.05,.065,.08)*(.42+.24*w+.14*swell+.10*shoal);
      col+=vec3(.004,.023,.026)*(swell*shoal)*ocean;
      float surf=smoothstep(-2.1,1.8,edge+sin(t*1.6)*2.)*ocean;
      col=mix(col,vec3(.85,1.,.93),surf*.87);
      col+=.21*smoothstep(1.81,1.98,w)/(1.+length(fwidth(p)));
      vec3 N=normalize(vec3(.093*sin(.57*p.x-1.4*p.y+t)+.047*cos(p.y*4.+t),
        1.,.081*sin(p.y*1.76-t+sin(p.x))+.055*cos(4.1*p.x+t)));
      vec3 V=normalize(cameraPosition-vec3(p.x,mix(0.,-4.5,ocean),p.y-85.*(1.-ocean)));
      float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec3 sky=mix(vec3(.33,.64,.73),vec3(.94,.91,.72),fresnel);
      col=mix(col,sky,(.1+.52*fresnel)*detail);
      vec3 light=normalize(vec3(-.6,.7,.22));
      col+=vec3(.98,.83,.58)*pow(max(dot(reflect(-V,N),light),0.),240.)*detail;
      col=mix(col,vec3(.56,.8,.87)+vec3(.036*w),ice);
      gl_FragColor=vec4(col*day,1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = makeMesh(g, m, p);
  mesh.position.set(0, ocean ? sea : 0, ocean ? 0 : -85);
  return m.uniforms;
}
const props = (x, y, z, w, h, d, color, rot = 0) => ({
  x,
  y,
  z,
  w,
  h,
  d,
  color,
  rot,
});
type Prop = ReturnType<typeof props>;
export function batch(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  material: T.Material,
  items: Prop[],
) {
  const mesh = new T.InstancedMesh(geo, material, items.length);
  const dummy = new T.Object3D(),
    color = new T.Color();
  items.forEach((v, i) => {
    dummy.scale.set(v.w, v.h, v.d);
    dummy.position.set(v.x, v.y, v.z);
    dummy.rotation.y = v.rot;
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(v.color));
  });
  parent.add(mesh);
  return mesh;
}
export { props };
// A single small, seeded tile supplies blade shapes, gravel and clumps of
// leaves. Mipmaps keep the texture quiet as we back away from the island.
function fieldTile() {
  const n = 256,
    rgb = new Uint8Array(4 * n * n),
    rng = random(35591);
  for (let i = 0; i < rgb.length; i += 4) {
    rgb[i] = rng() * 255;
    rgb[i + 2] = rng() * 255;
    rgb[i + 3] = 255;
  }
  for (let k = 0; k < 1850; k++) {
    const x0 = rng() * n,
      z0 = rng() * n,
      dir = rng() * Math.PI,
      a = cos(dir),
      b = sin(dir),
      length = 1.9 + rng() * 4.5,
      width = 0.7 + rng() * 0.98,
      tone = 92 + rng() * 163;
    for (let x = -7; x <= 7; x++)
      for (let z = -7; z <= 7; z++) {
        const dx = floor(x0 + x) - x0,
          dz = floor(z0 + z) - z0;
        const r =
          ((dx * a + dz * b) / length) ** 2 + ((-dx * b + dz * a) / width) ** 2;
        if (r > 1) continue;
        const j =
          4 * (((floor(z0) + z) & 255) * n + ((floor(x0) + x) & 255)) + 1;
        rgb[j] = max(rgb[j], tone * min(1, 2.5 * (1 - r)));
      }
  }
  const tile = new T.DataTexture(rgb, n, n);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = tile.needsUpdate = true;
  return tile;
}
type Tree = {
  x: number;
  y: number;
  z: number;
  h: number;
  pine: boolean;
  index: number;
};
function understory(grain: T.DataTexture) {
  // The camera-local shadow stamp follows the edited ground through its world
  // coordinates. No projected meshes, extra lights, or terrain raycasts.
  const cells = 256,
    width = 128;
  const pixels = new Uint8Array(cells * cells);
  const shade = new T.DataTexture(pixels, cells, cells, T.RedFormat);
  shade.minFilter = shade.magFilter = T.LinearFilter;
  shade.needsUpdate = true;
  const windowCentre = new T.Vector2(0, 0);
  let dirty = true;
  const trees: Tree[] = [];
  function update(eye: T.Vector3, removed: (x: number, z: number) => boolean) {
    if (eye.y > 190) return;
    if (
      !dirty &&
      abs(eye.x - windowCentre.x) < 11 &&
      abs(eye.z - windowCentre.y) < 11
    )
      return;
    dirty = false;
    windowCentre.set(eye.x, eye.z);
    pixels.fill(0);
    for (const { x, z, h, pine } of trees) {
      if (abs(x - eye.x) > 73 || abs(z - eye.z) > 73 || removed(x, z)) continue;
      const u = cells * (0.5 + (x - eye.x) / width),
        v = cells * (0.5 + (z - eye.z) / width);
      const radius = (pine ? 0.62 : 0.83) * h;
      const cx = u + 0.41 * h,
        cz = v - 0.26 * h;
      for (
        let i = max(0, floor(cx - radius));
        i <= min(cells - 1, cx + radius);
        i++
      )
        for (
          let j = max(0, floor(cz - radius));
          j <= min(cells - 1, cz + radius);
          j++
        ) {
          const d =
            ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (radius * radius);
          if (d >= 1) continue;
          const k = i + j * cells;
          const trunk =
            1 - min(1, ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) / 8);
          pixels[k] = min(255, pixels[k] + 158 * (1 - d * d) + 94 * trunk);
        }
    }
    shade.needsUpdate = true;
  }
  function finish(material: T.MeshLambertMaterial, path = false) {
    material.customProgramCacheKey = () =>
      path ? "qIslandPath1" : "qIslandSoil1";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.qGrain = { value: grain };
      shader.uniforms.qShade = { value: shade };
      shader.uniforms.qCentre = { value: windowCentre };
      shader.vertexShader =
        "varying vec3 qSoil;" +
        (path ? "attribute float qBorder;" : "") +
        "\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nqSoil=vec3(position.xz," +
            (path ? "qBorder" : "0.") +
            ");",
        );
      shader.fragmentShader =
        "varying vec3 qSoil;uniform sampler2D qGrain,qShade;uniform vec2 qCentre;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           if(cameraPosition.y<190.){
             vec2 q=qSoil.xy, delta=q-cameraPosition.xz;
             float closeup=1.-smoothstep(35.,100.,length(delta));
             vec3 fine=texture2D(qGrain,q/4.7).rgb;
             vec3 qPatch=texture2D(qGrain,mat2(.8,-.6,.6,.8)*q/31.).rgb;
             float pool=texture2D(qGrain,q/248.).b;
             vec3 tint=vec3(.90,.99,.90)+(pool-.46)*vec3(.32,.14,.05);
             float density=.38*(fine.r-.5)+.48*(fine.g-.3)+.35*(qPatch.b-.5)+.30*(qPatch.g-.3);
             ${
               path
                 ? `
             float rim=smoothstep(.77,1.06,qSoil.z+.19*(qPatch.b-.5)+.13*(fine.g-.35));
             tint=mix(vec3(.97,.93,.90),vec3(.48,.65,.33),rim);
             density=density*.66+.32*smoothstep(.64,.94,qPatch.g);
             `
                 : ""
             }
             vec2 st=.5+(q-qCentre)/128.;
             float shade=texture2D(qShade,st).r*(1.-smoothstep(.34,.49,max(abs(st.x-.5),abs(st.y-.5))));
             float leafCover=clamp(.66+.68*qPatch.g+.59*(qPatch.r-.5),.30,1.);
             tint*=vec3(1.+density)*(1.-shade*leafCover*vec3(.62,.53,.40));
             diffuseColor.rgb*=mix(vec3(1.),tint,closeup);
           }`,
        );
    };
    return material;
  }
  return {
    trees,
    update,
    finish,
    clear: () => {
      dirty = true;
    },
  };
}

// A single fixed buffer for close-up twig silhouettes, shared by all tiles.
// Its independent seed cannot change the trunk sequence or navigation.
function nearTwigs(
  parent: T.Group,
  grain: T.DataTexture,
  trees: Tree[],
  breeze: { value: number },
  colors: (i: number, pine: boolean) => number,
) {
  const capacity = 12288,
    geo = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  const rgb = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  geo.setAttribute("position", position);
  geo.setAttribute("color", rgb);
  geo.setDrawRange(0, 0);
  const light = { value: 1 };
  const material = new T.ShaderMaterial({
    vertexColors: true,
    uniforms: {
      qGrain: { value: grain },
      qWind: breeze,
      qLight: light,
      qHeight: { value: 720 },
    },
    vertexShader: `uniform float qWind,qHeight;
      varying vec3 hue; varying float seed;
      void main(){
        vec3 p=position;seed=fract(sin(dot(p.xz,vec2(43.4,17.9)))*723.);
        p.x+=.055*sin(qWind*1.15+dot(p.xz,vec2(.092,.127)));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float fade=1.-smoothstep(37.,49.,length(v.xyz));
        gl_PointSize=clamp((.169+.091*seed)*projectionMatrix[1][1]*qHeight*fade/max(.1,-v.z),1.,200.);
        if(fade<.055)gl_Position=vec4(2.,2.,2.,1.);
        hue=color*(.73+.56*seed);
      }`,
    fragmentShader: `uniform sampler2D qGrain;uniform float qLight;
      varying vec3 hue;varying float seed;
      void main(){
        vec2 q=gl_PointCoord-.5;
        vec3 sprig=texture2D(qGrain,q*.15+seed).rgb;
        if(sprig.g<.16+dot(q,q)*1.85)discard;
        gl_FragColor=vec4(hue*(.76+.55*sprig.r)*qLight,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Points(geo, material);
  mesh.onBeforeRender = (renderer) => {
    material.uniforms.qHeight.value = renderer.domElement.height;
  };
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  parent.add(mesh);
  const anchor = vec(0, 0, 0),
    tint = new T.Color();
  let dirty = true;
  function update(
    eye: T.Vector3,
    remove: (x: number, z: number) => boolean,
    night: boolean,
  ) {
    mesh.visible = eye.y < 171;
    light.value = night ? 0.25 : 1;
    if (!mesh.visible || (!dirty && anchor.distanceToSquared(eye) < 64)) return;
    anchor.copy(eye);
    dirty = false;
    let n = 0;
    for (const { x, z, h, y, pine, index } of trees) {
      if (
        (eye.x - x) ** 2 + (eye.z - z) ** 2 + (eye.y - y - h * 0.64) ** 2 >
          52 ** 2 ||
        remove(x, z)
      )
        continue;
      const seed = 1 + Math.floor(abs(x * 3791 + z * 5893));
      const rng = random(seed);
      for (let i = 0; i < 90 && n < capacity; i++) {
        const a = i * 2.4 + x,
          b = rng() * Math.PI * 2;
        let px = x,
          py = y,
          pz = z,
          r = 0;
        if (pine) {
          const layer = i % 3,
            f = rng() * 0.76;
          py += h * (0.155 + layer * 0.185 + f * 0.53);
          r = h * (0.58 - layer * 0.106) * (0.52 + 0.12 * rng()) * (1 - f);
          tint.set(colors(index, true));
        } else {
          const j = i % 4,
            angle = j * 2.4 + x,
            t = rng() * 2 - 1;
          const span = h * (j === 3 ? 0.6 : 0.48) * 0.575;
          px += 0.19 * h * cos(angle);
          pz += 0.18 * h * sin(angle);
          py += h * (0.59 + j * 0.078) + span * t * 0.85;
          r = span * Math.sqrt(1 - t * t);
          tint.set(colors((index + (j === 3 ? 1 : 0)) % 6, false));
        }
        position.setXYZ(n, px + cos(b + a) * r, py, pz + sin(b + a) * r);
        rgb.setXYZ(n, tint.r, tint.g, tint.b);
        n++;
      }
    }
    position.needsUpdate = rgb.needsUpdate = true;
    geo.setDrawRange(0, n);
  }
  return {
    update,
    clear: () => {
      dirty = true;
    },
  };
}

export function landscape(
  parent: T.Group,
  onTree?: (x: number, z: number, radius: number) => void,
) {
  const grain = fieldTile(),
    soil = understory(grain);
  const land = surface(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  makeMesh(land.g, soil.finish(mat), parent).name = "EditableLand";
  const ocean = water(parent, true),
    basin = water(parent, false);
  const wood = new T.MeshLambertMaterial({ flatShading: true });
  const crown = wood.clone(),
    breeze = { value: 0 };
  const calm =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  crown.flatShading = false;
  crown.onBeforeCompile = (shader) => {
    shader.uniforms.qWind = breeze;
    shader.uniforms.qGrain = { value: grain };
    shader.fragmentShader =
      "varying vec3 qLeaf;varying float qNear;uniform sampler2D qGrain;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
       vec2 uvLeaf=qLeaf.xz+qLeaf.y*vec2(.59,.89)+.13*sin(qLeaf.zx*4.6+qLeaf.y);
       vec3 spray=texture2D(qGrain,uvLeaf/8.).rgb;
       vec3 mottling=texture2D(qGrain,uvLeaf/35.).rgb;
       float detail=.57*spray.g+.32*mottling.g+.36*spray.b+.29*mottling.r;
       if(detail<qNear*.31)discard;
       diffuseColor.rgb*=mix(vec3(1.),vec3(.39+.83*detail)+vec3(.12,.10,.025)*spray.g,qNear);`,
      );

    shader.vertexShader =
      "uniform float qWind;varying vec3 qLeaf;varying float qNear;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vec3 origin = instanceMatrix[3].xyz;
       qLeaf = (instanceMatrix*vec4(position,1.)).xyz;
       qNear=1.-smoothstep(36.,85.,distance(origin,cameraPosition));
       float tuft=sin(15.7*position.z+origin.x)*cos(17.*position.x+origin.z);
       transformed*=1.+qNear*.091*tuft;
       float phase = qWind * 1.15 + dot(origin.xz,vec2(.092,.127));
       float sway = .017 * (sin(phase) + .45*sin(2.14*phase + origin.y*.25));
       transformed.xz += vec2(sway,.43*sway) * (.76+position.y);`,
      );
  };
  let clearTree = (_x: number, _z: number) => false;
  const leaf = new T.IcosahedronGeometry(0.58, 1),
    cedar = new T.ConeGeometry(0.58, 1, 16, 3),
    trunk = new T.CylinderGeometry(0.34, 0.5, 1, 6);
  // Scalloped skirts and tiered branch tips instead of straight conical edges.
  const tips = cedar.getAttribute("position");
  for (let i = 0; i < tips.count; i++) {
    const x = tips.getX(i),
      y = tips.getY(i),
      z = tips.getZ(i);
    const a = Math.atan2(z, x),
      rib = cos(a * 8),
      r = 1 + rib * 0.17 + 0.09 * cos(3 * a + 7 * y);
    tips.setXYZ(
      i,
      x * r,
      y - (0.5 - y) * (0.054 * rib + 0.035 * sin(5 * a)),
      z * r,
    );
  }
  cedar.computeVertexNormals();
  const border: number[] = [];
  const line: number[] = [],
    tri: number[] = [],
    padding = new Set<string>();
  const cell = (x, z) => floor(x / 5) + "," + floor(z / 5);
  const steps = Math.ceil(length / 0.55);
  for (let i = 0; i <= steps; i++) {
    const s = (i * length) / steps,
      q = trail(s);
    for (const dx of [-4, 0, 4])
      for (const dz of [-4, 0, 4]) padding.add(cell(q.x + dx, q.z + dz));
    for (let j = 0; j <= 6; j++) {
      const v = trail(s, (j - 3) * 0.55);
      line.push(v.x, v.y + 0.035, v.z);
      border.push(abs(j - 3) / 3);
      const k = i * 7 + j;
      if (i && j) tri.push(k - 8, k - 7, k - 1, k - 1, k - 7, k);
    }
  }
  const path = new T.BufferGeometry();
  path.setAttribute("position", new T.Float32BufferAttribute(line, 3));
  path.setAttribute("qBorder", new T.Float32BufferAttribute(border, 1));
  path.setIndex(tri);
  path.computeVertexNormals();
  makeMesh(
    path,
    soil.finish(
      new T.MeshLambertMaterial({ color: 0xe5c992, side: T.DoubleSide }),
      true,
    ),
    parent,
  );
  const tiles = [];
  let season = 0,
    loaded = 0;
  const colors = (i, evergreen) =>
    evergreen ? (season === 4 ? 0x73968e : 0x2f694e) : palettes[season - 1][i];
  const twigs = nearTwigs(parent, grain, soil.trees, breeze, colors);
  // Stable seeds keep a tree in the same place across load/eviction cycles.
  for (let i = -5; i < 5; i++)
    for (let j = -5; j < 5; j++) {
      const rnd = random(9021 + (i + 5) * 787 + (j + 5) * 113);
      const trees = [];
      for (let k = 0; k < 210; k++) {
        const x = (i + rnd()) * 100,
          z = (j + rnd()) * 100,
          y = elevation(x, z);
        if (
          y < 0.32 ||
          shore(x, z) < 32 ||
          lake(x, z) < 1.1 ||
          padding.has(cell(x, z)) ||
          (abs(x) < 35 && abs(z) < 32) ||
          (abs(x) < 15 && abs(z + 131) < 13) ||
          (abs(x - 71) < 11 && abs(z + 18) < 12) ||
          (abs(x + 73) < 14 && abs(z + 83) < 9)
        )
          continue;
        const h = 4 + 8 * rnd(),
          pine = rnd() < 0.4 || y > 31;
        trees.push({ x, y, z, h, pine, index: floor(rnd() * 6) });
        onTree?.(x, z, 0.032 * h);
      }
      if (!trees.length) continue;
      soil.trees.push(...trees);
      const far = batch(
        parent,
        cedar,
        wood,
        trees
          .filter((_, n) => n % 2 === 0)
          .map((t) =>
            props(
              t.x,
              t.y + t.h * 0.4,
              t.z,
              t.h * 0.72,
              t.h * 1.22,
              t.h * 0.72,
              0x557849,
            ),
          ),
      );
      const mid = vec(i * 100 + 50, 0, j * 100 + 50);
      let near: T.Group | null = null;
      function release() {
        if (!near) return;
        parent.remove(near);
        near.children.forEach((m: T.InstancedMesh) => m.dispose());
        near = null;
        loaded--;
      }
      function load() {
        const foliage = [],
          pines = [],
          stems = [];
        near = new T.Group();
        parent.add(near);
        loaded++;
        for (const { x, y, z, h, pine, index } of trees) {
          if (clearTree(x, z)) continue;
          const c = colors(index, pine);
          stems.push(
            props(x, y + h * 0.26, z, h * 0.064, h * 0.69, h * 0.064, 0x684837),
          );
          if (pine) {
            for (let n = 0; n < 3; n++) {
              const w = h * (0.58 - 0.106 * n);
              pines.push(
                props(
                  x,
                  y + h * (0.42 + n * 0.185),
                  z,
                  w,
                  0.53 * h,
                  w,
                  n === 2 && season === 4 ? 0xeaf3ed : c,
                  n,
                ),
              );
            }
          } else
            for (let n = 0; n < 4; n++) {
              const a = n * 2.4 + x,
                w = h * (n === 3 ? 0.6 : 0.48);
              foliage.push(
                props(
                  x + 0.19 * h * cos(a),
                  y + h * (0.59 + 0.078 * n),
                  z + 0.18 * h * sin(a),
                  w,
                  w * 0.85,
                  w,
                  colors((index + (n === 3 ? 1 : 0)) % 6, false),
                  a,
                ),
              );
            }
        }
        batch(near, trunk, wood, stems);
        batch(near, leaf, crown, foliage);
        batch(near, cedar, crown, pines);
      }
      const c = new T.Color();
      tiles.push({
        refresh() {
          release();
          const matrix = new T.Matrix4();
          for (let n = 0; n < far.count; n++) {
            const t = trees[n * 2],
              size = clearTree(t.x, t.z) ? 0 : t.h;
            matrix.makeScale(size * 0.72, size * 1.22, size * 0.72);
            matrix.setPosition(t.x, t.y + t.h * 0.4, t.z);
            far.setMatrixAt(n, matrix);
          }
          far.instanceMatrix.needsUpdate = true;
        },
        paint() {
          release();
          for (let k = 0; k < far.count; k++) {
            const t = trees[k * 2];
            far.setColorAt(k, c.set(colors(t.index, t.pine)));
          }
          far.instanceColor.needsUpdate = true;
        },
        update(eye: T.Vector3) {
          const dist = eye.distanceTo(mid);
          if (dist < 142 && !near) load();
          if (dist > 176) release();
          far.visible = !near && (eye.y > 130 || dist < 410);
        },
      });
    }
  return {
    clearings(test: (x: number, z: number) => boolean) {
      clearTree = test;
      soil.clear();
      twigs.clear();
      tiles.forEach((tile) => tile.refresh());
    },
    update(eye: T.Vector3, s: number, time: number, night: boolean) {
      breeze.value = calm ? 0 : time;
      soil.update(eye, clearTree);
      if (season !== s) {
        twigs.clear();
        season = s;
        land.paint(s);
        tiles.forEach((t) => t.paint());
        basin.ice.value = s === 4 ? 0.82 : 0;
      }
      twigs.update(eye, clearTree, night);
      for (const u of [ocean, basin]) {
        u.clock.value = time;
        u.day.value = night ? 0.34 : 1;
      }
      tiles.forEach((t) => t.update(eye));
    },
    stats: () => ({ loaded, total: tiles.length }),
  };
}
