import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { landscape } from "./island-land";
import { sights } from "./island-sights";
import { length, trail, stops, wrap, seasons, elevation } from "./island-map";
import { log, State } from "./life";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { sin, cos, min, max, PI } = Math;
const up = V(0, 1, 0);
function direction(s: number) {
  const v = trail(s + 1).sub(trail(s - 1));
  return Math.atan2(v.x, v.z);
}
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
export function createIsland(
  canvas: HTMLCanvasElement,
  world: T.Group,
  exit: () => void,
  save: () => void,
) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(38, 1, 0.12, 6800);
  const orbit = new OrbitControls(cam, canvas);
  orbit.enablePan = false;
  orbit.screenSpacePanning = false;
  orbit.maxPolarAngle = 1.465;
  orbit.enabled = false;
  const sky = new T.HemisphereLight(0xfff8eb, 0xe2dada, 1.78),
    sun = new T.DirectionalLight(0xffeed2, 2.1);
  sun.position.set(-38, 47, 25);
  scene.add(sky, sun);
  scene.background = new T.Color(0xffefcf);
  scene.fog = new T.Fog(0xffefcf, 110, 450);
  const land = new T.Group();
  scene.add(land);
  const terrain = landscape(land),
    animate = sights(land);
  const proxy = new T.Group();
  land.add(proxy);
  for (const [x, z, w, d, h] of [
    [3, -7, 26, 14, 9],
    [-20, 5, 9, 10, 4],
    [12, 9, 9, 8, 4],
    [22, -6, 9, 10, 4],
  ]) {
    const wall = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshLambertMaterial({ color: 0xffedcc }),
    );
    wall.position.set(x, h / 2, z);
    proxy.add(wall);
    const roof = new T.Mesh(
      new T.ConeGeometry(1, 4, 4),
      new T.MeshLambertMaterial({ color: 0x374760 }),
    );
    roof.geometry.rotateY(PI / 4);
    roof.scale.set((w + 3) * 0.71, 1, (d + 3) * 0.71);
    roof.position.set(x, h + 1, z);
    proxy.add(roof);
  }
  const shade = [0, 1].map(() => {
    const o = new T.Mesh(
      new T.CircleGeometry(0.65, 24),
      new T.MeshBasicMaterial({
        color: 0x3f3125,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    o.rotation.x = -PI / 2;
    scene.add(o);
    return o;
  });
  const dust = new Float32Array(280 * 3),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(dust, 3));
  const flakes = new T.Points(g, new T.PointsMaterial({ size: 0.095 }));
  flakes.frustumCulled = false;
  scene.add(flakes);
  let poseBearing = 0;
  let active = false,
    overview = true,
    station = 2,
    s = stops[2].s,
    clock = 0,
    walking = false,
    pace = 1,
    waterUntil = -1;
  let worldParent: T.Object3D, people: any[], v: State;
  const bar = $("#islandUI"),
    slider = $("#trailProgress") as HTMLInputElement;
  const nodes = stops
    .map((t, i) => '<button data-stop="' + i + '">' + t.name + "</button>")
    .join("");
  $("#islandStops").innerHTML = '<button data-stop="-1">全岛</button>' + nodes;
  $("#islandPins").innerHTML = stops
    .map((t, i) => '<button data-stop="' + i + '">' + t.name + "</button>")
    .join("");
  slider.max = String(length);
  function season() {
    return v.season || Math.floor(((new Date().getMonth() + 10) % 12) / 3) + 1;
  }
  function night() {
    const hour = v.hour < 0 ? new Date().getHours() : v.hour;
    return hour >= 19 || hour < 6;
  }
  function labels() {
    const d = stops[station],
      level = v.islandGarden ?? 0;
    $("#islandName").textContent = overview
      ? "栖庭岛"
      : walking || station < 0
        ? "环岛小径"
        : d.tag;
    $("#walkIsland").textContent = walking ? "停下看景" : "一起散步";
    $("#paceIsland").textContent = pace + "×";
    ($("#waterBed") as HTMLButtonElement).disabled =
      season() === 4 || clock < waterUntil;
    $("#waterBed").hidden = overview || station !== 1 || walking;
    $("#waterBed").textContent =
      season() === 4
        ? "冬季休眠"
        : level === 3
          ? "采花留念"
          : "浇水 " + level + "/3";
    $("#seasonIsland").textContent =
      seasons[season()] + " · " + ["晴", "雨", "雪"][v.weather];
    $("#hourIsland").textContent = night()
      ? "夜晚"
      : v.hour === 17
        ? "黄昏"
        : "白昼";
    $("#islandPins").hidden = !overview;
    bar.querySelectorAll<HTMLElement>("#islandStops button").forEach((b) => {
      b.setAttribute(
        "aria-pressed",
        String(+b.dataset.stop === (overview ? -1 : station)),
      );
    });
  }
  function position() {
    // The overview behaves like the estate map. Stops remain anchored to the trail.
    orbit.enablePan = overview;
    orbit.zoomToCursor = overview;
    orbit.touches.ONE = overview ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    orbit.touches.TWO = overview ? T.TOUCH.DOLLY_ROTATE : T.TOUCH.DOLLY_PAN;
    orbit.mouseButtons.LEFT = overview ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    orbit.mouseButtons.RIGHT = T.MOUSE.ROTATE;
    const p = trail(s);
    p.y += station === 4 ? 1.7 : station === 2 ? 1.65 : 1.28;
    if (overview) {
      orbit.minDistance = 165;
      orbit.maxDistance = 5300;
      orbit.target.set(0, 4, 65);
      cam.position.copy(
        V(-0.21, 1, 0.67)
          .normalize()
          .multiplyScalar(max(1750, 1580 / cam.aspect)),
      );
      cam.near = 2;
    } else {
      const d = stops[station];
      cam.near = 0.12;
      orbit.minDistance = 3;
      orbit.maxDistance = 90;
      orbit.target.copy(p);
      const off = d
        ? V(d.dx, d.dy, d.dz)
        : V(-8 * sin(direction(s)), 4, -8 * cos(direction(s)));
      poseBearing = Math.atan2(off.x, off.z);
      cam.position.copy(p).add(off.multiplyScalar(max(1, 0.7 / cam.aspect)));
    }
    cam.updateProjectionMatrix();
    orbit.update();
  }
  function visit(i: number) {
    overview = i === -1;
    walking = false;
    waterUntil = -1;
    if (!overview) {
      station = i;
      s = stops[i].s;
    }
    position();
    labels();
  }
  function resize() {
    cam.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (active) position();
  }
  slider.oninput = () => {
    overview = walking = false;
    station = -1;
    s = Number(slider.value);
    waterUntil = -1;
    position();
    labels();
  };
  bar.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.stop !== undefined) {
      visit(+b.dataset.stop);
      return;
    }
    switch (b.id) {
      case "islandExit":
        exit();
        return;
      case "seasonIsland":
        v.season = (season() % 4) + 1;
        break;
      case "hourIsland":
        v.hour = night() ? 13 : v.hour === 17 ? 21 : 17;
        break;
      case "weatherIsland":
        v.weather = (v.weather + 1) % 3;
        break;
      case "paceIsland":
        pace = pace === 1 ? 3 : pace === 3 ? 8 : 1;
        break;
      case "walkIsland":
        if (!walking) {
          overview = false;
          station = -1;
          position();
        } else {
          const tangent = trail(s + 0.5).sub(trail(s - 0.5));
          poseBearing = Math.atan2(tangent.x, tangent.z);
        }
        walking = !walking;
        waterUntil = -1;
        break;
      case "waterBed":
        if (
          station !== 1 ||
          overview ||
          walking ||
          season() === 4 ||
          clock < waterUntil
        )
          return;
        if (v.islandGarden === 3) {
          v.islandGarden = 0;
          log(v, "Mochi 和 Pochi 在东坡花圃采了一束花。");
        } else {
          v.islandGarden = (v.islandGarden ?? 0) + 1;
          waterUntil = clock + 1.25;
          (b as HTMLButtonElement).disabled = true;
          if (v.islandGarden === 3)
            log(v, "Mochi 和 Pochi 一起浇灌的花圃开花了。");
        }
        break;
      default:
        return;
    }
    labels();
    if (
      ["seasonIsland", "hourIsland", "weatherIsland", "waterBed"].includes(b.id)
    )
      save();
  };
  const pins = Array.from(
    bar.querySelectorAll<HTMLElement>("#islandPins button"),
  );
  const read = () => ({
    active,
    overview,
    station: overview ? "全岛" : (stops[station]?.name ?? "环岛小径"),
    walking,
    pace,
    meters: Math.round(s),
    length: Math.round(length),
    garden: v?.islandGarden ?? 0,
    season: v ? season() : 0,
    ...terrain.stats(),
  });
  return {
    read,
    resize,
    enter(state: State, actors: any[]) {
      v = state;
      people = actors;
      active = true;
      orbit.enabled = true;
      worldParent = world.parent;
      scene.add(world);
      for (const actor of people) scene.add(actor.p);
      document.body.classList.add("island");
      bar.hidden = false;
      resize();
      visit(-1);
    },
    leave() {
      active = walking = false;
      orbit.enabled = false;
      bar.hidden = true;
      terrain.update(V(0, 1800, 0), season(), clock, night());
      world.visible = true;
      worldParent.add(world);
      for (const actor of people) world.add(actor.p);
      document.body.classList.remove("island");
    },
    frame(renderer: T.WebGLRenderer, real: number) {
      const dt = min(0.35, real);
      clock += dt;
      const waterButton = $("#waterBed") as HTMLButtonElement;
      waterButton.disabled = clock < waterUntil || season() === 4;
      if (walking) {
        const old = trail(s),
          angle = direction(s);
        s = wrap(s + dt * 1.48 * pace);
        const offset = cam.position
          .clone()
          .sub(orbit.target)
          .applyAxisAngle(up, direction(s) - angle);
        orbit.target.add(trail(s).sub(old));
        cam.position.copy(orbit.target).add(offset);
      }
      if (!overview)
        cam.position.y = Math.max(
          cam.position.y,
          elevation(cam.position.x, cam.position.z) + 1,
        );
      if (overview) {
        const before = orbit.target.clone();
        orbit.target.x = T.MathUtils.clamp(before.x, -465, 465);
        orbit.target.z = T.MathUtils.clamp(before.z, -465, 465);
        cam.position.add(orbit.target).sub(before);
      }
      orbit.update();
      const dark = night(),
        seasonId = season(),
        late = v.hour === 17;
      const fog = scene.fog as T.Fog;
      const skyColor = dark
        ? 0x152944
        : late
          ? 0xffdbad
          : v.weather
            ? 0xc6d4d9
            : 0xc8e3e1;
      fog.color.set(skyColor);
      (scene.background as T.Color).set(skyColor);
      fog.near = overview ? 1450 + cam.position.length() * 0.5 : 70;
      fog.far = overview ? 5400 : 450;
      sky.intensity = dark ? 1.45 : 1.8;
      sky.color.set(dark ? 0xa9c8ff : 0xfffbef);
      const storm = seasonId === 2 && v.weather === 1;
      const lightning =
        storm && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? Math.pow(max(0, cos(0.49 * clock + 2.1)), 160) * 0.95
          : 0;
      sun.intensity = (dark ? 0.85 : v.weather === 1 ? 1.3 : 2.15) + lightning;
      sun.color.set(late ? 0xffad66 : dark ? 0x97caff : 0xffeace);
      terrain.update(cam.position, seasonId, clock, dark);
      animate(
        clock,
        seasonId,
        v.islandGarden ?? 0,
        clock < waterUntil,
        cam.position,
      );
      world.visible = cam.position.length() < 105;
      proxy.visible = !world.visible;
      const center = trail(s);
      for (let i = 0; i < 2; i++) {
        const a = people[i],
          side = i ? -0.92 : 0.92;
        a.p.visible = shade[i].visible = !overview;
        if (overview) continue;
        const heading = walking
          ? trail(s + 0.5).sub(center)
          : cam.position.clone().sub(center);
        const bearing = walking
          ? Math.atan2(heading.x, heading.z)
          : poseBearing;
        const angle = clock < waterUntil ? PI / 2 : bearing;
        const p = walking
          ? trail(s, side)
          : center.clone().add(V(cos(bearing) * side, 0, -sin(bearing) * side));
        p.y = elevation(p.x, p.z) + 0.13;
        a.p.position.copy(p);
        a.p.rotation.y = angle;
        shade[i].position.copy(p);
        shade[i].position.y += 0.005;
        const act = walking ? 1 : clock < waterUntil ? 3 : 0;
        a.pose(
          act,
          walking
            ? (s / 0.78) % 1
            : act === 3
              ? (clock - waterUntil + 1.25) * 2.4
              : (clock + 0.44 * i) % 4,
        );
        a.contact(
          "",
          0,
          clock + i * 0.36,
          (x, z) =>
            elevation(
              p.x + x * cos(angle) + z * sin(angle),
              p.z - x * sin(angle) + z * cos(angle),
            ) -
            p.y +
            0.13,
          walking,
        );
        for (const f of a.fuzz) f.visible = cam.position.distanceTo(p) < 17;
      }
      const glow = dark && seasonId === 2 && !v.weather;
      flakes.visible = !overview && (!!v.weather || seasonId !== 2 || dark);
      if (flakes.visible) {
        flakes.material.color.set(
          glow
            ? 0xfff583
            : v.weather === 1
              ? 0xa5d3e4
              : v.weather === 2 || seasonId === 4
                ? 0xf7ffff
                : seasonId === 3
                  ? 0xff9725
                  : 0xffc3c9,
        );
        flakes.material.size = glow ? 0.112 : v.weather === 1 ? 0.048 : 0.085;
        for (let j = 0; j < dust.length; j += 3) {
          dust[j] = sin(j * 1.91) * 11 + sin(clock + j) * 0.62;
          dust[j + 1] = glow
            ? 1.1 + sin(j + clock) * 0.72
            : 10 - ((j * 0.77 + clock * (v.weather === 1 ? 7 : 0.71)) % 10);
          dust[j + 2] = cos(j * 4.7) * 11;
        }
        flakes.position.copy(center);
        g.attributes.position.needsUpdate = true;
      }
      slider.value = String(s);
      $("#islandDist").textContent = overview
        ? "约 1 km × 1 km"
        : Math.round(s) + " / " + Math.round(length) + " m";
      renderer.render(scene, cam);
      if (overview)
        stops.forEach((t, i) => {
          const p = trail(t.s).project(cam);
          pins[i].style.left = (p.x + 1) * 50 + "%";
          pins[i].style.top = (1 - p.y) * 50 + "%";
        });
    },
  };
}
