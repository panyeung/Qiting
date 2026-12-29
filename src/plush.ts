import * as T from "three";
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
  const soft = mat(0xffffff);
  soft.vertexColors = true;
  soft.side = T.DoubleSide;
  const pile = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  pile.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      T.ShaderChunk.normal_fragment_begin.replace(
        /gl_FrontFacing \? 1.0 : - 1.0/,
        "1.0",
      ),
    );
  };
  const ball = new T.SphereGeometry(1, 40, 28);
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
    let n = area === "coat" ? 108 : 44,
      h = area === "coat" ? 96 : 40;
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
      if (!hairs) geo.setIndex(index);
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
    for (let k = 0; k < count * detail; k++) {
      let a = random() * tau,
        t = random() * 0.998 + 0.001,
        { pos, normal, c } = surf(a, t);
      let across = V(cos(a), 0.32 * random() - 0.16, -sin(a)).normalize(),
        len = 0.011 + random() * 0.019;
      let tip = pos
        .clone()
        .addScaledVector(normal, len * 0.78)
        .addScaledVector(across, (random() - 0.5) * 0.019);
      tip.y -= len * (0.43 + random() * 0.45);
      let width = 0.0011 + random() * 0.00185;
      let q = c.clone().multiplyScalar(0.74 + random() * 0.41);
      vert(pos.clone().addScaledVector(across, -width), normal, q);
      vert(pos.clone().addScaledVector(across, width), normal, q);
      vert(tip, normal, q.multiplyScalar(1.22));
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
  const ink = mat("#151011", 0.24),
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
  for (let j = 0; j <= 58; j++)
    for (let k = 0; k < 128; k++) {
      let a = (k * tau) / 128,
        r = j / 58,
        y = sp(sin(a), 0.78) * faceH * r,
        x = sp(cos(a), 0.78) * faceW * r * (1 - y * 0.29);
      let z = front(x, y) - 0.047 * pow(r, 11);
      pos.push(x, y, z);
      let blush =
        0.76 *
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
          .multiplyScalar(1 - 0.19 * pow(r, 7))
          .toArray(),
      );
      if (j) {
        let b = j * 128 + k,
          d = j * 128 + ((k + 1) % 128);
        idx.push(b - 128, b, d, d, d - 128, b - 128);
      }
    }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  put(face, geo, soft);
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
    oval(eye, ink, 0, 0, 0, 0.035, 0.037, 0.021);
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
    const frame = mat("#18151a", 0.28);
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
        co = [0.009, 0.008, 0.01],
        ind = [];
      for (let j = 1; j <= 26; j++)
        for (let k = 0; k < 96; k++) {
          let t = (tau * k) / 96,
            r = j / 26,
            y = 0.099 * sp(sin(t), 0.77) * r,
            x = 0.123 * sp(cos(t), 0.76) * r * (1 + y * 0.74);
          if (j === 26) ring.push(V(x, y, 0));
          v.push(x, y, 0.009 * (1 - r * r));
          let l =
            0.005 +
            0.018 * smooth(y * 7 + 0.2) +
            0.085 *
              Math.exp(
                -(
                  ((x - 0.063) / 0.056) ** 2 +
                  ((y - 0.067 + 0.25 * (x - 0.063)) / 0.024) ** 2
                ),
              ) +
            0.007 * smooth(-y * 10);
          co.push(l, l * 0.96, l * 0.91);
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
      put(
        lens,
        geo,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.93,
        }),
      );
      tube(lens, ring, 0.0105, frame, true);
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
  function pose(action, t, strength = 1) {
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
      pulse = sin(u * 2),
      hit = smooth((q - 0.18) * 5) * smooth((0.79 - q) * 5) * high;
    let rest = sin(tau * (q + i * 0.23));
    root.position.set(
      0.039 * step + 0.058 * beat * dance + (pink ? -1 : 1) * hit * 0.065,
      0.39 * lift + 0.038 * step * step + 0.048 * dance * abs(beat),
      0,
    );
    body.scale.y =
      1 + 0.012 * rest - 0.095 * squat + 0.03 * lift - 0.055 * sleep;
    body.scale.x = body.scale.z = 1 + 0.067 * squat - 0.014 * lift;
    body.rotation.set(
      0.75 * bow + 0.18 * sleep + 0.08 * squat,
      0.118 * step + (pink ? -0.35 : 0.35) * high,
      0.06 * step + 0.105 * dance * beat - 0.076 * wave,
    );
    head.rotation.set(
      0.027 * rest +
        0.21 * bow -
        0.09 * lift +
        0.23 * sleep +
        0.066 * dance * cos(4 * u),
      0.055 * sin(tau * q + i) + 0.135 * wave,
      0.036 * rest +
        0.167 * wave +
        0.108 * sleep +
        0.07 * dance * sin(4 * u - 0.6),
    );
    let blink =
      1 -
      smooth((0.073 - abs(t - lengths[action] * (0.34 + i * 0.25))) / 0.056);
    for (let eye of eyes)
      eye.scale.y = max(
        0.083,
        blink * (1 - sleep) * (1 - bow) * (1 - lift * 0.93),
      );
    smile.scale.y = 1 + 0.42 * wave + 0.61 * lift + 0.26 * dance - 0.44 * sleep;
    specs.position.y = 0.021 * lift + 0.011 * abs(beat) * dance + 0.007 * squat;
    for (let k = 0; k < 2; k++) {
      let sign = k * 2 - 1,
        side = sign * (pink ? -1 : 1),
        lead = side > 0 ? 1 : 0;
      let { arm, end } = arms[k],
        leg = feet[k],
        pace = step * sign;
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
      leg.position.y =
        0.224 +
        0.097 * max(0, sign * cos(u)) * walk +
        0.09 * lift +
        0.043 * dance * max(0, sign * cos(4 * u));
      leg.position.z = 0.17 * pace + lift * 0.076;
      leg.rotation.x = -0.19 * pace - 0.36 * lift;
      leg.rotation.z = sign * (0.109 * dance * beat + 0.19 * lift);
      if (pink) {
        ears[k].rotation.z =
          sign * (0.09 + 0.22 * lift + 0.18 * sin(4 * u - 0.4) * dance);
        ears[k].position.y =
          0.693 + 0.012 * lift + 0.014 * dance * sin(4 * u - 0.48);
      }
    }
  }
  function contact(
    mode: string,
    amount: number,
    t: number,
    floorDelta: (x, z) => number,
    walking: boolean,
  ) {
    const seated = ["sit", "type", "eat", "tea", "soak"].includes(mode);
    const lie = mode === "lie";
    const w = smooth(amount);
    root.rotation.x = lie ? (-Math.PI / 2) * w : 0;
    const sip = mode === "tea" ? smooth(0.5 - 0.5 * cos(t * PI * 0.5)) : 0;
    if (mode === "tea") head.rotation.x += w * (0.23 - 0.18 * sip);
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
      const reach =
        mode === "tea"
          ? 0.484 - 0.103 * sip
          : typing
            ? 0.535
            : eat
              ? 0.482
              : seated
                ? 0.351
                : 0.135;
      const rise = typing
        ? 0.074 * sin(t * 3.5 * PI + k * PI)
        : mode === "tea"
          ? 0.12 + 0.365 * sip
          : eat && k === 1
            ? 0.225 * (1 - cos(t * PI))
            : 0;
      // Solve the shoulder and elbow in a plane whose azimuth follows the target.
      const target = V(
        -sign * (mode === "tea" ? 0.29 : typing ? 0.135 : 0.06),
        (typing ? -0.328 : eat ? -0.423 : -0.492) + rise,
        reach,
      );
      const down = V(0, -1, 0),
        dir = target.clone().normalize();
      let a = 0.339,
        b = 0.311,
        d = Math.min(0.649, Math.max(0.04, target.length()));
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
  function glance(amount: number, sync: number) {
    head.rotation.y += amount * 0.41;
    body.rotation.y += amount * 0.075;
    head.rotation.z += amount * 0.105;
    head.rotation.x += Math.abs(amount) * 0.082 * Math.sin(sync * 6);
    smile.scale.y += Math.abs(amount) * 0.26;
  }
  return { p, pose, rig, fuzz, contact, glance };
}
export function clip(a, index) {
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
