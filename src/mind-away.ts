import { rate, type State } from "./life";
import { Travel } from "./travel";
import type { Spot } from "./nav";
import { mind } from "./mind";

// At home a full evening may fit into minutes. During absences, stretch
// each routine second across 24 simulated seconds: roughly one date per
// half hour. The garden, room traces and diary keep actual simulated time.
const PACE = 24;

// The layout stays fixed until control returns to the player. Cache routes
// only for this run. A locked door can make an A* miss very expensive; after
// a miss, label the reachable zone once and skip inaccessible requests.
function cacheRoutes(travel: Travel) {
  const plan = travel.plan;
  const route = plan.path.bind(plan);
  const cache = new Map<string, Spot[] | null>();
  const zones: Set<number>[] = [];
  const id = (p: Spot) => Math.round(p.x * 5) + 512 * (Math.round(p.z * 5) + 256 * p.l);
  function labelZone(start: Spot) {
    const root = plan.closest(start, 0.34);
    if (!root) return;
    const seen = new Set([id(root)]), todo: Spot[] = [root];
    const steps = [[0.2,0],[-0.2,0],[0,0.2],[0,-0.2]];
    while (todo.length) {
      const p = todo.pop();
      for (const [dx, dz] of steps) {
        const q = plan.step(p, Math.round((p.x + dx)*5)/5, Math.round((p.z + dz)*5)/5);
        if (q && !seen.has(id(q))) {
          seen.add(id(q));
          todo.push(q);
        }
      }
    }
    zones.push(seen);
  }
  plan.path = (start, end, avoid) => {
    const zone = zones.find(z => z.has(id(start)));
    if (zone && !zone.has(id(end))) return null;
    const key = id(start) + "/" + id(end) + "/" + (avoid ? id(avoid) : "");
    if (cache.has(key)) return cache.get(key)?.slice() ?? null;
    const result = route(start, end, avoid);
    if (!result && !avoid && !zone) labelZone(start);
    if (cache.size < 512) cache.set(key, result?.slice() ?? null);
    return result;
  };
}

export function advanceAway(v: State, seconds: number) {
  const m = mind(v);
  m.lastAway = { seconds, events: 0, blooms: 0 };
  // Use the normal seat/route/door rules and restore saved credit before
  // simulating. Do not alter the user's selected time scale in their save.
  const virtual = { ...v, speed: 1, fastRate: undefined };
  const travel = new Travel(virtual);
  cacheRoutes(travel);
  travel.rhythm.awayScale = PACE;
  const now = Date.now();
  for (let left = seconds; left > 0;) {
    const step = Math.min(left, PACE * 0.5);
    travel.rhythm.awayHour = v.hour >= 0 ? v.hour :
      new Date(now - left * 1000 / rate(v)).getHours();
    travel.tick(step / PACE);
    left -= step;
  }
  travel.snapshot();
  v.islandGarden = virtual.islandGarden;
  if (virtual.companion) v.companion = virtual.companion;
  if (virtual.household) v.household = virtual.household;
}
