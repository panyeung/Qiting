import {
  PerspectiveCamera,
  Vector3,
  Raycaster,
  Mesh,
  Material,
  Object3D,
} from "three";
import { clamp } from "./rig";
export class Transition {
  start = 0;
  seconds = 0;
  from = new PerspectiveCamera();
  begin(cam: PerspectiveCamera, duration = 0.8) {
    this.from.copy(cam);
    this.start = performance.now();
    this.seconds = duration;
  }
  apply(cam: PerspectiveCamera) {
    if (!this.seconds) return;
    let t = clamp(
      (performance.now() - this.start) / (this.seconds * 1000),
      0,
      1,
    );
    if (t === 1) {
      this.seconds = 0;
      return;
    }
    const f = 1 - t * t * (3 - 2 * t);
    cam.position.lerp(this.from.position, f);
    cam.quaternion.slerp(this.from.quaternion, f);
    cam.updateMatrixWorld();
  }
}
// Clone only intersected materials so other objects sharing them remain opaque.
export class Occlusion {
  fading = new Map<
    Mesh,
    { original: Material; temp: Material; until: number }
  >();
  next = 0;
  pull = 0;
  desired = 0;
  update(
    cam: PerspectiveCamera,
    target: Vector3,
    roots: Object3D[],
    dt: number,
    mode: number,
  ) {
    const now = performance.now();
    if (!roots.length) this.desired = this.pull = 0;
    if (roots.length && now > this.next) {
      this.next = now + 160;
      const dir = target.clone().sub(cam.position),
        dist = dir.length();
      const ray = new Raycaster(
        cam.position,
        dir.normalize(),
        0.05,
        dist - 0.48,
      );
      const meshes: Mesh[] = [];
      for (const r of roots)
        r.traverseVisible((o: Mesh) => {
          if (
            o.isMesh &&
            !(o as any).isSkinnedMesh &&
            !Array.isArray(o.material)
          )
            meshes.push(o);
        });
      const hits = ray.intersectObjects(meshes, false);
      this.desired =
        mode === 1 && hits.some((h) => h.distance < 0.9)
          ? Math.min(dist * 0.24, 1.2)
          : 0;
      for (const { object } of hits) {
        const m = object as Mesh;
        if (!this.fading.has(m)) {
          const original = m.material as Material;
          if (original.opacity < 0.65) continue;
          const temp = original.clone();
          temp.transparent = true;
          temp.depthWrite = false;
          m.material = temp;
          this.fading.set(m, { original, temp, until: 0 });
        }
        this.fading.get(m).until = now + 360;
      }
    }
    this.pull += (this.desired - this.pull) * (1 - Math.exp(-dt * 5));
    if (this.pull)
      cam.position.addScaledVector(
        target.clone().sub(cam.position).normalize(),
        this.pull,
      );
    for (const [m, f] of this.fading) {
      const active = roots.length && now < f.until;
      f.temp.opacity +=
        ((active ? (mode === 0 ? 0.025 : 0.14) : f.original.opacity) -
          f.temp.opacity) *
        (1 - Math.exp(-dt * 12));
      if (
        !roots.length ||
        (!active && Math.abs(f.temp.opacity - f.original.opacity) < 0.01)
      ) {
        m.material = f.original;
        f.temp.dispose();
        this.fading.delete(m);
      }
    }
  }
}
