import { chooseCompany, inviteFromLetter, letterMarkup, markRead, unread } from "./garden-letter";
import { dayPlanPanel, setDayPlan } from "./day-plan";
import { version as release } from "../package.json";
import { precipitation } from "./weather";
import {
  advanceSeasonCycle,
  currentSeason,
  cycleNote,
  setFixedWeather,
  setSeasonCycle,
  syncSeason,
} from "./season-cycle";
import { pondLanterns } from "./pond-lanterns";
import { lakeMirror } from "./pond-mirror";
import { filmDialog } from "./film-dialog";
import { storyboard } from "./storyboard";
import { veranda } from "./veranda";
import { recorder } from "./recording";
import { boot, budget, displayController } from "./viewport";
import { koi, steam } from "./craft";
import { tableau, cuts, shotNames } from "./film";
import { atmosphere } from "./seasons";
import { commitReplacement, mountSync, writeWorld } from "./sync";
import { mountCheckpoint } from "./checkpoint";
import { probe } from "./radiance";
import { languages, local, type Language } from "./language";
import { mountChronicle } from "./chronicle-panel";
import { mountHousehold } from "./household-panel";
import { savePhoto } from "./photo-album";
import { mindPanel } from "./mind-panel";
import { createKeepsakes } from "./keepsakes";
import { deskSketch } from "./studio-prints";
import { poseResident } from "./garden-motion";
import { Homecoming } from "./homecoming";
import { tidyHousehold, setHouseholdFilming } from "./household";
import { openCalendar, hasPrivateDates, withoutPrivateDates } from "./chronicle";
import { exportGarden } from "./garden-export";
import { Director, styles, delays } from "./camera/director";
import { Lens } from "./camera/lens";
import { Transition, Occlusion, type CameraSubject } from "./camera/spatial";
import { Rig, save, read, clamp } from "./camera/rig";
import { input } from "./camera/input";
import { covered, wingAt } from "./layout";
import { pavilionFront, galleryHigh, lawnObstacles } from "./estate";
import { orders } from "./pet-life";
import { createGardenPets } from "./garden-pets";
import { defaultPets } from "./pet-data";
import { Soundscape } from "./ambience";
import { homeDetails } from "./home";
import {
  modes,
  scenes,
  zones,
  roomPoints,
  room,
  lightingPlan,
  hourOf,
  titles,
  nextPair,
} from "./routine";
import { projection } from "./cinema";
import { Travel } from "./travel";
import {
  point,
  height,
  inside,
  stairs,
  furnitureBoxes as movables,
} from "./nav";
import { playground, Playground } from "./physics";
import {
  pond,
  animateEstate,
  lighting,
  ready,
  openness,
  pendants,
  laundry,
} from "./estate";
import { actor, moves } from "./plush";
import { studio } from "./stage";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import {
  world,
  base,
  roof,
  screen,
  walls,
  eaves,
  upper,
  garden,
  furniture,
  group,
  s,
  r,
  rand,
} from "./art";
import {
  names,
  sites,
  kinds,
  jobs,
  start,
  migrate,
  valid,
  simulate,
  setRate, rate, rates,
  log,
} from "./life";
import { createIsland } from "./island";
import { connect } from "../muse-bridge";
const $ = (q: string) => document.querySelector<HTMLElement>(q)!,
  info = $("#info"),
  msg = $("#msg"),
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let timer,
  db: IDBDatabase,
  slot = 1,
  v = start(),
  panel = -1,
  who = 0,
  mode = 0,
  view = 0,
  floor = 0,
  chosen = -1,
  kind = 4,
  placing = false,
  editing = false,
  history = [],
  future = [];
function toast(t) {
  msg.textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => (msg.textContent = ""), 3400);
}
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(25, 1, 0.08, 420),
  renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: !boot.mobile && !boot.safe,
    powerPreference: boot.safe ? "low-power" : "default",
    preserveDrawingBuffer: true,
  });
const canvas = renderer.domElement;
const clip = recorder(
  canvas,
  download,
  (s) => {
    if (board.active()) board.notify(s);
    else toast(s);
  },
  () => board.active(),
);
$("main").append(canvas);
scene.add(world);
const keepsakes = createKeepsakes();
const sketches = [deskSketch(0), deskSketch(1)];
const yard = createGardenPets(lawnObstacles);
world.add(keepsakes.root, yard.group);
scene.environment = probe();
const autoSubjects: CameraSubject[] = [];
const residentSubjects = Array.from({ length: 2 }, () => ({
  position: new T.Vector3(), clearance: 0.48,
}));
const outdoorLight = atmosphere(
  scene, garden, roof, cam, innerWidth < 680, autoSubjects,
);
scene.environmentIntensity = 0.23;
const projectFilm = projection(base);
const control = new OrbitControls(cam, canvas);
control.disconnect();
const rig = new Rig(cam, control.target);

control.maxPolarAngle = 1.52;
control.minDistance = 3;
control.maxDistance = 430;
const shade = new T.Mesh(
  new T.PlaneGeometry(85, 85),
  new T.ShadowMaterial({ opacity: 0.15 }),
);
shade.rotation.x = -Math.PI / 2;
shade.position.y = -1.35;
shade.receiveShadow = true;
scene.add(shade);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const sky = new T.HemisphereLight(0xfff6e6, 0xe4d8ce, 1.73),
  sun = new T.DirectionalLight(0xffe7bf, 2.25);
scene.add(sun, sky);
sun.position.set(-19, 39, 18);
sun.castShadow = true;
const shadowSize = innerWidth < 680 ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize, shadowSize);
Object.assign(sun.shadow.camera, {
  left: -39,
  right: 39,
  top: 39,
  bottom: -39,
  near: 0.1,
  far: 112,
});
sun.shadow.normalBias = 0.024;
sun.shadow.bias = -0.00015;
const shadow = () => (renderer.shadowMap.needsUpdate = true);
const lens = new Lens();
const mirror = lakeMirror(renderer, scene, pond);
const display = displayController(renderer, lens, sun);
canvas.addEventListener("webglcontextrestored", () => {
  mirror.release();
  stillStamp = "";
  shadow();
  last = performance.now();
});
let pool = group(world),
  furn = group(world),
  folk = [],
  items = [],
  fish = [],
  mist = [],
  lights = [];
const vapor = steam();
for (let i = 0; i < 8; i++) {
  const p = koi(i),
    puff = new T.Sprite(vapor.clone());
  pool.add(p, puff);
  fish.push(p);
  mist.push(puff);
}
const lampColor = [
  0xffc88b, 0xffdbad, 0xffb06a, 0xffc285, 0xffce91, 0xffcc91, 0xffca9c,
  0xffbe83, 0xffac6c, 0xffb575, 0xffdfb3, 0xffac5c, 0xffbc81, 0xffb864,
];
for (let [x, z, y] of roomPoints) {
  const l = new T.PointLight(lampColor[lights.length], 0, 7.4);
  l.position.set(x, y, z);
  lights.push(l);
}
const westLight = new T.PointLight(0xffb574, 0, 10);
westLight.position.set(-12, 2.8, -1.27);
// 14 switchable zones, with a bounded set of physical light sources around the subject.
const illumination = [...lights, westLight];
const localLights = Array.from({ length: innerWidth < 680 ? 3 : 5 }, () => {
  const light = new T.PointLight(0xffb574, 0, 7.4);
  scene.add(light);
  return light;
});
function updateLights(at: { x: number; y: number; z: number }) {
  const d = (l: T.PointLight) =>
    l.intensity / (1 + l.position.distanceToSquared(at as T.Vector3));
  illumination.sort((a, b) => d(b) - d(a));
  localLights.forEach((p, i) => {
    const source = illumination[i];
    p.position.copy(source.position);
    p.color.copy(source.color);
    p.distance = source.distance;
    p.intensity = source.intensity;
  });
}
const details = homeDetails(lights),
  sound = new Soundscape();
const weatherField = precipitation(scene, rand);
const lanterns = pondLanterns(scene);
const lakeShots = [
  { title: "池畔夕照", season: 1, weather: 0, hour: 17, shot: 16 },
  { title: "听雨望桥", season: 2, weather: 1, hour: 13, shot: 17 },
  { title: "雪夜茶灯", season: 4, weather: 2, hour: 21, shot: 18 },
  { title: "秋晨暖窗", season: 3, weather: 0, hour: 7, shot: 19 },
];

let yaw = 0,
  eye = V(2, 1.65, 6),
  pitch = 0,
  keys = new Set<string>();
let travel: Travel,
  physics: Playground,
  eyeLevel = 0;
function home() {
  if (travel) {
    locked = pinned = false;
    path = [];
    resetPad();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  rig.mode = 0;
  cam.fov = 25;
  cam.updateProjectionMatrix();
  view = 0;
  paired = false;
  keepFocus = false;
  control.enabled = true;
  control.target.set(2, 2.7, -4);
  cam.position
    .copy(
      V(-14, 16, 36)
        .normalize()
        .multiplyScalar(Math.max(67, 74 / cam.aspect)),
    )
    .add(control.target);
  control.update();
  rig.sync();
  $("#move").innerHTML = "";
}
let island: ReturnType<typeof createIsland>,
  outdoors = false;
let film: ReturnType<typeof filmDialog>;
function resize() {
  if (film?.busy()) return;
  display.resize();
  if (!boot.hasViewport()) return;
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  display.suspend();
  if (outdoors) island.resize();
  else if (!view && !travel) home();
}
onresize = resize;
resize();
function levels(n) {
  floor = n;
  roof.visible = n === 0;
  eaves.visible = n === 0;
  upper.visible = n !== 1;
  screen.visible = n === 0;
  walls.visible = n !== 1;
  items.forEach((m, i) => (m.visible = n !== 1 || !v.items[i].l));
  $("aside").innerHTML = ["全景", "一层", "二层", "复位"]
    .map((x, i) => btn(x, "floor", i, n === i))
    .join("");
  shadow();
}
function upstairs(x, z) {
  return (
    (x >= -9.4 && x <= 16 && z >= -14 && (z <= -8 || (x >= 8 && z <= -1))) ||
    travel?.plan.onDeck(x, z)
  );
}

let lines = [],
  guides = true,
  paired = false,
  keepFocus = false;
function ground(x, z, l) {
  return height(point(x, z, +!!l));
}
function changed() {
  travel.replan();
  yard.recheck(travel.plan, v.items, travel.walkers.map(w => w.actual));
  physics?.rebuild(travel.plan, v.items);
  if (travel.notice) {
    toast(travel.notice);
    travel.notice = "";
  }
}
function rebuild() {
  for (let m of items)
    m.traverse((o: any) => {
      if (o.isMesh) o.geometry.dispose();
    });
  furn.clear();
  if (travel) changed();
  items = v.items.map((t, i) => {
    let m = furniture(kinds[t.k], t.col, travel?.plan.stair(t), t);
    m.position.set(
      t.x,
      ground(t.x, t.z, t.l) - (t.k === 6 ? 0.1 * t.size : 0),
      t.z,
    );
    m.rotation.y = t.a;
    m.scale.setScalar(t.size);
    furn.add(m);
    return m;
  });
  levels(floor);
}
function actors() {
  travel = new Travel(v);
  physics?.clear();
  let old = folk;
  folk = v.people.map((p, i) => {
    const a = old[i] || actor(i, boot.safe ? 0.38 : boot.mobile ? 0.5 : 0.94),
      q = travel.walkers[i].actual;
    world.add(a.p);
    a.p.rotation.y = 0;
    a.p.position.set(q.x, q.y, q.z);
    if (!lines[i]) {
      let line = new T.Line(
        new T.BufferGeometry(),
        new T.LineDashedMaterial({
          color: i ? 0xe75177 : 0xffb727,
          dashSize: 0.21,
          gapSize: 0.13,
          transparent: true,
          opacity: 0.95,
          depthTest: false,
        }),
      );
      line.frustumCulled = false;
      line.renderOrder = 500;
      scene.add(line);
      lines.push(line);
    }
    return { ...a, clock: 0, cycle: 0, gesture: -1, turn: 0, turnTime: 0 };
  });
  shadow();
}
function message(ok) {
  if (!ok) {
    toast(travel.notice || "暂时无法前往");
    travel.notice = "";
  }
  return ok;
}
function send(name, place) {
  let i = names.indexOf(name),
    d = sites.findIndex((q) => q.name === place);
  if (i < 0 || d < 0 || !message(travel.request(i, d))) return false;
  toast(name + " → " + place);
  return true;
}
const shared = [
  ["沙发小坐", "sofa"],
  ["共进晚餐", "meal"],
  ["一起观影", "film"],
  ["双人游戏", "pc"],
  ["一起泡汤", "spa"],
  ["各自就寝", "bed"],
  ["协同创作", "atelier"],
  ["茶室品茗", "matcha"],
  ["桧木内汤", "hinoki"],
];
function follow(i, both = false) {
  enter(1, i, both);
}
function useItem(name, key) {
  let i = names.indexOf(name);
  if (i < 0 || !message(travel.use(i, key))) return false;
  if (!onStage) follow(i);
  return true;
}
function together(key) {
  if (
    !shared.some((a) => a[1] === key) ||
    !message(travel.pair([key + "0", key + "1"]))
  )
    return false;
  if (!onStage) follow(0, true);
  return true;
}
function setMode(i: number) {
  if (!Number.isInteger(i) || !modes[i]) return false;
  v.routine.mode = i;
  if (i !== 2) v.routine.soon = 3;
  store();
  return true;
}
function setScene(i: number) {
  if (!Number.isInteger(i) || !scenes[i]) return false;
  v.routine.scene = i;
  store();
  climate();
  return true;
}
const settings = read("conversation", {});
let language: Language = languages.includes(settings.lang) ? settings.lang : "zh";
let quiet = settings.quiet === true, section = 0;
function dashboard() {
  const say = local(language);
  const labels = [
    say("活动","Play","活動"), say("日常","Daily","日常"), say("声音","Audio","音"),
    say("心声","Thoughts","心の声"), say("回忆","Memories","思い出"), say("家园","Home","暮らし"),
  ];
  const toggles = section < 3 ? "" :
    '<div class="conversation">' +
    choices(["中文","EN","日本語"], "lifeLanguage", languages.indexOf(language)) +
    btn(quiet ? say("开启问候","Greet me","挨拶オン") : say("安静模式","Quiet","静かに"), "quiet", 0, quiet) +
    "</div>";
  if (section === 6) return toggles;
  return '<div class="subnav living-tabs">' + choices(labels,"dailyTab",section) + "</div>" + toggles;
}
function persistLiving() {
  if (!writable || readingSlot || replacing) {
    toast("当前庭院未能保存，请先导出或重新读取");
    return;
  }
  void store();
}
function dailySettings() {
  const r = v.routine;
  return (
    "<h3>生活节奏</h3>" +
    choices(modes, "rhythm", r.mode) +
    "<p>" +
    [
      "会各自活动，也会主动邀请对方。",
      "会更常相约，优先考虑吃饭和休息。",
      "保留当前安排，直到你下达新指令。",
    ][r.mode] +
    '</p><div id="dayPlan" class="gardenBook"></div><div id="wellbeing"></div><h3>全屋灯光</h3>' +
    choices(scenes, "scene", r.scene) +
    "<p>手动开关优先。到「时光」可以逐区调整。</p>" +
    btn("全部恢复感应", "resetLights") +
    '<h3>共同回忆</h3><div id="memories"></div>' +
    btn("收拾房间", "tidy")
  );
}
function audioSettings() {
  return (
    '<div class="audioCard"><span>栖庭原声　 /　01</span><h2>湖畔暮色</h2><div>钢琴小品　 ·　 0:48</div>' +
    btn(sound.music ? "关闭音乐" : "播放音乐", "music", 0, sound.music) +
    "</div><h3>环境声</h3>" +
    btn(
      sound.ambient ? "关闭环境声" : "开启环境声",
      "ambient",
      0,
      sound.ambient,
    ) +
    '<span id="ear"></span><p>跟随镜头听泉水、风雨和脚步。两只在游戏室打字时，靠近能听见键盘声。</p><label for="volume">总音量　<output id="level">' +
    v.routine.volume +
    '%</output></label><input id="volume" type="range" min="0" max="100" value="' +
    v.routine.volume +
    '">'
  );
}
function lifePanel() {
  return (
    '<button id="openLetter" data-a="openLetter"><span>' +
    local(language)("庭院来信","Garden letter","庭だより") +
    '</span><span id="letterCount"></span> ↗</button>' +
    '<div class="join">' +
    choices(
      shared.map((a) => a[0]),
      "both",
    ) +
    "</div><hr>" +
    choices(names, "choose", who) +
    '<div id="walkstatus"></div><hr>' +
    btn("起身 / 停下", "stand") +
    btn("跟随", "watch") +
    btn("抛球", "ball") +
    btn("清理球", "clearballs") +
    btn(guides ? "隐藏路线" : "显示路线", "lines") +
    "<hr>选择位置<br>" +
    travel.options
      .map((a, n) =>
        btn(
          a.label + (travel.occupied.includes(a.key) ? " · 已占" : ""),
          "use",
          n,
        ),
      )
      .join("")
  );
}
function life() {
  show(-1);
  panel = 7;
  info.scrollTop = 0;
  info.innerHTML =
    '<button id="close" aria-label="关闭">×</button><h2>' +
    (section === 6 ? '<button id="letterBack" data-a="dailyTab" data-i="0">← '+
      local(language)("一起生活","Life together","ふたりの暮らし")+'</button>' :
      local(language)("一起生活", "Life together", "ふたりの暮らし")) + '</h2>' +
    dashboard() +
    [
      lifePanel,
      dailySettings,
      audioSettings,
      () => '<div id="mindPanel"></div>',
      () => '<div id="chroniclePanel" class="gardenBook"></div>',
      () => '<div id="householdPanel" class="gardenBook"></div>',
      () => '<div id="gardenLetter" class="gardenBook"></div>',
    ][section]();
  if (section === 4) mountChronicle($("#chroniclePanel"), v, language, persistLiving, writable ? slot : null);
  if ($("#volume"))
    $("#volume").oninput = (e) => {
      v.routine.volume = +(e.target as HTMLInputElement).value;
      $("#level").textContent = v.routine.volume + "%";
    };
  $("#close").onclick = () => show(-1);
  refreshHud();
}
function letterHeld() {
  return readingSlot || replacing || takingPicture() || editing || placing || outdoors;
}
let lastLetter = "";
function refreshHud() {
  const count = $("#letterCount");
  if (count) {
    const n = unread(v).length;
    const label = n ? String(n) : "";
    if (count.textContent !== label) count.textContent = label;
  }
  const letter = $("#gardenLetter");
  if (letter && panel === 7) {
    const html = letterMarkup(travel, language, letterHeld());
    if (lastLetter !== html || !letter.firstChild) {
      const active = document.activeElement as HTMLElement;
      const action = letter.contains(active) && active.dataset.a;
      letter.innerHTML = lastLetter = html;
      if (action) {
        const match = Array.from(letter.querySelectorAll("button")).find(b =>
          b.dataset.a === action && b.dataset.i === active.dataset.i);
        match?.focus({ preventScroll: true });
      }
    }
  }
  const plan = $("#dayPlan");
  if (plan && panel === 7) {
    const html = dayPlanPanel(v, language, hourOf(v));
    if (lastPlan !== html || !plan.firstChild) {
      plan.innerHTML = html;
      lastPlan = html;
    }
  }
  if (panel === 4 && v.weatherClock !== undefined) {
    const note = $("#seasonOutlook");
    const text = cycleNote(v, language, takingPicture());
    if (note && note.textContent !== text) note.textContent = text;
  }
  const homePanel = $("#householdPanel");
  if (homePanel && panel === 7) mountHousehold(homePanel, v, language, persistLiving, travel);
  if ($("#mindPanel")) {
    const html = mindPanel(v, travel, language);
    if (html !== lastThought || !$("#mindPanel").firstChild)
      $("#mindPanel").innerHTML = lastThought = html;
  }
  let text = travel.walkers
    .map((w, i) => "<span><b>" + names[i] + "</b>　" + esc(w.phase) + "</span>")
    .join("");
  if ($("#walkstatus")) $("#walkstatus").innerHTML = text;
  if ($("#wellbeing")) {
    const r = v.routine;
    $("#wellbeing").innerHTML = travel.walkers
      .map((w, i) => {
        const p = v.people[i];
        return (
          '<div class="resident"><b>' +
          names[i] +
          "</b>　" +
          esc(w.phase) +
          "<div>" +
          esc(p.reason) +
          "</div>" +
          ["精力", "快乐", "饱腹"]
            .map((s, j) => {
              const n = Math.round([p.energy, p.fun, 100 - r.hunger[i]][j]);
              return (
                '<div class="need">' +
                s +
                '<meter min="0" max="100" value="' +
                n +
                '"></meter>' +
                n +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("");
    $("#memories").innerHTML =
      "<p>相伴 " +
      Math.floor(r.together / 60) +
      " 分 " +
      Math.floor(r.together % 60) +
      ' 秒</p><div class="counts">' +
      titles
        .map((s, i) => "<div>" + s + "　" + r.counts[i] + "</div>")
        .join("") +
      "</div>";
  }
  if ($("#ear")) $("#ear").textContent = "　" + sound.state().zone;
  let hud = $("#journey");
  hud.hidden = panel !== -1 || view !== 1;
  if (!hud.hidden && hud.innerHTML !== text) hud.innerHTML = text;
}
async function toss(i) {
  try {
    if (!physics) {
      physics = await playground();
      world.add(physics.root);
      physics.rebuild(travel.plan, v.items);
    }
    let a = folk[i];
    physics.toss(a.p.position, a.p.rotation.y, i);
    if (!onStage) {
      follow(i);
      toast("点击「一起生活」可以清理彩球");
    }
  } catch {
    toast("当前环境无法加载物理模块");
  }
}
const STORAGE_TIMEOUT = 2000;
// A loaded scene can spend several seconds compiling shaders. The deadline
// for a read-write transaction is separate from the empty-store fallback.
const WRITE_TIMEOUT = 8000;
function withTimeout<T>(task: Promise<T>, ms = STORAGE_TIMEOUT): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("storage timeout")), ms);
    task.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
// A failed read is not an empty slot. Keep temporary worlds exportable,
// but never write them over a save or its backup, including on pagehide.
let writable = false,
  replacing = false,
  readingSlot = false;
async function store(backupItems?: typeof v.items) {
  // A queued autosave of the old world must not undo a committed replacement.
  if (replacing) return false;
  try {
    if (travel && v === travel.v) travel.snapshot();
    v.stamp = Date.now();
    if (!writable) return false;
    const key = 400 + slot + (backupItems ? 10 : 0);
    const data = backupItems ? { ...v, items: backupItems } : v;
    if (db) {
      await writeWorld(db, WRITE_TIMEOUT, (worlds) => worlds.put(data, key));
    } else {
      localStorage.setItem("qitingEstate3" + key, JSON.stringify(data));
    }
    return true;
  } catch {
    toast("保存失败，请导出存档");
    return false;
  }
}
async function replaceWorld(data: ReturnType<typeof start>) {
  if (replacing || readingSlot || outdoors || !writable)
    throw Error("请先重新读取当前庭院，再尝试替换。");
  const wasInert = document.body.inert;
  replacing = true;
  document.body.inert = true;
  try {
    const next = { ...data, pets: data.pets === undefined ? defaultPets() : data.pets, stamp: Date.now() };
    try {
      travel.snapshot();
      const before = { ...v, stamp: next.stamp };
      await commitReplacement(db, slot, before, next, WRITE_TIMEOUT);
    } catch {
      throw Error("本机存档写入失败，未替换庭院。请先导出 JSON。");
    }
    v = next;
    openCalendar(v, new Date(), false);
    refresh();
  } finally {
    replacing = false;
    document.body.inert = wasInert;
  }
}
async function readSlot(n: number): Promise<any> {
  if (!db) {
    const row = localStorage.getItem("qitingEstate3" + n);
    return row === null ? undefined : JSON.parse(row);
  }
  return withTimeout(
    new Promise((res, rej) => {
      const req = db.transaction("world").objectStore("world").get(n);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }),
  );
}
// Keep the pre-pet snapshot separate from edit undo (41x) and manual
// checkpoints (42x). If storage refuses it, do not enable autosave.
async function keepOriginal(id: number, data: unknown) {
  const key = 430 + id;
  if (db) {
    await writeWorld(db, WRITE_TIMEOUT, worlds => {
      const read = worlds.get(key);
      read.onsuccess = () => {
        if (read.result === undefined) worlds.add(data, key);
      };
    });
  } else {
    const name = "qitingEstate3" + key;
    if (localStorage.getItem(name) === null)
      localStorage.setItem(name, JSON.stringify(data));
  }
}
async function restore(id, backup = false) {
  if (replacing || readingSlot) return toast("正在处理存档，请稍候");
  if (backup && !writable) return toast("请先重新读取当前庭院");
  const key = id + (backup ? 10 : 0);
  let data;
  const wasInert = document.body.inert;
  readingSlot = true;
  document.body.inert = true;
  try {
    // A temporary world must never overwrite the slot it could not read.
    // Otherwise keep the live world until its save has actually committed.
    if (writable && !backup && !(await store())) return;
    data = await readSlot(400 + key);
    if (data == null) data = await readSlot(300 + key);
    if (data == null) data = await readSlot(200 + key);
    if (data == null) data = await readSlot(100 + key);
    if (data == null) data = await readSlot(key);
    if (data != null) {
      const original = data;
      data = migrate(original);
      if (!valid(data)) throw new Error("invalid save");
      if (!backup && original.pets === undefined) await keepOriginal(id, original);
    } else if (backup) return toast("暂无备份");
  } catch {
    if (travel) return toast("读取存档失败，未加载此槽位");
    v = start();
    refresh();
    toast("临时庭院 · 自动保存已暂停，请导出 JSON 或重新选择庭院");
    return;
  } finally {
    readingSlot = false;
    document.body.inert = wasInert;
  }
  if (backup) {
    // Swap only after the current garden and the restored checkpoint commit
    // together. A failed write must leave the live garden and history intact.
    try {
      await replaceWorld(data);
      toast("已恢复备份 · 再次恢复可回到刚才的庭院");
    } catch (error) {
      toast(error.message);
    }
    return;
  }
  slot = id;
  writable = true;
  v = data ?? start();
  openCalendar(v, new Date(), data == null);
  let dt = (Date.now() - v.stamp) / 1000;
  if (dt >= 60 && v.speed && v.routine.mode !== 2) {
    simulate(v, dt);
    log(v, "离开了 " + Math.floor(dt / 60) + " 分钟 · 已推演生活");
    toast(v.logs[0]);
  } else toast("拖动旋转 · 双指缩放 · 点选居民");
  // Do not expose a ready MuseBridge before slot creation has settled.
  if (await refresh()) return dt;
}
function refresh() {
  history = [];
  future = [];
  chosen = -1;
  gestures.cancelTap();
  yard.load(v.pets ?? []);
  actors();
  rebuild();
  home();
  levels(0);
  climate();
  show(-1);
  return store();
}
function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
function climate() {
  let date = new Date(),
    h = v.hour < 0 ? date.getHours() : v.hour,
    night = h < 6 || h >= 19,
    late = h >= 16 && h < 19,
    season = currentSeason(v, date);
  lanterns(v, 0);
  document.body.classList.toggle("night", night);
  scene.environmentIntensity = night ? 0.12 : late ? 0.18 : 0.23;
  sky.intensity = night ? 0.79 : v.weather === 1 ? 1.15 : late ? 1.12 : 1.49;
  sky.groundColor.set(night ? 0x726e81 : late ? 0xd69e84 : 0xe4d8ce);
  sky.color.set(
    night ? 0xadbff9 : v.weather === 1 ? 0xc1d9ed : late ? 0xffedd8 : 0xfffaef,
  );
  sun.intensity = night
    ? 0.62
    : v.weather === 1
      ? 0.76
      : v.weather === 2
        ? 1.35
        : 2.13;
  sun.color.set(night ? 0xc4d6ff : late ? 0xffad68 : 0xffedd6);
  const target = lightingPlan(
    v,
    travel?.walkers.map((w) => room(w.actual)) || [],
    h,
  );
  lights.forEach((l, i) => (l.intensity = target[i]));
  let elevation = Math.max(0.21, Math.sin(((h - 5) * Math.PI) / 15));
  let sx = night ? -19 : Math.cos(((h - 5) * Math.PI) / 15) * 28;
  if (Math.abs(sun.position.x - sx) > 0.01) {
    sun.position.set(sx, night ? 32 : 16 + 23 * elevation, 20);
    shadow();
  }
  lighting(night, late, season);
  weatherField.climate(v.weather, season, night);
  $("#time").textContent =
    ["", "春", "夏", "秋", "冬"][season] +
    " · " +
    ["晴", "雨", "雪"][v.weather] +
    "　" +
    String(h).padStart(2, "0") +
    ":" +
    String(date.getMinutes()).padStart(2, "0") +
    "  ◷";
}
function btn(x, a, i = 0, on = false) {
  return (
    '<button data-a="' +
    a +
    '" data-i="' +
    i +
    '" class="' +
    (on ? "on" : "") +
    '">' +
    x +
    "</button>"
  );
}
const menus = ["镜头", "居民", "身份", "营造", "时光", "手记", "存档"],
  icons = [
    "M2 6h5l2-3h6l2 3h5v14H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    "M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M3 22a9 8 0 0 1 18 0",
    "M2 5l5 5 5-8 5 8 5-5-3 14H5z",
    "M2 11l10-9 10 9 M5 9v12h14V9 M10 21v-8h4v8",
    "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
    "M4 3h16v18H4z M8 3v18m3-13h6m-6 5h5",
    "M4 3h13l4 4v14H3V3z M8 3v6h8V3 M7 21v-8h10v8",
  ];
function choices(arr, a, n = -1) {
  return arr.map((x, i) => btn(x, a, i, n === i)).join("");
}
function show(n) {
  panel = n;
  placing = false;
  editing = false;
  $("footer").innerHTML = menus
    .map((x, i) =>
      btn(
        '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
          icons[i] +
          '"/></svg>' +
          x,
        "menu",
        i,
        i === n,
      ),
    )
    .join("");
  if (n < 0) {
    info.innerHTML = "";
    return;
  }
  let p = v.people[who],
    t = v.items[chosen],
    html = "";
  switch (n) {
    case 0:
      html =
        '<div class="camModes">' +
        choices(
          ["俯瞰", "跟随 " + p.name, "第一人称", "远景欣赏", "自由飞行"],
          "view",
          view,
        ) +
        "</div>" +
        btn("Mochi", "track", 0) +
        btn("Pochi", "track", 1) +
        btn("双人", "track", 2) +
        btn("复位", "resetRig") +
        btn("？", "helpRig") +
        directorPanel() +
        controlsPanel() +
        (view === 2 || view === 4 ? btn("锁定鼠标", "mouseLook") : "") +
        (view === 4 ? btn("升高", "rise", 1) + btn("降低", "rise", -1) : "") +
        "<details><summary>操作指南</summary><p>俯瞰拖动平移，右键环绕。双指捏合缩放，扭转旋转，上下滑动调俯仰。双击角色跟随，跟随时双指上下调整构图。双击空地返回。</p><p>步行和飞行时左下摇杆移动，滑动环顾。双击地面步行。键盘 WASD 移动，Q/E 旋转或升降，Esc 释放鼠标。</p>" +
        btn(memory.noHelp ? "开启提示" : "关闭提示", "toggleHelp") +
        "</details>" +
        settingsMenu() +
        "<details><summary>空间聚焦</summary>" +
        choices(
          sites.map((q) => q.name),
          "focus",
        ) +
        "</details>";
      break;
    case 1:
      html =
        choices(names, "person", who) +
        "<h2>" +
        p.name +
        " · " +
        esc(travel.walkers[who].phase) +
        '</h2><p id="status"></p>' +
        btn("跟随", "view", 1) +
        btn("打招呼", "hello") +
        btn("一起生活", "life") +
        btn("动画特写", "theater", who) +
        petMenu() +
        "<hr>邀请前往<br>" +
        choices(
          sites.map((q) => q.name),
          "send",
        ) +
        "<hr>表演动作<br>" +
        choices(moves, "gesture");
      break;
    case 2:
      html =
        choices(["引导移动", "观察者", "管理者"], "mode", mode) +
        "<p>" +
        [
          "点击地面让选中的角色移动，点选居民进行互动。",
          "观察两只居民自主生活。",
          "打开营造工具，点击模型选中家具。",
        ][mode] +
        "</p>";
      break;
    case 3:
      mode = 2;
      editing = true;
      html =
        "自由建造 · " +
        (floor === 2 ? "二层" : "地面 / 一层") +
        "<p>选品后点地面放置，或直接点选已有家具。每格 0.5 米。</p>" +
        choices(kinds, "kind") +
        btn("搭建观景台", "landing") +
        btn("阳台栈桥", "walkway") +
        "<p>观景台包含庭院南侧的一段楼梯和二层平台。到「海岛漫游 → 岛上营造」可编辑地形、桥路和蓝图。</p>" +
        "<hr>" +
        btn("撤销", "undo") +
        btn("重做", "redo") +
        (t
          ? "<hr>已选 · " +
            kinds[t.k] +
            (t.k === 10
              ? travel.plan.stair(t)
                ? " · 可通行"
                : " · 仅装饰。楼梯至少 1×，转角取 90° 的倍数，高端接二层地板。"
              : "") +
            "<br>" +
            btn("移动", "shift") +
            btn("旋转", "rotate") +
            btn("放大", "grow") +
            btn("缩小", "shrink") +
            btn("移除", "delete") +
            '<input type="color" id="paint" value="' +
            t.col +
            '">' +
            btn("上色", "paint")
          : "") +
        "<hr>" +
        btn("导出当前场景 GLB", "glb");
      break;
    case 4:
      html =
        "光照时刻<br>" +
        choices(
          ["设备时间", "清晨", "午后", "黄昏", "夜间"],
          "hour",
          [-1, 7, 13, 17, 21].indexOf(v.hour),
        ) +
        "<hr>" +
        choices(["晴", "雨", "雪"], "weather", v.weatherClock === undefined ? v.weather : -1) +
        btn(local(language)("天气轮转", "Weather cycle", "天気の移り変わり"),
          "seasonCycle", 0, v.weatherClock !== undefined) +
        '<p id="seasonOutlook" style="white-space:pre-line">' +
        cycleNote(v, language, takingPicture()) + "</p>" +
        (v.weatherClock === undefined ? "" :
          btn(local(language)("去桥边", "View pond", "橋のそばへ"), "festivalView") +
          btn(local(language)("固定当前天气", "Hold weather", "今の天気に固定"), "holdWeather")) +
        "<hr>" +
        choices(["自动", "春", "夏", "秋", "冬"], "season", v.season) +
        "<hr>湖光入室 · 切换机位、季节和天气<br>" +
        lakeShots.map((s, i) => btn(s.title, "lakeside", i)).join("") +
        "<hr>玄关推拉门<br>" +
        choices(["感应", "常开", "常闭"], "door", v.door) +
        "<hr>区域照明 · 点按切换<br>" +
        zones
          .map((n, i) =>
            btn(
              n + " · " + ["自动", "开", "关"][v.lamps[i]],
              "lamp",
              i,
              v.lamps[i] === 1,
            ),
          )
          .join("") +
        "<hr>生活速度<br>" +
        [...rates].sort((a,b) => a-b).map(n =>
          btn(n === 0 ? "暂停" : n === 1 ? "正常" : n + " 倍",
              "speed", rates.indexOf(n), rate(v) === n),
        ).join("");
      break;
    case 5:
      html =
        "<small>MUSE BRIDGE</small><p>可将状态文件交给 Muse，再粘贴它返回的单条 JSON 指令。</p>" +
        btn("导出状态", "snapshot") +
        '<input id="cmd" aria-label="Muse JSON 指令" placeholder="粘贴 JSON 指令">' +
        btn("预览指令", "command") +
        "<hr><small>LOCAL SIMULATION</small><p>以下均为本地模拟活动。</p>" +
        v.logs
          .slice(0, 25)
          .map((x) => "<hr>" + esc(x))
          .join("");
      break;
    case 6:
      html =
        (writable
          ? "本机世界 · 自动保存<br>"
          : "临时庭院 · 不会自动保存。请先导出 JSON，再点选庭院重试。<br>") +
        choices(["庭院一", "庭院二", "庭院三"], "slot", slot - 1) +
        (writable ? '<section id="checkpointPanel" aria-label="手动检查点"></section>' : "<hr>") +
        btn("导出 JSON", "export") +
        btn("导入 JSON", "import") +
        btn("恢复修改前备份", "backup") +
        '<div id="syncPanel"></div>' +
        btn("重建初始庭院", "reset");
      break;
  }
  info.innerHTML =
    '<button id="close" data-a="close">×</button><h2>' +
    menus[n] +
    "</h2>" +
    html;
  if (n === 6 && writable) {
    const selected = slot,
      saved = v,
      host = $("#syncPanel");
    const snapshot = () => {
      if (
        !host.isConnected || outdoors || slot !== selected || v !== saved ||
        !writable || replacing || readingSlot
      )
        throw Error("庭院已切换或正在读写，请重开存档面板");
      travel.snapshot();
      return { ...v, stamp: Date.now() };
    };
    mountCheckpoint($("#checkpointPanel"), {
      slot: selected, db, readSlot, snapshot, download, timeout: WRITE_TIMEOUT,
      async restore(data) {
        await replaceWorld(data);
        toast("已回到检查点 · 可用「恢复修改前备份」撤销");
      },
    });
    mountSync(host, selected, snapshot, replaceWorld);
  }
  statusLine();
}
function esc(t) {
  let p = document.createElement("p");
  p.textContent = t;
  return p.innerHTML;
}
function petStatusLine() {
  const line = $("#petStatus");
  if (!line || !v.pets) return;
  const t = local(language);
  const labels = {
    stand: t("张望", "Watching", "きょろきょろ"),
    walk: t("散步", "Walking", "お散歩"),
    sit: t("坐着", "Sitting", "おすわり"),
    down: t("趴着", "Resting", "ひと休み"),
    sleep: t("熟睡", "Sleeping", "すやすや"),
    pet: t("撒娇", "Cuddling", "甘え中"),
    waiting: t("等待空位", "Waiting for space", "空き待ち"),
  };
  const text = yard.status().map((state, i) => {
    const pet = yard.info(i);
    const task = pet.waiting ? t("等路通", "Waiting for a path", "通行待ち")
      : pet.purpose === "shelter" ? t("避雨雪", "Sheltering", "雨宿り")
      : pet.purpose === "yield" ? t("让路", "Giving way", "道を譲る")
      : pet.purpose === "explore" ? t("探索", "Exploring", "探検")
      : pet.purpose === "visit" ? t("找家人", "Visiting", "家族を探す")
      : pet.purpose === "meal" ? t("加餐", "Snack", "おやつ") : "";
    return [v.pets[i].name, task, labels[state], t("精力 ", "Energy ", "元気 ") + pet.energy].filter(Boolean).join(" · ");
  }).join("\n");
  line.style.whiteSpace = "pre-line";
  if (line.textContent !== text) line.textContent = text;
}
function statusLine() {
  petStatusLine();
  let p = v.people[who];
  if ($("#status"))
    $("#status").textContent =
      sites[p.dest].name +
      " · " +
      p.reason +
      " ｜ 精力 " +
      Math.round(p.energy) +
      " · 快乐 " +
      Math.round(p.fun) +
      " · 亲密 " +
      p.bond;
}
function coversResident(layout) {
  if (!travel.safeLayout(layout)) return true;
  const boxes = movables(layout);
  return travel.walkers.some((w) =>
    boxes.some(
      (b) =>
        inside(w.pos, b) ||
        (w.active &&
          inside(w.active.target, b) &&
          !w.active.key.startsWith("user")),
    ),
  );
}
function edit(fn) {
  const before = structuredClone(v.items);
  fn();
  if (coversResident(v.items)) {
    v.items = before;
    changed();
    chosen = -1;
    toast("角色正在这里，请换个位置");
    return false;
  }
  // Only accepted edits may replace the last backup or discard redo history.
  store(before);
  history.push(before);
  if (history.length > 35) history.shift();
  future = [];
  rebuild();
  store();
  return true;
}
function place(k, x, z, idx = -1) {
  x = Math.round(x * 2) / 2;
  z = Math.round(z * 2) / 2;
  let l = floor === 2 ? 1 : 0;
  if (
    !kinds[k] ||
    !Number.isFinite(x + z) ||
    Math.abs(x) > 29 ||
    Math.abs(z) > 24 ||
    (l && (k === 10 || (k !== 6 && !upstairs(x, z)))) ||
    (stairs(x, z) && k !== 11) ||
    (idx < 0 && v.items.length >= 350)
  ) {
    toast("请在当前楼层范围内放置");
    return false;
  }
  if (
    v.items.some(
      (t, i) =>
        idx !== i &&
        t.l === l &&
        t.k !== 6 &&
        t.k !== 11 &&
        k !== 6 &&
        k !== 11 &&
        Math.hypot(x - t.x, z - t.z) < 0.78,
    )
  ) {
    toast("位置已占用");
    return false;
  }
  const accepted = edit(() => {
    chosen = idx < 0 ? v.items.length : idx;
    v.items[chosen] =
      idx < 0
        ? { k, x, z, l, col: "#b16b43", size: 1, a: 0 }
        : { ...v.items[idx], x, z, l };
  });
  show(3);
  return accepted;
}
function petMenu() {
  if (!v.pets?.length) return "";
  const t = local(language);
  return '<hr><h2>' + t("庭院宠物", "Garden pets", "庭のペット") + '</h2>' +
    '<p id="petStatus"></p>' +
    btn(t("看看它们", "Find pets", "みんなを見る"), "petView", -1) +
    v.pets.map((p, i) => {
      const current = yard.info(i).order;
      const labels = [t("自由活动", "Roam", "自由"), t("跟随 ", "Follow ", "追う ") + names[0],
        t("跟随 ", "Follow ", "追う ") + names[1], t("休息", "Rest", "休む")];
      return "<div>" + btn(esc(p.name), "petView", i) + "<br>" +
        orders.map((key, j) => btn(labels[j], "petOrder", i * orders.length + j, current === key)).join("") + "</div>";
    }).join("") +
    '<p>' + t("轻点猫狗摸摸它们，拖动可以调整镜头。", "Tap a pet to stroke it. Drag to move the camera.", "タップでなでる、ドラッグでカメラを移動。") + '</p>';
}
function findPets(index: number) {
  const targets = yard.group.children.filter((o,i) => o.visible && (index < 0 || i === index));
  const t = local(language);
  if (!targets.length) return toast(t("草坪暂时没有安全落点", "No safe spot on the lawn yet", "芝生に安全な場所がありません"));
  yard.look(index);
  const box = new T.Box3().setFromPoints(targets.map(o => o.position));
  const center = box.getCenter(V());
  const size = box.getSize(V());
  const span = size.length();
  const wide = span > 3.6;
  home();
  // The midpoint can be outdoors even when both pets are under roofs.
  const indoors = targets.some(({position: p}) => wingAt(p.x, p.z) >= 0 || covered(p.x, p.z) || p.z < 0);
  levels(box.max.y > 3.2 ? 2 : indoors ? 1 : 0);
  blend.seconds = 0;
  control.target.copy(center).y += .53;
  const distance = wide
    ? Math.max((size.x + 2.1) / (.38 * cam.aspect), (size.z + size.y + 2.2) / .38) + span * .18
    : Math.max(4.2, (span + 1.7) / (.42 * cam.aspect), span + 3);
  const direction = wide ? V(0, 2.6, -1) : V(-.08, indoors ? .76 : .25, covered(center.x, center.z) ? -1 : 1);
  cam.position.copy(control.target).addScaledVector(direction.normalize(), distance);
  control.update();
  rig.sync();
  show(-1);
}
function focus(i) {
  if (i >= 16) return tour(i - 4);
  if (i === 12) return tour(11);
  if ([0, 1, 2, 3, 4, 6, 8].includes(i))
    return tour([10, 5, 6, 4, 3, 0, 7, 2, 8][i]);
  home();
  let q = sites[i];
  levels(q.y > 3 ? 2 : q.z < 0 ? 1 : 0);
  control.target.set(q.x, q.y + 0.7, q.z);
  cam.position
    .copy(control.target)
    .add(V(2, 6, 10).multiplyScalar(Math.max(1, 0.87 / cam.aspect)));
  control.update();
  rig.sync();
}
document.addEventListener("click", async (e) => {
  let el = (e.target as HTMLElement).closest("button");
  if (el) {
    gestures.cancelTap();
    wake();
  }
  if (!el) return;
  let a = el.dataset.a,
    i = Number(el.dataset.i),
    t = v.items[chosen],
    p = v.people[who];
  if (a === "lakeside" && lakeShots[i]) {
    const shot = lakeShots[i];
    v.hour = shot.hour;
    v.season = shot.season;
    setFixedWeather(v, shot.weather);
    tour(shot.shot);
    climate();
    store();
    show(-1);
    return;
  }
  if (a === "tour") {
    tour(i);
    show(-1);
    return;
  }
  if (el.id === "time") return show(4);
  switch (a) {
    case "petOrder": {
      const index = Math.floor(i / orders.length);
      const order = orders[i % orders.length];
      if (!v.pets?.[index] || !order) return;
      yard.order(index, order);
      const section = $("#info");
      const top = section.scrollTop;
      show(1);
      section.scrollTop = top;
      return;
    }
    case "petView":
      return findPets(i);
    case "life":
      section = 0;
      return life();
    case "lifeLanguage":
    case "quiet":
      if (a === "quiet") quiet = !quiet;
      else if (languages[i]) language = languages[i];
      if (!save("conversation", { lang:language, quiet }))
        toast("设置仅在本次打开期间生效");
      return life();
    case "dailyTab":
      if (!Number.isInteger(i) || i < 0 || i > 5) return;
      section = i;
      return life();
    case "openLetter":
      section = 6;
      return life();
    case "letterSky":
      return show(4);
    case "letterBook":
    case "letterHome":
      section = a === "letterBook" ? 4 : 5;
      life();
      if (section === 5) {
        const project = document.querySelector<HTMLDetailsElement>("#householdPanel details[data-project]");
        if (project) {
          project.open = true;
          project.scrollIntoView({block:"nearest"});
        }
      }
      return;
    case "company":
    case "readLetter":
      if (panel !== 7 || section !== 6 || readingSlot || replacing) return;
      if (a === "readLetter") markRead(v);
      else if (!chooseCompany(v,i)) return;
      persistLiving();
      refreshHud();
      return;
    case "letterInvite":
      if (panel !== 7 || section !== 6) return;
      if (!inviteFromLetter(travel,i,letterHeld())) {
        refreshHud();
        toast(local(language)("暂时无法出发，请看看新安排和路线。","Check the latest plan and route.","予定と道順をご確認ください。"));
        return;
      }
      show(-1);
      persistLiving();
      return follow(0,true);
    case "seeFriend":
      if (section === 6 && panel === 7 && (i === 0 || i === 1) && !letterHeld()) {
        show(-1);
        follow(i);
      }
      return;
    case "planRhythm":
      if (panel === 7 && section === 1 && setDayPlan(v, Math.floor(i / 4), i % 4)) {
        persistLiving();
        refreshHud();
        $("#dayPlan [data-i='" + i + "']")?.focus({ preventScroll: true });
      }
      return;
    case "rhythm":
      setMode(i);
      return life();
    case "scene":
      setScene(i);
      return life();
    case "resetLights":
      v.lamps.fill(0);
      v.routine.scene = 0;
      climate();
      store();
      return life();
    case "tidy":
      tidyHousehold(v);
      v.routine.tea = 0;
      v.routine.plates.fill(0);
      v.routine.linen.fill(0);
      store();
      toast("已收好闲置的餐具和织物");
      return;
    case "music":
    case "ambient":
      el.setAttribute("disabled", "");
      try {
        await sound.toggle(a);
      } catch {
        toast("声音未加载，请检查浏览器音频权限");
      }
      el.removeAttribute("disabled");
      if (panel === 7) life();
      return;
    case "both":
      return together(shared[i][1]);
    case "choose":
      who = i;
      return life();
    case "watch":
      return follow(who);
    case "lines":
      guides = !guides;
      return life();
    case "stand":
      travel.stop(who);
      return life();
    case "ball":
      return toss(who);
    case "clearballs":
      physics?.clear();
      toast("已清理彩球");
      return;
    case "use":
      return useItem(names[who], travel.options[i].key);
    case "close":
      return show(-1);
    case "menu":
      if (skipMenu && i === 0) {
        skipMenu = false;
        return;
      }
      return show(panel === i ? -1 : i);
    case "floor":
      if (i === 3) {
        home();
        levels(0);
      } else {
        levels(i);
        if (i === 0) home();
        else tour(i === 1 ? 1 : 2);
      }
      if (panel === 3) show(3);
      return;
    case "focus":
      focus(i);
      return show(-1);
    case "person":
      who = i;
      show(1);
      return;
    case "send":
      if (!send(p.name, sites[i].name)) return;
      follow(who);
      return show(-1);
    case "theater":
      openStage(i);
      return;
    case "gesture":
      perform(p.name, i);
      show(-1);
      return;
    case "hello":
      p.bond = Math.min(100, p.bond + 2);
      p.fun = Math.min(100, p.fun + 6);
      log(v, p.name + " 挥手问好");
      perform(p.name, 2);
      toast(p.name + " · 欢迎回来！");
      show(-1);
      return;
    case "defaults":
      delete rig.options[rig.device + view];
      save("settings", rig.options);
      return show(0);
    case "eventCam":
      return follow(i % 2, i === 2);
    case "playCamera":
      return startDirector();
    case "styleCam":
      dp.style = i;
      return persistDirector();
    case "idleCam":
      dp.delay = delays[i];
      return persistDirector();
    case "allowCam":
      dp.allowed[i] = !dp.allowed[i];
      return persistDirector();
    case "paceCam":
      dp.pace = [0.65, 1, 1.5][i];
      return persistDirector();
    case "driftCam":
      dp.travel = [0, 0.5, 1][i];
      return persistDirector();
    case "eventsCam":
      dp.events = !dp.events;
      return persistDirector();
    case "goHome":
      return enter(0, who, false, true);
    case "backRig":
      return restorePose(recent.pop());
    case "past": {
      const p = recent[i];
      recent.splice(i);
      return restorePose(p);
    }
    case "lockRig":
      lock(!locked);
      return show(-1);
    case "north":
      locked = false;
      record();
      blend.begin(cam, 0.6);
      rig.stop();
      rig.theta = yaw = 0;
      return show(-1);
    case "clean":
      show(-1);
      hideUI(true);
      return;
    case "quality":
    case "meter": {
      if (a === "quality" && clip.active())
        return toast("请先停止录制再切换画质");
      const top = info.scrollTop;
      if (a === "quality") display.select(i);
      else display.toggle();
      show(0);
      ($("#displayPanel") as HTMLDetailsElement).open = true;
      info.scrollTop = top;
      return;
    }
    case "report":
      download(
        new Blob([JSON.stringify({ release, ...display.report() }, null, 2)], {
          type: "application/json",
        }),
        "Qiting-graphics.json",
      );
      return;
    case "exitSafe":
      return $("#guardRetry").click();
    case "filmLook":
      lens.look = i;
      save("look", i);
      return show(0);
    case "clip":
      if (clip.active()) clip.stop();
      else if (!exporting && display.report().ready) {
        show(-1);
        clip.start();
      } else toast("画面准备好后即可录制");
      return;
    case "autofocus":
      automatic = !automatic;
      if (automatic && !lens.blur) lens.blur = 2;
      return show(0);
    case "photo":
      lens.enabled = !lens.enabled;
      if (lens.enabled) lens.focus = rig.radius;
      else automatic = false;
      return show(0);
    case "ultra":
      return snapshot(true);
    case "snap":
      return snapshot();
    case "mark": {
      const name =
        ($("#markName") as HTMLInputElement).value.trim() ||
        "机位 " + (marks.length + 1);
      marks.push({ name, pose: pose(), auto: false });
      return saveMarks();
    }
    case "recall":
      record();
      restorePose(marks[i].pose);
      pinned = true;
      return;
    case "removeMark":
      marks.splice(i, 1);
      return saveMarks();
    case "star":
      marks[i].auto = !marks[i].auto;
      return saveMarks();
    case "track":
      return follow(i % 2, i === 2);
    case "resetRig":
      return enter(view, who, paired, true);
    case "helpRig":
      return hint(true);
    case "toggleHelp":
      memory.noHelp = !memory.noHelp;
      remember();
      return show(0);
    case "mouseLook":
      show(-1);
      return canvas
        .requestPointerLock()
        ?.catch(() => toast("浏览器不支持锁定，请拖动环顾"));
    case "rise":
      eye.y = clamp(eye.y + i * 2, 0.45, 65);
      return;
    case "view":
      return enter(i);
    case "mode":
      mode = i;
      return show(i === 2 ? 3 : 2);
    case "festivalView":
      tour(17);
      return show(-1);
    case "seasonCycle":
    case "holdWeather":
      setSeasonCycle(v, a === "seasonCycle" && v.weatherClock === undefined);
      break;
    case "weather":
      setFixedWeather(v, i);
      break;
    case "season":
      v.season = i;
      syncSeason(v);
      break;
    case "hour":
      v.hour = [-1, 7, 13, 17, 21][i];
      break;
    case "lamp":
      v.lamps[i] = (v.lamps[i] + 1) % 3;
      break;
    case "door":
      if (i === 2 && yard.doorNear(2)) return toast(local(language)("宠物在门口，请稍后关门", "A pet is in the doorway", "ペットが通っています"));
      if (
        i === 2 &&
        [
          ...travel.walkers.map((w) => w.actual),
          ...(view === 2 ? [eye] : []),
        ].some(
          (p) =>
            p.y < 3.5 && Math.abs(p.x - 4) < 1.86 && Math.abs(p.z + 5) < 0.65,
        )
      )
        return toast("门口有人，请先离开门口");
      v.door = i;
      changed();
      break;
    case "speed":
      setRate(v, rates[i]);
      break;
    case "walkway":
    case "landing": {
      if (
        v.items.length > 348 ||
        v.items.some((o) => Math.abs(o.x) < 2.2 && o.z > 11.9 && o.z < 22.6)
      )
        return toast("南侧场地已占用，或家具栏已满");
      const pieces = [
        { k: 10, x: 0, z: 18, l: 0 },
        { k: 6, x: 0, z: 14, l: 1 },
      ].map((t) => ({ ...t, col: "#956441", a: 0, size: 1 }));
      if (a === "walkway") {
        for (let z = 12; z >= -2; z -= 2) pieces.push({ ...pieces[1], z });
        for (let x = 2; x <= 8; x += 2) pieces.push({ ...pieces[1], x, z: -2 });
        if (
          v.items.length + pieces.length > 350 ||
          pieces.some((q) =>
            v.items.some(
              (o) =>
                o.l === q.l &&
                Math.abs(o.x - q.x) < 1 + o.size &&
                Math.abs(o.z - q.z) < 1 + o.size,
            ),
          )
        )
          return toast("栈桥路径已占用，或家具栏已满");
      }
      if (
        edit(() => {
          chosen = v.items.length;
          v.items.push(...pieces);
        })
      ) {
        home();
        levels(2);
        control.target.set(0, 2.6, 16);
        cam.position.set(7, 12, 32);
        control.update();
        rig.sync();
        toast("在「身份」选引导移动，再点二层平台。可在营造中撤销。");
      }
      break;
    }
    case "kind":
    case "shift":
      if (view !== 0) home();
      if (floor === 0) levels(1);
      if (a === "kind") {
        kind = i;
        chosen = -1;
      } else kind = t.k;
      show(-1);
      placing = true;
      toast("点选位置放置 " + kinds[kind] + " · 打开菜单取消");
      return;
    case "rotate":
      edit(() => (t.a = (t.a + Math.PI / 4) % (2 * Math.PI)));
      break;
    case "grow":
    case "shrink":
      edit(
        () =>
          (t.size = T.MathUtils.clamp(
            t.size + (a === "grow" ? 0.2 : -0.2),
            0.5,
            2,
          )),
      );
      break;
    case "paint":
      edit(() => (t.col = ($("#paint") as HTMLInputElement).value));
      break;
    case "delete":
      edit(() => v.items.splice(chosen, 1));
      chosen = -1;
      break;
    case "undo":
    case "redo": {
      let [src, dst] = a === "undo" ? [history, future] : [future, history];
      if (src.length) {
        if (coversResident(src[src.length - 1]))
          return toast("请先让角色离开该位置");
        dst.push(v.items);
        v.items = src.pop();
        chosen = -1;
        rebuild();
      }
      break;
    }
    case "glb": {
      let bytes = await new GLTFExporter().parseAsync(world, {
        binary: true,
        onlyVisible: true,
      });
      download(bytes, "Qiting.glb");
      return;
    }
    case "snapshot":
      return download(
        JSON.stringify((window as any).MuseBridge.read()),
        "Qiting-status.json",
      );
    case "command": {
      try {
        let cmd = JSON.parse(($("#cmd") as HTMLInputElement).value);
        if (cmd.action === "routine" && modes.includes(cmd.key)) {
          if (confirm("切换生活节奏为「" + cmd.key + "」？"))
            setMode(modes.indexOf(cmd.key));
          return;
        }
        if (cmd.action === "scene" && scenes.includes(cmd.key)) {
          if (confirm("切换灯光为「" + cmd.key + "」？"))
            setScene(scenes.indexOf(cmd.key));
          return;
        }
        if (cmd.action === "together" && shared.some((q) => q[1] === cmd.key)) {
          if (
            confirm(
              "邀请两只参加" + shared.find((q) => q[1] === cmd.key)[0] + "？",
            )
          )
            together(cmd.key);
          return;
        }
        if (
          cmd.action === "use" &&
          names.includes(cmd.who) &&
          travel.options.some((q) => q.key === cmd.key)
        ) {
          if (confirm(cmd.who + " 使用 " + cmd.key + "？"))
            useItem(cmd.who, cmd.key);
          return;
        }
        if (
          cmd.action === "play" &&
          names.includes(cmd.who) &&
          moves.includes(cmd.move)
        ) {
          if (confirm(cmd.who + " · " + cmd.move + "？")) {
            show(-1);
            perform(cmd.who, moves.indexOf(cmd.move));
          }
          return;
        }
        if (
          cmd.action === "go" &&
          names.includes(cmd.who) &&
          sites.some((q) => q.name === cmd.place)
        ) {
          if (confirm("让 " + cmd.who + " 前往" + cmd.place + "？")) {
            send(cmd.who, cmd.place);
            show(-1);
          }
          return;
        }
        if (
          cmd.action === "propose" &&
          kinds.includes(cmd.item) &&
          Number.isFinite(cmd.x) &&
          Number.isFinite(cmd.z)
        )
          return (window as any).MuseBridge.propose(cmd.item, cmd.x, cmd.z);
      } catch {}
      alert("未识别的指令，请检查 action、居民、地点或物品参数。");
      return;
    }
    case "slot":
      return restore(i + 1);
    case "export":
      store();
      return download(exportGarden(v), "Qiting-" + slot + ".json");
    case "import": {
      const selected = slot,
        saved = v;
      let f = document.createElement("input");
      f.type = "file";
      f.accept = ".json";
      f.onchange = async () => {
        try {
          let file = f.files[0];
          if (file.size > 1e6) throw Error();
          let source = JSON.parse(await file.text()),
            data = migrate(source);
          if (selected !== slot || saved !== v || outdoors)
            return toast("庭院已切换，请重新导入");
          if (
            source?.version === 2 &&
            valid(data) &&
            !confirm(
              "仅迁移双人状态、手记和时间设置。新宅采用全新布局，旧家具不会导入。继续？",
            )
          )
            return;
          if (!valid(data)) throw Error();
          if (confirm("先备份本机进度，再替换当前世界？"))
            await replaceWorld(data).catch((error) => toast(error.message));
        } catch {
          toast("无法读取或存档格式错误");
        }
      };
      f.click();
      return;
    }
    case "backup":
      if (confirm("恢复最近备份？当前庭院将保存为新的备份。"))
        await restore(slot, true);
      return;
    case "reset":
      if (confirm("重置当前庭院？")) {
        const fresh = start();
        openCalendar(fresh, new Date(), true);
        await replaceWorld(fresh).catch((error) => toast(error.message));
      }
      return;
    default:
      return;
  }
  climate();
  store();
  show(panel);
});
const ray = new T.Raycaster();
function settingsMenu() {
  rig.mode = view;
  const o = rig.settings;
  return (
    "<details><summary>操作偏好 · " +
    (rig.device === "touch" ? "触屏" : "鼠标") +
    "</summary>" +
    ["x", "y"]
      .map(
        (k, i) =>
          '<label><input type="checkbox" data-pref="' +
          k +
          '" ' +
          (o[k] ? "checked" : "") +
          ">反转 " +
          k.toUpperCase() +
          "</label>",
      )
      .join("") +
    ["pan", "rotate", "zoom"]
      .map(
        (k, i) =>
          '<label class="lensLine">' +
          ["平移", "旋转", "缩放"][i] +
          '<input type="range" data-pref="' +
          k +
          '" min=".2" max="2.5" step=".1" value="' +
          Number(o[k]) +
          '"></label>',
      )
      .join("") +
    btn("恢复默认操作", "defaults") +
    "</details>"
  );
}
info.addEventListener("input", (e) => {
  const t = e.target as HTMLInputElement,
    k = t.dataset.pref;
  if (!k) return;
  rig.settings[k] = t.type === "checkbox" ? t.checked : Number(t.value);
  save("settings", rig.options);
});
const blend = new Transition(),
  cover = new Occlusion();
const memory = read("modes", {});
let path = [],
  joyX = 0,
  joyY = 0,
  joystick = false;
const pad = document.createElement("div");
pad.id = "joy";
pad.innerHTML = "<i></i>";
pad.hidden = true;
document.body.append(pad);
function resetPad() {
  joyX = joyY = 0;
  joystick = false;
  pad.hidden = true;
}
const director = new Director();
const dp = director.prefs;
function directorPanel() {
  return (
    btn("自动观赏 · " + styles[dp.style], "playCamera") +
    '<details id="cinema"><summary>自动观赏设置</summary>' +
    choices(styles, "styleCam", dp.style) +
    "<p>闲置启动</p>" +
    choices(
      ["关闭", "30 秒", "1 分", "3 分", "5 分", "10 分"],
      "idleCam",
      delays.indexOf(dp.delay),
    ) +
    "<p>允许自动启动的视角</p>" +
    ["俯瞰", "跟随", "步行", "远景", "飞行"]
      .map((x, i) => btn(x, "allowCam", i, dp.allowed[i]))
      .join("") +
    "<p>镜头时长</p>" +
    choices(["短", "标准", "长"], "paceCam", [0.65, 1, 1.5].indexOf(dp.pace)) +
    "<p>运镜幅度</p>" +
    choices(
      ["静止", "轻缓", "标准"],
      "driftCam",
      [0, 0.5, 1].indexOf(dp.travel),
    ) +
    "<p>" +
    btn(dp.events ? "关闭事件提示" : "开启事件提示", "eventsCam") +
    "</p><p>Tab 开始观赏，触摸、移动鼠标或按键即可退出。固定模式保持当前构图。</p></details>"
  );
}
function persistDirector() {
  director.persist();
  show(0);
  ($("#cinema") as HTMLDetailsElement).open = true;
}
function startDirector() {
  if (
    locked ||
    lens.enabled ||
    placing ||
    editing ||
    onStage ||
    outdoors ||
    !travel
  )
    return toast("请先退出锁定、摄影或编辑");
  remember();
  show(-1);
  path = [];
  keys.clear();
  rig.stop();
  blend.seconds = 0;
  gestures.cancelTap();
  if (document.pointerLockElement) document.exitPointerLock();
  director.start(view === 1 ? who : -1);
  document.body.classList.add("watching");
}
function wake() {
  director.lastInput = performance.now();
  if (!director.active) return;
  director.stop();
  document.body.classList.remove("watching");
  if (blend.seconds && view !== 2 && view !== 4) {
    const d = cam.getWorldDirection(V());
    rig.center
      .copy(cam.position)
      .addScaledVector(d, Math.min(rig.radius, cam.position.length() + 4));
    rig.sync();
  }
  blend.seconds = 0;
  rig.stop();
}
const homecoming = new Homecoming();
let suspendAway = false;
function takingPicture() {
  return lens.enabled || clip.active() || exporting || film.busy() || onStage || board.active();
}
function canWelcome() {
  return !quiet && writable && !readingSlot && !replacing && mode === 0 && panel < 0 &&
    !placing && !editing && !locked && !pinned && !director.active &&
    !outdoors && !onStage && !board.active() && !lens.enabled &&
    !clip.active() && !exporting && !film.busy() &&
    !folk.some(a => a.gesture >= 0);
}
for (const event of [
  "pointerdown",
  "keydown",
  "wheel",
  "pointermove",
  "visibilitychange",
]) {
  document.addEventListener(
    event,
    (e) => {
      if (
        event === "pointermove" &&
        !(e as PointerEvent).movementX &&
        !(e as PointerEvent).movementY
      )
        return;
      // Capture quiet modes before wake() and the recorder clear them on hide.
      if (event === "visibilitychange" && document.hidden && travel) {
        suspendAway ||= takingPicture() || editing || placing;
        homecoming.leave(canWelcome());
      }
      const was = director.active;
      wake();
      if (
        was &&
        (event === "pointerdown" || event === "keydown" || event === "wheel")
      ) {
        if (e.cancelable) e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true, passive: false },
  );
}
let lastEvent = "",
  nextEvent = 0;
function direct(now, dt) {
  const w = travel.walkers;
  if (
    director.due(
      now,
      view,
      locked ||
        pinned ||
        lens.enabled ||
        panel >= 0 ||
        editing ||
        placing ||
        mode === 2 ||
        !!path.length ||
        keys.size > 0 ||
        gestures.busy() ||
        !!document.pointerLockElement,
    )
  )
    startDirector();
  if (!director.active) {
    const event = w.map((a) => a.active?.key || "").join("|");
    if (
      lastEvent !== event &&
      event !== "|" &&
      now > nextEvent &&
      dp.events &&
      !locked &&
      !lens.enabled &&
      !editing &&
      !placing &&
      panel < 0 &&
      view === 0
    ) {
      const i = w[0].active ? 0 : 1;
      const duo = w.every((a) => !!a.active);
      toast("");
      msg.innerHTML = btn(
        esc((duo ? "Mochi 与 Pochi" : names[i]) + " · " + w[i].phase) +
          "　跟随 ↗",
        "eventCam",
        duo ? 2 : i,
      );
      nextEvent = now + 45000;
    }
    lastEvent = event;
    return;
  }
  if (now >= director.next) {
    const h = hourOf(v),
      close = folk[0].p.position.distanceTo(folk[1].p.position) < 6;
    const shot = director.choose(now, {
      night: h < 6 || h >= 19,
      rain: v.weather === 1,
      sunset: h >= 16 && h < 19,
      close,
      active: w.some((a) => a.walk || (a.active && a.active.mode !== "lie")),
      rest: w.some((a) => a.active?.mode === "lie"),
      preferred: director.preferred,
      energy: v.people.map((p) => p.energy),
      fun: v.people.map((p) => p.fun),
      marks: marks.flatMap((m, i) => (m.auto ? [i] : [])),
    });
    if (shot === "fixed") return;
    const old = cam.clone();
    if (shot.startsWith("mark")) {
      const p = marks[+shot.slice(4)].pose;
      restorePose({ ...p, photo: null });
      pinned = true;
    } else if (shot === "duo" || shot.startsWith("actor")) {
      const id = shot === "duo" ? who : +shot.slice(5);
      enter(1, id, shot === "duo", true);
      const sleep = w[id].active?.mode === "lie";
      rig.theta = (Math.random() - 0.5) * 1.45;
      rig.el = sleep ? 0.75 : 0.24 + Math.random() * 0.22;
      rig.radius = (sleep ? 6.4 : 8.4) * Math.max(1, 0.72 / cam.aspect);
    } else {
      enter(shot === "garden" ? 3 : 0, who, false, true);
      if (shot === "lake") {
        rig.center.set(-6, 0.6, 6);
        rig.radius = 32;
        rig.el = 0.25;
        rig.theta = -0.64;
      }
      if (shot === "porch") {
        rig.center.set(14, 1.35, 4.55);
        rig.radius = 15;
        rig.el = 0.14;
        rig.theta = 1.47;
      }
    }
    blend.begin(old, director.style === 2 ? 1.2 : 2.5);
  }
  if (!pinned) rig.theta += director.speed * dt;
}

const savedLook = read("look", 1);
lens.look = [0, 1, 2].includes(savedLook) ? savedLook : 1;
const marks = read("marks", []);
const recent: ReturnType<typeof pose>[] = [];
let locked = false,
  pinned = false,
  previousPose,
  lastGood;
function lock(value) {
  locked = value;
  rig.stop();
  keys.clear();
  resetPad();
  path = [];
  blend.seconds = 0;
  if (value) show(-1);
  toast(value ? "镜头已锁定 · 在镜头菜单中解锁" : "镜头已解锁");
}
function record(p = pose()) {
  const last = recent.at(-1);
  if (
    last &&
    last.view === p.view &&
    last.who === p.who &&
    last.paired === p.paired &&
    Math.abs(p.theta - last.theta) < 0.08 &&
    Math.abs(p.el - last.el) < 0.06 &&
    Math.abs(p.radius - last.radius) < 0.5 &&
    Math.abs(p.yaw - last.yaw) < 0.1 &&
    Math.abs(p.pitch - last.pitch) < 0.1 &&
    Math.abs(p.fov - last.fov) < 1 &&
    V().fromArray(p.center).distanceTo(V().fromArray(last.center)) < 0.7 &&
    V().fromArray(p.eye).distanceTo(V().fromArray(last.eye)) < 0.6
  )
    return;
  recent.push(p);
  if (recent.length > 10) recent.shift();
}
function restorePose(p) {
  if (!p) return toast("没有更早的镜头");
  enter(p.view, p.who, p.paired, false, p);
}
function controlsPanel() {
  const slider = (title, key, min, max, step, n) =>
    '<label class="lensLine">' +
    title +
    '<input type="range" aria-label="' +
    title +
    '" data-lens="' +
    key +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    Number(n) +
    '"></label>';
  return (
    '<div class="camTools">' +
    btn("全景", "goHome") +
    btn("返回", "backRig") +
    btn("正北", "north") +
    btn(locked ? "解锁" : "锁定", "lockRig", 0, locked) +
    btn("隐藏界面", "clean") +
    "<hr>影调　" +
    choices(["原色", "电影", "柔光"], "filmLook", lens.look) +
    "</div>" +
    "<details " +
    (lens.enabled ? "open" : "") +
    "><summary>摄影 · " +
    (lens.enabled ? "已开启" : "关闭") +
    "</summary>" +
    btn(lens.enabled ? "关闭摄影" : "开启摄影", "photo") +
    (lens.enabled
      ? slider("焦距 mm", "mm", 10, 145, 1, cam.getFocalLength()) +
        btn(automatic ? "自动追焦中" : "自动追焦", "autofocus", 0, automatic) +
        slider("焦点 m", "focus", 0.5, 160, 0.5, lens.focus) +
        slider("景深模糊", "blur", 0, 10, 0.25, lens.blur) +
        slider("曝光 EV", "ev", -2, 2, 0.1, lens.ev) +
        btn("保存照片", "snap") +
        btn("4K 照片", "ultra")
      : "") +
    "</details>" +
    (clip.available
      ? btn(clip.active() ? "停止录制" : "录制画面 · 无声 30 秒", "clip")
      : '<small class="clipNotice">此浏览器不支持录制画面</small>') +
    display.panel() +
    '<details id="book"><summary>收藏机位 · ' +
    marks.length +
    '</summary><input id="markName" maxlength="32" placeholder="机位名称" aria-label="机位名称">' +
    btn("收藏", "mark") +
    marks
      .map(
        (m, i) =>
          "<div>" +
          btn(esc(m.name), "recall", i) +
          btn(m.auto ? "★" : "☆", "star", i) +
          btn("移除", "removeMark", i) +
          "</div>",
      )
      .join("") +
    "<p>★ 允许自动观赏使用。收藏仅保存在当前浏览器。</p></details>" +
    "<details><summary>镜头历史 · " +
    recent.length +
    "</summary>" +
    recent
      .map((r, i) =>
        btn(
          i +
            1 +
            " · " +
            ["俯瞰", names[r.who], "步行", "远景", "飞行"][r.view],
          "past",
          i,
        ),
      )
      .reverse()
      .join("") +
    "</details>"
  );
}
function saveMarks() {
  if (!save("marks", marks)) toast("浏览器未允许保存，仅本次可用");
  show(0);
  ($("#book") as HTMLDetailsElement).open = true;
}
info.addEventListener("input", (e) => {
  const t = e.target as HTMLInputElement,
    k = t.dataset.lens;
  if (!k) return;
  if (k === "focus") {
    automatic = false;
    const b = info.querySelector('[data-a="autofocus"]');
    if (b) {
      b.textContent = "自动追焦";
      b.classList.remove("on");
    }
  }
  if (k === "mm") {
    cam.setFocalLength(+t.value);
    cam.updateProjectionMatrix();
  } else if (["ev", "focus", "blur"].includes(k)) lens[k] = +t.value;
});
function hideUI(yes: boolean) {
  document.body.classList.toggle("camClean", yes);
}
const homeCamera = cam,
  homeScene = scene;
let exporting = false,
  automatic = false;
const projected = new T.Vector3();
let subject = -1;
function autofocus(dt: number) {
  if (!lens.enabled || !automatic) return;
  cam.updateMatrixWorld();
  let best = Infinity,
    depth = 0,
    id = -1;
  for (let i = 0; i < folk.length; i++) {
    const p = folk[i].p;
    if (!p.visible) continue;
    projected.copy(p.position);
    projected.y += 1.1;
    projected.applyMatrix4(cam.matrixWorldInverse);
    const z = -projected.z;
    if (z < cam.near || z > cam.far) continue;
    projected.applyMatrix4(cam.projectionMatrix);
    if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) continue;
    const score =
      projected.x ** 2 +
      projected.y ** 2 -
      (i === subject ? 0.07 : 0) -
      (view === 1 && i === who ? 0.6 : 0);
    if (score < best) {
      best = score;
      depth = z;
      id = i;
    }
  }
  subject = id;
  if (id < 0) return;
  lens.focus += (clamp(depth, 0.5, 160) - lens.focus) * (1 - Math.exp(-6 * dt));
  if (panel !== 0) return;
  const slider = info.querySelector<HTMLInputElement>('[data-lens="focus"]');
  if (slider && document.activeElement !== slider)
    slider.value = String(lens.focus);
}

function snapshot(ultra = false) {
  if (clip.active()) return toast("请先停止录制，再拍照");
  if (exporting || display.isLost()) return toast("请等待画面或上一张照片完成");
  const cam = outdoors ? island.camera : homeCamera;
  const scene = outdoors ? island.shotScene : homeScene;
  if (Math.abs(cam.aspect - innerWidth / innerHeight) > 0.0001) resize();
  // A click can arrive after a station change but before the next RAF. Update
  // weather, terrain LOD, proxy visibility and fog once, with the clock frozen.
  if (outdoors) island.frame(renderer, 0, lens);
  const capturedSlot = writable && !readingSlot && !replacing ? slot : null;
  const out = document.createElement("canvas");
  const portrait = innerWidth < innerHeight;
  out.width = ultra ? (portrait ? 2160 : 3840) : canvas.width;
  out.height = ultra ? (portrait ? 3840 : 2160) : canvas.height;
  const ctx = out.getContext("2d"),
    night = document.body.classList.contains("night");
  if (!ctx) return toast("照片内存不足，请关闭其他页面后重试");
  const sky = ctx.createRadialGradient(
    out.width * 0.5,
    out.height * 0.5,
    0,
    out.width * 0.5,
    out.height * 0.5,
    Math.hypot(out.width, out.height) * 0.5,
  );
  sky.addColorStop(0, night ? "#61728b" : "#fff9e9");
  sky.addColorStop(1, night ? "#16283d" : "#c8d8d0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, out.width, out.height);
  if (!ultra) {
    lens.render(renderer, scene, cam);
    ctx.drawImage(canvas, 0, 0);
  } else {
    // Use 24 small tiles on mobile and 6 on desktop, with overlap for lens samples.
    const ratio = renderer.getPixelRatio(),
      old = renderer.getSize(new T.Vector2());
    const camera = cam.clone(),
      w = (portrait ? 1080 : 1280) / (boot.mobile || !budget.tier ? 2 : 1),
      h = (portrait ? 1280 : 1080) / (boot.mobile || !budget.tier ? 2 : 1),
      border = 24;
    const priorBlur = lens.blur;
    if (!outdoors) for (const a of folk) a.surfaces.update(Infinity);
    try {
      renderer.setDrawingBufferSize(w + 2 * border, h + 2 * border, 1);
      lens.blur = Math.min(22, (priorBlur * out.width) / (old.x * ratio));
      camera.aspect = out.width / out.height;
      if (camera.aspect < cam.aspect)
        camera.fov = T.MathUtils.radToDeg(
          2 *
            Math.atan(
              (Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * cam.aspect) /
                camera.aspect,
            ),
        );
      camera.updateProjectionMatrix();
      if (!outdoors) mirror.render(camera, budget.tier, true);
      for (let y = 0; y < out.height; y += h)
        for (let x = 0; x < out.width; x += w) {
          camera.setViewOffset(
            out.width,
            out.height,
            x - border,
            y - border,
            w + border * 2,
            h + border * 2,
          );
          lens.render(renderer, scene, camera, outdoors);
          if (renderer.getContext().isContextLost()) throw new Error("context");
          ctx.drawImage(canvas, border, border, w, h, x, y, w, h);
        }
    } catch {
      toast("4K 合成失败，请尝试普通照片");
      return;
    } finally {
      lens.blur = priorBlur;
      renderer.setDrawingBufferSize(old.x, old.y, ratio);
      lens.release();
      display.suspend();
      last = performance.now();
    }
  }
  exporting = true;
  try {
    out.toBlob((b) => {
      exporting = false;
      out.width = out.height = 1;
      if (!b) return toast("浏览器未允许导出");
      download(b, (ultra ? "Qiting-4K-" : "Qiting-") + Date.now() + ".png");
      if (capturedSlot !== null) void savePhoto(capturedSlot, b).catch(() =>
        toast(local(language)("原图已交给浏览器，缩略图未存入相册。请检查相册空间。",
          "Photo sent to your browser. Check album space for the thumbnail.",
          "写真はブラウザに渡しました。アルバムの空き容量を確認してください。")));
    });
  } catch {
    exporting = false;
    toast("照片无法导出，请稍后重试");
  }
}
let longTimer,
  skipMenu = false;
document.addEventListener(
  "pointerdown",
  (e) => {
    if (document.body.classList.contains("camClean")) {
      hideUI(false);
      e.stopPropagation();
      return;
    }
    if ((e.target as Element).closest('[data-a=menu][data-i="0"]')) {
      longTimer = setTimeout(() => {
        skipMenu = true;
        enter(view, who, paired, true);
        setTimeout(() => (skipMenu = false), 800);
      }, 500);
    }
  },
  true,
);
for (const k of ["pointerup", "pointercancel"])
  document.addEventListener(k, () => clearTimeout(longTimer), true);

function pose() {
  return {
    view,
    who,
    paired,
    floor,
    center: rig.center.toArray(),
    theta: rig.theta,
    el: rig.el,
    radius: rig.radius,
    lift: rig.lift,
    eye: eye.toArray(),
    eyeLevel,
    yaw,
    pitch,
    fov: cam.fov,
    photo: {
      enabled: lens.enabled,
      blur: lens.blur,
      ev: lens.ev,
      focus: lens.focus,
    },
  };
}
function remember() {
  if (director.active || outdoors || onStage || !travel) return;
  memory[view] = pose();
  memory.last = view;
  save("modes", memory);
}
function enter(i: number, id = who, both = false, reset = false, exact = null) {
  locked = pinned = false;
  if (!exact && !director.active) record();
  const old = view;
  gestures.cancelTap();
  if (!exact) remember();
  blend.begin(cam, reset || i === old ? 0.6 : 0.8);
  if (document.pointerLockElement) document.exitPointerLock();
  path = [];
  resetPad();
  keys.clear();
  rig.stop();
  const p = exact || (!reset && memory[i]);
  home();
  view = rig.mode = i;
  who = id;
  paired = both;
  levelsIf(p?.floor ?? 0);
  if (i === 1) {
    rig.lift = 0.84;
    // The longer portrait follow crosses the maple in front of the studio.
    // Frame both desks just below its canopy. Saved poses still win below.
    const studio = both && cam.aspect < .78 && travel.walkers.every(
      w => (w.target ?? w.active)?.key.startsWith("atelier"),
    );
    rig.theta = studio ? .17 : .05;
    rig.el = studio ? .21 : .36;
    rig.radius = 7.9 * Math.max(1, 0.77 / cam.aspect);
    keepFocus = true;
  }
  if (i === 2) {
    eye.set(4, 1.67, 6);
    eyeLevel = 0;
    yaw = pitch = 0;
    cam.fov = 58;
  }
  if (i === 3) {
    rig.center.set(0, 1.7, 0);
    rig.radius = Math.min(340, Math.max(82, 99 / cam.aspect));
    rig.el = 0.46;
  }
  if (i === 4) {
    eye.set(-4, 9, 17);
    yaw = -0.22;
    pitch = -0.34;
    cam.fov = 44;
  }
  if (
    p &&
    p.view === i &&
    Array.isArray(p.center) &&
    Array.isArray(p.eye) &&
    [
      ...p.center,
      ...p.eye,
      p.theta,
      p.el,
      p.radius,
      p.lift,
      p.yaw,
      p.pitch,
      p.fov,
    ].every(Number.isFinite)
  ) {
    rig.center.fromArray(p.center);
    rig.theta = p.theta;
    rig.el = p.el;
    rig.radius = p.radius;
    rig.lift = p.lift;
    eye.fromArray(p.eye);
    eyeLevel = p.eyeLevel;
    yaw = p.yaw;
    pitch = p.pitch;
    cam.fov = p.fov;
    if (exact && p.photo) {
      automatic = false;
      lens.enabled = p.photo.enabled;
      lens.blur = p.photo.blur;
      lens.ev = p.photo.ev;
      lens.focus = p.photo.focus;
    }
    if (i === 2 && !travel.plan.clear(point(eye.x, eye.z, eyeLevel))) {
      eye.set(4, 1.67, 6);
      eyeLevel = 0;
    }
  }
  if (i === 2) levelsIf(0);
  cam.updateProjectionMatrix();
  if (i === 1) rig.center.copy(folk[id].p.position).add(V(0, rig.lift, 0));
  show(-1);
  hint();
}
function hint(force = false) {
  if ((director.active || lens.enabled || memory.noHelp) && !force) return;
  const key = "seen" + view + rig.device;
  if (!force && memory[key]) return;
  memory[key] = true;
  const mobile = rig.device === "touch";
  toast(
    [
      mobile ? "拖动平移 · 双指旋转或俯仰" : "拖动平移 · 右键环绕 · 滚轮缩放",
      "环绕 " + names[who] + " · 双指上下调构图 · 双击空地退出",
      mobile
        ? "左下按住移动 · 滑动环顾 · 双击地面行走"
        : "WASD 行走 · 拖动环顾 · 双击地面行走",
      "拖动环绕 · 缩放看全庭",
      mobile
        ? "左下移动 · 滑动环顾 · 镜头菜单升降"
        : "WASD 飞行 · Q/E 升降 · 拖动环顾",
    ][view],
  );
}
function selectAt(x, y, double) {
  ray.setFromCamera(
    new T.Vector2((x * 2) / innerWidth - 1, 1 - (y * 2) / innerHeight),
    cam,
  );
  const hit = ray.intersectObjects(
    folk.filter((a) => a.p.visible).map((a) => a.p),
    true,
  )[0];
  if (hit) {
    const id = folk.findIndex((a) => a.p.getObjectById(hit.object.id));
    if (double) follow(id);
    else {
      who = id;
      show(1);
    }
    return;
  }
  if (!double) return;
  if (view === 1) return enter(0);
  const q = rig.ground(
    x,
    y,
    (view === 2 ? eyeLevel : floor === 2) ? 4.53 : 0.15,
  );
  if (!q) return;
  if (view === 2) {
    const dest = travel.plan.closest(point(q.x, q.z, eyeLevel), 1);
    path =
      (dest && travel.plan.path(point(eye.x, eye.z, eyeLevel), dest)) || [];
    toast(path.length ? "开始步行 · 手动移动可取消" : "请选择可到达的地面");
  } else if (view === 0) {
    record();
    pinned = false;
    blend.begin(cam, 0.6);
    rig.center.copy(q);
    rig.radius = Math.min(rig.radius, 18);
  }
}
function walk(dt) {
  let x = +keys.has("d") - +keys.has("a") + joyX,
    z = +keys.has("s") - +keys.has("w") + joyY;
  const flight = view === 4;
  yaw += (+keys.has("arrowleft") - +keys.has("arrowright")) * dt;
  if (!flight) yaw += (+keys.has("q") - +keys.has("e")) * dt;
  const delta = V(x, 0, z)
    .clampLength(0, 1)
    .applyAxisAngle(V(0, 1, 0), yaw)
    .multiplyScalar(dt * (flight ? 8 : 3));
  if (x || z) path = [];
  if (flight) {
    eye.add(delta);
    eye.y = clamp(eye.y + (+keys.has("e") - +keys.has("q")) * dt * 6, 0.45, 65);
    eye.x = clamp(eye.x, -53, 53);
    eye.z = clamp(eye.z, -45, 45);
  } else {
    if (path.length) {
      const p = path[0];
      delta.set(p.x - eye.x, 0, p.z - eye.z).clampLength(0, dt * 3);
    }
    const before = eye.clone();
    if (delta.lengthSq())
      for (let k = 0; k < 4; k++)
        for (const axis of ["x", "z"]) {
          const step = travel.plan.step(
            point(eye.x, eye.z, eyeLevel),
            eye.x + (axis === "x" ? delta.x / 4 : 0),
            eye.z + (axis === "z" ? delta.z / 4 : 0),
          );
          if (
            !step ||
            (!step.l &&
              Math.abs(step.z + 5) < 0.54 &&
              Math.abs(step.x - 4) < 1.33 &&
              openness < 0.82)
          )
            continue;
          eyeLevel = step.l;
          eye.set(step.x, travel.plan.height(step) + 1.54, step.z);
        }
    if (path.length) {
      if (Math.hypot(path[0].x - eye.x, path[0].z - eye.z) < 0.06) path.shift();
      else if (dt > 0 && before.distanceTo(eye) < 0.0001) {
        path = [];
        toast("通道被阻挡，请检查门或家具");
      }
    }
  }
  cam.position.copy(eye);
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  cam.updateMatrixWorld();
}
function renderRig(dt) {
  rig.mode = view;
  if (view === 2 || view === 4) walk(dt);
  else {
    if (!gestures.busy()) rig.coast(dt);
    rig.theta += (+keys.has("e") - +keys.has("q")) * dt;
    const x = +keys.has("d") - +keys.has("a"),
      z = +keys.has("s") - +keys.has("w");
    if (view === 0 && (x || z)) rig.pan(-x * dt * 350, -z * dt * 350);
    let fit = 0;
    if (view === 1) {
      const u = folk[who].p.position.clone(),
        other = folk[1 - who].p.position,
        dist = other.distanceTo(u);
      const w = travel.walkers[who];
      if (paired) {
        u.lerp(other, 0.5);
        fit = Math.min(
          350,
          ((dist + 2.2) * 0.53) /
            (Math.tan((cam.fov * Math.PI) / 360) * Math.min(1, cam.aspect)),
        );
      }
      levelsIf(
        paired && Math.abs(other.y - folk[who].p.position.y) > 2
          ? 2
          : u.y > 3.1 || w.pos.l
            ? 2
            : wingAt(u.x, u.z, 1.4) >= 0 ||
                covered(u.x, u.z) ||
                (u.z < -0.5 && u.x > -9)
              ? 1
              : 0,
      );
      u.y += rig.lift - (w.active?.mode === "lie" ? 0.55 : 0);
      rig.center.lerp(u, keepFocus ? 1 : 1 - Math.exp(-dt * 12));
      keepFocus = false;
    }
    const selected = rig.radius;
    rig.radius = Math.max(fit, selected);
    rig.draw();
    rig.radius = selected;
  }
  blend.apply(cam);
  const roots =
    view === 1 || (view === 0 && rig.radius < 45)
      ? [base, upper, walls, roof, eaves, garden, ...items]
      : [];
  cover.update(cam, rig.center, roots, dt, view, autoSubjects);
}

window.addEventListener("pagehide", remember);
document.addEventListener("mousemove", (e) => {
  if (
    !locked &&
    document.pointerLockElement === canvas &&
    (view === 2 || view === 4)
  )
    rotate(e.movementX, e.movementY);
});
function rotate(dx, dy) {
  const o = rig.settings;
  dx *= o.x ? -1 : 1;
  dy *= o.y ? -1 : 1;
  if (view === 2 || view === 4) {
    yaw -= dx * 0.005 * o.rotate;
    pitch = clamp(pitch - dy * 0.005 * o.rotate, -1.45, 1.45);
  } else rig.rotate(-dx * 0.006, dy * 0.005);
}
function zoomAt(x, y, n) {
  if (view === 2 || view === 4) {
    cam.fov = clamp(cam.fov * Math.exp(n * rig.settings.zoom), 18, 85);
    cam.updateProjectionMatrix();
  } else rig.zoom(x, y, n);
}
const gestures = input(canvas, {
  enabled: () =>
    !outdoors && !!travel && !board.active() && (!locked || onStage),
  begin(e) {
    previousPose = pose();
    rig.mode = view;
    rig.device = e.pointerType === "touch" ? "touch" : "mouse";
    blend.seconds = 0;
    rig.stop();
  },
  drag(dx, dy, b) {
    if (previousPose) {
      record(previousPose);
      previousPose = null;
    }
    pinned = false;
    if (onStage) {
      spin -= dx * 0.009;
      return;
    }
    if (document.pointerLockElement === canvas) return;
    if (view === 0 && b !== 2)
      rig.pan(dx * (rig.settings.x ? -1 : 1), dy * (rig.settings.y ? -1 : 1));
    else rotate(dx, dy);
  },
  two(x, y, dx, dy, angle, scale) {
    if (previousPose) {
      record(previousPose);
      previousPose = null;
    }
    pinned = false;
    if (onStage) return;
    if (view === 1 && dy) {
      rig.lift = clamp(
        rig.lift + dy * 0.009 * (rig.settings.y ? -1 : 1),
        -0.25,
        2.2,
      );
      dy = 0;
    }
    if (angle || dy) rotate(-angle / 0.006, dy);
    if (scale) zoomAt(x, y, scale);
    if (view === 0 && dx && scale) rig.pan(dx * (rig.settings.x ? -1 : 1), 0);
  },
  zoom(x, y, n) {
    if (Math.abs(rig.motion.zoom) < 0.0001) record();
    pinned = false;
    if (!onStage) {
      rig.mode = view;
      blend.seconds = 0;
      zoomAt(x, y, n);
    }
  },
  tap(x, y, double) {
    if (onStage) return;
    if (!double && !editing && !placing && mode !== 2 && panel !== 3 &&
        !readingSlot && !replacing && !document.pointerLockElement) {
      ray.setFromCamera(new T.Vector2(x * 2 / innerWidth - 1, 1 - y * 2 / innerHeight), cam);
      const i = yard.pick(ray, world);
      if (i >= 0 && yard.stroke(i)) {
        const pet = v.pets[i], t = local(language);
        const response = pet.species === "kitten"
          ? t("慢慢眨了眨眼，蹭了蹭你", "blinks slowly and nuzzles you", "がゆっくりまばたきして、すり寄った")
          : t("歪着头，开心地摇起尾巴", "tilts its head and wags its tail", "が首をかしげて、しっぽを振った");
        toast(pet.name + (language === "en" ? " " : "") + response);
        return;
      }
    }
    if ((double || view === 2 || view === 4) && !editing && !placing)
      return selectAt(x, y, double);
    singleTap({ clientX: x, clientY: y });
  },
  hold() {
    if (joystick) pad.hidden = false;
  },
  stick(e, dx, dy, phase) {
    if (phase === "end") {
      resetPad();
      return false;
    }
    if (onStage || e.pointerType !== "touch" || !(view === 2 || view === 4))
      return false;
    if (phase === "start") {
      joystick =
        e.clientX < innerWidth * 0.38 && e.clientY > innerHeight * 0.56;
      pad.style.left = e.clientX + "px";
      pad.style.top = e.clientY + "px";
    }
    if (!joystick) return false;
    if (phase === "move") {
      pad.hidden = false;
      const r = Math.max(36, Math.hypot(dx, dy));
      joyX = dx / r;
      joyY = dy / r;
      (pad.firstElementChild as HTMLElement).style.transform =
        "translate(" + joyX * 30 + "px," + joyY * 30 + "px)";
    }
    return true;
  },
  release() {
    resetPad();
  },
});
function singleTap(e) {
  if (onStage || outdoors || view === 2) return;
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    ),
    cam,
  );
  let q = ray.ray.intersectPlane(
    new T.Plane(V(0, 1, 0), floor === 2 ? -4.53 : -0.15),
    V(),
  );
  if (!q) return;
  if (floor !== 2 && ground(q.x, q.z, 0) > 0.8)
    q = ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), -0.93), V()) || q;
  if (placing) {
    place(kind, q.x, q.z, chosen);
    return;
  }
  if (editing || mode === 2) {
    let hit = ray.intersectObjects(
      items.filter((m) => m.visible),
      true,
    )[0];
    if (hit) {
      chosen = items.indexOf(hit.object.parent);
      return show(3);
    }
  }
  let hit = ray.intersectObjects(
    folk.filter((a) => a.p.visible).map((a) => a.p),
    true,
  )[0];
  if (hit) {
    who = folk.findIndex((a) => a.p.getObjectById(hit.object.id));
    return show(1);
  }
  if (mode === 0) {
    const object = ray.intersectObjects(
      items.filter((m) => m.visible),
      true,
    )[0];
    if (object) {
      let idx = items.indexOf(object.object.parent);
      if (travel.options.some((a) => a.key === "user" + idx)) {
        useItem(names[who], "user" + idx);
        return;
      }
    }
  }
  if (mode === 0 && Math.abs(q.x) < 29 && Math.abs(q.z) < 24) {
    let l = floor === 2 && upstairs(q.x, q.z);
    if (
      !message(
        travel.request(
          who,
          travel.walkers[who].place,
          null,
          point(q.x, q.z, +l),
        ),
      )
    )
      return;
    toast(names[who] + " · 前往选定位置");
  }
}
onkeydown = (e) => {
  if (
    outdoors ||
    onStage ||
    e.target instanceof HTMLInputElement ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  const k = e.key.toLowerCase();
  if (k === "tab" && !e.repeat && panel < 0) {
    e.preventDefault();
    return startDirector();
  }
  if (k === "h" && !e.repeat)
    return hideUI(!document.body.classList.contains("camClean"));
  if (k === "escape" && !e.repeat) {
    if (document.pointerLockElement) return document.exitPointerLock();
    if (document.body.classList.contains("camClean")) return hideUI(false);
    if (panel >= 0) return show(-1);
    if (!locked) return restorePose(recent.pop());
  }
  if (locked) return;
  if (k === " ") {
    e.preventDefault();
    if (!e.repeat) follow(who, paired);
    return;
  }
  if (!keys.size && "wasdqe".includes(k)) {
    record();
    pinned = false;
    blend.seconds = 0;
  }
  keys.add(k);
};
onkeyup = (e) => keys.delete(e.key.toLowerCase());
onblur = () => keys.clear();
$("#move").onpointerdown = (e) => {
  let el = e.target as HTMLElement;
  if (el.dataset.a === "key") {
    el.setPointerCapture(e.pointerId);
    keys.add("wasd"[+el.dataset.i]);
  }
};
$("#move").onpointerup = $("#move").onpointercancel = () => keys.clear();
let nextHud = 0,
  lastPlan = "",
  lastThought = "";
let last = performance.now(),
  elapsed = 0,
  time = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (
    film?.busy() ||
    document.hidden ||
    !boot.hasViewport() ||
    !travel ||
    readingSlot ||
    replacing
  ) {
    last = now;
    return;
  }
  const area = board.active()
    ? "seasons"
    : outdoors
      ? "island"
      : onStage
        ? screening
          ? "film"
          : "studio"
        : "home";
  try {
    if (
      !display.begin(
        now,
        area,
        (board.active() ? board.paused() : onStage && paused) || clip.active(),
      )
    ) {
      last = now;
      return;
    }
    drawWorld(now);
    display.finish(now);
    if (homecoming.pending && display.report().ready) {
      const reply = homecoming.take(travel, canWelcome(), language);
      if (reply && !msg.firstElementChild && (!msg.textContent || msg.textContent === v.logs[0]))
        toast(reply);
    }
  } catch (e) {
    console.warn("Frame error", e instanceof Error ? e.message : "unknown");
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    stillStamp = "";
    display.recover("frame-error");
    last = now;
  }
}
function drawWorld(now: number) {
  let real = Math.min(10, Math.max(0, now - last) / 1000),
    dt = Math.min(0.12, real);
  last = now;
  const date = new Date();
  if (v.chronicle?.today !== date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate())
    openCalendar(v, date, false);
  const filming = takingPicture();
  travel.rhythm.filming = filming;
  setHouseholdFilming(v, filming || editing || placing);
  if (outdoors) {
    island.frame(renderer, real, lens);
    sound.update(travel, { x: 0, y: 1, z: 40 }, now / 1000);
    return;
  }
  if (board.active()) {
    const { list, time: at } = board.frame(real);
    const stamp = "season/" + [at, canvas.width, canvas.height].join("/");
    if (board.paused() && stamp === stillStamp && display.report().ready)
      return;
    stillStamp = stamp;
    terrace.pose(
      list,
      at,
      innerWidth / innerHeight,
      !budget.tier,
      budget.tier === 2,
    );
    // Off-axis preview keeps the subjects above the editing controls.
    // Stills and recordings always use the full composition.
    const lift = board.reframe();
    if (lift) {
      theater.cam.projectionMatrix.elements[9] -= lift;
      theater.cam.projectionMatrixInverse
        .copy(theater.cam.projectionMatrix)
        .invert();
    }
    terrace.lens.render(renderer, theater.scene, theater.cam);
    return;
  }
  if (onStage && paused) {
    // A preserved backbuffer lets paused inspection use no new draw calls.
    const stamp = [stageClock, spin, zoom, canvas.width, canvas.height].join(
      "/",
    );
    if (stamp === stillStamp && display.report().ready) return;
    stillStamp = stamp;
  }
  if (onStage && screening) {
    if (!paused) stageClock = (stageClock + Math.min(0.35, real) * tempo) % 60;
    const seek = $("#reelTime") as HTMLInputElement;
    if (seek) seek.value = String(stageClock);
    const jump = $("#shotPicker") as HTMLSelectElement;
    if (jump && document.activeElement !== jump)
      jump.selectedIndex = shotNumber();
    const tc = $("#timecode");
    if (tc) tc.textContent = filmTime(stageClock);
    const rc = renderer.getSize(new T.Vector2()),
      width = Math.min(rc.x, (rc.y * 16) / 9),
      height = (width * 9) / 16;
    renderer.setViewport(
      (rc.x - width) * 0.5,
      (rc.y - height) * 0.5,
      width,
      height,
    );
    renderer.setClearColor(0x111d1e, 1);
    renderer.clear();
    renderer.setScissor(
      (rc.x - width) * 0.5,
      (rc.y - height) * 0.5,
      width,
      height,
    );
    renderer.setScissorTest(true);
    story.render(renderer, stageClock, width, height);
    renderer.setScissorTest(false);
    renderer.setClearColor(0x000000, 0);
    renderer.setViewport(0, 0, rc.x, rc.y);
    return;
  }
  if (onStage) {
    if (!paused) stageClock += Math.min(real, 0.16) * tempo;
    poseStudio(cam.aspect);
    renderer.render(theater.scene, theater.cam);
    return;
  }
  time += dt;
  elapsed += real;
  if (elapsed >= 4) {
    elapsed = 0;
    climate();
    statusLine();
  }
  folk.forEach((a, i) => (travel.walkers[i].hold = a.gesture >= 0));
  const beforeTick = v.mind.elapsed;
  travel.tick(real, openness);
  if (v.weatherClock !== undefined) {
    const held = filming || editing || placing;
    if (advanceSeasonCycle(v, v.mind.elapsed - beforeTick, held, date)) climate();
    lanterns(v, held || !v.speed || v.routine.mode === 2 ? 0 : dt);
  }
  keepsakes.update(v);
  yard.tick(real, editing || placing ? 0 : rate(v), travel.walkers.map(w => w.actual), cam, !budget.tier, {
    hour: hourOf(v), weather: v.weather, opening: openness,
    approaches: travel.walkers.map(w => w.route.slice(0, 12)),
  });
  travel.walkers.forEach((w, i) => sketches[i](items, w, travel.rhythm.elapsed[i]));
  if (now > nextHud) {
    refreshHud();
    if (panel === 1) petStatusLine();
    nextHud = now + 180;
  }
  if (travel.notice) {
    toast(travel.notice);
    travel.notice = "";
  }
  folk.forEach((a, i) => {
    poseResident(a, travel, i, real, time);
    const w = travel.walkers[i], u = a.p.position;
    a.p.visible = !(floor === 1 && u.y > 3.2);
    for (let f of a.fuzz)
      f.visible = view === 1 || cam.position.distanceTo(u) < 18;
    let line = lines[i];
    line.visible = guides && w.route.length > 0 && view !== 2;
    if (line.visible && line.userData.next !== w.route[0]) {
      line.userData.next = w.route[0];
      line.geometry.dispose();
      line.geometry = new T.BufferGeometry().setFromPoints(
        w.route.map((q) => V(q.x, travel.plan.height(q) + 0.08, q.z)),
      );
      line.computeLineDistances();
    }
  });
  physics?.tick(dt * rate(v), folk);
  animateEstate(
    time,
    dt,
    folk,
    cam.position.length(),
    v.door === 0 && yard.doorNear(2.6) ? 1 : v.door,
    view === 2 ? eye : null,
    travel.walkers,
    v.weather,
  );
  outdoorLight(
    time,
    dt,
    currentSeason(v, date),
    v.hour < 0 ? new Date().getHours() : v.hour,
    v.weather,
    sun.position,
  );
  fish.forEach((p, i) => {
    let a = time * (0.214 + 0.009 * i) + i * 0.8;
    p.userData.tick(time);
    p.position.set(
      -6 + Math.sin(a) * (4.8 + i * 0.26),
      0.184,
      7 + Math.cos(a) * 3.55,
    );
    p.rotation.y = Math.atan2(3 * Math.cos(a), -1.38 * Math.sin(a));
    let t = (time * 0.45 + i * 0.126) % 1;
    mist[i].position.set(
      -16 + Math.sin(i * 5) * 2.52 + 0.28 * Math.sin(t * 2 + i),
      0.81 + t * 1.7,
      -8.2 + Math.cos(i * 5) * 1.81,
    );
    mist[i].material.opacity = 0.43 * Math.sin(t * Math.PI);
    mist[i].material.rotation = t + i * 0.61;
    mist[i].scale.setScalar(0.6 + t * (v.season === 4 ? 2.1 : 1.62));
  });
  weatherField.tick(time, budget.tier);
  direct(now, dt);
  autoSubjects.length = 0;
  if (!locked && !(director.active && director.style === 3)) {
    if (director.active && view === 1 && !pinned) {
      for (let i = 0; i < folk.length; i++) {
        if (!paired && who !== i) continue;
        const subject = residentSubjects[i];
        const activity = travel.walkers[i].active;
        subject.position.copy(folk[i].p.position);
        subject.position.y += activity?.mode === "lie" ? 0.3 : 0.9;
        // The work light and the drawing tablet share a mesh with the chair.
        subject.clearance = activity?.key.startsWith("atelier") ? 1.8 : 0.48;
        autoSubjects.push(subject);
      }
    }
    renderRig(dt);
    if (
      !Number.isFinite(cam.position.length()) ||
      cam.position.y < 0.1 ||
      cam.position.length() > 410
    ) {
      if (lastGood) restorePose(lastGood);
      else home();
      blend.seconds = 0;
      renderRig(0);
    } else if (!blend.seconds) lastGood = pose();
  }
  details(travel, time, dt);
  westLight.intensity = lights[13].intensity;
  const focus =
    view === 1
      ? travel.walkers[who].actual
      : view === 2 || view === 4
        ? eye
        : view === 3
          ? { x: -6, y: 1, z: 7 }
          : control.target;
  updateLights(focus);
  lens.roomLight.set(0, 0, 0, 0);
  if (budget.tier && focus.y < 4.42) {
    const wing = wingAt(focus.x, focus.z);
    if (wing === 0 || wing === 1) {
      const watts = lights[10 + wing].intensity;
      lens.roomLight.set(wing === 1 ? 2 : 3, 0, 0, 0.036 * Math.sqrt(watts));
    } else if (
      !v.weather &&
      !document.body.classList.contains("night") &&
      Math.abs(focus.x - 12) < 4 &&
      Math.abs(focus.z + 2.5) < 2.5
    ) {
      lens.roomLight.set(
        1,
        sun.position.x / sun.position.z,
        sun.position.y / sun.position.z,
        0.063,
      );
    }
  }
  sound.update(travel, focus, time);
  projectFilm(
    time,
    travel.walkers.some((w) => w.active?.key.startsWith("film")),
  );
  laundry.visible = !(
    floor === 1 &&
    ((view === 1 &&
      folk[who].p.position.z < -8.2 &&
      folk[who].p.position.x < -3.7) ||
      (!view && control.target.z < -8.2 && control.target.x < -4))
  );
  pendants.visible = !(
    view === 1 ||
    (!view && floor === 1 && cam.position.distanceTo(control.target) < 16)
  );
  for (let a of folk) a.p.visible = !(floor === 1 && a.p.position.y > 3.2);
  pavilionFront.visible = galleryHigh.visible =
    view === 2 || (floor === 0 && view !== 1);
  for (const a of folk) {
    const distance = Math.max(0.2, cam.position.distanceTo(a.p.position));
    a.surfaces.update(
      (canvas.height * cam.projectionMatrix.elements[5]) / distance,
    );
  }
  autofocus(dt);
  if (display.report().ready)
    mirror.render(cam, budget.tier, false, budget.slow > 90);
  lens.render(renderer, scene, cam);
}
function levelsIf(n) {
  if (n !== floor) levels(n);
}
function publicGarden() {
  const { pets: _private, ...data } = hasPrivateDates(v) ? withoutPrivateDates(v) : v;
  return data;
}
async function init() {
  let abandoned = false;
  try {
    db = await withTimeout(
      new Promise<IDBDatabase>((res, rej) => {
        const req = indexedDB.open("QitingEstate3", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("world");
        req.onsuccess = () => {
          if (abandoned) req.result.close();
          else res(req.result);
        };
        req.onerror = () => rej(req.error);
        req.onblocked = () => rej(new Error("blocked"));
      }),
    );
  } catch {
    abandoned = true;
  }
  const firstAbsence = await restore(1);
  $("#islandShot").onclick = (e) => {
    e.stopPropagation();
    if (outdoors) snapshot(true);
  };
  const open = $("#islandOpen") as HTMLButtonElement;
  open.disabled = false;
  open.onclick = () => {
    if (onStage || outdoors) return;
    mirror.release();
    cover.update(cam, rig.center, [], 0, 0);
    island ??= createIsland(
      canvas,
      world,
      () => {
        island.leave();
        outdoors = false;
        resize();
        levels(0);
        climate();
        store();
      },
      store,
    );
    show(-1);
    home();
    levels(0);
    control.enabled = false;
    outdoors = true;
    resize();
    island.enter(v, folk);
  };
  const lastMode = memory[memory.last];
  if (
    lastMode &&
    [0, 1, 2, 3, 4].includes(lastMode.view) &&
    [0, 1].includes(lastMode.who) &&
    !location.hash
  )
    enter(lastMode.view, lastMode.who, lastMode.paired, false, lastMode);
  if (!lastMode && !location.hash) hint();
  ($("#movieDoor") as HTMLButtonElement).disabled = false;
  if (location.hash.includes("seasons")) openMovie();
  else if (location.hash.includes("film")) {
    openStage(-1);
    $("[data-a=reel]").click();
  } else if (location.hash.includes("studio")) openStage(-1);
  else if (location.hash.includes("island")) open.click();
  if (typeof firstAbsence === "number" && !document.hidden)
    homecoming.arrive(travel, firstAbsence, canWelcome());
  ready.length && Promise.all(ready).then(shadow);
  connect(
    () => ({
      ...publicGarden(),
      petStatus: yard.status(),
      positions: folk.map((a) => a.p.position.toArray()),
      sites,
      kinds,
      source: "simulation",
      modes,
      scenes,
      release,
      graphics: display.report(),
      storyboard: board.read(),
      camera: {
        look: lens.look,
        director: director.active,
        style: director.style,
        shot: director.shot,
        locked,
        pinned,
        marks: marks.length,
        recent: recent.length,
        walking: path.length,
        view,
        who,
        paired,
        position: cam.position.toArray(),
        target: rig.center.toArray(),
        radius: rig.radius,
        theta: rig.theta,
        el: rig.el,
        fov: cam.fov,
        recording: clip.active(),
        photo: {
          automatic,
          subject: automatic ? subject : -1,
          enabled: lens.enabled,
          blur: lens.blur,
          ev: lens.ev,
          focus: lens.focus,
        },
      },
      island: outdoors ? island.read() : { active: false },
      audio: sound.state(),
      lake: mirror.report(),
      lighting: lights.map((l, i) => ({
        zone: zones[i],
        intensity: l.intensity,
      })),
      activity: travel.rhythm.label,
      travel: travel.state(),
      interactions: travel.options,
      shared,
      balls: physics?.props.length || 0,
      moves,
    }),
    (name, place) => !outdoors && send(name, place),
    (name, x, z) =>
      !outdoors &&
      kinds.includes(name) &&
      Number.isFinite(x + z) &&
      confirm("Muse 提议在 " + x + ", " + z + " 放置" + name + "，允许？") &&
      place(kinds.indexOf(name), x, z),
    (name, move) => !outdoors && perform(name, moves.indexOf(move)),
    (name, item) => !outdoors && useItem(name, item),
    (key) => !outdoors && together(key),
    (key: string) => !outdoors && setMode(modes.indexOf(key)),
    (key: string) => !outdoors && setScene(scenes.indexOf(key)),
  );
  setInterval(() => {
    if (!document.hidden) store();
  }, 15000);
  onpagehide = () => store();
  // A suspended WebView can miss resize events. Restoring from history
  // can also evict the buffer without changing the size or visibility.
  function resumeDisplay() {
    if (film.busy()) return; // the encoder restores the viewport on exit
    last = performance.now();
    stillStamp = "";
    resize();
    display.recheck();
  }
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) resumeDisplay();
  });
  let hidden = 0;
  document.onvisibilitychange = () => {
    if (document.hidden) display.suspend();
    else resumeDisplay();
    sound.hide(document.hidden);
    if (document.hidden) {
      hidden ||= Date.now();
      store();
    } else if (hidden) {
      const awaySeconds = (Date.now() - hidden) / 1000;
      openCalendar(v, new Date(), false);
      if (
        !outdoors && !suspendAway &&
        awaySeconds > 60 &&
        v.speed &&
        v.routine.mode !== 2
      ) {
        simulate(v, awaySeconds);
        actors();
        if (panel === 7) refreshHud();
      }
      homecoming.arrive(travel, awaySeconds, canWelcome());
      suspendAway = false;
      hidden = 0;
      last = performance.now();
    }
  };
  director.lastInput = performance.now();
  requestAnimationFrame(loop);
}
function tour(i) {
  home();
  if (i === 0) {
    levels(0);
    return;
  }
  let [x, y, z, dx, dy, dz, n] = [
    [0, 0, 0, 0, 0, 0, 0],
    [6, 0.9, -7, 0, 31, 18, 1],
    [6, 4.5, -8, 0, 28, 15, 2],
    [-16, 1, -8, 3, 12, 14, 0],
    [-6, 0.5, 6, -11, 8, 17, 0],
    [0, 2.3, -9, 2, 5, 13, 1],
    [11, 2, -10, -1, 4, 10, 1],
    [-0.7, 5.5, -11.5, 0, 6, 11, 2],
    [12, 5.5, -11.5, 0, 6, 11, 2],
    [0, 1.2, 0, -25, 68, 81, 0],
    [12, 2, -2, 2, 6, 10, 1],
    [-6.7, 2.3, -11.55, 0.3, 4, 9, 1],
    [22, 1.4, -6, 3.25, 5.4, 11.7, 1],
    [12, 1.4, 9.5, 1, 5, 12, 1],
    [-20, 1.2, 5, 2, 7, 14, 1],
    [14, 1.35, 4.55, 8.83, 0.53, 0.07, 0],
    [1.12, 1.06, -1, -2.81, 0.56, 10.86, 0],
    [-6, 1.05, 6.65, 7.42, 0.86, 2.84, 0],
    [12, 1.46, 8.34, 0.43, 1.78, 9.4, 1],
    [11.65, 2.1, -1.59, -6.35, 1.18, 4.32, 0],
  ][i];
  levels(n);
  if (i >= 16) {
    cam.fov = [44, 31, 29, 35][i - 16] + (cam.aspect < 1 ? 12 : 0);
    cam.updateProjectionMatrix();
  }
  control.target.set(x, y, z);
  cam.position
    .copy(control.target)
    .add(
      V(dx, dy, dz).multiplyScalar(
        i >= 15 ? 1 : Math.max(1, (i === 9 ? 1.69 : 1.43) / cam.aspect),
      ),
    );
  control.update();
  rig.sync();
}

$("#tour").innerHTML = [0, 12, 13, 14, 15, 5, 6, 10, 7, 8, 11, 4, 3, 9]
  .map((j, i) =>
    btn(
      [
        "主宅",
        "工作室",
        "茶室",
        "温泉馆",
        "连廊",
        "客厅",
        "厨房",
        "和室",
        "Mochi",
        "Pochi",
        "影院",
        "木桥",
        "温泉",
        "全园",
      ][i],
      "tour",
      j,
    ),
  )
  .join("");
let terrace: ReturnType<typeof veranda>;
film = filmDialog({
  canvas,
  mobile: boot.mobile || boot.safe,
  download,
  begin({ width, height }) {
    if (display.isLost() || !board.active()) throw Error("display unavailable");
    terrace.lens.release();
    renderer.setDrawingBufferSize(width, height, 1);
    if (canvas.width !== width || canvas.height !== height)
      throw Error("canvas size");
  },
  draw(list, seconds, { width, height }) {
    const gl = renderer.getContext();
    if (
      gl.isContextLost() ||
      gl.drawingBufferWidth !== width ||
      gl.drawingBufferHeight !== height
    )
      throw Error("drawing buffer unavailable");
    terrace.pose(
      list,
      seconds,
      width / height,
      false,
      Math.min(width, height) >= 720 && !boot.mobile,
    );
    terrace.lens.render(renderer, theater.scene, theater.cam);
  },
  restore() {
    stillStamp = "";
    last = performance.now();
    if (display.isLost()) return;
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    terrace.lens.release();
    resize();
    display.recheck();
  },
});
const board = storyboard({
  film: (list) => {
    if (exporting || clip.active() || !display.report().ready)
      return board.notify("请等待画面准备完成");
    film.open(list);
  },
  clip,
  download,
  photo: stageStill,
  invalidate: () => {
    stillStamp = "";
  },
  exit: () => {
    terrace.close();
    document.body.classList.remove("editMovie");
    $("#garden").click();
  },
});
function openMovie() {
  if (outdoors || clip.active() || exporting || !travel) return;
  wake();
  openStage(-1);
  terrace ??= veranda(theater, boot.mobile || boot.safe);
  terrace.set.visible = true;
  lens.release();
  document.body.classList.add("editMovie");
  board.open();
  display.suspend();
}
$("#movieDoor").onclick = openMovie;
let story: ReturnType<typeof tableau>,
  screening = false;
let onStage = false,
  theater: ReturnType<typeof studio>,
  showAct = -1,
  stageClock = 0,
  paused = false,
  tempo = 1,
  spin = 0,
  zoom = 1,
  solo = -1;
function perform(name, k) {
  const i = names.indexOf(name);
  if (i < 0 || !Number.isInteger(k) || !moves[k]) return false;
  if (onStage || k === 7) {
    openStage(k === 7 ? -1 : i);
    showAct = k;
    drawStage();
    return true;
  }
  who = i;
  if (travel.walkers[i].active) travel.stop(i);
  let actor = folk[i];
  actor.clock = 0;
  actor.gesture = k;
  follow(i);
  return true;
}
let lightRig = 0,
  stillStamp = "";
function shotNumber() {
  return Math.max(0, cuts.findIndex((t) => t > stageClock) - 1);
}
const rigNames = ["柔光", "暮色", "月光"];
const studioColors = [
  ["#fffefa", "#ebe4db"],
  ["#f4ceb1", "#97564a"],
  ["#526580", "#101b34"],
];
function poseStudio(aspect: number) {
  theater.frame(
    stageClock,
    showAct,
    aspect,
    spin,
    zoom *
      (solo < 0 ? Math.min(1, 0.82 + Math.abs(aspect - 1.5) * 0.25) : 0.79),
    solo,
  );
}
function applyRig() {
  const [center, edge] = studioColors[lightRig];
  document.body.style.setProperty("--studioCenter", center);
  document.body.style.setProperty("--studioEdge", edge);
  document.body.classList.toggle("darkStudio", lightRig !== 0);
  const setup = [
    [
      [0xfff9f6, 1.57],
      [0xfff4e1, 1.69],
      [0xfff9ef, 2.35],
      [0xe0efff, 0.81],
    ],
    [
      [0xffe8db, 1.01],
      [0xffd4a2, 2.05],
      [0xffac64, 4.3],
      [0xc6dfff, 1.12],
    ],
    [
      [0xb5cbff, 0.63],
      [0xffd5b5, 1.06],
      [0x86c0ff, 4.8],
      [0xb0ceff, 0.76],
    ],
  ][lightRig];
  let i = 0;
  for (const light of theater.scene.children)
    if (light instanceof T.Light && i < setup.length) {
      const [color, power] = setup[i++];
      light.color.setHex(color);
      light.intensity = power;
      if (light instanceof T.HemisphereLight)
        light.groundColor.setHex([0xffe2d5, 0xd68065, 0x6b7294][lightRig]);
    }
}
function filmTime(seconds: number) {
  const n = Math.min(1439, Math.floor(seconds * 24 + 1e-6));
  return [Math.floor(n / 24), n % 24]
    .map((t) => String(t).padStart(2, "0"))
    .join(":");
}
// The film camera always uses the authored 16:9 composition. Studio portraits
// follow the orientation of the screen. Re-render the exact pose only once.
function stageStill() {
  if (clip.active() || exporting || display.isLost()) return;
  const seasonal = board.active(),
    border = seasonal ? 24 : 0;
  const portrait = !screening && innerWidth < innerHeight;
  const w = (portrait ? 1080 : 1280) / (boot.mobile || !budget.tier ? 2 : 1),
    h = (portrait ? 1280 : 1080) / (boot.mobile || !budget.tier ? 2 : 1);
  const out = document.createElement("canvas");
  out.width = portrait ? 2160 : 3840;
  out.height = portrait ? 3840 : 2160;
  const ctx = out.getContext("2d"),
    old = renderer.getSize(new T.Vector2()),
    ratio = renderer.getPixelRatio(),
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const n = Math.min(1439, Math.floor(stageClock * 24 + 1e-6));
  const title = seasonal
    ? "Seasons-" + Date.now()
    : screening
      ? "Lakeside-" + String(n).padStart(4, "0")
      : (names[solo] || "Duo") + "-" + Date.now();
  const status = $("#stageStatus");
  const note = (msg: string) => {
    if (seasonal) return board.notify(msg);
    status.textContent = msg;
  };
  try {
    if (!ctx) throw Error("canvas");
    renderer.setDrawingBufferSize(w + 2 * border, h + 2 * border, 1);
    renderer.setClearColor(0x000000, 0);
    if (seasonal) {
      const { list, time } = board.current();
      terrace.pose(
        list,
        time,
        out.width / out.height,
        false,
        budget.tier === 2,
      );
      terrace.lens.blur *= 2;
    } else if (screening) {
      stageClock = n / 24;
      story.render(renderer, stageClock, 16, 9);
    } else {
      poseStudio(out.width / out.height);
      const bg = ctx.createRadialGradient(
        out.width * 0.53,
        out.height * 0.4,
        0,
        out.width * 0.53,
        out.height * 0.4,
        Math.hypot(out.width * 0.53, out.height * 0.6),
      );
      studioColors[lightRig].forEach((color, i) => bg.addColorStop(i, color));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    const view = screening ? story : theater;
    const camera = view.cam.clone();
    for (let y = 0; y < out.height; y += h)
      for (let x = 0; x < out.width; x += w) {
        camera.setViewOffset(
          out.width,
          out.height,
          x - border,
          y - border,
          w + border * 2,
          h + border * 2,
        );
        if (seasonal) terrace.lens.render(renderer, view.scene, camera);
        else renderer.render(view.scene, camera);
        if (renderer.getContext().isContextLost()) throw Error("context");
        ctx.drawImage(canvas, border, border, w, h, x, y, w, h);
      }
    note("正在生成 4K 照片…");
    exporting = true;
    out.toBlob((blob) => {
      exporting = false;
      out.width = out.height = 1;
      if (!blob) return note("未能生成照片，请关闭其他页面后重试");
      download(blob, "Qiting-" + title + ".png");
      note("");
    });
  } catch {
    exporting = false;
    note("照片生成失败，请尝试释放设备内存");
  } finally {
    if (seasonal) terrace.lens.release();
    renderer.setClearColor(clear, alpha);
    renderer.setDrawingBufferSize(old.x, old.y, ratio);
    stillStamp = "";
    display.suspend();
    last = performance.now();
  }
}
function openStage(i) {
  mirror.release();
  if (board.active()) {
    board.close();
    terrace.close();
    document.body.classList.remove("editMovie");
  }
  screening = false;
  document.body.classList.remove("screening");
  if (!theater) {
    theater = studio(boot.safe ? 0.36 : boot.mobile ? 0.52 : 1.06);
    theater.scene.environment = probe();
    theater.scene.environmentIntensity = 0.22;
  }
  show(-1);
  control.enabled = false;
  onStage = true;
  applyRig();
  solo = i;
  showAct = -1;
  spin = 0;
  zoom = 1;
  paused = false;
  tempo = 1;
  stageClock = 0;
  document.body.classList.add("studio");
  drawStage();
}
function drawStage() {
  stillStamp = "";
  $("#shotPicker")?.remove();
  document.body.classList.toggle("screening", screening);
  if (screening) {
    const shots = document.createElement("select");
    shots.id = "shotPicker";
    shots.setAttribute("aria-label", "选择短片镜头");
    for (let i = 0; i < shotNames.length; i++)
      shots.add(
        new Option(
          String(i + 1).padStart(2, "0") + "  /  " + shotNames[i],
          String(i),
        ),
      );
    shots.selectedIndex = shotNumber();
    shots.onchange = () => {
      const i = shots.selectedIndex;
      stageClock = cuts[i];
      shots.blur();
      stillStamp = "";
      const slider = $("#reelTime") as HTMLInputElement;
      slider.value = String(stageClock);
      $("#timecode").textContent = filmTime(stageClock);
    };
    $("#top").append(shots);
    $("#actions").innerHTML =
      '<input type="range" aria-label="短片进度" id="reelTime" min="0" max="59.96" step="any" value="' +
      stageClock +
      '"><output id="timecode" aria-label="秒和帧">' +
      filmTime(stageClock) +
      "</output>";
    $("#reelTime").oninput = (e) => {
      stageClock = +(e.target as HTMLInputElement).value;
    };
    $("#tools").innerHTML =
      btn("回到剧场", "reel") +
      btn(paused ? "继续" : "暂停", "pause") +
      btn(tempo === 1 ? "慢放" : "原速", "slow") +
      btn("重播", "again") +
      btn("4K 定格", "still") +
      (paused
        ? '<div class="stepFilm">' +
          btn("上一帧", "priorFrame") +
          btn("下一帧", "nextFrame") +
          "</div>"
        : "");
    return;
  }
  $("#cast").innerHTML = choices(["双人", ...names], "cast", solo + 1);
  $("#actions").innerHTML = choices(["连播", ...moves], "play", showAct + 1);
  $("#tools").innerHTML =
    btn(paused ? "继续" : "暂停", "pause") +
    btn(tempo === 1 ? "慢放" : "原速", "slow") +
    btn("−", "less") +
    btn("＋", "more") +
    btn("正面", "front") +
    btn("灯光 · " + rigNames[lightRig], "rigLight") +
    btn("4K 定格", "still") +
    btn("湖畔一日 · 60 秒", "reel") +
    btn("四季映画", "seasons");
}
$("#launch").onclick = () => openStage(-1);
$("#stage").onclick = (e) => {
  let el = (e.target as HTMLElement).closest("button");

  if (!el) return;
  let i = Number(el.dataset.i);
  switch (el.dataset.a) {
    case "seasons":
      return openMovie();
    case "priorFrame":
    case "nextFrame": {
      const index =
        Math.floor(stageClock * 24 + 1e-6) +
        (el.dataset.a === "priorFrame" ? -1 : 1);
      stageClock = Math.min(1439, Math.max(0, index)) / 24;
      paused = true;
      break;
    }
    case "still":
      paused = true;
      stageStill();
      break;
    case "rigLight":
      lightRig = (lightRig + 1) % 3;
      applyRig();
      break;
    case "reel":
      screening = !screening;
      if (screening) story ??= tableau(innerWidth < 680 ? 0.34 : 0.64);
      stageClock = 0;
      paused = false;
      tempo = 1;
      break;
    case "again":
      stageClock = 0;
      paused = false;
      break;
    case "garden":
      if (board.active()) {
        board.close();
        terrace.close();
        document.body.classList.remove("editMovie");
      }
      screening = false;
      document.body.classList.remove("studio", "screening", "darkStudio");
      onStage = false;
      home();
      levels(0);
      toast("点选 Mochi 或 Pochi 查看动作");
      return;
    case "cast":
      solo = i - 1;
      if (solo !== -1 && showAct === 7) showAct = 0;
      spin = 0;
      zoom = 1;
      break;
    case "play":
      showAct = i - 1;
      if (showAct === 7) solo = -1;
      stageClock = 0;
      paused = false;
      break;
    case "pause":
      paused = !paused;
      break;
    case "front":
      spin = 0;
      zoom = 1;
      break;
    case "slow":
      tempo = tempo === 1 ? 0.45 : 1;
      break;
    case "less":
      zoom = Math.max(0.65, zoom - 0.15);
      break;
    case "more":
      zoom = Math.min(1.85, zoom + 0.15);
      break;
  }
  drawStage();
};
init().catch(() =>
  boot.show(
    "init",
    "庭院启动中断",
    "请尝试轻量模式。原有存档不会被此操作清除。",
  ),
);
