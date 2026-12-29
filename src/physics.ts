import { wings } from "./layout";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { Plan, height, point } from "./nav";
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
  rebuild(plan: Plan) {
    for (let c of this.fixtures) this.space.removeCollider(c, true);
    this.fixtures = plan.blocks.map((b) => {
      let y = b.l ? 4.52 : height(b);
      return this.space.createCollider(
        R.ColliderDesc.cuboid(b.w / 2, 0.6, b.d / 2)
          .setTranslation(b.x, y + 0.6, b.z)
          .setRotation({
            x: 0,
            y: Math.sin(b.a / 2),
            z: 0,
            w: Math.cos(b.a / 2),
          }),
      );
    });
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
