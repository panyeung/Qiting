import type { performanceCue } from "./acting";
import { meshDetail } from "./detail";
import { stepLength } from "./layout";
import { FollowThrough } from "./secondary";
import * as T from "three";
import { textiles, thinPile, teabowl } from "./fur";
const { sin, cos, PI, abs, pow, max, min } = Math,
  tau = 2 * PI;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x: number) => max(0, min(1, x)),
  smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const sp = (x, n) => Math.sign(x) * pow(abs(x), n);
export const moves = [
  "呼吸",
  "走路",
  "挥手",
  "鞠躬",
  "蹦跳",
  "摇摆",
  "瞌睡",
  "击掌",
];
export const lengths = [4, 1, 3, 3, 2, 4, 6, 4];
export function actor(i: number, detail = 1) {
  // Low detail keeps the original contour and face proportions with fewer rings.
  const compact = detail <= 0.52;
  const pink = !!i,
    id = pink ? "Pochi" : "Mochi";
  let seed = 602 + i;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const p = new T.Group();
  p.name = id;
  const rig: T.Object3D[] = [];
  function joint(parent, name, x = 0, y = 0, z = 0, bone = false) {
    const o = bone ? new T.Bone() : new T.Group();
    o.name = id + "_" + name;
    o.position.set(x, y, z);
    parent.add(o);
    rig.push(o);
    return o;
  }
  const root = joint(p, "Root"),
    body = joint(root, "Torso", 0, 0.3, 0, true),
    head = joint(body, "Head", 0, 0.74, 0, true);
  const cloth = pink ? "#ffb7c3" : "#f7e6c8";
  const color = new T.Color(cloth);
  function mat(c, rough = 0.84) {
    return new T.MeshStandardMaterial({ color: c, roughness: rough });
  }
  const { soft, faceCloth, pile, motion, warmth } = textiles(id, color);
  const ball = new T.SphereGeometry(1, compact ? 20 : 40, compact ? 14 : 28);
  function put(parent, geo, m, x = 0, y = 0, z = 0) {
    let o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    parent.add(o);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  function oval(parent, m, x, y, z, w, h, d) {
    let a = put(parent, ball, m, x, y, z);
    a.scale.set(w, h, d);
    return a;
  }
  function tube(parent, path, r, material, loop = false) {
    return put(
      parent,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path, loop),
        loop ? 100 : 32,
        r,
        10,
        loop,
      ),
      material,
    );
  }
  // Continuous lathed profiles, with an independently weighted upper section.
  const fuzz: T.Object3D[] = [];
  const surfaces = meshDetail();
  function plush(
    parent,
    points,
    count,
    parts?: T.Object3D[],
    zone = [0.8, 1.2],
    area = "",
  ) {
    let curve = new T.CatmullRomCurve3(
      points.map(([y, x, z]) => V(x, y, z)),
      false,
      "centripetal",
    );
    const n = area === "coat" ? (compact ? 72 : 108) : compact ? 28 : 44,
      h = area === "coat" ? (compact ? 64 : 96) : compact ? 26 : 40;
    let loc = [],
      nor = [],
      col = [],
      index = [],
      weight = [],
      skin = [];
    function sample(a, t) {
      let u = curve.getPoint(clamp(t));
      let x = u.x * sin(a),
        z = u.z * cos(a),
        y = u.y;
      if (area === "coat" && z > 0) {
        let f = Math.hypot(x / 0.375, (y - (pink ? 1.319 : 1.385)) / 0.29);
        z += (0.387 - 0.39 * x * x - z) * smooth((1.22 - f) * 3.6);
      }
      return V(x, y, z);
    }
    function vert(pos, normal, c) {
      loc.push(...pos.toArray());
      nor.push(...normal.toArray());
      col.push(...c.toArray());
      if (parts) {
        let q = smooth((pos.y - zone[0]) / (zone[1] - zone[0]));
        weight.push(1 - q, q, 0, 0);
        skin.push(0, 1, 0, 0);
      }
    }
    function piece(hairs) {
      let geo = new T.BufferGeometry();
      for (let [key, a] of Object.entries({
        position: loc,
        normal: nor,
        color: col,
      }))
        geo.setAttribute(key, new T.Float32BufferAttribute(a, 3));
      if (!hairs) {
        geo.setIndex(index);
        surfaces.add(geo, n, h);
      }
      let obj;
      if (parts) {
        geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(skin, 4));
        geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weight, 4));
        obj = new T.SkinnedMesh(geo, hairs ? pile : soft);
        parent.add(obj);
        p.updateMatrixWorld(true);
        obj.bind(new T.Skeleton(parts as T.Bone[]));
      } else obj = put(parent, geo, hairs ? pile : soft);
      obj.name = id + "_" + area + (hairs ? "_Pile" : "_Shell");
      obj.frustumCulled = false;
      obj.receiveShadow = true;
      obj.castShadow = !hairs;
      if (hairs) {
        thinPile(obj, p);
        fuzz.push(obj);
        obj.raycast = () => {};
      }
      loc = [];
      nor = [];
      col = [];
      skin = [];
      weight = [];
    }
    function surf(a, t) {
      let pos = sample(a, t),
        normal = sample(a + 0.001, t)
          .sub(sample(a - 0.001, t))
          .cross(sample(a, t + 0.0004).sub(sample(a, t - 0.0004)))
          .normalize();
      let shade = 0.91 + 0.085 * normal.y;
      if (area === "coat") {
        let d = Math.hypot(
          pos.x / 0.35,
          (pos.y - (pink ? 1.314 : 1.38)) / 0.255,
        );
        shade *=
          1 -
          0.14 * Math.exp(-((pos.y - 1.018) ** 2) / 0.009) -
          0.12 * Math.exp(-((d - 0.94) ** 2) / 0.036) * max(0, normal.z) -
          0.16 * smooth((0.37 - pos.y) * 6);
      }
      return { pos, normal, c: color.clone().multiplyScalar(shade) };
    }
    for (let k = 0; k <= h; k++)
      for (let j = 0; j < n; j++) {
        let { pos, normal, c } = surf((j * tau) / n, 0.0001 + (k / h) * 0.9998);
        vert(pos, normal, c);
        if (k < h) {
          let ix = k * n + j,
            iy = k * n + ((j + 1) % n);
          index.push(ix, iy, ix + n, ix + n, iy, iy + n);
        }
      }
    piece(false);
    const strands = Math.round(count * detail * (detail > 0.7 ? 1.35 : 1));
    for (let k = 0; k < strands; k++) {
      let a = random() * tau,
        t = random() * 0.998 + 0.001,
        { pos, normal, c } = surf(a, t);
      // Tufts bend together and lie against the fabric, especially at seams.
      const direction =
        sin(28 * pos.y + 21 * pos.x + 7 * pos.z) +
        0.45 * sin(61 * pos.z - 39 * pos.y);
      const across = V(
        cos(a),
        0.25 * direction + 0.23 * random() - 0.116,
        -sin(a),
      ).normalize();
      const len = 0.007 + 0.009 * random() + 0.008 * random() ** 6;
      const tip = pos
        .clone()
        .addScaledVector(normal, len * 0.71)
        .addScaledVector(
          across,
          len * (0.32 * direction + 0.52 * (random() - 0.5)),
        );
      tip.y -= len * (0.44 + random() * 0.5);
      const width = 0.00068 + random() * 0.00122;
      const q = c.clone().multiplyScalar(0.68 + random() * 0.47);
      const fibreN = normal
        .clone()
        .addScaledVector(across, 0.39 * (random() - 0.5))
        .normalize();
      vert(pos.clone().addScaledVector(across, -width), fibreN, q);
      vert(pos.clone().addScaledVector(across, width), fibreN, q);
      vert(tip, fibreN, q.multiplyScalar(1.29));
    }
    piece(true);
  }
  plush(
    root,
    [
      [0.192, 0, 0],
      [0.2, 0.23, 0.21],
      [0.25, 0.36, 0.315],
      [0.39, 0.455, 0.386],
      [0.62, 0.496, 0.411],
      [0.84, 0.485, 0.392],
      [1.04, pink ? 0.374 : 0.438, 0.36],
      [1.2, pink ? 0.432 : 0.447, 0.397],
      [1.42, 0.433, 0.393],
      [1.56, 0.394, 0.35],
      [1.69, 0.305, 0.27],
      [1.767, 0.166, 0.15],
      [1.784, 0, 0],
    ],
    32000,
    [body, head],
    [0.86, 1.286],
    "coat",
  );
  const arms = [],
    feet = [],
    eyes = [],
    ears = [];
  const ink = new T.MeshPhysicalMaterial({
      color: 0x211214,
      roughness: 0.19,
      clearcoat: 0.42,
      clearcoatRoughness: 0.12,
    }),
    mouth = mat("#45251c"),
    shine = new T.MeshBasicMaterial({ color: 0xfffcf4 });
  const face = joint(head, "Face", 0, (pink ? 1.316 : 1.385) - 1.04, 0);
  let faceW = pink ? 0.314 : 0.346,
    faceH = pink ? 0.226 : 0.246;
  const skinC = new T.Color("#ffe5bf"),
    rose = new T.Color(pink ? "#ef858f" : "#f7ab92");
  function front(x, y) {
    return 0.46 - 0.375 * x * x - 0.42 * y * y;
  }
  let pos = [],
    tint = [],
    idx = [];
  const rings = compact ? 38 : 58,
    segments = compact ? 84 : 128;
  for (let j = 0; j <= rings; j++)
    for (let k = 0; k < segments; k++) {
      let a = (k * tau) / segments,
        r = j / rings,
        y = sp(sin(a), 0.78) * faceH * r,
        x = sp(cos(a), 0.78) * faceW * r * (1 - y * 0.29);
      let z = front(x, y) - 0.047 * pow(r, 11);
      pos.push(x, y, z);
      let blush =
        0.86 *
        Math.exp(
          -(
            ((abs(x) - faceW * 0.58) / 0.076) ** 2 +
            ((y + 0.069) / 0.063) ** 2
          ),
        );
      tint.push(
        ...skinC
          .clone()
          .lerp(rose, blush)
          .multiplyScalar(
            1 -
              0.21 * pow(r, 7) -
              0.16 *
                Math.exp(
                  -(
                    ((abs(x) - faceW * 0.506) / 0.043) ** 2 +
                    ((y + 0.005) / 0.042) ** 2
                  ),
                ),
          )
          .toArray(),
      );
      if (j) {
        let b = j * segments + k,
          d = j * segments + ((k + 1) % segments);
        idx.push(b - segments, b, d, d, d - segments, b - segments);
      }
    }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  geo.setIndex(idx);
  surfaces.add(geo, segments, rings, true);
  geo.computeVertexNormals();
  put(face, geo, faceCloth);
  // A rolled fabric binding follows the outer face profile, with a fine
  // recessed thread around the join. It stays attached during head turns.
  const seam = (radius: number, zOffset: number) =>
    Array.from({ length: 104 }, (_, k) => {
      const a = (k * tau) / 104,
        y = sp(sin(a), 0.78) * faceH * radius,
        x = sp(cos(a), 0.78) * faceW * radius * (1 - y * 0.29);
      return V(x, y, front(x, y) - 0.047 * pow(radius, 11) + zOffset);
    });
  const binding = mat(pink ? 0xe28d9f : 0xd8b78b, 0.83);
  binding.name = id + "_Binding";
  tube(face, seam(0.987, 0.003), 0.0063, binding, true);
  const thread = mat(pink ? 0xffc5c8 : 0xffebce, 0.91);
  thread.name = id + "_Thread";
  tube(face, seam(0.982, 0.008), 0.00185, thread, true);
  const smile = joint(face, "Smile", 0, -0.067, 0.459);
  tube(
    smile,
    Array.from({ length: 13 }, (_, j) =>
      V((j - 6) * 0.0083, -0.018 + 0.018 * ((j - 6) / 6) ** 2, -0.002),
    ),
    0.0047,
    mouth,
  );
  for (let sign of [-1, 1]) {
    oval(smile, mouth, sign * 0.05, 0, -0.002, 0.0047, 0.0047, 0.0047);
    let side = sign === 1 ? "L" : "R";
    let eye = joint(
      face,
      "Eye" + side,
      sign * faceW * 0.506,
      0.002,
      front(faceW * 0.506, 0),
    );
    const iris = mat(0x693d25, 0.26);
    iris.name = id + "_Iris";
    oval(eye, iris, 0, -0.001, 0, 0.036, 0.037, 0.0208);
    oval(eye, ink, 0, 0.002, 0.002, 0.032, 0.034, 0.021);
    oval(eye, shine, 0.011, 0.015, 0.018, 0.007, 0.009, 0.003);
    oval(eye, shine, -0.012, -0.01, 0.019, 0.003, 0.003, 0.002);
    eyes.push(eye);
    let arm = joint(body, "Shoulder" + side, sign * 0.395, 0.644, 0, true),
      end = joint(arm, "Paw" + side, 0, -0.339, 0, true);
    let holder = joint(body, "Sleeve" + side, sign * 0.395, 0.644, 0);
    plush(
      holder,
      [
        [-0.66, 0, 0],
        [-0.643, 0.066, 0.071],
        [-0.589, 0.095, 0.095],
        [-0.454, 0.106, 0.115],
        [-0.26, 0.108, 0.118],
        [-0.103, 0.103, 0.108],
        [0.014, 0.085, 0.084],
        [0.063, 0, 0],
      ],
      5700,
      [end, arm],
      [-0.46, -0.23],
      "arm" + side,
    );
    arms.push({ arm, end });
    let foot = joint(
      root,
      "Foot" + side,
      sign * (pink ? 0.16 : 0.207),
      0.224,
      0,
    );
    let w = pink ? 0.124 : 0.154;
    plush(
      foot,
      [
        [-0.219, 0, 0],
        [-0.215, w * 0.78, 0.122],
        [-0.19, w, 0.164],
        [-0.12, w, 0.165],
        [0.045, w * 1.17, 0.169],
        [0.148, w, 0.11],
        [0.17, 0, 0],
      ],
      3300,
      null,
      [],
      "leg" + side,
    );
    feet.push(foot);
    if (pink) {
      let e = joint(head, "Ear" + side, sign * 0.278, 0.693, -0.02);
      plush(
        e,
        [
          [-0.11, 0, 0],
          [-0.072, 0.09, 0.07],
          [0, 0.111, 0.096],
          [0.078, 0.081, 0.072],
          [0.108, 0, 0],
        ],
        2300,
        null,
        [],
        "ear" + side,
      );
      ears.push(e);
    }
  }
  let specs = joint(face, "Shades");
  if (pink) {
    const frame = new T.MeshPhysicalMaterial({
      color: 0x1c1720,
      roughness: 0.23,
      clearcoat: 0.48,
      clearcoatRoughness: 0.18,
    });
    const smoked = new T.MeshPhysicalMaterial({
      name: "Pochi_Obsidian",
      vertexColors: true,
      side: T.DoubleSide,
      metalness: 0.31,
      roughness: 0.135,
      clearcoat: 0.74,
      clearcoatRoughness: 0.095,
      envMapIntensity: 1.18,
    });
    // Sliding reflections on the curved glasses stay in world space.
    smoked.customProgramCacheKey = () => "smoked39";
    smoked.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
       vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
       float panes=smoothstep(.018,.052,reflected.y)*(1.-smoothstep(.32,.37,reflected.y));
       float sash=abs(fract(reflected.x*5.+.33)-.5);
       float stripe=exp(-40.*abs(reflected.y-.23+.17*reflected.x));
       outgoingLight+=vec3(.029,.055,.069)*panes*(1.-smoothstep(.38,.48,sash))+.12*stripe*vec3(1.,.86,.67);
       #include <opaque_fragment>`,
      );
    };
    for (let sign of [-1, 1]) {
      let lens = joint(
        specs,
        sign < 0 ? "LensR" : "LensL",
        sign * 0.162,
        0.014,
        0.49,
      );
      lens.rotation.y = sign * 0.18;
      let ring = [],
        v = [0, 0, 0.009],
        co = [0.01, 0.011, 0.016],
        ind = [];
      for (let j = 1; j <= 26; j++)
        for (let k = 0; k < 96; k++) {
          let t = (tau * k) / 96,
            r = j / 26,
            y = 0.099 * sp(sin(t), 0.77) * r,
            x = 0.123 * sp(cos(t), 0.76) * r * (1 + y * 0.74);
          if (j === 26) ring.push(V(x, y, 0));
          v.push(x, y, 0.009 * (1 - r * r));
          // Smoke gradient only. The curved clearcoat reflects the active environment.
          const l = 0.005 + 0.018 * smooth(y * 6 + 0.35);
          co.push(l * 0.9, l, l * 1.31);
          let b = 1 + (j - 1) * 96 + k,
            d = 1 + (j - 1) * 96 + ((k + 1) % 96);
          if (j === 1) ind.push(0, b, d);
          else ind.push(b - 96, b, d, d, d - 96, b - 96);
        }
      let geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(co, 3));
      geo.setIndex(ind);
      geo.computeVertexNormals();
      put(lens, geo, smoked);
      tube(lens, ring, 0.0105, frame, true);
      const gilding = new T.MeshStandardMaterial({
        color: 0xc39563,
        metalness: 0.86,
        roughness: 0.31,
        name: "Pochi_Rim",
      });
      tube(
        lens,
        ring.map((v) => V(v.x * 0.951, v.y * 0.947, v.z + 0.01)),
        0.00155,
        gilding,
        true,
      );
      tube(
        specs,
        [
          V(0.276 * sign, 0.048, 0.468),
          V(0.316 * sign, 0.058, 0.433),
          V(0.393 * sign, 0.052, 0.204),
        ],
        0.014,
        frame,
      );
      oval(
        specs,
        mat("#99918e"),
        sign * 0.298,
        0.05,
        0.474,
        0.011,
        0.003,
        0.003,
      );
    }
    tube(
      specs,
      [V(-0.05, 0.07, 0.512), V(0, 0.078, 0.517), V(0.05, 0.07, 0.512)],
      0.015,
      frame,
    );
  }
  const bowl = joint(body, "Teabowl");
  const liquid = teabowl(bowl, pink);
  liquid.name = id + "_Matcha";
  rig.push(liquid);
  // GLTFExporter skips invisible objects. Keep the prop available to exported
  // clips while suppressing all eight draw calls during non-tea live poses.
  let baking = false;
  const includeProps = () => {
    baking = true;
  };
  const hiddenBowl = () => {
    bowl.visible = baking;
    // A bound transform lets glTF mixers switch the prop with the Tea clip.
    bowl.scale.setScalar(0.00001);
    bowl.position.set(0, 0.41, 0.16);
    bowl.rotation.set(0, 0, 0);
    liquid.rotation.x = 0;
  };
  hiddenBowl();
  function look(x: number, y: number) {
    eyes.forEach((e, k) => {
      e.position.x = (k * 2 - 1) * faceW * 0.506 + x;
      e.position.y = 0.002 + y;
      e.position.z = front(e.position.x, e.position.y);
    });
  }
  const follow = new FollowThrough(i);
  // Made on demand for seasonal close-ups. Standard game and baked rigs
  // keep their existing hierarchy and animations.
  let lids: T.Mesh[] | undefined;
  const makeLids = () =>
    eyes.map(() => {
      const lid = tube(
        face,
        Array.from({ length: 9 }, (_, k) => {
          const x = (k - 4) * 0.009;
          return V(x, 0.009 - 0.015 * (x / 0.036) ** 2, -0.36 * x * x);
        }),
        0.0054,
        mouth,
      );
      lid.name = id + "_HappyLid";
      return lid;
    });
  function perform(cue: ReturnType<typeof performanceCue>, palm: T.Vector3) {
    const { yaw, pitch, roll, joy, reach, lift, bow } = cue;
    head.rotation.y += yaw;
    head.rotation.x += pitch;
    head.rotation.z += roll;
    body.rotation.x += 0.47 * bow + 0.052 * reach;
    body.rotation.y += yaw * 0.26;
    smile.scale.x *= 1 + joy * (pink ? 0.15 : 0.24);
    smile.scale.y *= 1 + joy * 0.66;
    smile.position.y += 0.007 * joy;
    warmth.value = joy;
    motion.value.x += cue.breeze;
    motion.value.y += lift * 0.005;
    specs.position.y += 0.011 * joy - 0.009 * bow;
    specs.rotation.z -= roll * 0.15;
    ears.forEach(
      (e, k) =>
        (e.rotation.z +=
          (k ? 1 : -1) * (0.09 * joy - 0.14 * bow + 0.11 * lift)),
    );
    if (yaw || pitch) look(yaw * 0.05, -pitch * 0.047);
    if (!pink && cue.eyes > 0) {
      lids ??= makeLids();
      eyes.forEach((eye, k) => {
        const lid = lids[k];
        lid.position.copy(eye.position);
        lid.position.z += 0.006;
        lid.rotation.y = k ? 0.13 : -0.13;
        lid.scale.y = 0.42 + 0.66 * cue.eyes;
        eye.scale.y = Math.max(0.07, eye.scale.y * (1 - cue.eyes));
        lid.visible = cue.eyes > 0.79;
        eye.visible = !lid.visible;
      });
    }
    const sign = pink ? -1 : 1;
    const { arm, end } = arms[pink ? 0 : 1];
    if (reach > 0) {
      arm.rotation.y = -sign * 1.42 * reach;
      arm.rotation.z = T.MathUtils.lerp(
        arm.rotation.z,
        sign * (1.595 + 0.187 * lift),
        reach,
      );
      end.rotation.z = sign * (-0.127 + 0.54 * reach + 0.08 * lift);
      end.rotation.x = -0.088 + 0.088 * reach;
    }
    if (bow > 0) {
      for (const { arm } of arms) arm.rotation.x -= 0.51 * bow;
    }
    end.localToWorld(palm.set(0, -0.227, 0));
  }
  function pose(action, t, strength = 1, live = false, quiet = 0) {
    hiddenBowl();
    warmth.value = 0;
    smile.position.y = -0.067;
    if (lids) {
      for (const lid of lids) lid.visible = false;
      for (const eye of eyes) eye.visible = true;
    }
    let q = t / lengths[action],
      u = tau * q,
      ramp = smooth(q * 5) * smooth((1 - q) * 5) * strength;
    const a = (k) => (action === k ? ramp : 0);
    let walk = action === 1 ? strength : 0,
      wave = a(2),
      bow = a(3),
      jump = action === 4 ? strength : 0,
      dance = a(5),
      sleep = a(6),
      high = a(7),
      phase = sin(u),
      step = phase * walk;
    let air = clamp((q - 0.22) / 0.46),
      lift = jump * 4 * air * (1 - air);
    let squat =
      jump *
      (Math.exp(-(((q - 0.163) / 0.055) ** 2)) +
        0.7 * Math.exp(-(((q - 0.727) / 0.058) ** 2)));
    let beat = sin(u * 4),
      hit = smooth((q - 0.18) * 5) * smooth((0.79 - q) * 5) * high;
    const rest = live
      ? sin((1.54 - i * 0.11) * follow.phase + i * 1.41)
      : sin(tau * (q + i * 0.23));
    const settle = 0.64 * sin(u - 0.31 + i) + 0.36 * sin(2 * u - 0.46);
    const impulse = jump * (sin(PI * air * 2) - squat * 0.48);
    motion.value.set(
      -0.0032 * step - 0.003 * beat * dance,
      -0.006 * impulse - 0.0014 * rest,
      -0.003 * walk - 0.0025 * bow,
      u * (action === 1 ? 1 : 2) + i,
    );
    if (live) {
      motion.value.x += follow.lean * 0.05 + follow.gust;
      motion.value.w = follow.phase * 3.2 + i;
    }
    const sway = (action === 0 ? 0.016 : 0.003) * settle;
    root.position.set(
      sway +
        0.039 * step +
        0.058 * beat * dance +
        (pink ? -1 : 1) * hit * 0.065,
      0.39 * lift + 0.038 * step * step * (1 - .6 * quiet) + 0.048 * dance * abs(beat),
      0,
    );
    body.scale.y =
      1 + 0.012 * rest - 0.095 * squat + 0.03 * lift - 0.055 * sleep;
    body.scale.x = body.scale.z = 1 + 0.067 * squat - 0.014 * lift;
    body.rotation.set(
      0.75 * bow + 0.18 * sleep + 0.08 * squat,
      0.118 * step + (pink ? -0.35 : 0.35) * high,
      -sway * 0.77 + 0.06 * step + 0.105 * dance * beat - 0.076 * wave,
    );
    head.rotation.set(
      0.027 * rest +
        0.21 * bow -
        0.09 * lift +
        0.23 * sleep +
        0.066 * dance * cos(4 * u),
      0.055 * sin(tau * q + i) + 0.135 * wave,
      0.028 * rest +
        0.019 * settle +
        0.167 * wave +
        0.108 * sleep +
        0.07 * dance * sin(4 * u - 0.6),
    );
    if (live) {
      head.rotation.z += follow.lean * 0.31;
      head.rotation.y += follow.lean * 0.62;
    }
    const attend = smooth((q - 0.09) * 18) - smooth((q - 0.55) * 13);
    look(
      0.009 * (pink ? -1 : 1) * attend + 0.004 * wave,
      0.0028 * settle - 0.006 * bow,
    );
    smile.scale.x = 1 + 0.084 * wave + 0.067 * dance - 0.15 * sleep;
    smile.rotation.z = 0.04 * settle + 0.036 * wave;
    let blink = live
      ? follow.lids
      : 1 -
        smooth((0.073 - abs(t - lengths[action] * (0.34 + i * 0.25))) / 0.056);
    for (let eye of eyes)
      eye.scale.y = max(
        0.083,
        blink * (1 - sleep) * (1 - bow) * (1 - lift * 0.93),
      );
    smile.scale.y = 1 + 0.42 * wave + 0.61 * lift + 0.26 * dance - 0.44 * sleep;
    specs.position.y =
      0.021 * lift +
      0.011 * abs(beat) * dance +
      0.007 * squat -
      0.007 * impulse;
    specs.rotation.z = 0.019 * step + 0.016 * dance * sin(4 * u - 0.36);
    for (let k = 0; k < 2; k++) {
      let sign = k * 2 - 1,
        side = sign * (pink ? -1 : 1),
        lead = side > 0 ? 1 : 0;
      let { arm, end } = arms[k],
        leg = feet[k],
        pace = step * sign;
      arm.position.set(sign * 0.395, 0.644, 0);
      arm.rotation.order = "YXZ";
      arm.rotation.z =
        sign *
        (0.336 +
          0.019 * rest +
          0.045 * bow +
          0.98 * lift +
          (0.95 + 0.5 * sin(4 * u + sign)) * dance +
          (1 - lead) * (1.83 + 0.28 * sin(3 * u)) * wave +
          lead * 1.57 * hit +
          0.11 * sleep);
      arm.rotation.x =
        0.46 * pace -
        0.23 * wave -
        0.265 * bow -
        0.26 * dance -
        0.18 * lift -
        0.24 * sleep;
      arm.rotation.y = -sign * 0.13 * wave;
      end.rotation.y = 0;
      end.rotation.z =
        sign *
        (-0.127 +
          0.39 * (1 - lead) * wave * sin(3 * u - 0.72) +
          0.18 * dance * cos(4 * u) +
          lead * 0.12 * hit);
      end.rotation.x = -0.088 - 0.15 * wave - 0.13 * lift;
      leg.position.x = sign * (pink ? 0.16 : 0.207);
      leg.position.y =
        0.224 +
        0.097 * max(0, sign * cos(u)) * walk +
        0.09 * lift +
        0.043 * dance * max(0, sign * cos(4 * u));
      leg.position.z = 0.17 * pace + lift * 0.076;
      leg.rotation.x = -0.19 * pace - 0.36 * lift;
      leg.rotation.z = sign * (0.109 * dance * beat + 0.19 * lift);
      if (quiet > 0 && walk) {
        // One planted half-cycle covers 39 cm. Cancel the walker's motion
        // during support, then swing through with matching endpoint speeds.
        const phase = ((q + (sign > 0 ? .75 : .25)) % 1) * 2;
        const swing = Math.max(0, phase - 1);
        const forward = stepLength * (.5 - phase + 2 * smooth(swing));
        const lift = .058 * sin(PI * swing) ** 2;
        const weight = quiet * walk;
        leg.position.x -= root.position.x * weight;
        // contact() already removes 73% of the vertical body motion.
        leg.position.y += (.224 + lift - .27 * root.position.y - leg.position.y) * weight;
        leg.position.z += (forward - leg.position.z) * weight;
        leg.rotation.x *= 1 - weight;
      }
      if (pink) {
        ears[k].rotation.z =
          sign *
          (0.09 +
            0.22 * lift +
            0.08 * impulse +
            0.045 * step +
            0.18 * sin(4 * u - 0.4) * dance);
        if (live)
          ears[k].rotation.z += follow.lean * (k ? 0.85 : 1) + follow.gust * 3;
        ears[k].position.y =
          0.693 +
          0.005 * settle -
          0.011 * impulse +
          0.012 * lift +
          0.014 * dance * sin(4 * u - 0.48);
      }
    }
  }
  // Keep the board in torso space and solve both wrists against its underside.
  // Build only on use so the original exported rigs and clips stay identical.
  let supplies: T.Mesh | undefined;
  function contact(
    mode: string,
    amount: number,
    t: number,
    floorDelta: (x, z) => number,
    walking: boolean,
    studio = false,
  ) {
    const carrying = mode === "carry" && amount > 0;
    if (carrying && !supplies) {
      supplies = new T.Mesh(new T.BoxGeometry(.78,.11,.16),mat(0xa76a38,.82));
      supplies.name = id + "_Supplies";
      supplies.position.set(0,.49,.49);
      body.add(supplies);
    }
    if (supplies) supplies.visible = carrying;
    const seated = ["sit", "type", "eat", "tea", "soak"].includes(mode);
    const lie = mode === "lie";
    const w = smooth(amount);
    root.rotation.x = lie ? (-Math.PI / 2) * w : 0;
    const sip = mode === "tea" ? smooth(0.5 - 0.5 * cos(t * PI * 0.5)) : 0;
    if (mode === "tea" && w > 0) {
      bowl.visible = true;
      const reach = sip * smooth(w);
      head.rotation.x += w * (0.34 - 0.175 * sip);
      head.rotation.y *= 1 - w * 0.87;
      look(0, -0.014 * w);
      smile.scale.x *= 1 - 0.34 * reach;
      smile.scale.y *= 1 - 0.59 * reach;
      for (const e of eyes) e.scale.y *= 1 - 0.893 * reach ** 4;
      // Work in torso space. The cup pivots at the lip, then both wrists
      // follow the same moving ceramic instead of replaying an arm gesture.
      const lip = V(0, -0.018 * smile.scale.y, 0)
        .add(smile.position)
        .add(face.position)
        .applyQuaternion(head.quaternion)
        .add(head.position);
      const tilt = -0.245 * sip ** 3;
      bowl.rotation.x = tilt;
      const rim = V(0, 0.066, -0.106).applyQuaternion(bowl.quaternion);
      bowl.position.set(0, 0.46, 0.54).lerp(lip.sub(rim), sip);
      bowl.position.z += 0.025 * Math.sin(Math.PI * sip);
      bowl.scale.setScalar(Math.max(0.00001, smooth((w - 0.72) / 0.24)));
      liquid.rotation.x = -tilt;
      for (const { arm } of arms) {
        arm.position.z = w * (0.067 + 0.076 * sip);
        arm.position.y += 0.032 * reach;
      }
    }
    if (lie) {
      head.rotation.x += 0.12 * w;
      body.rotation.x *= 1 - w;
    }
    for (let k = 0; k < 2; k++) {
      let sign = k * 2 - 1,
        leg = feet[k],
        { arm, end } = arms[k];
      if (walking) {
        // The foot's world-space contact sample offsets the plush leg independently.
        const offset = floorDelta(leg.position.x, leg.position.z);
        leg.position.y +=
          Math.max(-0.18, Math.min(0.19, offset)) - root.position.y * 0.73;
      }
      if (seated) {
        leg.position.z += w * 0.355;
        leg.position.y += w * 0.037;
        leg.rotation.x -= w * 1.19;
      }
      if (!w) continue;
      const typing = mode === "type" || mode === "work",
        eat = mode === "eat" || mode === "tea";
      if (typing && studio) {
        // Bring the shoulders forward before solving the elbow, so the
        // rounded paws can tap the near row without extending the arms.
        arm.position.z += w * .13;
        arm.position.y -= w * .045;
      }
      const reach = typing ? 0.535 : eat ? 0.482 : seated ? 0.351 : 0.135;
      const rise = typing
        ? 0.074 * sin(t * 3.5 * PI + k * PI)
        : eat && k === 1
          ? 0.225 * (1 - cos(t * PI))
          : 0;
      // Solve the shoulder and elbow in a plane whose azimuth follows the target.
      const target = carrying
        ? V(sign * .21, .431, .49).sub(arm.position)
        : mode === "tea"
          ? V(sign * 0.184, -0.009, -0.022)
              .applyQuaternion(bowl.quaternion)
              .add(bowl.position)
              .sub(arm.position)
          : V(
              -sign * (typing ? 0.135 : 0.06),
              (typing ? -0.328 : eat ? -0.423 : -0.492) + rise,
              reach,
            );
      const down = V(0, -1, 0),
        dir = target.clone().normalize();
      let a = 0.339,
        b = carrying ? .28 : mode === "tea" ? 0.242 : 0.311,
        d = Math.min(
          a + b - 0.001,
          Math.max(abs(a - b) + 0.001, target.length()),
        );
      const center = (a * a + d * d - b * b) / (2 * d),
        bend = V(sign * 0.39, -1, 0);
      bend.addScaledVector(dir, -bend.dot(dir)).normalize();
      let elbow = dir
        .clone()
        .multiplyScalar(center)
        .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - center * center)));
      let upper = new T.Quaternion().setFromUnitVectors(
        down,
        elbow.clone().normalize(),
      );
      let lower = new T.Quaternion().setFromUnitVectors(
        down,
        dir.multiplyScalar(d).sub(elbow).normalize(),
      );
      arm.quaternion.slerp(upper, w);
      end.quaternion.slerp(upper.clone().invert().multiply(lower), w);
    }
    if (mode === "type" || mode === "work")
      head.rotation.x += w * (0.19 + 0.04 * sin(PI * t));
    if (mode === "soak" || lie) for (let e of eyes) e.scale.y *= 1 - 0.905 * w;
  }
  function glance(amount: number, sync: number, turnWithBowl = false) {
    if (bowl.scale.x > 0.01) {
      // The lip, both hands and bowl share this parent. Turn them together
      // for a live reply without moving the cup relative to the mouth.
      if (turnWithBowl) body.rotation.y += amount * .36;
      return;
    }
    look(0.019 * amount, 0.003 * amount);
    head.rotation.y += amount * 0.41;
    body.rotation.y += amount * 0.075;
    head.rotation.z += amount * 0.105;
    head.rotation.x += Math.abs(amount) * 0.082 * Math.sin(sync * 6);
    smile.scale.y += Math.abs(amount) * 0.26;
  }
  return {
    p,
    pose,
    rig,
    fuzz,
    contact,
    glance,
    perform,
    includeProps,
    follow,
    surfaces,
  };
}
export function clip(a, index) {
  a.includeProps();
  const extra = ["sit", "type", "eat", "lie", "soak", "tea"][index - 8];
  let duration = extra ? 4 : lengths[index],
    n = Math.round(duration * 30),
    tracks = [],
    data = a.rig.map(() => [[], [], []]);
  for (let k = 0; k <= n; k++) {
    a.pose(extra ? 0 : index, (duration * k) / n);
    a.contact(extra || "", extra ? 1 : 0, (duration * k) / n, () => 0, false);
    a.rig.forEach((j, i) =>
      [j.position, j.quaternion, j.scale].forEach((x, l) =>
        data[i][l].push(...x.toArray()),
      ),
    );
  }
  const times = Array.from({ length: n + 1 }, (_, j) => j / 30);
  a.rig.forEach((j, i) =>
    ["position", "quaternion", "scale"].forEach((prop, l) => {
      let ar = data[i][l],
        size = l === 1 ? 4 : 3;
      if (!extra && !ar.some((v, k) => Math.abs(v - ar[k % size]) > 1e-6))
        return;
      let Track = l === 1 ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      tracks.push(new Track(j.name + "." + prop, times, ar));
    }),
  );
  return new T.AnimationClip(
    [
      "Idle",
      "Walk",
      "Wave",
      "Bow",
      "Jump",
      "Dance",
      "Sleep",
      "HighFive",
      "Sit",
      "Type",
      "Eat",
      "Lie",
      "Soak",
      "Tea",
    ][index],
    duration,
    tracks,
  );
}
