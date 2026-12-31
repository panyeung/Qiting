import * as T from "three";
import { textiles } from "./fur";
import { meshDetail } from "./detail";

export type PetPose = "stand" | "sit" | "down" | "sleep";
export type Species = "kitten" | "shiba";
const { sin, cos, PI, abs, min, max } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const up = V(0, 1, 0);
const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1);
const cream = 0xfff4df;

// Local +Z is forward. The caller owns movement and terrain placement.
// Feet store contacts in the parent's horizontal plane, independent of the body.
export function createPet(species: Species) {
  const cat = species === "kitten",
    size = cat ? 0.405 : 0.525;
  const coat = cat ? 0xf5a14d : 0xdd7839,
    deep = cat ? 0xc76726 : 0xa94625;
  const root = new T.Group();
  root.name = cat ? "蜜柑" : "栗子";
  const model = new T.Group();
  root.add(model);
  model.scale.setScalar(size);
  const near: T.Object3D[] = [],
    medium: T.Object3D[] = [];
  const { soft: plush, faceCloth, pile } = textiles(species, new T.Color(coat));
  faceCloth.dispose();
  pile.dispose();
  const plain = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
  });
  const eyes = new T.MeshStandardMaterial({ color: 0x301e21, roughness: 0.24 });
  const gleam = new T.MeshBasicMaterial({ color: 0xfffdf4 });
  const skin: T.Mesh[] = [];
  const detail = meshDetail();
  // The shared textile shader samples fibres in rest space.
  const napRadius = 0.45;
  function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  type Paint = number | ((x: number, y: number, z: number) => number);
  function part(
    parent: T.Object3D,
    g: T.BufferGeometry,
    paint: Paint,
    mat: T.Material = plush,
  ) {
    const p = g.getAttribute("position"),
      rgb = [];
    const c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      c.setHex(
        typeof paint === "number"
          ? paint
          : paint(p.getX(i), p.getY(i), p.getZ(i)),
      );
      rgb.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const o = new T.Mesh(g, mat);
    parent.add(o);
    o.castShadow = o.receiveShadow = true;
    if (mat === plush) skin.push(o);
    return o;
  }
  function oval(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Paint,
    mat?: T.Material,
  ) {
    const fine = typeof color !== "number";
    const o = part(
      parent,
      new T.SphereGeometry(1, fine ? 80 : 20, fine ? 52 : 14),
      color,
      mat,
    );
    // SphereGeometry includes an extra vertex at the end of each row.
    if (fine) detail.add(o.geometry, 81, 52, true);
    if (mat === undefined) {
      o.geometry.scale(napRadius, napRadius, napRadius);
      w /= napRadius;
      h /= napRadius;
      d /= napRadius;
    }
    o.scale.set(w, h, d);
    o.position.set(x, y, z);
    return o;
  }
  function line(
    parent: T.Object3D,
    points: T.Vector3[],
    r: number,
    color: Paint,
    mat?: T.Material,
  ) {
    return part(
      parent,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        points.length * 5,
        r,
        10,
      ),
      color,
      mat,
    );
  }
  const spine = joint(model),
    head = joint(model),
    tail = joint(model);
  const torso = oval(spine, 0, 0, 0, 0.42, 0.43, 0.72, (x, y, z) => {
    if (y < -0.32 + 0.2 * z || z > 0.74) return cream;
    if (cat && y > 0.04 && abs(z + 0.32) < 0.095 + 0.06 * y) return deep;
    return coat;
  });
  const face = oval(
    head,
    0,
    0,
    0,
    cat ? 0.685 : 0.72,
    0.61,
    0.57,
    (x, y, z) => {
      const a = abs(x);
      if (
        z > 0 &&
        (y < -0.22 + 0.17 * a || (cat && a < 0.112 - 0.27 * y && y < 0.42))
      )
        return cream;
      if (cat && z > 0 && y > 0.39 + 1.6 * a && a < 0.057) return deep;
      if (cat && z > 0 && y > 0.44 && abs(a - 0.24 + 0.16 * (1 - y)) < 0.053)
        return deep;
      if (cat && a > 0.68 && abs(y - 0.14 + 0.14 * z) < 0.05) return deep;
      return coat;
    },
  );
  // Extra cheek volume below the eyeline.
  const fp = face.geometry.getAttribute("position");
  for (let i = 0; i < fp.count; i++)
    fp.setX(i, fp.getX(i) * (1 - (0.13 * fp.getY(i)) / napRadius));
  face.geometry.computeVertexNormals();
  const earJoints: T.Group[] = [],
    lids: T.Group[] = [];
  for (const s of [-1, 1]) {
    const ear = joint(head, s * 0.399, 0.348, -0.04);
    earJoints.push(ear);
    // Rounded triangular outer ear with a recessed pink centre.
    function earLayer(inner: boolean) {
      const g = new T.SphereGeometry(1, 28, 24),
        p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          taper = 1 - 0.57 * y;
        p.setXYZ(
          i,
          p.getX(i) * taper * (inner ? 0.14 : 0.235),
          y * (inner ? 0.195 : 0.31) + (inner ? 0.12 : 0.1),
          p.getZ(i) * (inner ? 0.041 : 0.149) * taper +
            (inner ? 0.116 : 0) -
            0.054 * y,
        );
      }
      g.computeVertexNormals();
      return part(ear, g, inner ? (cat ? 0xffa49b : 0x874031) : coat);
    }
    earLayer(false);
    medium.push(earLayer(true));
    const ex = s * (cat ? 0.273 : 0.287);
    const lid = joint(head, ex, -0.04, 0.522);
    lid.rotation.y = s * 0.33;
    lids.push(lid);
    oval(lid, 0, 0, 0, 0.084, 0.107, 0.055, 0, eyes);
    medium.push(oval(lid, -0.023, 0.035, 0.051, 0.024, 0.026, 0.011, 0, gleam));
    near.push(oval(lid, 0.031, -0.04, 0.049, 0.01, 0.01, 0.005, 0, gleam));
    if (!cat)
      oval(head, s * 0.303, 0.14, 0.498, 0.093, 0.046, 0.03, cream).rotation.z =
        -s * 0.15;
    if (cat) {
      for (let j = 0; j < 2; j++) {
        near.push(
          line(
            head,
            [
              V(s * 0.335, -0.16 - j * 0.055, 0.473),
              V(s * 0.535, -0.154 - j * 0.08, 0.454),
              V(s * 0.798, -0.111 - j * 0.132, 0.37),
            ],
            0.006,
            0x985239,
            plain,
          ),
        );
      }
    }
    const blush = oval(
      head,
      s * 0.41,
      -0.16,
      0.44,
      0.077,
      0.032,
      0.021,
      cat ? 0xff9989 : 0xf69579,
      plain,
    );
    blush.rotation.y = s * 0.56;
    medium.push(blush);
    oval(
      head,
      s * 0.095,
      -0.193,
      0.505,
      cat ? 0.159 : 0.202,
      cat ? 0.135 : 0.164,
      cat ? 0.116 : 0.182,
      cream,
    );
    const z = cat ? 0.622 : 0.686;
    line(
      head,
      [
        V(0, -0.185, z),
        V(s * 0.045, -0.221, z + 0.001),
        V(s * 0.093, -0.207, z - 0.003),
      ],
      0.011,
      0x552e29,
      plain,
    );
  }
  const noseZ = cat ? 0.626 : 0.692;
  oval(
    head,
    0,
    -0.149,
    noseZ,
    cat ? 0.051 : 0.08,
    cat ? 0.039 : 0.059,
    0.043,
    cat ? 0xe47878 : 0x322023,
    plain,
  );
  near.push(
    oval(head, -0.016, -0.131, noseZ + 0.037, 0.014, 0.007, 0.006, 0, gleam),
  );
  const tongue = cat
    ? null
    : oval(head, 0, -0.269, 0.675, 0.056, 0.071, 0.021, 0xf17f86, plain);
  const curve = cat
    ? [
        V(),
        V(0.04, 0.12, -0.33),
        V(0.18, 0.52, -0.52),
        V(0.36, 0.91, -0.47),
        V(0.61, 1.08, -0.43),
        V(0.76, 0.95, -0.36),
      ]
    : [
        V(),
        V(0.01, 0.15, -0.3),
        V(0.12, 0.5, -0.42),
        V(0.23, 0.72, -0.21),
        V(0.24, 0.58, 0.07),
        V(0.18, 0.381, -0.04),
      ];
  const radius = cat ? 0.096 : 0.171;
  line(tail, curve, radius, (x, y, z) =>
    cat
      ? y > 0.9
        ? cream
        : (y > 0.63 && y < 0.75) || (y > 0.25 && y < 0.38)
          ? deep
          : coat
      : z > -0.1 && y > 0.23
        ? cream
        : coat,
  );
  const tip = curve.at(-1)!;
  oval(tail, tip.x, tip.y, tip.z, radius, radius, radius, cream);
  const legs: Array<{
    s: number;
    front: boolean;
    x: number;
    z: number;
    upper: T.Mesh;
    shin: T.Mesh;
    paw: T.Group;
    anchor: T.Vector3;
    start: T.Vector3;
    end: T.Vector3;
    swing: number;
    duration: number;
  }> = [];
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      const paw = joint(model),
        x = s * 0.249,
        z = front ? 0.418 : -0.444;
      const upper = oval(
        model,
        0,
        0,
        0,
        front ? 0.173 : 0.204,
        1,
        front ? 0.166 : 0.219,
        coat,
      );
      const shin = oval(model, 0, 0, 0, 0.137, 1, 0.135, cream);
      oval(paw, 0, 0.103, 0.038, 0.156, 0.105, 0.188, cream);
      near.push(
        oval(paw, 0, 0.015, 0.035, 0.07, 0.018, 0.073, 0xd17c76, plain),
      );
      for (const toe of [-1, 0, 1])
        near.push(
          oval(
            paw,
            0.06 * toe,
            0.026,
            0.134 - abs(toe) * 0.017,
            0.027,
            0.019,
            0.035,
            0xf9afa0,
            plain,
          ),
        );
      legs.push({
        s,
        front,
        x,
        z,
        upper,
        shin,
        paw,
        anchor: V(),
        start: V(),
        end: V(),
        swing: 1,
        duration: 0.18,
      });
    }
  function diagonal(leg: { front: boolean; s: number }) {
    return leg.front ? Number(leg.s > 0) : Number(leg.s < 0);
  }
  function bone(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.scale.y = (0.5 * a.distanceTo(b) + 0.089) / napRadius;
    mesh.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
  }
  let time = 0,
    sit = 0,
    down = 0,
    sleep = 0,
    stroke = 10,
    tier = -1,
    lastYaw = 0,
    initialized = false;
  const last = V();
  function update(
    dt: number,
    pose: PetPose = "stand",
    pixels = 300,
    eco = false,
    ground?: (x: number, z: number) => number,
  ) {
    dt = Math.min(0.1, Math.max(0, dt));
    time += dt;
    stroke += dt;
    const level =
      pixels < (tier === 2 ? 101 : 81)
        ? 2
        : eco || pixels < (tier > 0 ? 245 : 210)
          ? 1
          : 0;
    if (level !== tier) {
      detail.update(level === 0 ? 300 : level === 1 ? 150 : 50);
      tier = level;
      near.forEach((m) => (m.visible = tier === 0));
      medium.forEach((m) => (m.visible = tier < 2));
      skin.forEach((m) => (m.material = tier === 0 ? plush : plain));
    }
    const yaw = root.rotation.y,
      delta = root.position.clone().sub(last);
    delta.y = 0;
    const turn = Math.atan2(sin(yaw - lastYaw), cos(yaw - lastYaw));
    const reset = !initialized || delta.length() > size * 0.8 || abs(turn) > 1;
    const speed =
      reset || !dt ? 0 : (delta.length() / size + 0.55 * abs(turn)) / dt;
    const moving = speed > 0.025;
    if (moving) pose = "stand";
    const ease = 1 - Math.exp(-dt * 6);
    sit += ease * (+(pose === "sit") - sit);
    down += ease * (+(pose === "sleep" || pose === "down") - down);
    sleep += ease * (+(pose === "sleep") - sleep);
    const affection = stroke < 2 ? sin((PI * stroke) / 2) : 0;
    const breath = sin(time * (cat ? 2.9 : 2.62)) * 0.019;
    const lift = 1 - down * 0.545;
    const hips = lift - 0.55 * sit,
      shoulder = lift + 0.015 * sit;
    // Alternate diagonals. A planted paw never follows the translating body.
    let bounce = 0;
    const occupied = [false, false];
    for (const leg of legs) {
      if (leg.swing < 1) occupied[diagonal(leg)] = true;
    }
    for (const leg of legs) {
      const { s, x, z, front, anchor, start, end, paw } = leg;
      const pair = diagonal(leg);
      const rest = V(
        x,
        0,
        z + (front ? 0.33 * down : 0.25 * sit - 0.09 * down),
      );
      const target = rest
        .clone()
        .multiplyScalar(size)
        .applyAxisAngle(up, yaw)
        .add(root.position);
      target.y = 0;
      if (reset) {
        anchor.copy(target);
        leg.swing = 1;
      }
      const error = target.distanceTo(anchor) / size;
      if (
        leg.swing === 1 &&
        !occupied[1 - pair] &&
        error > (moving ? 0.18 : 0.03)
      ) {
        leg.swing = 0;
        start.copy(anchor);
        leg.duration = min(0.19, 0.31 / max(1, speed));
        const lead =
          dt && moving
            ? min(leg.duration / dt, (0.26 * size) / max(0.001, delta.length()))
            : 0;
        end
          .copy(rest)
          .multiplyScalar(size)
          .applyAxisAngle(up, yaw + turn * lead)
          .add(root.position)
          .addScaledVector(delta, lead);
        end.y = 0;
        occupied[pair] = true;
      }
      const stepping = leg.swing < 1;
      leg.swing = min(1, leg.swing + dt / leg.duration);
      const arc = leg.swing === 1 ? 0 : sin(PI * leg.swing);
      if (leg.swing < 1) anchor.lerpVectors(start, end, smooth(leg.swing));
      else if (stepping) anchor.copy(end);
      const local = anchor
        .clone()
        .sub(root.position)
        .applyAxisAngle(up, -yaw)
        .divideScalar(size);
      local.y = arc * (0.105 + min(0.06, speed * 0.02));
      bounce += local.y * 0.11;
      if (ground) {
        const rise = ground(anchor.x, anchor.z) - root.position.y;
        // At the lip of a landing a paw can overhang an entire floor.
        local.y += T.MathUtils.clamp(rise, -.21, .24) / size;
      }
      paw.position.copy(local);
      const hip = V(x, front ? shoulder : hips, z);
      const ankle = local.clone().add(V(0, 0.135, 0));
      const knee = hip.clone().lerp(ankle, 0.52);
      knee.z +=
        (front ? -1 : 1) * (0.113 + 0.1 * down + 0.12 * (!front ? sit : 0));
      knee.x += s * 0.06 * down;
      bone(leg.upper, hip, knee);
      bone(leg.shin, knee, ankle);
    }
    initialized = true;
    last.copy(root.position);
    lastYaw = yaw;
    spine.position.set(
      0,
      (hips + shoulder) / 2 - 0.101 + 0.09 * down + bounce + breath,
      0,
    );
    spine.rotation.x = -Math.atan2(shoulder - hips, 0.87);
    torso.scale.y = (0.425 + breath * 0.55) / napRadius;
    head.position.set(
      0.047 * affection,
      shoulder + 0.358 - 0.095 * down + breath + bounce,
      0.559 + 0.16 * down + 0.086 * affection,
    );
    head.rotation.set(
      0.034 * sin(time * 2) + sleep * 0.092 - 0.165 * affection,
      0.13 * sin(time * 0.99) + 0.34 * sleep,
      0.048 * sin(time * 1.3) + (cat ? -0.17 : 0.32) * affection + 0.13 * sleep,
    );
    earJoints.forEach(
      (ear, i) =>
        (ear.rotation.z =
          (i ? 1 : -1) *
          (-0.31 -
            0.21 * sleep +
            0.13 *
              sin(time * 10 + i) *
              Math.pow(max(0, sin(time * 1.89 + i)), 10) +
            0.145 * affection)),
    );
    const blink = max(
      sleep,
      cat ? affection : 0,
      max(0, 1 - abs((time % (cat ? 3.49 : 4.15)) - (cat ? 1.65 : 2.37)) * 7),
    );
    lids.forEach((o) => (o.scale.y = 1 - 0.93 * blink));
    if (tongue) {
      tongue.visible = sleep < 0.95;
      tongue.scale.y = 0.071 * (1 - sleep);
      tongue.position.y = -0.269 + 0.058 * sleep;
    }
    tail.position.set(0, hips - 0.12, -0.516);
    tail.rotation.y =
      sin(time * (cat ? 2.3 : 6.1)) *
      (cat ? 0.31 : 0.48 + 0.45 * affection) *
      (1 - sleep);
    tail.rotation.z = cat ? -0.96 * down : 0.15 * sin(time * 4);
    tail.rotation.x = cat ? -0.21 - 0.12 * affection : 0;
  }
  function dispose() {
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    for (const m of [plush, plain, eyes, gleam]) m.dispose();
    root.removeFromParent();
  }
  return {
    root,
    legs,
    update,
    dispose,
    pet: () => {
      stroke = 0;
    },
  };
}
