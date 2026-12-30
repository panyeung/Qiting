const assert = require("node:assert/strict");
const bundle = require("esbuild").buildSync({
  stdin: {
    contents: `
      export {playground} from "./src/physics";
      export {Plan,point} from "./src/nav";
      import R from "@dimforge/rapier3d-compat";
      export const ray=(x,y,z)=>new R.Ray({x,y,z},{x:0,y:-1,z:0});
    `,
    resolveDir: process.cwd(),
  },
  platform: "node",
  mainFields: ["module", "main"],
  format: "cjs",
  bundle: true,
  write: false,
}).outputFiles[0].text;
const m = { exports: {} };
new Function("module", "exports", "require", bundle)(m, m.exports, require);
const { playground, Plan, point, ray } = m.exports;
const part = (k, x, z, l = 0, a = 0, size = 1) => ({
  k,
  x,
  z,
  l,
  a,
  size,
  col: "#ac8644",
});
const close = (a, b, msg) =>
  assert(Math.abs(a - b) < 0.0005, msg + " " + a + " != " + b);
const empty = () => new Plan([], false);
(async () => {
  const p = await playground();
  p.rebuild(empty(), []);
  const count = p.space.colliders.len();
  function top(x, z, y = 9) {
    const hit = p.space.castRay(ray(x, y, z), 32, true);
    assert(hit, "expected a surface under " + x + "," + z);
    return y - hit.timeOfImpact;
  }
  const crew = [-1, 1].map((i) => ({
    p: { position: { x: 25 * i, y: 0, z: 0 } },
  }));
  function bounce(x, z, y, label) {
    p.toss({ x, y, z }, 0, 0);
    const { body } = p.props[0];
    body.setTranslation({ x, y: y + 0.68, z }, true);
    body.setLinvel({ x: 0, y: -1, z: 0 }, true);
    let min = Infinity,
      rebound = 0;
    for (let i = 0; i < 48; i++) {
      p.tick(1 / 60, crew);
      const u = body.translation();
      min = Math.min(min, u.y);
      rebound = Math.max(rebound, body.linvel().y);
    }
    assert(
      min > y + 0.17 && min < y + 0.24,
      label + " ball contact " + (min - y),
    );
    assert(rebound > 1, label + " upward velocity " + rebound);
    p.clear();
  }
  let checked = 0;
  for (const i of [0, 1, 2, 3]) {
    const a = (i * Math.PI) / 2,
      s = Math.round(Math.sin(a)),
      c = Math.round(Math.cos(a));
    const run = part(10, -15, 18, 0, a),
      deck = part(6, -15 - 4 * s, 18 - 4 * c, 1);
    const items = [run, deck],
      plan = new Plan(items, false);
    const flight = plan.stair(run);
    assert(flight);
    p.rebuild(plan, items);
    for (let n = 0; n < 22; n++) {
      const d = 3 - ((n + 0.5) * 6) / 22,
        x = run.x + s * d,
        z = run.z + c * d;
      close(
        top(x, z),
        plan.height(point(x, z), true),
        "orientation " + i + " step " + n,
      );
      checked++;
    }
    close(top(deck.x, deck.z), plan.height(deck), "landing");
    const railY = top(run.x + c * 0.68, run.z - s * 0.68);
    assert(railY > plan.height(run) + 0.9 && railY < plan.height(run) + 1.3);
    const builtCount = p.space.colliders.len();
    p.rebuild(plan, items);
    assert.equal(p.space.colliders.len(), builtCount);
    if (!i) {
      const n = 10,
        d = 3 - (n * 6) / 22 - 0.036;
      bounce(
        run.x,
        run.z + d,
        plan.height(point(run.x, run.z + d), true),
        "tread",
      );
      bounce(deck.x, deck.z, 4.52, "platform");
      // A ball below the upper tread sees the ground, not a solid ramp block.
      close(top(run.x, run.z - 2, 1.3), 0, "under stairs");
    }
    p.rebuild(empty(), []);
    assert.equal(p.space.colliders.len(), count);
    close(top(deck.x, deck.z), 0, "removed deck");
    close(top(run.x, run.z), 0, "removed stair");
  }
  const stair = part(10, -15, 17.5, 0, 0, 1.5),
    deck = part(6, -15, 12, 1);
  const plan = new Plan([stair, deck], false);
  assert(plan.stair(stair));
  for (const parts of [undefined, [stair, deck]]) {
    p.rebuild(plan, parts);
    for (let n = 0; n < 22; n++) {
      const z = stair.z + 4.5 - ((n + 0.5) * 9) / 22;
      close(
        top(stair.x, z),
        plan.height(point(stair.x, z), true),
        "scaled tread " + n,
      );
      checked++;
    }
    close(top(deck.x, deck.z), 4.52, "scaled landing");
  }
  // A diamond-shaped floor, a low decorative stair and existing furniture.
  const extra = [
    part(6, 1, 14, 1, Math.PI / 4, 1.5),
    part(6, -16, 15),
    part(10, -15, 18),
    part(5, 3, 15),
  ];
  const alt = new Plan(extra, false);
  assert(!alt.stair(extra[2]));
  p.rebuild(alt, extra);
  close(top(1, 14), 4.52, "rotated deck centre");
  close(top(3, 14), 4.52, "rotated deck tip");
  close(top(2.35, 15.35), 0, "rotated deck corner clearance");
  close(top(-16, 15), 0.14, "ground plank");
  close(top(-15, 18), 1.34, "legacy stair collision");
  close(top(3, 15), 1.34, "original lantern collision");
  // A resting ball must not hang in the air after the player removes the platform.
  p.toss({ x: 1, y: 4.52, z: 14 }, 0, 0);
  const resting = p.props[0].body;
  resting.setTranslation({ x: 1, y: 4.725, z: 14 }, true);
  resting.setLinvel({ x: 0, y: 0, z: 0 }, true);
  for (let i = 0; i < 210; i++) p.tick(1 / 60, crew);
  assert(Math.abs(resting.translation().y - 4.725) < 0.02);
  assert(resting.isSleeping(), "ball has gone to sleep on platform");
  p.rebuild(empty(), []);
  for (let i = 0; i < 25; i++) p.tick(1 / 60, crew);
  assert(resting.translation().y < 4.3, "ball drops after platform removal");
  p.clear();
  // A legacy floor partly over the stairwell should not create an invisible lid.
  const obstructing = [part(6, 4.5, -10, 1, 0, 2)];
  const protectedPlan = new Plan(obstructing, false);
  p.rebuild(protectedPlan, obstructing);
  assert(!protectedPlan.onDeck(6, -10));
  close(top(3, -10), 4.52, "usable deck outside protected stairwell");
  // Existing main-house staircase remains independent of custom changes.
  for (let i = 0; i < 20; i++)
    close(top(6, -6.22 - 0.31 * i), 0.91 + 0.18 * (i + 1), "main stair " + i);
  p.rebuild(empty(), []);
  assert.equal(p.space.colliders.len(), count);
  console.log(
    "Rapier extension passed:",
    checked,
    "custom tread samples, 20 house steps, two live rebounds, rails, platforms, rebuild and cleanup",
  );
})().catch((e) => {
  console.error(e.stack || e);
  process.exitCode = 1;
});
