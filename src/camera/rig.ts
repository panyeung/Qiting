import {
  Vector3,
  Vector2,
  Plane,
  Raycaster,
  Spherical,
  MathUtils,
  PerspectiveCamera,
} from "three";
export const clamp = MathUtils.clamp;
export function read(key: string, fallback: any) {
  try {
    return (
      JSON.parse(localStorage.getItem("qiting.camera." + key) ?? "null") ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function save(key: string, value: any) {
  try {
    localStorage.setItem("qiting.camera." + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export class Rig {
  mode = 0;
  device = matchMedia("(pointer:coarse)").matches ? "touch" : "mouse";
  options = read("settings", {});
  get settings() {
    return (this.options[this.device + this.mode] ??= {
      x: false,
      y: false,
      rotate: 1,
      pan: 1,
      zoom: 1,
    });
  }
  motion = { pan: new Vector3(), theta: 0, phi: 0, zoom: 0 };
  theta = 0;
  el = 0.39;
  radius = 70;
  lift = 0.84;
  constructor(
    public cam: PerspectiveCamera,
    public center: Vector3,
  ) {}
  sync() {
    const s = new Spherical().setFromVector3(
      this.cam.position.clone().sub(this.center),
    );
    this.theta = s.theta;
    this.el = Math.PI / 2 - s.phi;
    this.radius = s.radius;
    this.stop();
  }
  stop() {
    this.motion.pan.setScalar(0);
    this.motion.theta = this.motion.phi = this.motion.zoom = 0;
  }
  draw() {
    this.center.x = clamp(this.center.x, -30, 30);
    this.center.z = clamp(this.center.z, -25, 25);
    this.cam.position
      .setFromSphericalCoords(this.radius, Math.PI / 2 - this.el, this.theta)
      .add(this.center);
    this.cam.position.y = Math.max(0.36, this.cam.position.y);
    this.cam.lookAt(this.center);
    this.cam.updateMatrixWorld();
  }
  ground(x, y, h = this.center.y) {
    const r = new Raycaster();
    r.setFromCamera(
      new Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight),
      this.cam,
    );
    return r.ray.intersectPlane(
      new Plane(new Vector3(0, 1, 0), -h),
      new Vector3(),
    );
  }
  pan(x, y) {
    const k =
      ((2 * this.radius * Math.tan((this.cam.fov * Math.PI) / 360)) /
        innerHeight) *
      this.settings.pan;
    const d = new Vector3(-x, 0, -y / Math.max(0.25, Math.sin(this.el)))
      .multiplyScalar(k)
      .applyAxisAngle(new Vector3(0, 1, 0), this.theta);
    for (const axis of ["x", "z"])
      if (d[axis] * this.center[axis] > 0)
        d[axis] *= clamp(
          ((axis === "x" ? 30 : 25) - Math.abs(this.center[axis])) / 4,
          0.05,
          1,
        );
    this.center.add(d);
    this.motion.pan.copy(d).multiplyScalar(1.35);
    this.draw();
  }
  rotate(x, y) {
    this.theta += this.motion.theta = x * this.settings.rotate;
    this.el = clamp(
      this.el + (this.motion.phi = y * this.settings.rotate),
      0.025,
      1.535,
    );
    this.draw();
  }
  anchor = [0, 0];
  zoom(x, y, amount, inertia = false) {
    const at = this.mode === 0 ? this.ground(x, y) : null;
    if (!inertia) {
      this.anchor = [x, y];
      this.motion.zoom = amount * this.settings.zoom * 0.4;
      amount *= this.settings.zoom;
    }
    const min = this.mode === 1 ? 1.65 : this.mode === 3 ? 25 : 3,
      max = this.mode === 1 ? 80 : 360;
    this.radius = clamp(this.radius * Math.exp(amount), min, max);
    this.draw();
    if (at) {
      const next = this.ground(x, y);
      if (next) {
        this.center.add(at.sub(next));
        this.draw();
      }
    }
  }
  coast(dt) {
    const m = this.motion;
    const fraction = (t) => 1 - Math.exp((-4 * dt) / t);
    const f = fraction(0.2),
      r = fraction(0.15),
      z = fraction(0.12);
    this.center.addScaledVector(m.pan, f);
    m.pan.multiplyScalar(1 - f);
    this.theta += m.theta * r;
    this.el = clamp(this.el + m.phi * r, 0.025, 1.535);
    m.theta *= 1 - r;
    m.phi *= 1 - r;
    if (Math.abs(m.zoom) > 0.0001)
      this.zoom(this.anchor[0], this.anchor[1], m.zoom * z, true);
    m.zoom *= 1 - z;
  }
}
