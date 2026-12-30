import { wings } from "./layout";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  Plan,
  height,
  point,
  inside,
  type Flight,
  type Spot,
  type Rect,
} from "./nav";
type Part = Spot & { k: number; size: number; a: number };
let starting: Promise<Playground>;
export function playground() {
  return (starting ??= R.init().then(() => new Playground()));
}
export class Playground {
  space = new R.World({ x: 0, y: -9.81, z: 0 });
  actors = [];
  props = [];
  fixtures = [];
  remainder = 0;
  root = new T.Group();
  constructor() {
    this.space.timestep = 1 / 60;
    for (const w of wings) this.slab(w.x, 0.14, w.z, 9, 0.28, w.d);
    this.slab(0, -0.17, 0, 60, 0.34, 50);
    this.slab(3.3, 0.45, -9.5, 25.4, 0.9, 9);
    this.slab(12, 0.45, -2.5, 8, 0.9, 5);
    this.slab(1.2, 0.45, -3.95, 13.6, 0.9, 2.1);
    this.slab(0.15, 4.38, -11, 10.3, 0.25, 6);
    this.slab(11.5, 4.38, -11, 9, 0.25, 6);
    this.slab(6, 4.38, -13.2, 2, 0.25, 1.6);
    for (let i = 0; i < 20; i++)
      this.slab(6, 0.82 + 0.18 * (i + 1), -6.22 - 0.31 * i, 1.84, 0.18, 0.31);
    this.slab(12, 4.38, -4.5, 8, 0.25, 7);
    this.slab(-6, 0.17, 7, 2.38, 0.33, 12);
    for (let j = 0; j < 2; j++) {
      let body = this.space.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -20, 0),
      );
      this.space.createCollider(
        R.ColliderDesc.capsule(0.39, 0.45).setRestitution(0.7),
        body,
      );
      this.actors.push(body);
    }
  }
  slab(x, y, z, w, h, d) {
    this.space.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z),
    );
  }
  // Furniture, bridges and stairs are edit-time fixtures. The house slabs and
  // the two kinematic resident bodies survive rebuilds.
  private fixture(
    x: number,
    y: number,
    z: number,
    width: number,
    thickness: number,
    depth: number,
    yaw: number,
    pitch = 0,
  ) {
    const rotation = new T.Quaternion().setFromEuler(
      new T.Euler(pitch, yaw, 0, "YXZ"),
    );
    const desc = R.ColliderDesc.cuboid(width / 2, thickness / 2, depth / 2)
      .setTranslation(x, y, z)
      .setRotation(rotation);
    this.fixtures.push(this.space.createCollider(desc));
  }
  private addFlight(plan: Plan, r: Flight) {
    const count = 22,
      length = 2 * r.half,
      size = length / 6;
    const depth = length / count,
      yaw = Math.atan2(r.s, r.c);
    const pitch = Math.atan2(r.rise, length);
    const post = (
      u: number,
      d: number,
      y: number,
      w: number,
      h: number,
      t: number,
      angle = 0,
    ) =>
      this.fixture(
        r.x + r.c * u + r.s * d,
        y,
        r.z - r.s * u + r.c * d,
        w,
        h,
        t,
        yaw,
        angle,
      );
    // Use the foot sampler for each tread. The smooth ramp height is for the
    // camera and torso, and would silently turn the entire staircase into a slide.
    for (let i = 0; i < count; i++) {
      const d = r.half - (i + 0.5) * depth;
      const top = plan.height(point(r.x + r.s * d, r.z + r.c * d), true);
      post(
        0,
        d,
        top - 0.065 * size,
        r.width * 2,
        0.13 * size,
        depth + 0.01 * size,
      );
      if (i % 3 === 0)
        for (const sign of [-1, 1])
          post(
            sign * r.width,
            d,
            top + 0.43 * size,
            0.07 * size,
            0.92 * size,
            0.07 * size,
          );
    }
    // Continuous sloped rails replace the navigation-only walls. These leave
    // the open space below the staircase clear for a thrown ball.
    const mid = r.bottom + r.rise / 2,
      span = Math.hypot(length, r.rise);
    for (const sign of [-1, 1]) {
      post(
        sign * r.width,
        0,
        mid + r.rise / (2 * count) + 0.92 * size,
        0.09 * size,
        0.085 * size,
        span + 0.02 * size,
        pitch,
      );
      post(
        sign * 0.52 * size,
        0,
        mid - 0.08 * size,
        0.13 * size,
        0.15 * size,
        span,
        pitch,
      );
      post(
        sign * 0.52 * size,
        -2.83 * size,
        mid - 0.1 * size,
        0.13 * size,
        r.rise - 0.22 * size,
        0.13 * size,
      );
    }
  }
  // A legacy floor can overhang the opening of the original house stairs.
  // Check the actual navigation mask so its protected opening stays passable.
  private addDeck(plan: Plan, t: Part) {
    const h = 0.1 * t.size;
    if (t.l) {
      const bounds = { ...t, w: 2 * t.size, d: 2 * t.size };
      const radius = Math.SQRT2 * t.size;
      for (
        let i = Math.ceil((t.x - radius) * 5);
        i <= Math.floor((t.x + radius) * 5);
        i++
      )
        for (
          let j = Math.ceil((t.z - radius) * 5);
          j <= Math.floor((t.z + radius) * 5);
          j++
        ) {
          const p = point(i / 5, j / 5, 1);
          if (inside(p, bounds, 0.001) && !plan.onDeck(p.x, p.z)) {
            this.addGriddedDeck(plan, bounds, h);
            return;
          }
        }
    }
    this.fixture(t.x, height(t) - h / 2, t.z, 2 * t.size, h, 2 * t.size, t.a);
  }
  private addGriddedDeck(plan: Plan, bounds?: Rect, thickness = 0.1) {
    // Older callers provide a Plan only. Merge adjacent navigation cells
    // across each row and then vertically; do not emit one box per sample.
    const radius = bounds ? Math.hypot(bounds.w, bounds.d) / 2 : 0;
    const x0 = bounds ? Math.floor((bounds.x - radius) * 5) : -145;
    const x1 = bounds ? Math.ceil((bounds.x + radius) * 5) : 145;
    const z0 = bounds ? Math.floor((bounds.z - radius) * 5) : -120;
    const z1 = bounds ? Math.ceil((bounds.z + radius) * 5) : 120;
    const covered = (x: number, z: number) =>
      plan.onDeck(x / 5, z / 5) &&
      (!bounds || inside(point(x / 5, z / 5, 1), bounds, 0.001));
    const runs = new Map<
      string,
      { x: number; end: number; first: number; last: number }
    >();
    const finish = (r: {
      x: number;
      end: number;
      first: number;
      last: number;
    }) => {
      const x = (r.x + r.end) / 10,
        z = (r.first + r.last) / 10;
      this.fixture(
        x,
        plan.height(point(x, z, 1)) - thickness / 2,
        z,
        (r.end - r.x + 1) / 5,
        thickness,
        (r.last - r.first + 1) / 5,
        0,
      );
    };
    for (let row = z0; row <= z1 + 1; row++) {
      for (let col = x0; col <= x1; col++) {
        if (!covered(col, row)) continue;
        const start = col;
        while (col < x1 && covered(col + 1, row)) col++;
        const id = start + ":" + col;
        const r = runs.get(id);
        if (r) r.last = row;
        else runs.set(id, { x: start, end: col, first: row, last: row });
      }
      for (const [id, r] of runs)
        if (r.last !== row) {
          finish(r);
          runs.delete(id);
        }
    }
  }
  rebuild(plan: Plan, items?: readonly Part[]) {
    for (const c of this.fixtures) this.space.removeCollider(c, true);
    this.fixtures = [];
    const flights = new Set<Flight>();
    for (const b of plan.blocks) {
      // The plan exposes both rails as narrow 2D obstacles. Resolve back to
      // the validated flight via its centre to avoid adding duplicate boxes.
      if (!b.l && b.d >= 6 && Math.abs(b.w - 0.072) < 1e-6) {
        const offset = (0.68 * b.d) / 6;
        let rail = false;
        for (const sign of [-1, 1]) {
          const x = b.x + sign * offset * Math.cos(b.a),
            z = b.z - sign * offset * Math.sin(b.a);
          const r = plan.flightAt(point(x, z));
          if (!r || Math.hypot(x - r.x, z - r.z) > 0.001) continue;
          flights.add(r);
          rail = true;
          break;
        }
        if (rail) continue;
      }
      this.fixture(b.x, height(b) + 0.6, b.z, b.w, 1.2, b.d, b.a);
    }
    for (const r of flights) this.addFlight(plan, r);
    if (items) {
      for (const t of items) {
        if (t.k === 6) this.addDeck(plan, t);
      }
    } else this.addGriddedDeck(plan);
    // The next step may be delayed while there are no balls. Queries should
    // still reflect additions, undo, and slot changes immediately.
    this.space.updateSceneQueries();
  }
  toss(pos, angle, i) {
    if (this.props.length >= 8) this.remove();
    const body = this.space.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setCcdEnabled(true)
        .setTranslation(
          pos.x + Math.sin(angle) * 0.83,
          pos.y + 1.16,
          pos.z + Math.cos(angle) * 0.83,
        )
        .setLinvel(Math.sin(angle) * 2.6, 2.83, Math.cos(angle) * 2.6)
        .setAngularDamping(1.1)
        .setLinearDamping(0.34),
    );
    this.space.createCollider(
      R.ColliderDesc.ball(0.205)
        .setRestitution(0.74)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.68),
      body,
    );
    const ball = new T.Mesh(
      new T.SphereGeometry(0.205, 28, 20),
      new T.MeshStandardMaterial({ color: i ? 0xf67591 : 0xf3ae45 }),
    );
    for (let a of [0, Math.PI / 2]) {
      let band = new T.Mesh(
        new T.TorusGeometry(0.204, 0.012, 6, 42),
        new T.MeshStandardMaterial({ color: 0xffffef }),
      );
      band.rotation.x = a;
      ball.add(band);
    }
    ball.position.copy(body.translation() as any);
    this.root.add(ball);
    this.props.push({ ball, body });
  }
  remove() {
    let o = this.props.shift();
    if (o) {
      this.space.removeRigidBody(o.body);
      this.root.remove(o.ball);
      o.ball.traverse((m) => {
        m.geometry?.dispose();
        m.material?.dispose();
      });
    }
  }
  clear() {
    while (this.props.length) this.remove();
  }
  tick(dt, folks) {
    if (!this.props.length) return;
    this.remainder += Math.min(dt, 0.2);
    while (this.remainder >= 1 / 60) {
      folks.forEach((a, i) => {
        let u = a.p.position;
        this.actors[i].setNextKinematicTranslation({
          x: u.x,
          y: u.y + 0.86,
          z: u.z,
        });
      });
      this.space.step();
      this.remainder -= 1 / 60;
    }
    for (let { ball, body } of this.props) {
      ball.position.copy(body.translation());
      ball.quaternion.copy(body.rotation());
    }
    if (this.props[0]?.ball.position.y < -4) this.remove();
  }
}
