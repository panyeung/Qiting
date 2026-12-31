import * as T from "three";
import { actor, lengths } from "./plush";
import { point, stairs } from "./nav";
import { covered, stepLength } from "./layout";
import { pairs } from "./routine";
import { studioGlance } from "./studio-glance";
import { companionGlance } from "./companionship";
import { walkPace, type Travel } from "./travel";

type Resident = ReturnType<typeof actor> & {
  clock: number;
  cycle: number;
  gesture: number;
  turn?: number;
  turnTime?: number;
};

// The courtyard and its motion tests use the same rig and animation clocks.
export function poseResident(a: Resident, travel: Travel, i: number, real: number, time: number) {
  const v = travel.v, dt = Math.min(.12, real), filming = travel.rhythm.filming;
  const w = travel.walkers[i],
    u = a.p.position,
    q = w.actual;
  u.set(q.x, q.y, q.z);
  a.p.rotation.y = w.heading;
  const k = a.gesture >= 0 ? a.gesture : w.walk ? 1 : 0;
  if (a.cycle !== k) {
    a.cycle = k;
    a.clock = 0;
  }
  a.clock += Math.min(real, 0.16);
  a.follow.update(dt, w.heading, covered(u.x, u.z) ? 0 : v.weather);
  const pace = w.walk && !w.hold ? walkPace(w, travel.walkers[1-i], filming) : 1;
  a.pose(
    k,
    k === 1 && a.gesture < 0 ? (w.stride / (stepLength * 2)) % 1 : a.clock % lengths[k],
    k === 1 ? T.MathUtils.smoothstep(a.clock, 0, 0.15) : 1,
    true,
    (1 - pace) / .4,
  );
  const co = Math.cos(w.heading),
    si = Math.sin(w.heading);
  const carrying = i === 1 && w.walk && !w.active && !w.manual && !w.hold && !filming &&
    v.household?.plan === "gathering" && v.household.stock.wood > 0;
  a.contact(
    carrying ? "carry" : w.active?.mode || "",
    carrying ? 1 : w.blend,
    time + i * 0.36,
    (x, z) => {
      const px = w.pos.x + co * x + si * z,
        pz = w.pos.z - si * x + co * z;
      return (
        travel.plan.height(
          point(px, pz, +(w.pos.l && !stairs(px, pz))),
          true,
        ) - travel.plan.height(w.pos)
      );
    },
    w.walk,
    w.active?.key.startsWith("atelier"),
  );
  const joint = travel.rhythm.joint;
  if ([0, 1, 2, 3].includes(joint) && !w.hold) {
    a.turn = 0;
    const cycle = (travel.rhythm.jointTime + 11.2 - i * 0.55) % 12;
    const turn = cycle < 4 ? Math.pow(Math.sin((Math.PI * cycle) / 4), 2) : 0;
    a.glance((i ? -1 : 1) * (joint === 0 ? 1 : -1) * turn, cycle);
  } else if (!filming && !w.hold && (joint < 0 || pairs[joint] === "atelier")) {
    const target = joint < 0 ? companionGlance(travel, i) : studioGlance(travel, i, false);
    // A visit ends immediately. Only the pose eases back when a partner
    // stands up mid-turn. Keep this transient state off the saved walker.
    const last = a.turn ?? 0;
    a.turn = last + T.MathUtils.clamp(target - last, -2.25 * dt, 2.25 * dt);
    if (target) a.turnTime = joint < 0 ? v.companion.session.elapsed : travel.rhythm.jointTime;
    if (a.turn) a.glance(a.turn, a.turnTime, true);
  } else {
    a.turn = 0;
  }
  if (a.gesture >= 0 && a.clock >= lengths[k]) a.gesture = -1;
}
