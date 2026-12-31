// Sample the actual courtyard skeleton at 60 Hz, without a WebGL context.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const pkg = { exports: {} };
const code = require("esbuild").buildSync({
  stdin: {
    contents: ["life", "travel", "plush", "companionship", "garden-motion", "layout"]
      .map(name => 'export * from "./src/' + name + '";').join("\n"),
    resolveDir: __dirname,
  },
  bundle: true, write: false, platform: "node", format: "cjs",
}).outputFiles[0].text;
new Function("module", "exports", code)(pkg, pkg.exports);
const { start, Travel, actor, invite, poseResident, walkPace, studioKeyboard } = pkg.exports;
const dt = 1 / 60;
const rig = i => ({...actor(i, .32), clock: 0, cycle: 0, gesture: -1});
const part = (a, name) => a.p.getObjectByName(a.p.name + "_" + name);
const site = (node, y, z = 0) => node.localToWorld(node.position.clone().set(0,y,z));
function yaw(a) {
  const d = part(a,"Head").getWorldDirection(a.p.position.clone());
  return Math.atan2(d.x, d.z);
}
function atSeats(keys) {
  const v = start();
  v.hour = 15;
  v.routine.soon = 120;
  v.items.push({ k:3, x:11, z:-3.5, l:0, a:Math.PI, col:"#b16b43", size:.6 });
  const seats = new Travel(v).options;
  v.people.forEach((p, i) => {
    const seat = seats.find(s => s.key === keys[i]);
    p.location = {...seat.dock, seat:seat.key, manual:false};
    p.left = 60;
  });
  const t = new Travel(v);
  assert.deepEqual(t.occupied, keys);
  return t;
}

test("both residents turn while tea and drawing continue, with a steady grip", () => {
  const t = atSeats(["tea","user5"]);
  assert(invite(t,7,()=>{}));
  const live = [rig(0),rig(1)], neutral = [rig(0),rig(1)];
  const turns = [[],[]];
  let grip = 0, rim = 0;
  for (let n=1; n<=360; n++) {
    t.tick(dt);
    for (const i of [0,1]) {
      const a = live[i], b = neutral[i];
      poseResident(a,t,i,dt,n*dt);
      t.rhythm.filming = true;
      poseResident(b,t,i,dt,n*dt);
      t.rhythm.filming = false;
      turns[i].push((yaw(a)-yaw(b)) * (i ? -1 : 1));
    }
    const a = live[0], cup = part(a,"Teabowl");
    for (const side of ["L","R"]) {
      const palm = cup.worldToLocal(site(part(a,"Paw"+side),-.242));
      const target = palm.clone().set(side==="L" ? .184 : -.184, -.009, -.022);
      grip = Math.max(grip, palm.distanceTo(target));
    }
    if (n===120) rim = site(cup,.066,-.106).distanceTo(site(part(a,"Smile"),-.018));
  }
  const peaks = turns.map(v=>Math.max(...v));
  assert(peaks.every(n=>n>.105), "Missing response "+peaks);
  assert(turns[0].indexOf(peaks[0]) < turns[1].indexOf(peaks[1]));
  assert(turns.every(v=>Math.abs(v.at(-1))<1e-6));
  assert(grip < .025 && rim < .005, "Bowl drift "+[grip, rim]);
  assert.equal(t.v.companion.quietTotal,1);
  console.log("Tea and drawing · peak yaw, grip error, rim error", peaks, grip, rim);
});

test("leaving the swapped desks releases the gaze without a one-frame snap", () => {
  const t = atSeats(["atelier1","atelier0"]);
  const live = [rig(0),rig(1)], neutral = [rig(0),rig(1)];
  let maxPaw = 0, jump = 0;
  const previous = [0,0];
  for (let n=1; n<=180; n++) {
    if (n===139) t.stop(1);
    t.tick(dt);
    for (const i of [0,1]) {
      const a = live[i], b = neutral[i];
      poseResident(a,t,i,dt,n*dt);
      t.rhythm.filming = true;
      poseResident(b,t,i,dt,n*dt);
      t.rhythm.filming = false;
      const turn = (yaw(a)-yaw(b)) * (i ? 1 : -1);
      if (n===138) assert(turn>.12);
      jump = Math.max(jump, Math.abs(turn-previous[i]));
      previous[i] = turn;
      for (const side of ["L","R"]) {
        const paw = "Paw" + side;
        maxPaw = Math.max(maxPaw,site(part(a,paw),-.31).distanceTo(site(part(b,paw),-.31)));
      }
    }
  }
  assert(jump < .035, "Head angle jumped "+jump+" rad in one frame");
  assert(previous.every(n=>Math.abs(n)<1e-6));
  assert(maxPaw < .025, "Paw drift "+maxPaw);
  assert.equal(t.v.routine.counts[6],0);
  console.log("Swapped desks · largest yaw step, paw displacement",jump,maxPaw);
});

test("beside a sleeper the planted foot holds its ground through the support phase", () => {
  const v = start();
  v.routine.mode = 2;
  const bed = new Travel(v).options.find(s=>s.key==="bed1");
  v.people[1].location = {...bed.dock,seat:bed.key,manual:false};
  const t = new Travel(v), w = t.walkers[0], a = rig(0);
  // Constant heading on the flat bedroom floor isolates slip from turning.
  w.walk = true;
  w.heading = Math.PI/2;
  a.clock = 1;
  a.cycle = 1;
  let slip = 0;
  for (const side of ["L","R"]) {
    let planted;
    for (let n=0;n<=24;n++) {
      const offset = .39 * n / 24;
      w.stride = (side==="L" ? .195 : .585) + offset;
      w.pos = {x:12+offset,z:-8.85,l:1};
      assert.equal(walkPace(w,t.walkers[1],false),.6);
      poseResident(a,t,0,dt,n*dt);
      const foot = site(part(a,"Foot"+side),-.219);
      planted ??= foot.clone();
      slip = Math.max(slip,foot.distanceTo(planted));
    }
  }
  assert(slip < .015, "Support foot slid "+slip+" m");
  console.log("Soft steps · planted foot drift",slip);
});

test("the working paws reach the studio keys throughout a full exchange", () => {
  const t = atSeats(["atelier1","atelier0"]);
  const people = [rig(0),rig(1)];
  const ranges = people.map(()=>[Infinity,-Infinity]);
  let reach = 0;
  for (let n=1; n<=320; n++) {
    t.tick(dt);
    people.forEach((a,i) => {
      poseResident(a,t,i,dt,n*dt);
      const x = t.walkers[i].active.target.x;
      for (const side of ["L","R"]) {
        const p = site(part(a,"Paw"+side),-.31);
        assert(Math.abs(p.x-x)<studioKeyboard.width/2);
        reach=Math.max(reach, Math.abs(p.z-studioKeyboard.z));
        ranges[i][0]=Math.min(ranges[i][0],p.y);
        ranges[i][1]=Math.max(ranges[i][1],p.y);
      }
    });
  }
  assert(reach < studioKeyboard.depth/2, "Palm outside keyboard, offset "+reach);
  for (const [low,high] of ranges) {
    assert(low>1.19 && low<1.26 && high-low>.06, "Key stroke height "+[low,high]);
  }
  assert.equal(t.v.routine.counts[6],1);
  console.log("Keyboard · reach from centre, tap heights",reach,ranges);
});

test("studio arrivals and departures use the side of each chair, including old saves", () => {
  const seats = ["atelier1","atelier0"];
  const v = start();
  v.routine.mode = 2;
  // Preview 1 snapped the two standing positions to the grid behind the chairs.
  v.people.forEach((person,i) => {
    person.location = {x:i ? 20.8 : 23.2, z:-7.6,l:0,seat:seats[i],manual:true,credit:6};
  });
  const t = new Travel(v);
  assert.deepEqual(t.occupied,seats);
  assert(t.rhythm.credited);
  const people = [rig(0),rig(1)];
  const targets = t.walkers.map(w => w.active.target);
  const backFace = -6.84 + .14/2;
  let gap = Infinity, lowest = Infinity, transitions = 0;
  function sample(n) {
    for(const [i,w] of t.walkers.entries()) {
      if (!w.active || w.blend===1) continue;
      transitions++;
      const a = people[i], x = targets[i].x;
      poseResident(a,t,i,dt,n*dt);
      // The torso must stay in front of the backrest while within its width.
      if (Math.abs(a.p.position.x-x)<.45) gap = Math.min(gap, a.p.position.z-backFace);
      for(const side of ["L","R"]) {
        const sole = site(part(a,"Foot"+side),-.219);
        if (Math.abs(sole.x-x)<.455 && Math.abs(sole.z+6.48)<.405)
          lowest = Math.min(lowest,sole.y);
      }
    }
  }
  for (const i of [0,1]) t.stop(i);
  for (let n=0;n<65;n++) {t.tick(dt);sample(n);}
  assert(t.walkers.every(w => !w.active && t.plan.clear(w.pos)));
  assert(t.pair(seats));
  for (let n=0;n<120;n++) {t.tick(dt);sample(n);}
  assert.deepEqual(t.occupied,seats);
  assert(t.walkers.every(w=>w.blend===1));
  assert(transitions>120);
  console.log("Chair · torso centre clearance, lowest sole over cushion",gap,lowest);
  assert(Number.isFinite(gap) && gap>.32, "Torso clearance from chair back "+gap);
  assert(Number.isFinite(lowest) && lowest>.76, "Foot height over cushion "+lowest);
  t.snapshot();
  const restored = new Travel(structuredClone(v));
  assert.deepEqual(restored.occupied,seats);
  assert.deepEqual(restored.walkers.map(w=>w.pos),t.walkers.map(w=>w.pos));
});
