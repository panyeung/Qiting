import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { State } from "./life";
import {
  elevation,
  lake,
  shore,
  sea,
  smooth,
  stops,
  trail,
  length,
} from "./island-map";

export const designs = [
  "茶庵",
  "观景台",
  "木桥",
  "石径",
  "格栅墙",
  "月门",
  "花窗",
  "隆起",
  "下凿",
  "整平",
];
export type Part = {
  k: number;
  x: number;
  z: number;
  q: number;
  size: number;
  tone: number;
  level: number;
  born: number;
};
export type Village = { version: 1; parts: Part[] };
const { abs, hypot, min, max, round, PI } = Math;
const bounded = (n: number, lo: number, hi: number) =>
  Number.isFinite(n) && n >= lo && n <= hi;
const index = (n: number, hi: number) =>
  Number.isInteger(n) && bounded(n, 0, hi);
function shapeOf(v: any): v is Village {
  return (
    v?.version === 1 &&
    Array.isArray(v.parts) &&
    v.parts.length <= 128 &&
    v.parts.every(
      (b: any) =>
        b &&
        index(b.k, 9) &&
        index(b.q, 3) &&
        index(b.tone, 2) &&
        bounded(b.x, -490, 490) &&
        bounded(b.z, -490, 490) &&
        bounded(b.level, -8, 142) &&
        bounded(b.size, 0.75, 2) &&
        bounded(b.born, 0, 1e14) &&
        (abs(b.x) > 30 + extent(b) || abs(b.z) > 25 + extent(b)),
    ) &&
    v.parts.filter((b) => b.k >= 7).length <= 24
  );
}
const span = [5.6, 6.4, 8, 5, 2.55, 2.6, 2.55, 14, 14, 14];
function extent(b: Part) {
  return span[b.k] * b.size;
}
function local(b: Part, x: number, z: number) {
  const u = (x - b.x) / b.size,
    w = (z - b.z) / b.size;
  return b.q === 0
    ? [u, w]
    : b.q === 1
      ? [-w, u]
      : b.q === 2
        ? [-u, -w]
        : [w, -u];
}
function waterLevel(x: number, z: number) {
  return lake(x, z) < 1.14 ? 0 : sea;
}
function sculpt(parts: Part[], x: number, z: number, base: number) {
  let y = base;
  for (const b of parts) {
    const d = hypot(b.x - x, b.z - z),
      r = extent(b);
    if (d >= r) continue;
    const f = 1 - smooth(0.28, 1, d / r);
    if (b.k === 9) y += (b.level - y) * f;
    if (b.k === 7 || b.k === 8) y += f * (b.k === 7 ? 1.4 : -1.4) * b.size;
  }
  return min(140, max(-7.5, y));
}
function onDeck(b: Part, u: number, w: number) {
  switch (b.k) {
    case 0:
      return abs(u) < 4 && abs(w) < 3.4;
    case 1:
      return (
        (abs(u) < 2.95 && w >= -3 && w <= -1.6) ||
        (abs(u) < 1.15 && w >= -1.6 && w < 4.4)
      );
    case 2:
      return abs(u) < 1.5 && abs(w) < 8;
    case 3:
      return abs(u) < 1.7 && abs(w) < 5;
    default:
      return false;
  }
}
function deckY(b: Part, w: number) {
  const y = b.level,
    s = b.size;
  return (
    y +
    s *
      (b.k === 1
        ? 0.14 + 2.74 * min(1, max(0, (4.4 - w) / 6))
        : b.k === 2
          ? 0.14 + 0.84 * (1 - (w / 8) ** 2)
          : b.k === 3
            ? 0.07
            : 0.16)
  );
}
export function landModel(parts: Part[]) {
  const tools = parts.filter((b) => b.k >= 7);
  function surface(x: number, z: number) {
    return sculpt(tools, x, z, elevation(x, z));
  }
  function hit(x: number, z: number) {
    for (const b of parts) {
      if (b.k >= 4 || abs(b.x - x) > 9 * b.size || abs(b.z - z) > 9 * b.size)
        continue;
      const [u, w] = local(b, x, z);
      if (onDeck(b, u, w)) return b;
    }
  }
  function blocked(x: number, z: number) {
    for (const b of parts) {
      if (b.k >= 7 || abs(b.x - x) > 10 * b.size || abs(b.z - z) > 10 * b.size)
        continue;
      const [u, w] = local(b, x, z).map(abs),
        m = 0.4 / b.size;
      if (b.k === 0) {
        if (
          (abs(u - 3.72) < m + 0.1 && w < 3.2 + m) ||
          (abs(w - 3.1) < m + 0.1 && u < 3.82 + m && u > 1.35 - m)
        )
          return true;
      } else if (b.k === 1) {
        const z0 = local(b, x, z)[1];
        if (
          (z0 < -1.6 && z0 > -3.3 && u < 3.1 && abs(u - 2.83) < 0.2 + m) ||
          (z0 > -1.6 && z0 < 4.25 && abs(u - 1.2) < m + 0.07) ||
          (abs(z0 + 3) < m + 0.08 && u < 3)
        )
          return true;
      } else if (b.k === 2 && abs(u - 1.56) < m + 0.08 && w < 7.6) return true;
      else if (
        b.k >= 4 &&
        w < m + 0.1 &&
        u < 2.52 + m &&
        (b.k !== 5 || u > 1.32 - m)
      )
        return true;
    }
    return false;
  }
  return {
    surface,
    blocked,
    deck: (x: number, z: number) => !!hit(x, z),
    height: (x: number, z: number) => {
      const b = hit(x, z);
      return b ? deckY(b, local(b, x, z)[1]) : surface(x, z);
    },
  };
}
// Geometry is batched by construction phase. Local +Z is the front door.
function model(b: Part) {
  const group = new T.Group(),
    cube = new T.BoxGeometry().toNonIndexed();
  const boards: T.BufferGeometry[][] = [[], [], []];
  const wood = [0x9b5436, 0x563e35, 0xcb915c][b.tone],
    rail = 0x482c25,
    slate = [0x31424b, 0x284641, 0x833e36][b.tone],
    paper = 0xffedca;
  function beam(
    j: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    rz = 0,
    rx = 0,
  ) {
    const g = cube.clone();
    g.scale(w, h, d);
    g.rotateZ(rz);
    g.rotateX(rx);
    g.translate(x, y, z);
    const a = new Float32Array(108),
      c = new T.Color(tint);
    for (let i = 0; i < 36; i++) c.toArray(a, i * 3);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    boards[j].push(g);
  }
  const panel = (x: number, z: number, w: number, glass = false) => {
    beam(0, x, 1.51, z, w, 2.95, 0.11, glass ? 0xb9d9d7 : paper);
    for (let i = 0; i <= 6; i++)
      beam(1, x + (i / 6 - 0.5) * w, 1.51, z, 0.06, 2.95, 0.16, wood);
    for (const y of [0.22, 0.91, 2.06, 2.91])
      beam(1, x, y, z, w + 0.06, 0.071, 0.17, rail);
  };
  const plank = (x: number, y: number, z: number, w: number, d: number) =>
    beam(0, x, y - 0.074, z, w, 0.148, d, wood);
  if (b.k === 0) {
    for (let j = 0; j < 20; j++) plank(0, 0.16, (j - 9.5) * 0.34, 8, 0.332);
    for (const s of [-1, 1]) {
      beam(0, s * 3.72, 1.53, 0, 0.13, 2.9, 6.21, paper);
      for (let n = -3; n <= 3; n++)
        beam(1, s * 3.72, 1.59, n * 1.03, 0.21, 3.18, 0.13, wood);
      for (const a of [-1, 1]) panel(s * 2.55, a * 3.1, 2.4, true);
      beam(1, 0, 3.04, s * 3.12, 8.35, 0.37, 0.26, rail);
      beam(2, 0, 3.82, s * 2, 9.06, 0.25, 4.37, slate, 0, s * 0.34);
      for (let j = 0; j < 21; j++)
        beam(
          2,
          (j - 10) * 0.43,
          3.96,
          s * 2,
          0.075,
          0.078,
          4.36,
          slate,
          0,
          s * 0.34,
        );
      beam(2, 0, 3.04, s * 4.02, 9.1, 0.15, 0.12, rail);
      for (const j of [-1, 1])
        beam(0, 3.6 * s, -0.58, j * 3.02, 0.31, 1.3, 0.31, rail);
    }
    beam(2, 0, 4.63, 0, 9.31, 0.25, 0.28, rail);
    beam(2, 0, 2.78, 0, 0.45, 0.58, 0.45, 0xffbf61);
  } else if (b.k === 1) {
    for (let i = 0; i < 18; i++)
      plank(
        0,
        0.14 + (2.74 * (i + 0.5)) / 18,
        4.4 - (i + 0.5) / 3,
        2.38,
        0.335,
      );
    plank(0, 2.88, -2.3, 6, 1.4);
    for (const a of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const z = i - 1.6,
          y = deckY({ ...b, level: 0, size: 1 }, z);
        beam(1, 1.2 * a, (y + 0.57) / 2, z, 0.1, y + 1.19, 0.1, rail);
      }
      beam(1, a * 1.2, 2.36, 1.4, 0.12, 0.1, 6.72, wood, 0, 0.429);
      for (const z of [-2.94, -1.7])
        beam(0, 2.83 * a, 1.5, z, 0.21, 4.55, 0.21, rail);
      beam(1, 2.83 * a, 3.68, -2.32, 0.13, 0.12, 1.52, wood);
      beam(2, 2.83 * a, 4.92, -2.26, 0.17, 2.62, 0.17, rail);
    }
    beam(1, 0, 3.68, -2.92, 5.9, 0.13, 0.16, rail);
    beam(2, 0, 6.2, -2.31, 6.7, 0.23, 2.5, slate);
  } else if (b.k === 2 || b.k === 3) {
    const bridge = b.k === 2,
      d = bridge ? 16 : 10,
      n = bridge ? 42 : 15;
    for (let i = 0; i < n; i++) {
      const z = d * ((i + 0.5) / n - 0.5),
        y = deckY({ ...b, level: 0, size: 1 }, z);
      if (bridge) {
        plank(0, y, z, 3.13, d / n - 0.009);
        for (const s of [-1, 1]) {
          if (i % 5 === 1)
            beam(1, s * 1.56, y - 0.67, z, 0.14, 3.17, 0.14, rail);
          beam(
            2,
            s * 1.56,
            y + 0.91,
            z,
            0.13,
            0.13,
            d / n + 0.025,
            wood,
            0,
            0.02625 * z,
          );
        }
      } else
        for (const s of [-1, 1])
          beam(
            0,
            s * 0.85,
            0.005,
            z,
            1.68,
            0.13,
            d / n - 0.018,
            [0x997e67, 0x516060, 0xbba993][(i + (s > 0 ? 1 : 0) + b.tone) % 3],
          );
    }
  } else if (b.k === 5) {
    for (const s of [-1, 1]) {
      panel(s * 1.93, 0, 1.21);
      beam(1, s * 1.33, 1.6, 0, 0.22, 3.2, 0.23, rail);
    }
    beam(2, 0, 3.25, 0, 5.76, 0.23, 0.96, slate);
  } else if (b.k < 7) {
    panel(0, 0, 5, b.k === 6);
    beam(2, 0, 3, 0, 5.38, 0.24, 0.55, slate);
  }
  for (const [i, geos] of boards.entries()) {
    if (!geos.length) continue;
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }),
    );
    mesh.userData.phase = i;
    group.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  cube.dispose();
  group.position.set(b.x, b.level, b.z);
  group.rotation.y = (b.q * PI) / 2;
  group.scale.setScalar(b.size);
  return group;
}
const ribbon = Array.from({ length: Math.ceil(length / 2) }, (_, i) =>
  trail(2 * i),
);
function halfSize(b: Part) {
  const [u, w] = [
    [4, 3.4],
    [3, 4.4],
    [1.62, 8],
    [1.7, 5],
    [2.5, 0.13],
    [2.6, 0.2],
    [2.5, 0.13],
  ][b.k];
  return (b.q % 2 ? [w, u] : [u, w]).map((a) => a * b.size);
}
function hasFoundation(b: Part, p: Part) {
  return (
    b.k >= 7 && p.k < 7 && hypot(p.x - b.x, p.z - b.z) < extent(b) + extent(p)
  );
}
export function removePart(parts: Part[], px: number, pz: number) {
  const matches = parts
    .map((q, i) => ({
      d: hypot(q.x - px, q.z - pz),
      i,
      r: extent(q),
      terrain: +(q.k >= 7),
    }))
    .filter((a) => a.d < a.r + 0.5)
    .sort((a, b) => a.terrain - b.terrain || a.d - b.d || b.i - a.i);
  const choice = matches[0];
  if (!choice) return null;
  const q = parts[choice.i];
  if (parts.some((b) => hasFoundation(q, b))) return null;
  // Later terrain commands may depend on the height being removed.
  const result: Part[] = [];
  for (const [i, b] of parts.entries()) {
    if (i === choice.i) continue;
    result.push({ ...b, level: baseLevel(b, result) });
  }
  return result;
}
function baseLevel(b: Part, parts: Part[]) {
  const y = landModel(parts).surface(b.x, b.z);
  return b.k === 2 ? max(waterLevel(b.x, b.z) + 0.065, y) : y;
}
export function validVillage(data: unknown): data is Village {
  if (!shapeOf(data)) return false;
  const prior: Part[] = [];
  for (const b of data.parts) {
    if (
      b.born > Date.now() + 60000 ||
      abs(b.level - baseLevel(b, prior)) > 0.0001 ||
      canBuild(b, prior)
    )
      return false;
    prior.push(b);
  }
  return true;
}
export function canBuild(b: Part, parts: Part[]) {
  const r = extent(b),
    p = { x: b.x, z: b.z };
  if (!shapeOf({ version: 1, parts: [...parts, b] }))
    return "请避开原庄园和海岛边界，工程上限 128 件、地形 24 处";
  if (
    shore(b.x, b.z) < (b.k === 2 ? -8 : 4) ||
    (b.k !== 2 && b.level < waterLevel(b.x, b.z) + 0.09)
  )
    return "水面只能架桥，请选择陆地";
  if (
    stops.some((s) => hypot(s.x - p.x, s.z - p.z) < r + 5) ||
    ribbon.some((s) => hypot(s.x - p.x, s.z - p.z) < r + 1.9 && b.k !== 3)
  )
    return "请为景点和环岛小径保留通道";
  for (const q of parts) {
    const d = hypot(b.x - q.x, b.z - q.z);
    if (b.k >= 7 && q.k < 7 && d < extent(q) + r) return "请先移开地面上的建筑";
    if (q.k >= 7 || b.k >= 7) continue;
    if (d < 0.38) return "这里已有设施";
    const [x, z] = halfSize(b),
      [a, c] = halfSize(q);
    const paths = (q.k === 2 || q.k === 3) && (b.k === 2 || b.k === 3);
    if (
      abs(q.x - b.x) < x + a - 0.02 &&
      abs(q.z - b.z) < z + c - 0.02 &&
      !paths
    )
      return "建筑重叠，请另选落点";
  }
  return "";
}
const styles = `
#islandUI #townOpen{color:#254b43}
#islandUI #townPanel[hidden],#islandUI #townOpen[hidden]{display:none}
#townPanel{width:min(92vw,492px);pointer-events:auto;color:#23483f;box-sizing:border-box;border-radius:22px;padding:12px 16px;box-shadow:0 8px 30px #183b3330;background:#fffdf5f5;font:13px/1.6 system-ui}
#townPanel .trow{display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:space-between}
#townPanel select,#townPanel input{pointer-events:auto;background:#eee9db;border:0;border-radius:10px;padding:8px;color:#24473c;font:inherit;min-width:0}
#islandUI #townPanel button{padding:7px 9px;font-size:13px}
#islandUI #townPanel button:disabled{opacity:.36}
#islandUI #townPanel .strong{background:#8c3926;color:white}
#townPanel summary{cursor:pointer;font-size:12px;padding-top:4px}
#townMessage{padding:4px 0;color:#7c3d2c;min-height:1.5em}
#townPanel #townSize{padding:0;width:75px;accent-color:#30604e}
#islandUI.building #islandTools{padding:0}
@media(max-height:530px){#townPanel{max-height:42vh;overflow:auto;padding:5px 10px}#townPanel summary{padding:0}}
`;
export function settlement(
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  orbit: OrbitControls,
  canvas: HTMLCanvasElement,
  save: () => void,
  tools: HTMLElement,
) {
  const field = scene.getObjectByName(
    "EditableLand",
  ) as T.Mesh<T.BufferGeometry>;
  const pos = field.geometry.attributes.position,
    original = new Float32Array(pos.array as Float32Array);
  const root = new T.Group();
  scene.add(root);
  const marker = new T.Group();
  scene.add(marker);
  marker.visible = false;
  tools.insertAdjacentHTML(
    "beforeend",
    `<style>${styles}</style><button id="townOpen">岛上营造</button><div id="townPanel" hidden>
 <div class="trow"><b>岛上营造</b><small id="townXY"></small><button id="townWide">全岛</button><button id="townDone">完成 ×</button></div>
 <div class="trow"><select id="townType" aria-label="设施或地形">${designs.map((s, i) => '<option value="' + i + '">' + s + "</option>").join("")}<option value="10">移除</option></select>
 <select id="townTone" aria-label="木色"><option value="0">红松</option><option value="1">墨栗</option><option value="2">白桧</option></select>
 <input type="range" aria-label="尺寸" id="townSize" min=".75" max="2" value="1" step=".25"><button id="townTurn">旋转</button></div>
 <div role="status" id="townMessage">轻点地面选址，拖动平移，双指缩放</div>
 <div class="trow"><button id="townUndo">撤销</button><button id="townRedo">重做</button><button id="townGo">近看</button><button class="strong" id="townBuild">开始施工</button></div>
 <details><summary>蓝图与工期</summary><div class="trow"><button id="townExport">导出蓝图</button><button id="townImport">载入蓝图</button><input type="file" hidden id="townFile" accept=".json"><select aria-label="工期" id="townSpeed"><option value="1">模拟施工</option><option value="0">立即建成</option></select></div></details></div>`,
  );
  const $ = <E extends HTMLElement = HTMLElement>(id: string) =>
    tools.querySelector<E>("#town" + id)!;
  const val = (id: string) => Number($<HTMLInputElement>(id).value);
  const panel = $("Panel"),
    open = $("Open"),
    msg = $("Message");
  let v: State,
    parts: Part[] = [],
    land = landModel([]),
    past: Part[][] = [],
    future: Part[][] = [],
    rev = 0,
    wide = false,
    angle = 0,
    px = 42,
    pz = 3;
  const dispose = (g: T.Group) => {
    g.traverse((item: any) => {
      if (item.isMesh) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    g.clear();
  };
  function redraw() {
    dispose(root);
    land = landModel(parts);
    rev++;
    const brush = parts.filter((b) => b.k >= 7);
    for (let i = 0; i < pos.count; i++)
      pos.setY(
        i,
        sculpt(
          brush,
          original[i * 3],
          original[i * 3 + 2],
          original[i * 3 + 1],
        ),
      );
    pos.needsUpdate = true;
    field.geometry.computeVertexNormals();
    field.geometry.computeBoundingSphere();
    for (const b of parts)
      if (b.k < 7) {
        const g = model(b);
        g.userData.begin = b.born;
        root.add(g);
      }
    $<HTMLButtonElement>("Undo").disabled = !past.length;
    $<HTMLButtonElement>("Redo").disabled = !future.length;
  }
  function selected(): Part {
    const k = val("Type"),
      y = land.surface(px, pz);
    return {
      k,
      x: px,
      z: pz,
      q: angle,
      tone: val("Tone"),
      size: val("Size"),
      level: k === 2 ? max(waterLevel(px, pz) + 0.065, y) : y,
      born: val("Speed") ? Date.now() : 0,
    };
  }
  function preview() {
    const b = selected();
    dispose(marker);
    const remove = b.k === 10;
    const err = remove ? "" : canBuild(b, parts);
    if (!remove && b.k < 7) {
      const ghost = model(b);
      for (const m of ghost.children as T.Mesh<
        T.BufferGeometry,
        T.MeshBasicMaterial
      >[]) {
        m.material.transparent = true;
        m.material.opacity = 0.6;
        m.material.depthWrite = false;
        m.material.color.set(err ? 0xe94238 : 0x83fbd5);
      }
      marker.add(ghost);
    }
    const r = remove ? 3 : extent(b),
      ring = new T.Mesh(
        new T.RingGeometry(0.972 * r, r, 72),
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.92,
          color: err || remove ? 0xff7042 : 0xfdf0a5,
          depthTest: false,
        }),
      );
    ring.rotation.x = -PI / 2;
    ring.position.set(px, b.level + 0.25, pz);
    ring.renderOrder = 4;
    marker.add(ring);
    $("XY").textContent =
      px + " / " + pz + " m　" + 90 * angle + "°　" + b.size + "×";
    $("Build").textContent = remove
      ? "移除选中"
      : b.k >= 7
        ? "调整地形"
        : b.born
          ? "开始施工"
          : "放置";
    $<HTMLButtonElement>("Build").disabled = !!err;
    msg.textContent =
      err ||
      (remove
        ? "轻点选中附近的设施或地形"
        : "轻点地面选址，拖动平移，双指缩放");
  }
  function commit(next: Part[], remember = true) {
    if (remember) {
      past.push(parts);
      if (past.length > 32) past.shift();
      future = [];
    }
    parts = next;
    v.settlement = { version: 1, parts };
    redraw();
    save();
    preview();
  }
  function focus(map = false) {
    wide = map;
    orbit.enablePan = true;
    orbit.enableRotate = !wide;
    orbit.screenSpacePanning = false;
    orbit.zoomToCursor = false;
    orbit.mouseButtons.LEFT = T.MOUSE.PAN;
    orbit.mouseButtons.RIGHT = T.MOUSE.ROTATE;
    orbit.touches.ONE = T.TOUCH.PAN;
    orbit.touches.TWO = T.TOUCH.DOLLY_ROTATE;
    orbit.minDistance = map ? 120 : 9;
    orbit.maxDistance = map ? 5100 : 105;
    orbit.target.set(
      map ? 0 : px,
      map ? 0 : land.surface(px, pz),
      map ? 0 : pz,
    );
    cam.near = map ? 1 : 0.12;
    cam.updateProjectionMatrix();
    cam.position
      .copy(orbit.target)
      .add(
        map
          ? new T.Vector3(0, min(4600, max(1480, 1460 / cam.aspect)), 4)
          : new T.Vector3(0, 17, 18).multiplyScalar(max(1, 0.95 / cam.aspect)),
      );
    orbit.update();
  }
  function close() {
    panel.hidden = true;
    marker.visible = false;
    open.hidden = false;
    orbit.enableRotate = true;
  }
  open.onclick = (e) => {
    e.stopPropagation();
    panel.hidden = false;
    open.hidden = true;
    marker.visible = true;
    focus();
    preview();
  };
  $("Done").onclick = close;
  $("Go").onclick = () => focus();
  $("Wide").onclick = () => focus(true);
  $("Turn").onclick = () => {
    angle = (angle + 1) % 4;
    preview();
  };
  for (const id of ["Size", "Type", "Tone", "Speed"]) $(id).oninput = preview;
  panel.onclick = (e) => e.stopPropagation();
  $("Build").onclick = () => {
    const b = selected();
    if (b.k === 10) {
      const next = removePart(parts, px, pz);
      if (!next || !validVillage({ version: 1, parts: next })) {
        msg.textContent = "请选中设施，移除地形前先移开上方建筑";
        return;
      }
      commit(next);
      msg.textContent = "已移除，可撤销";
      return;
    }
    const err = canBuild(b, parts);
    if (err) {
      msg.textContent = err;
      return;
    }
    commit([...parts, b]);
    msg.textContent =
      designs[b.k] +
      (b.k < 7 && b.born ? " · 地基、构架与封顶约需 9 秒" : " · 已完成");
  };
  $("Undo").onclick = () => {
    if (past.length) {
      future.push(parts);
      commit(past.pop()!, false);
    }
  };
  $("Redo").onclick = () => {
    if (future.length) {
      past.push(parts);
      commit(future.pop()!, false);
    }
  };
  $("Export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, parts })], {
        type: "application/json",
      }),
    );
    a.download = "Qiting-Blueprint.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const file = $<HTMLInputElement>("File");
  $("Import").onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = "";
    if (!f) return;
    try {
      if (f.size > 100000) throw Error();
      const data = JSON.parse(await f.text());
      if (!validVillage(data)) throw Error();
      const copy: Part[] = [];
      for (const b of data.parts) {
        const p = { ...b, level: baseLevel(b, copy), born: 0 };
        if (canBuild(p, copy)) throw Error();
        copy.push(p);
      }
      if (
        panel.hidden ||
        !confirm("用 " + copy.length + " 件蓝图替换本岛营造？本次可以撤销。")
      )
        return;
      commit(copy);
      msg.textContent = "蓝图已载入";
    } catch {
      msg.textContent = "蓝图格式、位置或容量无效，未修改当前营造";
    }
  };
  let first: { x: number; z: number; id: number } | null = null;
  const ray = new T.Raycaster();
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      first =
        !panel.hidden && e.isPrimary
          ? { x: e.clientX, z: e.clientY, id: e.pointerId }
          : null;
    },
    true,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (
        panel.hidden ||
        !first ||
        first.id !== e.pointerId ||
        hypot(e.clientX - first.x, e.clientY - first.z) > 7
      )
        return;
      first = null;
      const r = canvas.getBoundingClientRect();
      cam.updateMatrixWorld();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        cam,
      );
      const p = ray.intersectObject(field, false)[0]?.point;
      if (!p) return;
      px = round(p.x * 2) / 2;
      pz = round(p.z * 2) / 2;
      preview();
      if (wide) focus(false);
    },
    true,
  );
  return {
    enter(s: State) {
      v = s;
      past = [];
      future = [];
      parts = v.settlement?.parts || [];
      redraw();
    },
    leave() {
      close();
      first = null;
    },
    active: () => !panel.hidden,
    revision: () => rev,
    height: (x: number, z: number) => land.height(x, z),
    blocked: (x: number, z: number) => land.blocked(x, z),
    deck: (x: number, z: number) => land.deck(x, z),
    read: () => ({
      editing: !panel.hidden,
      wide,
      items: parts.length,
      revision: rev,
      selected: [px, pz],
      construction: parts.filter((b) => b.k < 7 && Date.now() - b.born < 9000)
        .length,
    }),
    frame(dt: number) {
      if (!panel.hidden) {
        orbit.update();
        if (!wide)
          cam.position.y = max(
            cam.position.y,
            land.surface(cam.position.x, cam.position.z) + 1,
          );
      }
      for (const g of root.children) {
        const age = (Date.now() - g.userData.begin) / 3000;
        for (const m of g.children) {
          const f = smooth(0, 1, age - m.userData.phase);
          m.visible = f > 0.001;
          m.scale.y = max(0.001, f);
        }
      }
    },
  };
}
