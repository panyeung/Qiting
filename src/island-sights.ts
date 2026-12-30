import * as T from "three";
import {
  elevation as y,
  random,
  sea,
  shore,
  trail,
  length,
  stops,
} from "./island-map";
import { batch, props } from "./island-land";
const { cos, sin, PI } = Math;
export function sights(root: T.Group) {
  const rnd = random(3397),
    mat = new T.MeshLambertMaterial({ flatShading: true });
  const sunlit = new T.MeshBasicMaterial(),
    cube = new T.BoxGeometry(),
    pebble = new T.DodecahedronGeometry(0.52),
    rod = new T.CylinderGeometry(0.47, 0.5, 1, 10);
  const boxes = [],
    rocks = [],
    posts = [],
    lamps = [],
    flowers = [],
    sprouts = [],
    gold = [];
  const wood = 0x84432b,
    tile = 0x354952,
    vermilion = 0xbd4526,
    cream = 0xf8efd5;
  const box = (...v: Parameters<typeof props>) => boxes.push(props(...v));
  function lantern(x, z) {
    const h = y(x, z);
    posts.push(props(x, h + 0.53, z, 0.16, 1.3, 0.16, wood));
    lamps.push(props(x, h + 1.3, z, 0.35, 0.49, 0.35, 0xffda83));
    box(x, h + 1.59, z, 0.6, 0.09, 0.6, tile);
    box(x, h + 1, z, 0.44, 0.1, 0.44, wood);
  }
  for (let s = 8; s < length; s += 17) {
    if (stops.some((t) => Math.abs(t.s - s) < 5)) continue;
    const p = trail(s, 2.21);
    lantern(p.x, p.z);
  }
  // A timber deck and a vermilion gate face the lake.
  for (let k = 0; k < 46; k++) {
    const x = -77 + k * 0.41;
    box(x, 3.08, -83, 0.39, 0.23, 3.7, k % 4 ? 0xa66b3d : 0xb78047);
    if (k % 5 === 0)
      for (const a of [-1, 1]) {
        posts.push(props(x, 1.15, -83 + a * 1.68, 0.26, 5.1, 0.26, 0x63422d));
        box(x, 3.73, -83 + a * 1.68, 0.33, 0.09, 0.33, tile);
      }
  }
  for (const a of [-1, 1]) {
    posts.push(props(-74, 5.32, -83 + a * 1.97, 0.46, 5.32, 0.46, vermilion));
    posts.push(props(-74, 3.61, -83 + a * 1.97, 0.54, 0.93, 0.54, tile));
  }
  for (const [h, d, t, c] of [
    [6.8, 5.8, 0.28, vermilion],
    [7.7, 6.2, 0.36, vermilion],
    [8, 6.8, 0.24, tile],
  ])
    box(-74, h, -83, 0.64, t, d, c);
  box(-74, 7.27, -83, 0.33, 1, 0.61, tile);
  // Bamboo grove, waterfall lip, boulders, white water and spray.
  for (let k = 0; k < 95; k++) {
    const side = k % 2 ? 1 : -1,
      x = side * (4 + rnd() * 11),
      z = -130 - rnd() * 10,
      h = y(x, z),
      l = 4 + 5 * rnd();
    posts.push(
      props(x, h + l * 0.5, z, 0.13, l, 0.13, k % 3 ? 0x678338 : 0x96a348),
    );
    for (let j = 0; j < 4; j++)
      rocks.push(
        props(
          x + sin(j * 2) * 0.61,
          h + l * (0.62 + 0.1 * j),
          z + cos(j * 2) * 0.53,
          2,
          0.54,
          1.7,
          j % 2 ? 0x7c9b43 : 0x476f43,
          rnd() * 3,
        ),
      );
  }
  for (let k = 0; k < 84; k++) {
    const x = (k % 2 ? 1 : -1) * (3.4 + rnd() * 5),
      z = -129.7 - rnd() * 4.8;
    rocks.push(
      props(
        x,
        y(x, z),
        z,
        2.7,
        2 + rnd() * 2,
        2.2,
        k % 3 ? 0x636962 : 0x8b8a75,
        rnd() * 6,
      ),
    );
  }
  const fall = new T.Group();
  root.add(fall);
  const sheets = [];
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.29,
      top = 6.95 + 0.12 * cos(i);
    const stream = new T.Mesh(
      new T.BoxGeometry(0.32, Math.hypot(top - 1.63, 2.15), 0.2),
      new T.MeshLambertMaterial({
        color: [0x9ddedb, 0xc7efed, 0x71bbbe][(i + 12) % 3],
      }),
    );
    stream.position.set(x, (top + 1.63) * 0.5, -130.18 + rnd() * 0.16);
    stream.rotation.x = -Math.atan2(2.15, top - 1.63);
    fall.add(stream);
    sheets.push({ x, top });
    box(x, top - 0.13, -132.6, 0.32, 0.26, 3.1, 0x86cccd);
    rocks.push(
      props(x, 1.95, -129.18, 0.94, 0.58 + rnd() * 0.44, 0.93, 0xdff5ee),
    );
  }
  rocks.push(props(0, 1.77, -129.96, 9.5, 0.33, 2.9, 0x51b5af));
  const spray = new T.InstancedMesh(
    pebble,
    new T.MeshBasicMaterial({ color: 0xf0fffc }),
    115,
  );
  fall.add(spray);
  // The beds share the same growth level and resume from the selected slot.
  for (let j = 0; j < 4; j++) {
    const x = 70 + 2.55 * (j % 2),
      z = -20.2 + Math.floor(j / 2) * 4.4,
      h = y(x, z);
    box(x, h + 0.14, z, 2.15, 0.43, 3.9, 0x71452f);
    for (const a of [-1, 1]) {
      box(x + a * 1.04, h + 0.34, z, 0.1, 0.24, 4, 0xca985c);
      box(x, h + 0.34, z + a * 1.93, 2.16, 0.24, 0.1, 0xca985c);
    }
    for (let n = 0; n < 42; n++) {
      const px = x + (rnd() - 0.5) * 1.79,
        pz = z + (rnd() - 0.5) * 3.49;
      sprouts.push(props(px, 0.25, pz, 0.19, 0.58, 0.24, 0x477f41));
      flowers.push(
        props(
          px,
          0.54 + rnd() * 0.26,
          pz,
          0.34,
          0.31,
          0.33,
          [0xf4a0b1, 0xffd364, 0xfff5ee, 0xc599cf][j],
          rnd() * 6,
        ),
      );
    }
  }
  const plants = new T.Group();
  root.add(plants);
  plants.position.y = 2.36;
  batch(plants, pebble, mat, sprouts);
  const blossoms = batch(plants, pebble, mat, flowers);
  for (let i = 0; i < 3; i++) {
    const x = 74.8,
      z = -24 + i * 5.8,
      h = y(x, z);
    posts.push(props(x, h + 1.2, z, 0.18, 2.4, 0.18, wood));
    box(x, h + 2.39, z, 0.22, 0.23, 6, wood);
    box(x, h + 1.33, z, 0.17, 0.14, 6, wood);
  }
  // South point light and a band of small wave-washed rocks.
  const lx = -2.4,
    lz = 443,
    base = y(lx, lz);
  for (let i = 0; i < 5; i++)
    posts.push(
      props(
        lx,
        base + 0.62 + 1.24 * i,
        lz,
        3.0 - i * 0.3,
        1.28,
        3.0 - i * 0.3,
        i % 2 ? vermilion : cream,
      ),
    );
  posts.push(props(lx, base + 6.23, lz, 3.27, 0.29, 3.27, tile));
  lamps.push(props(lx, base + 7.1, lz, 1.53, 1.64, 1.53, 0xffdd83));
  posts.push(props(lx, base + 7.99, lz, 2.42, 0.37, 2.42, vermilion));
  posts.push(props(lx, base + 8.65, lz, 0.09, 1.52, 0.09, tile));
  box(lx, base + 0.88, lz - 1.73, 0.8, 1.88, 0.21, tile);
  for (let n = 0; n < 960; n++) {
    const a = rnd() * PI * 2,
      u = cos(a),
      v = sin(a),
      d = shore(u, v) + 1 + rnd() * 23 - 5;
    const x = u * d,
      z = v * d,
      w = 0.68 + 5 * rnd();
    rocks.push(
      props(
        x,
        sea - 0.32,
        z,
        w * 1.4,
        w * 0.75,
        w,
        n % 3 ? 0x696f69 : 0x949182,
        a,
      ),
    );
  }
  // Trail-edge flowers are instanced across the full route.
  for (let k = 0; k < 1000; k++) {
    const p = trail(rnd() * length, (k % 2 ? 1 : -1) * (2.15 + rnd() * 1.6));
    if (p.y < 0) continue;
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + rnd(),
        x = p.x + 0.15 * cos(a),
        z = p.z + 0.15 * sin(a);
      gold.push(
        props(
          x,
          y(x, z) + 0.28,
          z,
          0.14,
          0.12,
          0.14,
          k % 3 ? 0xffe79a : 0xffb7b6,
        ),
      );
      rocks.push(props(x, y(x, z) + 0.11, z, 0.22, 0.37, 0.21, 0x589244));
    }
  }
  const petals = batch(root, pebble, mat, gold);
  batch(root, cube, mat, boxes);
  batch(root, pebble, mat, rocks);
  batch(root, rod, mat, posts);
  batch(root, rod, sunlit, lamps);
  const drops = new T.InstancedMesh(
    pebble,
    new T.MeshBasicMaterial({ color: 0x99ebfc }),
    54,
  );
  root.add(drops);
  const dummy = new T.Object3D();
  function place(mesh, i, x, h, z, w, d) {
    dummy.position.set(x, h, z);
    dummy.scale.set(w, d, w);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  spray.frustumCulled = drops.frustumCulled = false;
  return (
    time: number,
    season: number,
    level: number,
    watering: boolean,
    eye: T.Vector3,
  ) => {
    fall.visible = Math.hypot(eye.x, eye.z + 130) < 160;
    if (fall.visible) {
      for (let i = 0; i < spray.count; i++) {
        const q = sheets[i % sheets.length],
          f = (time * 1.23 + i * 0.371) % 1;
        place(
          spray,
          i,
          q.x,
          q.top - (q.top - 1.94) * f * f,
          -131.08 + 2.15 * f * f,
          0.065,
          0.24 + 0.32 * f,
        );
      }
      spray.instanceMatrix.needsUpdate = true;
    }
    petals.visible = season === 1 || season === 2;
    const growth = 0.22 + level * 0.28;
    plants.scale.y = growth * (season === 4 ? 0.49 : 1);
    blossoms.visible = level >= 2 && season !== 4;
    drops.visible = watering;
    if (watering) {
      for (let i = 0; i < drops.count; i++) {
        const f = (time + i * 0.618) % 1;
        place(
          drops,
          i,
          66.7 + f * (3.1 + (i % 2) * 2.7),
          3.12 + 3 * f * (1 - f) - 0.46 * f,
          -18 + sin(i * 4) * 3.4 * f,
          0.093,
          0.15,
        );
      }
      drops.instanceMatrix.needsUpdate = true;
    }
  };
}
