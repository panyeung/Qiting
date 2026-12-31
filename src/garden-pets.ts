import * as T from "three";
import { dims, inside, point, type Plan, type Rect } from "./nav";
import { createPet, type PetPose } from "./pets";
import type { PetProfile } from "./pet-data";
import type { State } from "./life";

type Position = { x: number; z: number; y?: number };
type LawnObstacle = Position & { radius: number };
type Action = PetPose | "walk";
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const cycle: Action[] = [
  "stand",
  "walk",
  "sit",
  "walk",
  "down",
  "sleep",
  "stand",
  "walk",
];
// The level lawn south of the tea room, clear of its plinth, the entrance
// path and pond. Use the grass mesh top, not the residents' path height.
const grass = 0.01;
const starts: Position[] = [
  { x: 7.3, z: 14.99 },
  { x: 8.92, z: 14.99 },
];
for (let z = 15; z <= 21; z += 0.75)
  for (let x = 7.2; x <= 16.6; x += 0.75) starts.push({ x, z });

// The estate caches its sun shadow map. Use a small, moving contact patch
// instead of leaving a shadow at the pet's previous location.
const shade = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader:
    "varying vec2 coord; void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 coord; void main(){float r=max(0.,1.-dot(coord,coord));gl_FragColor=vec4(.11,.08,.04,.35*r*r);}",
});
function contact(parent: T.Object3D, width: number, depth: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), shade);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.003;
  mesh.raycast = () => {};
  parent.add(mesh);
  return mesh;
}
function companion(profile: PetProfile, index: number) {
  const rig = createPet(profile.species);
  rig.root.visible = false;
  rig.root.traverse((o) => (o.castShadow = false));
  const kitten = profile.species === "kitten";
  contact(rig.root, kitten ? 0.68 : 0.85, kitten ? 1 : 1.35);
  const pads = rig.legs.map((l) => contact(l.paw, 0.59, 0.72));
  return {
    rig,
    index,
    kitten,
    pads,
    action: "stand" as Action,
    next: 1,
    remaining: 9 + index * 2,
    target: null as Position | null,
    reaction: 0,
    retry: 0,
  };
}
type Companion = ReturnType<typeof companion>;

export function createGardenPets(scenery: LawnObstacle[]) {
  const group = new T.Group();
  group.name = "Garden pets";
  let pets: Companion[] = [],
    plan: Plan,
    obstacles: Rect[] = [];
  function load(profiles: PetProfile[]) {
    for (const p of pets) p.rig.dispose();
    pets = profiles.map(companion);
    for (const p of pets) group.add(p.rig.root);
  }
  function safe(p: Companion, q: Position, residents: Position[]) {
    if (q.x < 7.1 || q.x > 16.8 || q.z < 14.65 || q.z > 21.2) return false;
    const spot = point(q.x, q.z);
    return (
      plan.clear(spot) &&
      !obstacles.some((b) => inside(spot, b, 0.8)) &&
      !scenery.some((b) => distance(q, b) < b.radius + 0.78) &&
      !residents.some((r) => (r.y ?? 0) < 2 && distance(r, q) < 1.24) &&
      !pets.some(
        (other) =>
          other !== p &&
          other.rig.root.visible &&
          distance(other.rig.root.position, q) < 1.48,
      )
    );
  }
  function place(p: Companion, residents: Position[]) {
    const o = p.rig.root;
    o.visible = false;
    const q = starts.find((s) => safe(p, s, residents));
    p.retry = 1;
    p.action = "stand";
    p.remaining = 9 + p.index * 2;
    p.target = null;
    p.reaction = 0;
    if (!q) return;
    o.position.set(q.x, grass, q.z);
    o.rotation.y = p.index % 2 ? -0.14 : 0.14;
    o.visible = true;
    p.rig.update(0);
  }
  function recheck(layout: Plan, items: State["items"], residents: Position[]) {
    plan = layout;
    // Reserve the full sweep of doors, including open ones, and the full
    // six-metre length of custom stairs even when no valid flight exists.
    obstacles = plan.blocks.filter((b) => b.l === 0 && b.x > 3 && b.z > 10);
    for (const item of items) {
      if (item.l || item.k === 11) continue;
      const [w, d] = dims[item.k];
      obstacles.push({
        ...item,
        w: w * item.size,
        d: (item.k === 10 ? 6 : d) * item.size,
      });
    }
    for (const p of pets)
      if (!p.rig.root.visible || !safe(p, p.rig.root.position, residents))
        place(p, residents);
  }
  function decide(p: Companion, residents: Position[]) {
    p.action = cycle[p.next++ % cycle.length];
    p.remaining = p.action === "sleep" ? 12 : 4 + p.index;
    if (p.action !== "walk") return;
    const from = p.rig.root.position;
    for (let i = 0; i < 12; i++) {
      const a = p.index * 2.1 + p.next * 1.8 + i * 2.4;
      const q = {
        x: from.x + Math.sin(a) * 1.8,
        z: from.z + Math.cos(a) * 1.8,
      };
      if (safe(p, q, residents)) {
        p.target = q;
        p.remaining = 6;
        return;
      }
    }
    p.action = "sit";
  }
  function step(p: Companion, dt: number, residents: Position[]) {
    const o = p.rig.root;
    p.remaining -= dt;
    if (p.remaining <= 0) {
      p.target = null;
      decide(p, residents);
    }
    if (!p.target) return;
    const dx = p.target.x - o.position.x,
      dz = p.target.z - o.position.z;
    const gap = Math.atan2(dx, dz) - o.rotation.y;
    const turn = Math.atan2(Math.sin(gap), Math.cos(gap));
    o.rotation.y += T.MathUtils.clamp(turn, -3 * dt, 3 * dt);
    if (Math.abs(turn) > 0.15) return;
    const length = Math.hypot(dx, dz);
    const t = Math.min(
      1,
      (dt * (p.kitten ? 0.52 : 0.69)) / Math.max(0.001, length),
    );
    const next = { x: o.position.x + dx * t, z: o.position.z + dz * t };
    // Validate the swept path in small steps, even at 60x.
    if (safe(p, next, residents)) {
      o.position.set(next.x, grass, next.z);
      if (t < 1) return;
    }
    p.target = null;
    p.action = "stand";
    p.remaining = 1.2;
  }
  function tick(
    real: number,
    speed: number,
    residents: Position[],
    camera: T.PerspectiveCamera | null,
    eco: boolean,
  ) {
    const elapsed = Math.min(0.65, real) * speed;
    for (const p of pets) {
      const o = p.rig.root;
      if (!o.visible) {
        p.retry -= elapsed;
        if (p.retry <= 0) place(p, residents);
        if (!o.visible) continue;
      }
      if (
        residents.some((r) => (r.y ?? 0) < 2 && distance(r, o.position) < 1.24)
      )
        place(p, residents);
      if (!o.visible) continue;
      const pixels = camera
        ? (innerHeight * (p.kitten ? 0.86 : 1.12)) /
          (2 *
            Math.tan((camera.fov * Math.PI) / 360) *
            Math.max(0.1, camera.position.distanceTo(o.position)))
        : 300;
      if (p.reaction > 0 || !elapsed) {
        const reaction = Math.min(p.reaction, real);
        const samples = Math.max(1, Math.ceil(reaction / 0.1));
        for (let i = 0; i < samples; i++)
          p.rig.update(
            reaction / samples,
            p.action === "walk" ? "stand" : p.action,
            pixels,
            eco,
          );
        p.reaction = Math.max(0, p.reaction - real);
      } else {
        const count = Math.ceil(elapsed / 0.1);
        for (let i = 0; i < count; i++) step(p, elapsed / count, residents);
        // Rendering a fast clock should not cost sixty skeleton solves per frame.
        p.rig.update(
          Math.min(0.1, elapsed),
          p.action === "walk" ? "stand" : p.action,
          pixels,
          eco,
        );
      }
      p.pads.forEach((pad, i) => (pad.visible = p.rig.legs[i].swing === 1));
    }
  }
  function look(index: number) {
    for (const p of pets) {
      if (index >= 0 && index !== p.index) continue;
      if (p.action === "walk") {
        p.target = null;
        p.action = "stand";
      }
      p.remaining = Math.max(4, p.remaining);
    }
  }
  function stroke(index: number) {
    const p = pets[index];
    if (!p?.rig.root.visible) return false;
    p.action = "stand";
    p.remaining = 4;
    p.target = null;
    p.rig.pet();
    p.reaction = 2;
    return true;
  }
  function status() {
    return pets.map((p) =>
      !p.rig.root.visible ? "waiting" : p.reaction > 0 ? "pet" : p.action,
    );
  }
  function pick(ray: T.Raycaster, world: T.Object3D) {
    const roots = pets.filter((p) => p.rig.root.visible).map((p) => p.rig.root);
    const hit = ray.intersectObjects(roots, true).find((h) => h.object.visible);
    if (!hit) return -1;
    const blockers: T.Object3D[] = [];
    function collect(o: T.Object3D) {
      if (!o.visible || o === group) return;
      if (o instanceof T.Mesh && !o.material.transparent) blockers.push(o);
      for (const child of o.children) collect(child);
    }
    collect(world);
    if (
      ray
        .intersectObjects(blockers, false)
        .some((h) => h.distance < hit.distance - 0.01)
    )
      return -1;
    return pets.findIndex((p) => p.rig.root.getObjectById(hit.object.id));
  }
  return { group, load, recheck, tick, stroke, status, pick, look };
}
