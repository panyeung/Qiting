import { point, Plan, Spot, height } from "./nav";
import { sites, kinds } from "./life";
export type Activity = {
  key: string;
  label: string;
  mode: string;
  place: number;
  dock: Spot;
  target: Spot;
  yaw: number;
  y: number;
};
export function activities(items: any[]) {
  let list: Activity[] = [];
  function put(key, label, mode, place, x, z, y, yaw, dx, dz, l) {
    list.push({
      key,
      label,
      mode,
      place,
      target: point(x, z, l),
      dock: point(dx, dz, l),
      yaw,
      y,
    });
  }
  for (let i = 0; i < 2; i++) {
    let sign = i * 2 - 1,
      x = -0.29 + sign * 0.84;
    put(
      "sofa" + i,
      "沙发 · " + (i ? "右座" : "左座"),
      "sit",
      1,
      x,
      -10.41,
      1.42,
      0,
      x,
      -9.4,
      0,
    );
    x = i ? 12.18 : -0.72;
    put(
      "bed" + i,
      (i ? "Pochi" : "Mochi") + " 的床",
      "lie",
      i ? 8 : 6,
      x,
      -10.72,
      5.97,
      0,
      x,
      -9.4,
      1,
    );
    x = i ? 10.98 : 9.28;
    put(
      "pc" + i,
      "电脑 · " + (i ? "右座" : "左座"),
      "type",
      7,
      x,
      -6.04,
      4.91,
      Math.PI,
      x,
      -4.8,
      1,
    );
    x = i ? 13 : 10.64;
    put(
      "meal" + i,
      "餐桌 · " + (i ? "右座" : "左座"),
      "eat",
      9,
      x,
      -5.42,
      1.31,
      Math.PI,
      x,
      -4.4,
      0,
    );
    put(
      "film" + i,
      "影院 · " + (i ? "右座" : "左座"),
      "sit",
      12,
      -6.7 + sign * 0.88,
      -9.64,
      1.48,
      Math.PI,
      -6.7 + sign * 0.88,
      -10.98,
      0,
    );
    put(
      "atelier" + i,
      "工作室 · " + (i ? "右桌" : "左桌"),
      "type",
      16,
      22 + sign * 1.13,
      -6.4,
      0.72,
      0,
      // Approach from the open side, not through the solid backrest.
      22 + sign * 2.2,
      -6.4,
      0,
    );
    put(
      "matcha" + i,
      "茶室 · " + (i ? "右席" : "左席"),
      "tea",
      17,
      12 + sign * 0.97,
      9.14,
      0.322,
      0,
      12 + sign * 0.97,
      7.91,
      0,
    );
    put(
      "hinoki" + i,
      "内汤 · " + (i ? "右池位" : "左池位"),
      "soak",
      18,
      -20 + sign * 0.94,
      6.45,
      0.375,
      0,
      -20 + sign * 0.94,
      4.2,
      0,
    );
    put(
      "spa" + i,
      "温泉 · " + (i ? "右侧" : "左侧"),
      "soak",
      4,
      -16 + sign * 0.78,
      -6.56,
      0.045,
      0,
      -16 + sign * 0.76,
      -4.4,
      0,
    );
  }
  put("tea", "和室 · 茶席", "tea", 0, 10, -3.4, 1.08, 0, 10, -4, 0);
  items.forEach((t, i) => {
    if (![1, 2, 3].includes(t.k)) return;
    let y = height(point(t.x, t.z, t.l));
    let s = Math.sin(t.a),
      c = Math.cos(t.a),
      d = t.k === 2 ? 1.94 : 1.46,
      offset = t.k === 3 ? 1.04 : t.k === 2 ? 0.82 : 0.17;
    put(
      "user" + i,
      kinds[t.k] + " · " + (i + 1),
      t.k === 1 ? "sit" : t.k === 2 ? "lie" : "work",
      -1,
      t.x + s * offset * t.size,
      t.z + c * offset * t.size,
      y +
        (t.k === 1 ? 0.66 : t.k === 2 ? 1.09 : 0) * t.size -
        (t.k === 1 ? 0.18 : 0),
      t.a + (t.k === 3 ? Math.PI : 0),
      t.x + s * d * t.size,
      t.z + c * d * t.size,
      t.l,
    );
  });
  return list;
}
export function spotFor(
  plan: Plan,
  place: number,
  index: number,
  avoid?: Spot,
) {
  const q = sites[place],
    l = +(q.y > 3);
  const center = point(q.x, q.z, l);
  return (
    plan.closest(
      point(q.x + (index ? 1 : -1) * (place === 3 ? 0.6 : 0.68), q.z, l),
      1.55,
      avoid,
    ) || plan.closest(center, 2, avoid)
  );
}
