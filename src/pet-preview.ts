import * as T from "three";
import { createPet, type PetPose } from "./pets";
const canvas = document.querySelector("canvas")!;
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(30, 1, 0.02, 30);
const pets = [createPet("kitten"), createPet("shiba")];
const { PI, sin, cos } = Math;
const light = new T.DirectionalLight(0xffedd4, 2.05);
light.castShadow = true;
light.shadow.mapSize.set(1024, 1024);
Object.assign(light.shadow.camera, {
  left: -2,
  right: 2,
  bottom: -2,
  top: 2,
  near: 0.2,
  far: 12,
});
light.shadow.normalBias = 0.017;
light.shadow.bias = -0.0007;
light.position.set(-2, 4, 3);
const rim = new T.DirectionalLight(0xffdfac, 2.3);
rim.position.set(1, 2, -3);
const fill = new T.HemisphereLight(0xfffafa, 0xf2d1bc, 1.59);
scene.add(light, fill, rim, ...pets.map((p) => p.root));
const ground = new T.Mesh(
  new T.PlaneGeometry(100, 100),
  new T.ShadowMaterial({ opacity: 0.13 }),
);
ground.rotation.x = -PI / 2;
ground.position.y = -0.13;
ground.receiveShadow = true;
scene.add(ground);
function disk(r: number, y: number, h: number, c: number) {
  const o = new T.Mesh(
    new T.CylinderGeometry(r, r - 0.02, h, 96),
    new T.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  );
  o.position.y = y - h / 2;
  o.receiveShadow = true;
  o.castShadow = true;
  scene.add(o);
}
disk(1.46, 0, 0.048, 0xf2d6aa);
disk(1.445, -0.048, 0.065, 0xc48a53);
disk(1.412, -0.113, 0.017, 0x88573b);
const ring = new T.Mesh(
  new T.RingGeometry(1.375, 1.386, 128),
  new T.MeshBasicMaterial({ color: 0xc09d76 }),
);
ring.rotation.x = -PI / 2;
ring.position.y = 0.001;
scene.add(ring);
const shade = document.createElement("canvas");
shade.width = shade.height = 128;
const ctx = shade.getContext("2d")!,
  gradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
gradient.addColorStop(0, "#5e2f1e73");
gradient.addColorStop(1, "#68311900");
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 128, 128);
const contact = new T.MeshBasicMaterial({
  transparent: true,
  map: new T.CanvasTexture(shade),
  depthWrite: false,
});
const shadows = new Map<T.Group, T.Mesh>();
pets.forEach((p) => {
  const o = new T.Mesh(new T.PlaneGeometry(0.68, 0.97), contact);
  o.rotation.x = -PI / 2;
  o.position.y = 0.003;
  p.root.add(o);
  for (const leg of p.legs) {
    const spot = new T.Mesh(new T.PlaneGeometry(0.55, 0.55), contact);
    spot.rotation.x = -PI / 2;
    spot.position.y = 0.009;
    leg.paw.add(spot);
    shadows.set(leg.paw, spot);
  }
});
let angle = 0,
  goal = 0,
  mode = "stand",
  path = Math.atan2(-0.08, 0.465),
  radius = Math.hypot(0.465, 0.08),
  backlit = false;
const output = document.querySelector("output")!;
function choose(name: string, value: string) {
  document
    .querySelectorAll<HTMLButtonElement>("#" + name + " button")
    .forEach((b) => {
      if (b.dataset.action !== "light" && b.dataset.action !== "pet")
        b.setAttribute("aria-pressed", String(b.dataset.action === value));
    });
}
function action(a: string) {
  if (["front", "side", "back"].includes(a)) {
    goal = a === "side" ? PI * 0.5 : a === "back" ? PI : 0;
    choose("views", a);
  } else if (a === "light") {
    backlit = !backlit;
    light.intensity = backlit ? 0.4 : 2.05;
    rim.intensity = backlit ? 5.1 : 2.3;
    document
      .querySelector("[data-action=light]")!
      .setAttribute("aria-pressed", String(backlit));
  } else if (a === "pet") {
    touch(0);
    touch(1);
    output.value = "蜜柑眯起眼睛，栗子摇起了尾巴";
  } else {
    mode = a;
    choose("pose", a);
    output.value = "轻点摸摸它们　·　拖动转一圈";
  }
}
function touch(i: number) {
  if (mode !== "stand" && mode !== "sit") action("stand");
  pets[i].pet();
  output.value = i
    ? "栗子歪着头，尾巴摇得更欢了"
    : "蜜柑慢慢眨眼，蹭了蹭你的手";
}
document
  .querySelectorAll("button")
  .forEach((b) => (b.onclick = () => action(b.dataset.action!)));
const ray = new T.Raycaster();
let dragOrigin: number[] | undefined,
  drag = false;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  dragOrigin = [e.clientX, e.clientY, angle];
  drag = false;
};
canvas.onpointermove = (e) => {
  if (!dragOrigin) return;
  if (Math.hypot(e.clientX - dragOrigin[0], e.clientY - dragOrigin[1]) > 7)
    drag = true;
  if (drag) {
    goal = angle = dragOrigin[2] - (e.clientX - dragOrigin[0]) * 0.012;
    choose("views", "");
  }
};
canvas.onpointercancel = () => (dragOrigin = undefined);
canvas.onpointerup = (e) => {
  if (dragOrigin && !drag) {
    ray.setFromCamera(
      new T.Vector2(
        (2 * e.clientX) / innerWidth - 1,
        1 - (2 * e.clientY) / innerHeight,
      ),
      camera,
    );
    const hit = ray
      .intersectObjects(pets.map((p) => p.root))
      .find(
        (h) => (h.object as T.Mesh).material !== contact && h.object.visible,
      );
    if (hit) touch(pets[0].root.getObjectById(hit.object.id) ? 0 : 1);
  }
  dragOrigin = undefined;
};
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.onresize = resize;
action("front");
action("stand");
export function advance(dt: number) {
  const mobile = camera.aspect < 0.9;
  const running = mode === "walk" || mode === "trot";
  const blend = 1 - Math.exp(-dt * 6);
  angle += (goal - angle) * blend;
  // Both animals stay on opposite sides of a common circle. Ease the
  // angle, not Cartesian positions, so stopping cannot cut across the other pet.
  const side = sin(angle) * Math.max(0, 1 - Math.max(0, -cos(angle)) * 2);
  const offset = -side * 0.51 - 0.08;
  const home = Math.atan2(offset, 0.465);
  const delta = Math.atan2(sin(home - path), cos(home - path));
  if (running) path += dt * (mode === "walk" ? 0.82 : 1.55);
  else path += T.MathUtils.clamp(delta * blend, -1.85 * dt, 1.85 * dt);
  const circling = running || Math.abs(delta) > 0.35;
  const targetRadius = circling ? 0.71 : Math.hypot(0.465, offset);
  radius += (targetRadius - radius) * blend;
  pets.forEach((p, i) => {
    const sign = i ? 1 : -1;
    const yaw = circling ? (i ? -path : PI - path) : -sign * 0.14;
    const o = p.root;
    o.position.set(sign * radius * cos(path), 0, sign * radius * sin(path));
    const gap = yaw - o.rotation.y;
    o.rotation.y += Math.atan2(sin(gap), cos(gap)) * blend;
    p.update(dt, running ? "stand" : (mode as PetPose), innerHeight * 0.51);
    p.legs.forEach((l) => (shadows.get(l.paw)!.visible = l.swing === 1));
  });
  const span = circling ? 5.5 : 3.91 + 1.74 * Math.abs(sin(angle));
  const d = Math.max(
    (innerHeight < 510 ? 3.96 : 4.22) +
      (circling ? 0.94 : 0.34 * Math.abs(sin(angle))),
    span / camera.aspect,
  );
  const elevation = 0.23;
  const center = 0.51 + (innerHeight < 510 ? -0.12 : mobile ? -0.08 : -0.073);
  camera.position.set(
    d * sin(angle) * cos(elevation),
    center + d * sin(elevation),
    d * cos(angle) * cos(elevation),
  );
  camera.lookAt(0, center, 0);
  return pets[0].root.position.distanceTo(pets[1].root.position);
}
export function draw() {
  renderer.render(scene, camera);
}
export function start() {
  let then = performance.now();
  function tick(t: number) {
    const dt = Math.max(0, Math.min((t - then) / 1000, 0.08));
    then = t;
    advance(dt);
    draw();
    requestAnimationFrame(tick);
  }
  advance(1);
  draw();
  requestAnimationFrame(tick);
}
