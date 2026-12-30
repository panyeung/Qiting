import { blossom } from "./blossom";
// A camera track and a separate lakeside set. All animation is sampled in seconds.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { studio } from "./stage";
import { probe } from "./radiance";
import { random } from "./island-map";
const { PI, cos, sin, pow, exp } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
function texture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function horizon(night: boolean) {
  return texture(4096, 1024, (g) => {
    const rng = random(1204),
      bg = g.createLinearGradient(0, 0, 0, 1024);
    const palette = night
      ? ["#0b142f", "#143255", "#445b87", "#ffad83", "#332948"]
      : ["#408991", "#add3d1", "#ffe4bf", "#ffa977", "#ce7f5f"];
    palette.forEach((c, i) => bg.addColorStop([0, 0.33, 0.56, 0.74, 1][i], c));
    g.fillStyle = bg;
    g.fillRect(0, 0, 4096, 1024);
    for (let j = 0; j < 900; j++) {
      g.fillStyle = night ? "#fffce6bb" : "#fff7dc21";
      const x = rng() * 4096,
        y = rng() * 730;
      g.beginPath();
      g.ellipse(
        x,
        y,
        night ? 1.7 : 85 * rng(),
        night ? 1.7 : 1 + rng() * 4,
        0,
        0,
        PI * 2,
      );
      g.fill();
    }
    const x = 2320,
      y = night ? 427 : 554;
    let halo = g.createRadialGradient(x, y, 35, x, y, night ? 260 : 620);
    halo.addColorStop(0, night ? "#b0d4ff80" : "#fffcbcb5");
    halo.addColorStop(1, "#ffe3a100");
    g.fillStyle = halo;
    g.fillRect(0, 0, 4096, 1024);
    g.fillStyle = "#fffade";
    g.beginPath();
    g.arc(x, y, night ? 46 : 69, 0, 2 * PI);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const field = (
        night
          ? ["#4a5176", "#354265", "#293859", "#172a43", "#111e36"]
          : ["#d1bfa9", "#a9aca2", "#829d99", "#507c7b", "#275959"]
      )[i];
      const m = g.createLinearGradient(0, 540 + i * 72, 0, 1024);
      m.addColorStop(0, field);
      m.addColorStop(1, night ? "#666886" : "#fae5c6");
      g.fillStyle = m;
      let jitter = 0;
      for (let j = 0; j < 4096; j += 2) {
        jitter = jitter * 0.95 + 3 * (rng() - 0.5);
        const b = j * 0.0048 + i * 13.67;
        const k =
          578 +
          i * 79 +
          63 * sin(b) +
          46 * cos(b * 0.64 + i) +
          22 * cos(b * 2.74) +
          10 * sin(b * 6.1) +
          jitter +
          120 * sin(j * 0.0022) ** 2;
        g.fillRect(j, k, 2.1, 1024);
        if (i >= 2 && rng() < 0.6) {
          g.beginPath();
          g.moveTo(j - 5, k + 5);
          g.lineTo(j, k - rng() * i ** 2 * 2);
          g.lineTo(j + 5, k + 5);
          g.fill();
        }
        if (night && rng() < 0.045 && i === 3) {
          g.fillStyle = "#ffcd7b";
          g.fillRect(j, k + 6, 3, 3);
          g.fillStyle = m;
        }
      }
    }
  });
}
export const cuts = [0, 6, 12, 17, 23, 30, 36, 42, 48, 54, 60];
export const shotNames = [
  "湖畔日出",
  "踏上木台",
  "清晨招呼",
  "捧起茶碗",
  "湖畔双席",
  "默契击掌",
  "花间起舞",
  "月下萤光",
  "并肩小憩",
  "晚安栖庭",
];
export function tableau(detail: number) {
  const { scene, cam, pair, frame } = studio(detail);
  scene.environment = probe();
  scene.environmentIntensity = 0.25;
  cam.far = 180;
  cam.near = 0.045;
  const rnd = random(3365);
  const days = [horizon(false), horizon(true)];
  const back = new T.Mesh(
    new T.PlaneGeometry(216, 54),
    new T.MeshBasicMaterial({ map: days[0] }),
  );
  back.position.set(0, 11, -72);
  scene.add(back);
  const water = new T.Mesh(
    new T.PlaneGeometry(180, 80),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, night: { value: 0 } },
      vertexShader:
        "varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: `varying vec3 p;uniform float clock,night;
 void main(){float x=p.x,z=p.z,t=clock;
 float w=sin(z*19.+t*1.4+2.*sin(x*2.+z*5.+t))*.6+sin(z*37.+sin(x*5.+z+t)*2.+t*2.)*.4;
 float q=exp(-pow(abs(x+.2*z+.7*w),2.)/max(1.,-z*.74));
 vec3 c=mix(vec3(.035,.15,.164),vec3(.66,.78,.74),smoothstep(0.,68.,-z))*(1.+.09*w);
 c=mix(c,c*vec3(.095,.15,.29),night)+q*(.32+smoothstep(.43,.81,w))*mix(vec3(1.,.63,.28),vec3(.42,.57,.86),night);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  water.rotation.x = -PI / 2;
  water.position.set(0, -0.55, -41);
  scene.add(water);
  function box(x, y, z, w, h, d, c, m?: T.Material) {
    const b = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      m || new T.MeshStandardMaterial({ color: c, roughness: 0.73 }),
    );
    b.position.set(x, y, z);
    scene.add(b);
    return b;
  }
  const grain = texture(2048, 1024, (g) => {
    g.fillStyle = "#bd784c";
    g.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 42000; i++) {
      g.fillStyle = rnd() > 0.42 ? "#611f0e28" : "#ffda9a38";
      const x = rnd() * 2190 - 180,
        y = rnd() * 1024;
      g.fillRect(x, y, 10 + 185 * rnd(), rnd() * 2);
    }
    for (let i = 0; i <= 16; i++) {
      g.fillStyle = "#3c1b10";
      g.fillRect(0, i * 64, 2048, 2);
      g.fillStyle = "#f0bc98";
      g.fillRect(0, i * 64 + 2, 2048, 1);
    }
  });
  grain.anisotropy = 8;
  const floor = new T.MeshStandardMaterial({
    map: grain,
    roughness: 0.64,
    color: 0xd9dadf,
  });
  const feet = { value: new T.Vector4() };
  floor.onBeforeCompile = (s) => {
    s.uniforms.feet = feet;
    s.vertexShader =
      "varying vec3 deckPt;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n deckPt=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "varying vec3 deckPt;uniform vec4 feet;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
     vec2 point=deckPt.xz;
     for(int k=0;k<2;k++){
       vec2 v=point-(k==0?feet.xy:feet.zw);
       diffuseColor.rgb*=1.-.57*exp(-dot(v,v)*2.7)-.26*exp(-dot(v-vec2(-.24,.4),v-vec2(-.24,.4))*1.5);
       vec2 glow=point-vec2((k==0?-2.6:2.6),-.9);
       diffuseColor.rgb+=vec3(1.,.39,.07)*.53*exp(-dot(glow,glow)*2.);
     }
     diffuseColor.rgb*=.68+.32*smoothstep(-2.2,.3,point.y);`,
      );
  };
  box(0, -0.12, 0.7, 18, 0.23, 6, 0, floor);
  const dark = 0x4c2820,
    red = 0x9d3921;
  for (const x of [-6, -3, 3, 6]) {
    box(x, 0.39, -2.15, 0.21, 0.87, 0.21, dark);
    box(x, 0.84, -2.15, 0.255, 0.084, 0.255, 0x312320);
  }
  for (const sign of [-1, 1])
    for (const y of [0.21, 0.65])
      box(sign * 5.9, y, -2.15, 5.88, 0.105, 0.11, dark);
  // A vermilion gate rises out of the lake.
  for (const s of [-1, 1]) {
    box(-7 + s * 2.35, 1.85, -21, 0.43, 5.1, 0.43, red);
    box(-7 + s * 2.35, -0.02, -21, 0.57, 1.46, 0.57, dark);
    box(-7 + s * 3.65, 4.63, -21, 2.1, 0.3, 0.76, 0x283035).rotation.z =
      s * 0.138;
  }
  box(-7, 3.08, -21, 7, 0.27, 0.3, red);
  box(-7, 4.26, -21, 8, 0.44, 0.55, red);
  box(-7, 4.5, -21, 6.4, 0.32, 0.8, 0x283035);
  box(-7, 3.59, -20.77, 0.57, 0.85, 0.13, dark);
  const lantern = new T.MeshBasicMaterial({ color: 0xffda91, name: "Lantern" });
  const bloom = texture(128, 128, (g) => {
    const b = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    b.addColorStop(0, "#fffbd4");
    b.addColorStop(0.23, "#ffb5457d");
    b.addColorStop(1, "#ff8b2000");
    g.fillStyle = b;
    g.fillRect(0, 0, 128, 128);
  });
  for (const s of [-1, 1]) {
    const x = s * 2.6,
      z = -0.89;
    box(x, 0.14, z, 0.48, 0.28, 0.48, dark);
    box(x, 0.56, z, 0.4, 0.61, 0.4, 0, lantern);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(x + a * 0.206, 0.58, z + b * 0.206, 0.04, 0.66, 0.04, dark);
    for (const side of [-1, 1]) {
      for (let k = 1; k <= 4; k++) {
        box(x, 0.268 + k * 0.12, z + 0.203 * side, 0.4, 0.009, 0.011, 0x70442c);
        box(x + 0.203 * side, 0.268 + k * 0.12, z, 0.011, 0.009, 0.4, 0x70442c);
      }
      for (const q of [-0.071, 0.071])
        box(x + q, 0.56, z + side * 0.203, 0.009, 0.59, 0.012, 0x70442c);
    }
    box(x, 0.255, z, 0.525, 0.045, 0.52, 0x8b6138);
    box(x, 0.9, z, 0.55, 0.086, 0.55, dark);
    box(x, 0.99, z, 0.37, 0.11, 0.37, dark);
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: bloom,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.74,
      }),
    );
    glow.position.set(x, 0.58, z + 0.32);
    glow.scale.setScalar(1.65);
    scene.add(glow);
  }
  // Botanically clustered blossom sprays along arching, tapering branches.
  const buds = new T.InstancedMesh(
    blossom(),
    new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      name: "Sakura",
      emissive: 0x30150d,
    }),
    4200,
  );
  const d = new T.Object3D(),
    c = new T.Color();
  let id = 0;
  for (const sign of [-1, 1])
    for (let j = 0; j < 7; j++) {
      const a = V(sign * 6, -1, -4.8),
        b = V(sign * 4, 2.9, -3.7),
        end = V(
          sign * (0.4 + 3.9 * rnd()),
          3.12 + 0.85 * rnd() - (0.54 * j) / 7,
          -2 - 2 * rnd(),
        );
      const path = new T.QuadraticBezierCurve3(a, b, end);
      const stem = new T.Mesh(
        new T.TubeGeometry(path, 16, 0.043 + rnd() * 0.025, 6),
        new T.MeshLambertMaterial({ color: 0x402420 }),
      );
      scene.add(stem);
      for (let n = 0; n < 300; n++) {
        const p = path.getPoint(0.39 + rnd() * 0.62),
          r = rnd() * 0.51;
        d.position.set(
          p.x + sin(n * 7) * r,
          p.y + cos(n * 7) * r * 0.65,
          p.z + r * sin(n),
        );
        d.scale.setScalar(0.065 + 0.108 * rnd());
        d.scale.y *= 0.73;
        d.rotation.set(2 * rnd() - 1, 2 * rnd() - 1, 6 * rnd());
        d.updateMatrix();
        buds.setMatrixAt(id, d.matrix);
        buds.setColorAt(
          id++,
          c.setHSL(0.985 + rnd() * 0.064, 0.59, 0.81 + 0.18 * rnd()),
        );
      }
    }
  scene.add(buds);
  const petals = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 3),
    new T.MeshBasicMaterial({ color: 0xffc6cb }),
    148,
  );
  scene.add(petals);
  const lamps = scene.children.filter((v) => (v as any).isLight) as T.Light[];
  const edge = new T.DirectionalLight(0xffc48e, 1.4);
  edge.position.set(2, 2, -4);
  scene.add(edge);
  const warm = new T.PointLight(0xff9a44, 3, 6);
  warm.position.set(2.5, 0.56, -0.7);
  scene.add(warm);
  const cushion = [-1, 1].map((s) =>
    box(0.89 * s, 0.076, 0, 1.22, 0.144, 1.15, 0x384753),
  );
  cushion.forEach((m) => {
    m.geometry.dispose();
    m.geometry = new RoundedBoxGeometry(1.23, 0.17, 1.16, 4, 0.075);
  });

  function render(r: T.WebGLRenderer, t: number, w: number, h: number) {
    let cut = cuts.findIndex((x) => x > t) - 1;
    if (cut < 0) cut = 9;
    const local = t - cuts[cut],
      u = local / (cuts[cut + 1] - cuts[cut]),
      e = u * u * (3 - 2 * u),
      night = cut >= 7;
    back.material.map = days[+night];
    scene.background = new T.Color(night ? 0x1b2c48 : 0x74b6bc);
    water.material.uniforms.clock.value = t;
    water.material.uniforms.night.value = +night;
    edge.intensity = night ? 0.67 : 1.25;
    edge.color.set(night ? 0x878ffe : 0xffbe69);
    lamps.forEach((l, i) => {
      l.intensity = (
        night ? [0.86, 0.51, 1.78, 0.39] : [1.22, 1.52, 1.9, 0.44]
      )[i];
      l.color.set(
        (night
          ? [0x9bbaff, 0xffbc80, 0x93bfff, 0xffac75]
          : [0xfff9f5, 0xffebd4, 0xffedc8, 0xbbdbf8])[i],
      );
    });
    warm.intensity = night ? 6 : 1.2;
    petals.material.color.set(night ? 0xffdf76 : 0xffcec5);
    for (let n = 0; n < 148; n++) {
      const p = n * 7.39,
        x = sin(p) * 6 + sin(n + t * 0.49) * 0.7,
        z = -3 + cos(p * 1.412) * 4;
      d.position.set(
        x,
        night
          ? 1 + sin(n + t * 0.74) * 0.87
          : 4.7 - ((n * 2.18 + t * 0.41) % 4.76),
        z,
      );
      d.scale.setScalar(night ? 0.009 : 0.024);
      d.scale.y *= night ? 1 : 0.21;
      d.scale.x *= night ? 1 : 1.45;
      d.rotation.set(n + t, 2 * t, p + t);
      d.updateMatrix();
      petals.setMatrixAt(n, d.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
    const act = [0, 1, 2, 0, 0, 7, 5, 4, 6, 0][cut],
      tea = cut === 3 || cut === 4;
    frame(
      act === 1
        ? local * 0.91
        : act === 4
          ? Math.min(1.99, Math.max(0, local - 1.8))
          : act === 7
            ? Math.min(3.99, Math.max(0, local - 1))
            : local,
      act,
      w / h,
      0,
    );
    pair.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.p.position.y = tea ? 0.02 : 0;
      a.p.position.z = 0;
      if (act === 1) {
        a.p.rotation.y = 0.08 * i;
        a.p.position.z = -1.3 + local * 0.53 - i * 0.38;
      }
      cushion[i].visible = tea;
      a.contact(tea ? "tea" : "", +tea, t + i * 0.94, () => 0, act === 1);
      if (tea || cut === 0 || cut === 9)
        a.glance(-s * 0.82 * (0.5 + 0.5 * sin(t * 1.43 + i)), t);
      if (cut === 9 || cut === 0) a.p.rotation.y = PI - s * 0.17;
      if (cut === 8) a.p.rotation.y = -s * 0.44;
      const shadows = scene.children.filter(
        (o) => o instanceof T.Mesh && o.material.map && o.material.transparent,
      );
      for (const sh of shadows.slice(i * 2, i * 2 + 2))
        sh.position.z = a.p.position.z + 0.01;
    });
    const [x, y, z, tx, ty, fov] = [
      [-3.25 + e * 2.2, 2.2 - e * 0.79, 10 - 4 * e, 0.1, 1.21, 30],
      [1.18 - 1.7 * e, 1.14, 3.8 + local * 0.59, 0, 0.95, 35],
      [-1.33 + e * 0.8, 1.47, 2.55 + e * 0.7, -0.62, 1.19, 32],
      [1.8 - 0.92 * e, 1.44, 2.95, 0.75, 1.08, 33],
      [-0.98 + e * 1.93, 1.75 - e * 0.62, 4 + e * 0.69, 0, 0.94, 31],
      [-0.94 + e * 1.9, 1.01, 4.32 - e * 0.28, 0, 1, 31],
      [1.42 - e * 2.74, 1.55, 4.42, 0, 0.95, 32],
      [-1.44 + e, 1.08, 4.59 - e * 0.18, 0, 1.13, 35],
      [-0.74 + e * 1.48, 1.39, 4.04, 0, 1.02, 31],
      [0.19 + 1.5 * e, 1.43 + e * 0.74, 5.38 + 4.19 * e, 0, 1.29, 32],
    ][cut];
    feet.value.set(
      pair[0].p.position.x,
      pair[0].p.position.z,
      pair[1].p.position.x,
      pair[1].p.position.z,
    );
    cam.fov = fov;
    cam.position.set(x, y, z);
    cam.lookAt(tx, ty, 0);
    cam.updateProjectionMatrix();
    r.render(scene, cam);
  }
  return { render, scene, cam, pair, days };
}
