import { performanceCue, ease } from "./acting";
import { firefly } from "./firefly";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { random } from "./island-map";
import { studio } from "./stage";
import { blossom } from "./blossom";
import { lakeSky } from "./lake";
import { at, Take } from "./sequence";
import { Lens } from "./camera/lens";
const { PI, cos, sin } = Math;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const clamp = T.MathUtils.clamp;
function cedar() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const c = canvas.getContext("2d")!,
    rnd = random(3040);
  const fill = c.createLinearGradient(0, 0, 0, 256);
  for (let i = 0; i <= 16; i++)
    fill.addColorStop(
      i / 16,
      ["#ae6d45", "#9b603c", "#b17850", "#ac6947"][i % 4],
    );
  c.fillStyle = fill;
  c.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 7000; i++) {
    const x = rnd() * 1200 - 200,
      y = rnd() * 256,
      w = 15 + rnd() * 290;
    c.strokeStyle = rnd() < 0.57 ? "#3b180f30" : "#ffcd8f2d";
    c.lineWidth = 0.17 + rnd() * 0.82;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + w * 0.2, y + 2, x + w * 0.67, y - 3, x + w, y + 0.3);
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 0.65);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.55,
    bumpMap: map,
    bumpScale: 0.002,
  });
}
function cutLeaf() {
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0, -0.32, 0.38, 0, -0.26, 0.74, 0.12, 0, 1, 0.23, 0.26, 0.74,
        0.12, 0.32, 0.38, 0, 0, 0.56, 0.19,
      ],
      3,
    ),
  );
  g.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]);
  g.computeVertexNormals();
  return g;
}
export function veranda(stage: ReturnType<typeof studio>, mobile: boolean) {
  const { cam, scene, pair, frame } = stage;
  const set = new T.Group(),
    sky = lakeSky(),
    rnd = random(11538),
    lens = new Lens();
  scene.add(set);
  set.add(sky.mesh);
  const lights = scene.children.filter(
    (x) => x instanceof T.Light,
  ) as T.Light[];
  const [hemi, key, back, fill] = lights;
  const studioLights = lights.map((light) => light.clone());
  const palms = [new T.Vector3(), new T.Vector3()];
  const focusPoint = new T.Vector3();
  const board = cedar(),
    bark = new T.MeshStandardMaterial({ color: 0x533127, roughness: 0.84 });
  const decks: T.BufferGeometry[] = [],
    wood: T.BufferGeometry[] = [];
  for (let i = 0; i < 48; i++) {
    const b = new RoundedBoxGeometry(14, 0.14, 0.383, 1, 0.01);
    b.translate(0, -0.072, -1.64 + i * 0.39);
    decks.push(b);
  }
  const floor = new T.Mesh(mergeGeometries(decks), board);
  floor.receiveShadow = true;
  set.add(floor);
  const beams = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => wood.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
  const stem = (a: T.Vector3, b: T.Vector3, r1: number, r2: number) => {
    const dir = b.clone().sub(a);
    const cylinder = new T.CylinderGeometry(r2, r1, dir.length(), 8);
    const pos = a.clone().lerp(b, 0.5);
    cylinder
      .applyQuaternion(
        new T.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.normalize()),
      )
      .translate(pos.x, pos.y, pos.z);
    wood.push(cylinder);
  };
  const clusters: T.Vector3[] = [];
  const lamps: T.Group[] = [];
  const lantern = new T.MeshBasicMaterial({ color: 0xffc97c });
  const bronze = new T.MeshStandardMaterial({
    color: 0x71402a,
    metalness: 0.6,
    roughness: 0.39,
  });
  for (const j of [-1, 1]) {
    for (let k = 0; k < 7; k++)
      beams(j * (1.98 + k * 0.69), 0.45, -1.61, 0.098, 0.97, 0.098);
    for (const y of [0.21, 0.82]) beams(j * 4.13, y, -1.61, 4.52, 0.088, 0.09);
    const start = v(j * 4.15, -0.9, -2.66),
      elbow = v(j * 3.13, 1.5, -2.3);
    stem(start, elbow, 0.36, 0.21);
    stem(elbow, v(j * 2.92, 3.7, -2), 0.21, 0.11);
    for (let i = 0; i < 12; i++) {
      const a = elbow.clone().add(v(j * -0.05, i * 0.14, 0));
      const b = v(
        j * (1.92 + rnd() * 3.3),
        2.54 + rnd() * 0.94,
        -1.58 - rnd() * 2.8,
      );
      stem(a, b, 0.083, 0.027);
      for (let k = 0; k < 6; k++) {
        const tip = b
          .clone()
          .add(v(j * (rnd() - 0.8) * 1.57, 0.77 * rnd() - 0.42, rnd() - 0.5));
        stem(b, tip, 0.024, 0.005);
        clusters.push(tip);
      }
    }
    const lamp = new T.Group();
    lamps.push(lamp);
    lamp.position.set(2.06 * j, 3.28, -1.78);
    set.add(lamp);
    const paper = new T.Mesh(new T.SphereGeometry(0.245, 28, 22), lantern);
    paper.scale.y = 1.39;
    paper.position.y = -1.51;
    lamp.add(paper);
    const wire = new T.Mesh(
      new T.CylinderGeometry(0.009, 0.009, 1.23, 6),
      bronze,
    );
    wire.position.y = -0.6;
    lamp.add(wire);
    const bands: T.BufferGeometry[] = [];
    for (let k = -7; k <= 7; k++) {
      const band = new T.TorusGeometry(
        0.245 * Math.sqrt(1 - (k / 8.1) ** 2),
        0.004,
        5,
        32,
      );
      bands.push(band.rotateX(PI / 2).translate(0, -1.51 + k * 0.042, 0));
    }
    for (const y of [-1.2, -1.82])
      bands.push(
        new T.CylinderGeometry(0.116, 0.116, 0.067, 22).translate(0, y, 0),
      );
    lamp.add(new T.Mesh(mergeGeometries(bands), bronze));
  }
  const trim = new T.Mesh(mergeGeometries(wood), bark);
  set.add(trim);
  const leafGeo = cutLeaf(),
    leaves = new T.InstancedMesh(
      leafGeo,
      new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8 }),
      mobile ? 1650 : 3850,
    );
  const obj = new T.Object3D(),
    c = new T.Color();
  for (let i = 0; i < leaves.count; i++) {
    obj.position
      .copy(clusters[i % clusters.length])
      .add(v(rnd() - 0.5, (rnd() - 0.5) * 0.79, rnd() - 0.5));
    obj.rotation.set(rnd() * PI, rnd() * PI, rnd() * PI);
    obj.scale.setScalar(0.086 + rnd() * 0.238);
    obj.updateMatrix();
    leaves.setMatrixAt(i, obj.matrix);
    leaves.setColorAt(i, c.setScalar(0.44 + rnd() * 0.64));
  }
  set.add(leaves);
  const flowers = new T.InstancedMesh(
    blossom(),
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.88,
      emissive: 0x351417,
    }),
    mobile ? 480 : 945,
  );
  for (let i = 0; i < flowers.count; i++) {
    obj.position
      .copy(clusters[i % clusters.length])
      .add(v(rnd() - 0.5, (rnd() - 0.91) * 0.8, rnd() - 0.05));
    obj.rotation.set(rnd() * 1.6 - 0.8, rnd() * 1.8 - 0.9, rnd() * PI);
    obj.scale.setScalar(0.056 + rnd() * 0.082);
    obj.updateMatrix();
    flowers.setMatrixAt(i, obj.matrix);
  }
  set.add(flowers);
  const canopyShade = new T.Mesh(
    new T.PlaneGeometry(14, 7),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { tick: { value: 0 }, strength: { value: 1 } },
      vertexShader: `varying vec2 plane;
   void main(){plane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 plane;uniform float tick,strength;
    void main(){
      vec2 p=plane;
      float contact=0.;
      for(int j=0;j<2;j++){
        vec2 to=p-vec2(j==0?-.89:.89,0.);
        contact+=.62*exp(-dot(to*vec2(1.8,2.8),to*vec2(1.8,2.8)));
        to.x+=.27*to.y;
        contact+=.24*exp(-5.*to.x*to.x-1.65*(to.y+.46)*(to.y+.46));
      }
      p.x+=sin(tick*1.2+p.y)*.042;
      float patches=sin(3.*p.x+p.y)*cos(5.*p.y)+.38*sin(11.*p.x+5.*p.y)+.31*sin(p.y*17.-p.x*8.);
      float shade=smoothstep(.1,.93,patches)*.23*smoothstep(.7,2.35,length(p));
      gl_FragColor=vec4(.039,.011,.022,min(.87,contact+shade*strength));
      #include <colorspace_fragment>
    }`,
    }),
  );
  canopyShade.rotation.x = -PI / 2;
  canopyShade.position.y = 0.001;
  set.add(canopyShade);
  const flecks = new T.InstancedMesh(
    leafGeo,
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    mobile ? 88 : 170,
  );
  flecks.frustumCulled = false;
  set.add(flecks);
  const lampGlow = new T.PointLight(0xffab52, 1, 6);
  lampGlow.position.set(2, 1.7, -1.19);
  set.add(lampGlow);
  const mats = [0xb65542, 0x285d64].map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.95 }),
  );
  const seats = mats.map((m) => {
    const cushion = new T.Mesh(
      new RoundedBoxGeometry(1.11, 0.106, 0.85, 3, 0.05),
      m,
    );
    set.add(cushion);
    return cushion;
  });
  const bloom = document.createElement("canvas");
  bloom.width = bloom.height = 128;
  const g = bloom.getContext("2d")!,
    glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, color] of [
    [0, "#ffffffff"],
    [0.11, "#fff9ddce"],
    [0.29, "#ffde7747"],
    [1, "#ffbc5200"],
  ] as const)
    glow.addColorStop(stop, color);
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  const haloMap = new T.CanvasTexture(bloom);
  const fireflies = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xffe587,
      map: haloMap,
      size: 0.165,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  const dots = new T.BufferAttribute(new Float32Array(90 * 3), 3);
  fireflies.geometry.setAttribute("position", dots);
  fireflies.frustumCulled = false;
  set.add(fireflies);
  const halos = lamps.map((lamp) => {
    const h = new T.Sprite(
      new T.SpriteMaterial({
        map: haloMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        color: 0xffb45d,
      }),
    );
    h.scale.set(1.54, 1.8, 1);
    h.position.set(0, -1.5, 0.27);
    lamp.add(h);
    return h;
  });
  const visitor = firefly(set, haloMap);
  let previous = -1;
  function pose(
    list: Take[],
    time: number,
    aspect: number,
    saver = false,
    precision = true,
  ) {
    const { t, progress, shot } = at(list, time);
    const { act, camera, season: s } = shot;
    const tea = act === 2,
      move = [0, 2, 0, 7, 5, 6, 0, 0][act];
    const code = s * 11 + act;
    if (code !== previous) {
      previous = code;
      flowers.visible = s === 0;
      canopyShade.material.uniforms.strength.value = s === 1 ? 0.18 : 1;
      const night = s === 1;
      hemi.color.setHex([0xfff1e6, 0xabc9ff, 0xffe2bf, 0xc8daff][s]);
      (hemi as T.HemisphereLight).groundColor.setHex(
        night ? 0x4a526f : 0xc3886c,
      );
      hemi.intensity = [1.66, 0.71, 1.19, 1.22][s];
      key.position.set(night ? -3.3 : 4.4, 3.7, 3.5);
      key.color.setHex(night ? 0xffd396 : s === 2 ? 0xffbf81 : 0xffedd8);
      key.intensity = [1.56, 0.99, 1.56, 1.43][s];
      back.position.set(s === 1 || s === 3 ? 2.1 : -2.6, 2.9, -4.5);
      back.color.setHex([0xffdfac, 0x81caff, 0xff9436, 0x8aceff][s]);
      back.intensity = [3.45, 4.25, 4.36, 3.3][s];
      fill.color.setHex(0xc5dcff);
      fill.intensity = night ? 0.34 : 0.59;
      scene.environmentIntensity = night ? 0.106 : 0.19;
      leaves.material.color.setHex([0xff91af, 0x36825e, 0xe54b19, 0xb0cfe3][s]);
      leaves.material.emissive.setHex(
        [0x802136, 0x031615, 0x721300, 0x263e68][s],
      );
      flecks.material.color.setHex([0xffc0c6, 0xc4dd62, 0xff8031, 0xf9faff][s]);
      lantern.color.setHex(night ? 0xffaf47 : 0xffdb96);
      halos.forEach((h) => (h.material.opacity = night ? 0.56 : 0.21));
      fireflies.visible = night;
      flecks.visible = !night;
    }
    // Animate the practical light in shot time so seeking gives the same
    // highlights as an uninterrupted take. Never accumulate the multiplier.
    lampGlow.intensity =
      [1.5, 5, 2.1, 3.7][s] *
      (1 + 0.042 * sin(4.7 * t) + 0.023 * sin(7.4 * t + 0.81));
    const smooth = progress * progress * (3 - 2 * progress);
    const local =
      move === 7
        ? 4 * progress
        : move === 2
          ? Math.min(t, 2.995)
          : move === 6
            ? 6 * progress
            : t;
    frame(local, move, aspect);
    pair.forEach((a, i) => {
      const j = i ? 1 : -1;
      a.p.position.y = tea ? 0.101 : 0;
      a.p.rotation.y = -j * (act === 0 ? 0.24 : 0.11);
      a.contact(tea ? "tea" : "", +tea, t + i * 0.83, () => 0, false);
      if (act === 5) a.glance(-j * (0.43 + 0.42 * sin(1.35 * t + i)), t + i);
      if (act !== 2 && act !== 5)
        a.perform(performanceCue(act, progress, i), palms[i]);
      seats[i].visible = tea;
      seats[i].position.set(a.p.position.x, 0.053, 0);
    });
    if (act === 6) visitor.update(progress, t, palms[0], palms[1]);
    else visitor.off();
    const close = camera === 2 || camera === 3;
    if (close) {
      pair[3 - camera].p.visible = false;
      seats[3 - camera].visible = false;
    }
    const target = close ? (camera === 2 ? -1 : 1) : 0;
    const portrait = aspect < 1;
    const relay = camera === 5;
    const handoff = ease(0.27, 0.76, progress);
    const arc = sin(PI * progress);
    const yaw = [
      -0.09 + 0.15 * smooth,
      -0.41 + 0.82 * smooth,
      -0.27 + 0.17 * smooth,
      0.27 - 0.17 * smooth,
      0.12 - 0.22 * smooth,
      -0.24 + 0.48 * handoff,
    ][camera];
    const scale = [
      1.17 - 0.21 * smooth,
      1.08,
      0.87 - 0.12 * smooth,
      0.87 - 0.12 * smooth,
      1 + 0.4 * smooth,
      (portrait ? 0.97 : 1.062) - 0.054 * arc,
    ][camera];
    const distance =
      scale *
      (close ? Math.max(4.03, 3.5 / aspect) : Math.max(5.62, 7.83 / aspect));
    const aim = v(target * 0.887, close ? 1.255 : 1.04, 0);
    if (relay) {
      aim.x = (portrait ? 0.075 : 0.235) * (handoff * 2 - 1);
      aim.y = 1.015 + 0.032 * arc;
    }
    cam.position.set(
      aim.x + distance * sin(yaw),
      aim.y + distance * (portrait ? 0.052 : 0.047) + 0.09 * sin(t * 0.54),
      distance * cos(yaw),
    );
    cam.near = 0.08;
    cam.far = 85;
    cam.fov = 25;
    cam.aspect = aspect;
    cam.lookAt(aim);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    lens.look = 1;
    lens.saver = saver;
    lens.precision = precision;
    lens.enabled = !saver;
    lens.focus = distance - (close ? 0.34 : 0.15);
    lens.blur = close ? 5.4 : 2.65;
    if (relay) {
      // Focus depth is measured perpendicular to the film plane, not as
      // distance from the origin. The two eyes are at slightly different heights.
      focusPoint
        .set(-0.89 + 1.78 * handoff, 1.37 - 0.056 * handoff, 0.42)
        .applyMatrix4(cam.matrixWorldInverse);
      lens.focus = -focusPoint.z;
      lens.blur = portrait ? 4.2 : 6.4;
    }
    sky.set(s, t, cam);
    lamps.forEach((l, i) => (l.rotation.z = 0.038 * sin(1.82 * t + i)));
    leaves.rotation.z = flowers.rotation.z = 0.011 * sin(t * 1.61);
    canopyShade.material.uniforms.tick.value = t;
    const wind = 0.48 * sin(t * 0.7);
    for (let i = 0; i < flecks.count; i++) {
      const f = i * 12.781;
      obj.position.set(
        4.7 * sin(f) + wind + 0.27 * cos(t * 1.6 + f),
        3.98 - ((i * 1.618 + t * (s === 3 ? 0.46 : 0.72)) % 4.12),
        -2.18 + 3.8 * cos(i * 78.23),
      );
      obj.rotation.set(f + t, cos(f + t * 1.7), 1.89 * f + t * 1.83);
      obj.scale.setScalar(
        (s === 3 ? 0.04 : s === 2 ? 0.097 : 0.064) * (0.85 + 0.34 * sin(f)),
      );
      obj.updateMatrix();
      flecks.setMatrixAt(i, obj.matrix);
    }
    flecks.instanceMatrix.needsUpdate = true;
    if (s === 1) {
      for (let k = 0; k < dots.count; k++)
        dots.setXYZ(
          k,
          5 * cos(k * 1.72) + 0.32 * sin(t + k),
          1.16 + sin(k * 471.1 + 0.66 * t),
          -3.2 + 3.64 * sin(k * 11.16 + 0.12 * t),
        );
      dots.needsUpdate = true;
    }
  }
  function close() {
    previous = -1;
    visitor.off();
    lights.forEach((light, i) => {
      const old = studioLights[i];
      light.color.copy(old.color);
      light.intensity = old.intensity;
      light.position.copy(old.position);
      if (light instanceof T.HemisphereLight)
        light.groundColor.copy((old as T.HemisphereLight).groundColor);
    });
    set.visible = false;
    cam.far = 40;
    cam.fov = 24;
    cam.near = 0.1;
    pair.forEach((a) => {
      a.p.position.y = 0;
      a.pose(0, 0);
      a.contact("", 0, 0, () => 0, false);
    });
    scene.environmentIntensity = 0.22;
    lens.release();
  }
  return { set, pose, lens, close };
}
