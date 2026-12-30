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
      float edge=coord.z+1.35*w;
      vec3 col=mix(vec3(.025,.19,.275),vec3(.07,.61,.58),smoothstep(-76.,0.,edge));
      col=mix(vec3(.045,.38,.365),col,ocean);
      col+=vec3(.05,.065,.08)*(.42+.24*w+.15*sin(p.x*.12+p.y*.075));
      float surf=smoothstep(-2.1,1.8,edge+sin(t*1.6)*2.)*ocean;
      col=mix(col,vec3(.85,1.,.93),surf*.87);
      col+=.21*smoothstep(1.81,1.98,w)/(1.+length(fwidth(p)));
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
export function landscape(parent: T.Group) {
  const land = surface(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  makeMesh(land.g, mat, parent);
  const ocean = water(parent, true),
    basin = water(parent, false);
  const wood = new T.MeshLambertMaterial({ flatShading: true });
  const leaf = new T.IcosahedronGeometry(0.58, 0),
    cedar = new T.ConeGeometry(0.58, 1, 6),
    trunk = new T.CylinderGeometry(0.34, 0.5, 1, 6);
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
      const k = i * 7 + j;
      if (i && j) tri.push(k - 8, k - 7, k - 1, k - 1, k - 7, k);
    }
  }
  const path = new T.BufferGeometry();
  path.setAttribute("position", new T.Float32BufferAttribute(line, 3));
  path.setIndex(tri);
  path.computeVertexNormals();
  makeMesh(
    path,
    new T.MeshLambertMaterial({ color: 0xe5c992, side: T.DoubleSide }),
    parent,
  );
  const tiles = [];
  let season = 0,
    loaded = 0;
  const colors = (i, evergreen) =>
    evergreen ? (season === 4 ? 0x73968e : 0x2f694e) : palettes[season - 1][i];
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
      }
      if (!trees.length) continue;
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
        batch(near, leaf, wood, foliage);
        batch(near, cedar, wood, pines);
      }
      const c = new T.Color();
      tiles.push({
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
    update(eye: T.Vector3, s: number, time: number, night: boolean) {
      if (season !== s) {
        season = s;
        land.paint(s);
        tiles.forEach((t) => t.paint());
        basin.ice.value = s === 4 ? 0.82 : 0;
      }
      for (const u of [ocean, basin]) {
        u.clock.value = time;
        u.day.value = night ? 0.34 : 1;
      }
      tiles.forEach((t) => t.update(eye));
    },
    stats: () => ({ loaded, total: tiles.length }),
  };
}
