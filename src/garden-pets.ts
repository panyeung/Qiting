import * as T from "three";
import { dims, inside, point, type Plan, type Rect, type Spot } from "./nav";
import { createPet } from "./pets";
import type { PetProfile } from "./pet-data";
import type { State } from "./life";
import { PetLife, type Order, type Climate } from "./pet-life";
import {
  distance,
  petGrid,
  surface,
  type Position,
  type Obstacle,
} from "./pet-routes";
// The level lawn south of the tea room, clear of its plinth, the entrance
// path and pond. Use the grass mesh top, not the residents' path height.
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
    life: new PetLife(index, kitten),
    placed: false,
    reaction: 0,
    retry: 0,
  };
}
type Companion = ReturnType<typeof companion>;

export function createGardenPets(scenery: Obstacle[]) {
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
          other.placed &&
          distance(other.rig.root.position, q) < 1.48,
      )
    );
  }
  function place(p: Companion, residents: Position[]) {
    const o = p.rig.root;
    p.placed = o.visible = false;
    const q = starts.find((s) => safe(p, s, residents));
    p.retry = 1;

    p.reaction = 0;
    if (!q) return;
    p.life.reset(point(q.x, q.z));
    o.position.set(q.x, surface(plan, p.life.pos), q.z);
    o.rotation.y = p.index % 2 ? -0.14 : 0.14;
    p.placed = o.visible = true;
    p.rig.update(0);
  }
  function recheck(layout: Plan, items: State["items"], residents: Position[]) {
    plan = petGrid(layout, items, scenery);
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

    for (const p of pets) {
      const { pos } = p.life;
      p.life.clear();
      if (
        !p.placed ||
        !plan.clear(pos) ||
        (!pos.l &&
          obstacles.some((b) => inside(pos, b, 0.6) && !plan.flightAt(pos)))
      )
        place(p, residents);
    }
  }
  function order(index: number, value: Order) {
    pets[index]?.life.command(value);
  }
  function info(index: number) {
    return pets[index]?.life.info();
  }
  function doorNear(radius: number) {
    return pets.some(
      (p) =>
        p.placed &&
        !p.life.pos.l &&
        distance(p.life.pos, { x: 4, z: -5 }) < radius,
    );
  }
  function tick(
    real: number,
    speed: number,
    residents: Position[],
    camera: T.PerspectiveCamera | null,
    eco: boolean,
    climate?: Climate,
  ) {
    const elapsed = Math.min(0.65, real) * speed;
    for (const p of pets) {
      const o = p.rig.root;
      if (!p.placed) {
        p.retry -= elapsed;
        if (p.retry <= 0) place(p, residents);
        if (!p.placed) continue;
      }
      const life = p.life;
      const others = pets
        .filter((q) => q !== p && q.placed)
        .map((q) => q.life.pos);
      // Prefer a small step aside on the same surface. Only a layout
      // invalidation or a completely sealed space may need the lawn fallback.
      const actor = residents.find(
        (r) =>
          Math.abs((r.y ?? 0) - o.position.y) < 1.1 &&
          distance(r, life.pos) < 1.16,
      );
      if (elapsed && actor) {
        let escape: Spot = null;
        for (let j = 0; j < 16; j++) {
          const angle =
            Math.atan2(life.pos.x - actor.x, life.pos.z - actor.z) +
            (Math.PI * j) / 8;
          let q = life.pos;
          for (let k = 0; k < 7; k++) {
            const t = plan.step(
              q,
              q.x + Math.sin(angle) * 0.19,
              q.z + Math.cos(angle) * 0.19,
            );
            if (
              !t ||
              t.l !== life.pos.l ||
              others.some((b) => b.l === t.l && distance(b, t) < 1.48)
            )
              break;
            q = t;
            if (
              residents.every(
                (r) =>
                  Math.abs((r.y ?? 0) - plan.height(q)) > 1.1 ||
                  distance(q, r) >= 1.23,
              )
            ) {
              escape = q;
              break;
            }
          }
          if (escape) break;
        }
        if (escape) {
          life.clear();
          life.pos = escape;
        } else place(p, residents);
      }
      if (!p.placed) continue;
      const pixels = camera
        ? (innerHeight * (p.kitten ? 0.86 : 1.12)) /
          (2 *
            Math.tan((camera.fov * Math.PI) / 360) *
            Math.max(0.1, camera.position.distanceTo(o.position)))
        : 300;
      if (elapsed && (!p.reaction || actor)) {
        const count = Math.ceil(elapsed / 0.1);
        for (let i = 0; i < count; i++)
          life.step(plan, elapsed / count, residents, others, climate);
      }
      const q = life.pos;
      o.position.set(q.x, surface(plan, q), q.z);
      o.rotation.y = life.yaw;
      const reaction = Math.min(p.reaction, real);
      const samples = Math.max(1, Math.ceil(reaction / 0.1));
      const floor = (x: number, z: number) =>
        surface(plan, point(x, z, q.l), true);
      for (let i = 0; i < samples; i++)
        p.rig.update(
          reaction ? reaction / samples : Math.min(0.1, elapsed),
          p.reaction || life.action === "walk" ? "stand" : life.action,
          pixels,
          eco,
          floor,
        );
      p.reaction = Math.max(0, p.reaction - real);
      p.pads.forEach((pad, i) => (pad.visible = p.rig.legs[i].swing === 1));
    }
  }
  // A cutaway affects drawing and picking only. Keep upstairs pets active
  // so they can walk back downstairs or be found by name.
  function showFloor(floor: number) {
    for (const p of pets) {
      const o = p.rig.root;
      o.visible = p.placed && !(floor === 1 && o.position.y > 3.2);
    }
  }
  function targets(index: number) {
    return pets
      .filter((p) => p.placed && (index < 0 || p.index === index))
      .map((p) => p.rig.root);
  }
  function look(index: number) {
    for (const p of pets) {
      if (index >= 0 && index !== p.index) continue;
      if (p.life.action === "walk") p.life.pause(4);
    }
  }
  function stroke(index: number) {
    const p = pets[index];
    if (!p?.rig.root.visible) return false;
    p.rig.pet();
    p.reaction = 2;
    return true;
  }
  function status() {
    return pets.map((p) =>
      !p.placed ? "waiting" : p.reaction > 0 ? "pet" : p.life.action,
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
  return {
    group,
    showFloor,
    targets,
    load,
    recheck,
    tick,
    stroke,
    status,
    pick,
    look,
    order,
    info,
    doorNear,
  };
}
