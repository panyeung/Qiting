import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const tau = 2 * Math.PI;
const vector = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const arc = (profile: number[][]) =>
  new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  );

// Tetsubin with a flared, hollow spout. All dimensions are metres.
export function ironPot(root: T.Object3D, x: number) {
  const group = new T.Group();
  group.name = "Iron kettle";
  group.position.set(x, 0.859, 10.18);
  const metal = new T.MeshStandardMaterial({
    name: "Hammered blue iron",
    color: 0x3c4040,
    metalness: 0.56,
    roughness: 0.61,
    side: T.DoubleSide,
  });
  const bronze = new T.MeshStandardMaterial({
    name: "Brushed brass",
    color: 0xb3884c,
    metalness: 0.74,
    roughness: 0.34,
  });
  const rattan = new T.MeshStandardMaterial({
    name: "Rattan grip",
    color: 0x805031,
    roughness: 0.82,
  });
  function add(g: T.BufferGeometry, m: T.Material) {
    // The last ring from LatheGeometry retains the meridian segment length.
    if (g instanceof T.LatheGeometry) g.normalizeNormals();
    const q = new T.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    group.add(q);
    return q;
  }
  add(
    arc([
      [0, 0.005],
      [0.142, 0.005],
      [0.151, 0.022],
      [0.181, 0.034],
      [0.22, 0.073],
      [0.235, 0.126],
      [0.237, 0.185],
      [0.217, 0.25],
      [0.183, 0.293],
      [0.133, 0.315],
      [0.13, 0.326],
      [0, 0.326],
    ]),
    metal,
  );
  add(
    arc([
      [0, 0.328],
      [0.152, 0.328],
      [0.153, 0.341],
      [0.116, 0.356],
      [0.042, 0.369],
      [0.021, 0.38],
      [0, 0.38],
    ]),
    metal,
  );
  add(
    arc([
      [0, 0.374],
      [0.031, 0.374],
      [0.016, 0.39],
      [0.029, 0.413],
      [0.019, 0.428],
      [0, 0.43],
    ]),
    bronze,
  );
  const handle = new T.CatmullRomCurve3(
    [
      [-0.186, 0.251],
      [-0.232, 0.382],
      [-0.196, 0.526],
      [-0.09, 0.583],
      [0, 0.596],
      [0.09, 0.583],
      [0.196, 0.526],
      [0.232, 0.382],
      [0.186, 0.251],
    ].map(([x, y]) => vector(x, y, 0)),
  );
  add(new T.TubeGeometry(handle, 64, 0.013, 10, false), metal);
  const wrap = [];
  for (let j = 0; j <= 384; j++) {
    const t = 0.294 + (0.412 * j) / 384,
      a = (j * tau) / 12;
    const axis = handle.getTangent(t);
    wrap.push(
      handle
        .getPoint(t)
        .addScaledVector(vector(-axis.y, axis.x, 0), Math.sin(a) * 0.016)
        .add(vector(0, 0, 0.016 * Math.cos(a))),
    );
  }
  add(
    new T.TubeGeometry(new T.CatmullRomCurve3(wrap), 384, 0.0054, 6, false),
    rattan,
  );
  for (const side of [-1, 1]) {
    const lug = add(new T.TorusGeometry(0.023, 0.007, 7, 20), bronze);
    lug.position.set(0.19 * side, 0.267, 0);
    lug.rotation.y = Math.PI / 2;
  }
  const spout = new T.CatmullRomCurve3([
    vector(0.17, 0.106, 0),
    vector(0.268, 0.182, 0),
    vector(0.327, 0.28, 0),
    vector(0.386, 0.313, 0),
  ]);
  const pipe = new T.TubeGeometry(spout, 30, 0.058, 18, false);
  const pt = pipe.attributes.position;
  for (let j = 0; j < pt.count; j++) {
    const t = Math.floor(j / 19) / 30,
      center = spout.getPointAt(t);
    const p = new T.Vector3()
      .fromBufferAttribute(pt, j)
      .sub(center)
      .multiplyScalar(1.6 - 1.18 * t + 0.11 * Math.pow(t, 16))
      .add(center);
    pt.setXYZ(j, p.x, p.y, p.z);
  }
  pipe.computeVertexNormals();
  add(pipe, metal);
  const mouth = add(new T.TorusGeometry(0.031, 0.0037, 8, 32), bronze);
  mouth.position.copy(spout.getPoint(1));
  mouth.quaternion.setFromUnitVectors(vector(0, 0, 1), spout.getTangent(1));
  const studs = [];
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 48; i++) {
      const y = 0.094 + j * 0.019,
        r = 0.239 - 1.58 * (y - 0.153) ** 2,
        a = ((i + j * 0.5) * tau) / 48;
      studs.push(
        new T.SphereGeometry(0.0068, 5, 4).translate(
          r * Math.cos(a),
          y,
          r * Math.sin(a),
        ),
      );
    }
  add(mergeGeometries(studs), metal);
  for (const g of studs) g.dispose();
  const lip = add(new T.TorusGeometry(0.15, 0.0032, 7, 48), bronze);
  lip.position.y = 0.339;
  lip.rotation.x = Math.PI / 2;
  root.add(group);
}

export function koi(id: number) {
  const parts: T.BufferGeometry[] = [];
  const eye = new T.Color(0x242327),
    red = new T.Color(0xd94c22),
    gold = new T.Color(0xf49b2f),
    pearl = new T.Color(0xe7e1c4);
  const pigment = id % 3 ? red : gold;
  const body = new T.SphereGeometry(1, 32, 22).rotateX(Math.PI * 0.5);
  const pts = body.attributes.position,
    colors = [];
  for (let j = 0; j < pts.count; j++) {
    const x = pts.getX(j),
      y = pts.getY(j),
      z = pts.getZ(j),
      r = 0.77 + 0.32 * z;
    const pattern =
      Math.sin(8 * z + 3 * id) +
      Math.sin(3 * x + id + 5 * z) +
      Math.cos(7 * y + id);
    const c = pearl
      .clone()
      .lerp(pigment, T.MathUtils.smoothstep(pattern, -0.2, 0.29))
      .multiplyScalar(0.86 + 0.11 * y);
    if (id % 4 === 1 && pattern < -1.1) c.lerp(eye, 0.82);
    colors.push(...c.toArray());
    pts.setXYZ(j, x * r * 0.128, y * r * 0.099, z * 0.344);
  }
  body.computeVertexNormals();
  body.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  parts.push(body);
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    c: T.Color,
  ) {
    const geo = new T.SphereGeometry(1, 14, 8)
      .scale(w, h, d)
      .rotateY(angle)
      .translate(x, y, z);
    const rgb = [];
    for (let j = 0; j < geo.attributes.position.count; j++)
      rgb.push(...c.toArray());
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(geo);
  }
  for (const side of [-1, 1]) {
    oval(0.073 * side, 0.04, 0.246, 0.016, 0.014, 0.017, 0, eye);
    oval(0.104 * side, 0, 0.024, 0.053, 0.014, 0.112, -side * 0.75, pearl);
    oval(
      0.037 * side,
      0.006,
      -0.37,
      0.047,
      0.018,
      0.114,
      -side * 0.47,
      pigment,
    );
  }
  oval(0, 0.054, -0.07, 0.013, 0.062, 0.148, 0, pearl);
  const mat = new T.MeshStandardMaterial({
    name: "Koi",
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.065,
  });
  const clock = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.swim = clock;
    s.vertexShader =
      "uniform float swim;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    transformed.x+=sin(swim+position.z*8.)*pow(max(.0,.18-position.z),2.)*.29;
    transformed.y+=.005*sin(swim*.44+position.z*7.);`,
      );
  };
  const obj = new T.Mesh(mergeGeometries(parts), mat);
  for (const g of parts) g.dispose();
  obj.name = "Koi " + id;
  obj.userData.tick = (time: number) =>
    (clock.value = time * (4.75 + id * 0.18) + id);
  return obj;
}

export function steam() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  for (let j = 0; j < 26; j++) {
    const a = j * 2.4,
      x = 64 + 23 * Math.sin(a),
      y = 65 + 32 * Math.cos(a + 0.2);
    const b = g.createRadialGradient(x, y, 0, x, y, 28);
    b.addColorStop(0, "#eefdfd38");
    b.addColorStop(1, "#efffff00");
    g.fillStyle = b;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.32,
  });
}
