import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pondHeight } from "./pond-mirror";
import { currentSeason, lanternFestival } from "./season-cycle";
import type { State } from "./life";

// Stay inside the lily pads and leave the arched bridge clear. Lanterns
// belong to the live pond, not the furniture, island model or GLB export.
const positions = [
  [2.2,-2.9], [3.8,-2.35], [2.58,-1.24], [4.98,-.78],
  [3.65,.3], [2.05,.94], [4.68,1.82], [2.98,2.72],
];
const papers = [
  [0xff869c, 0xffd687],
  [0x7afadc, 0xffeb85],
  [0xff7840, 0xffbf40],
  [0x9bcfff, 0xffd69c],
];

function makeLantern() {
  const parts: T.BufferGeometry[] = [];
  function piece(shape: T.BufferGeometry, color: number, lit = false) {
    const pos = shape.getAttribute("position");
    const paint = new Float32Array(3 * pos.count);
    const tint = new T.Color(color);
    for (let i = 0; i < pos.count; i++) {
      // Bake the central flame's falloff into the paper. No per-lamp lights.
      if (lit) {
        const r2 = pos.getX(i)**2 + (pos.getY(i)-.2)**2 + pos.getZ(i)**2;
        tint.setHex(color).multiplyScalar(.27 + 1.75*Math.exp(-44*(r2-.0324)));
      }
      tint.toArray(paint, 3*i);
    }
    shape.setAttribute("color", new T.BufferAttribute(paint, 3));
    parts.push(shape);
  }
  const wood = 0x693920;
  piece(new T.BoxGeometry(.46, .06, .46), wood);
  piece(new T.BoxGeometry(.36, .41, .36, 4, 6, 4).translate(0, .23, 0), 0xfff8df, true);
  piece(new T.BoxGeometry(.39, .021, .39).translate(0, .44, 0), wood);
  piece(new T.BoxGeometry(.32, .012, .32).translate(0, .455, 0), 0xe5b380);
  for (const x of [-.18, .18]) for (const z of [-.18, .18])
    piece(new T.BoxGeometry(.021, .42, .021).translate(x, .23, z), wood);
  for (let i = 0; i < 4; i++) {
    piece(new T.PlaneGeometry(.116, .116).rotateZ(Math.PI/4)
      .translate(0, .23, .181).rotateY(i * Math.PI/2), 0xba642e);
  }
  const merged = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return merged;
}

function lights(scene: T.Scene) {
  const count = positions.length * 2;
  const lamps = new T.InstancedMesh(makeLantern(),
    new T.MeshBasicMaterial({vertexColors:true}), count);
  // Contact light on the water, including in profiles without a mirror.
  const pool = new T.RingGeometry(.01, .75, 20, 5).rotateX(-Math.PI/2);
  const pos = pool.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i)) / .75;
    colors.fill((1 - r*r)**3, i*3, i*3 + 3);
  }
  pool.setAttribute("color", new T.BufferAttribute(colors, 3));
  const pools = new T.InstancedMesh(pool, new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, opacity:.29, blending:T.AdditiveBlending,
    depthWrite:false,
  }), count);
  scene.add(lamps, pools);
  const pose = new T.Object3D();
  const tint = new T.Color();
  let lastSeason = 0, time = 0;
  return (season: number, dt: number) => {
    lamps.visible = pools.visible = !!season;
    if (!season) return;
    time += dt;
    for (let i = 0; i < count; i++) {
      const [x,z] = positions[i % positions.length];
      const side = i < positions.length ? 1 : -1;
      const angle = time * .37 + i * 2.37;
      pose.position.set(-6 + x*side + .095*Math.cos(angle), pondHeight + .012,
        7 + z*side + .105*Math.sin(angle));
      pose.scale.setScalar(.85 + (i % 4)*.08);
      pose.rotation.set(0, 0, 0);
      pose.updateMatrix();
      pools.setMatrixAt(i, pose.matrix);
      pose.position.y += .006*Math.cos(4*angle);
      pose.rotation.set(.025*Math.cos(3*angle), i + .18*Math.cos(angle), .02*Math.sin(2*angle));
      pose.updateMatrix();
      lamps.setMatrixAt(i, pose.matrix);
      if (season !== lastSeason) {
        tint.setHex(papers[season-1][i % 2]);
        pools.setColorAt(i, tint);
        lamps.setColorAt(i, tint);
      }
    }
    lamps.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
    if (season !== lastSeason) {
      lamps.instanceColor.needsUpdate = pools.instanceColor.needsUpdate = true;
      lastSeason = season;
    }
  };
}

export function pondLanterns(scene: T.Scene) {
  let update: ReturnType<typeof lights>;
  return (v: State, dt: number) => {
    if (!lanternFestival(v)) return update?.(0, 0);
    update ??= lights(scene);
    update(currentSeason(v), dt);
  };
}
