import * as T from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { State } from "./life";
import { stops } from "./island-map";
import { distance, Forest, Ground, Paths, Spot } from "./roam-nav";
import { Journey, Mode } from "./roam-life";

const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!;
const clamp = T.MathUtils.clamp;
type View = "map" | "follow" | "eye";
const style = `
#islandTools{display:flex;align-items:center;justify-content:center}
#islandUI #roamOpen{background:#a04432;color:#fff9ec}
#islandUI.roaming :is(#islandSteps,#islandStops,#islandTools,#islandPins,#waterBed),#islandUI :is(#roamPad,#roamBox,#roamTags)[hidden]{display:none}
#roamBox{display:grid;justify-items:center;gap:6px;width:100%}
#islandUI #roamBox .paper{display:flex;max-width:100%;align-items:center;justify-content:center;gap:1px}
#islandUI #roamBox button{font-size:13px;padding:9px 12px}
#islandUI #roamBox [hidden]{display:none}
#islandUI #roamBox #roamEnd{color:#9a452c}
#roamNotice{padding:6px 13px;background:#163a35dd;color:#fff9e7;border-radius:16px;font-size:12px;line-height:1.45;text-align:center}
#islandUI #roamPad{position:absolute;bottom:max(28px,calc(env(safe-area-inset-bottom) + 20px));left:4%;border:1px solid #fff9e790;box-shadow:0 1px 16px #0002,inset 0 0 0 9px #fff9e723;background:#1d493d73;width:96px;height:96px;border-radius:50%;display:grid;place-items:center;touch-action:none;pointer-events:auto;cursor:move}
#roamPad i{border-radius:50%;width:39px;height:39px;background:#fff9e7eb;box-shadow:0 3px 8px #0003}
#roamTags span{position:absolute;transform:translate(-50%,-100%);font:600 12px/1.35 system-ui;background:#fff9e7;color:#234e43;box-shadow:0 2px 12px #0003;border-radius:20px;white-space:nowrap;padding:3px 7px}
#roamTags span:first-child{color:#fffcf0;background:#206558}
#roamTags span:last-child{background:#ffdad5}
#roamTags span:after{content:"";position:absolute;left:50%;bottom:-4px;width:7px;height:7px;transform:translateX(-50%) rotate(45deg);background:inherit}
@media(max-width:870px){#islandUI #roamPad{bottom:calc(max(22px,env(safe-area-inset-bottom)) + 151px);width:80px;height:80px}#islandUI #roamBox button{font-size:12px;padding:9px 7px}}
@media(max-width:390px){#islandUI #roamBox button{padding:8px 5px}}
@media(max-height:540px){#islandUI #roamPad{bottom:15px;left:1%;height:68px;width:68px}#islandUI #roamBox button{padding:5px 7px}#roamBox{gap:3px}#roamNotice{padding:3px 8px}}
`;
export function createRoam(
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  orbit: OrbitControls,
  canvas: HTMLCanvasElement,
  town: Ground & { active(): boolean },
  forest: Forest,
  onClose: () => void,
) {
  const ui = $("#islandUI");
  ui.insertAdjacentHTML(
    "beforeend",
    `<style>${style}</style>
    <div id="roamTags" hidden><span>我</span><span>Mochi</span><span>Pochi</span></div>
    <div id="roamPad" role="group" aria-label="拖动摇杆行走" hidden><i></i></div>`,
  );
  $("#islandBottom").insertAdjacentHTML(
    "afterbegin",
    `
    <div id="roamBox" hidden>
      <div id="roamNotice" role="status" aria-live="polite"></div>
      <div class="paper" id="roamDest" hidden>${stops.map((s, i) => '<button data-trip="' + i + '">' + s.name + "</button>").join("")}</div>
      <div class="paper">
        <button data-mode="follow">跟着我</button><button data-mode="invite">过来</button>
        <button data-mode="wander">自由活动</button><button data-mode="wait">停下</button>
        <button id="roamPace">1×</button>
      </div>
      <div class="paper">
        <button data-hiker="0">我</button><button data-hiker="1">Mochi</button><button data-hiker="2">Pochi</button>
        <button id="roamMap">地图</button><button id="roamEye">第一人称</button>
        <button id="roamEnd">回环线</button>
      </div>
    </div>`,
  );
  const paths = new Paths(town, forest);
  const panel = $("#roamBox"),
    pad = $("#roamPad"),
    tags = $("#roamTags"),
    notice = $("#roamNotice");
  let selected = 0,
    view: View = "follow",
    pace = 1,
    journey: Journey | null = null;
  let until = 0,
    yaw = 0,
    pitch = -0.08;
  const keys = new Set<string>(),
    stick = { x: 0, z: 0 };
  const marks = new T.Group();
  scene.add(marks);
  marks.visible = false;
  const rings = [0x4ad8b4, 0xffe2a1, 0xff8caa].map((color) => {
    const ring = new T.Mesh(
      new T.RingGeometry(0.55, 0.72, 36),
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        depthTest: false,
        transparent: true,
        opacity: 0.92,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 8;
    marks.add(ring);
    return ring;
  });
  const target = rings[0].clone();
  marks.add(target);
  const lines = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      color: 0xffefb1,
      depthTest: false,
      transparent: true,
      opacity: 0.8,
    }),
  );
  lines.renderOrder = 7;
  marks.add(lines);
  let lastRoute: Spot[] | null = null,
    lastCount = -1;
  function say(t: string) {
    notice.textContent = t;
    until = performance.now() + 3400;
  }
  function pt(p: Spot, lift: number) {
    return new T.Vector3(p.x, paths.height(p.x, p.z) + lift, p.z);
  }
  function inputReset() {
    stick.x = stick.z = 0;
    $("#roamPad i").style.transform = "";
    keys.clear();
  }
  function focus(mode: View) {
    if (!journey) return;
    inputReset();
    view = mode;
    const overview = mode === "map",
      eye = mode === "eye";
    orbit.enabled = !eye;
    orbit.enablePan = overview;
    orbit.enableRotate = !overview;
    orbit.zoomToCursor = overview;
    orbit.touches.ONE = overview ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    orbit.touches.TWO = overview ? T.TOUCH.DOLLY_ROTATE : T.TOUCH.DOLLY_PAN;
    orbit.mouseButtons.LEFT = overview ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    orbit.minDistance = overview ? 42 : 3;
    orbit.maxDistance = overview ? 4700 : 120;
    orbit.maxPolarAngle = overview ? 0.04 : 1.465;
    cam.fov = eye ? 65 : 42;
    cam.near = eye ? 0.045 : overview ? 1 : 0.12;
    cam.updateProjectionMatrix();
    const subject = journey.hikers[selected];
    if (overview) {
      orbit.target.set(0, 0, 0);
      cam.position.set(0, Math.min(4380, Math.max(1450, 1380 / cam.aspect)), 4);
    } else {
      orbit.target.copy(pt(subject, 1.16));
      const radius = Math.max(9, 7.8 / cam.aspect);
      cam.position
        .copy(orbit.target)
        .add(new T.Vector3(-0.24, 0.55, 1).multiplyScalar(radius));
      if (eye) {
        yaw = 0;
        pitch = -0.09;
      }
    }
    if (!eye) orbit.update();
    pad.hidden = overview;
    $("#roamMap").textContent = overview ? "近看" : "地图";
    $("#roamEye").textContent = eye ? "跟拍" : "第一人称";
    $("#roamEye").hidden = selected !== 0;
    $("#roamDest").hidden = !overview;
    for (const b of panel.querySelectorAll<HTMLElement>("[data-hiker]"))
      b.setAttribute("aria-pressed", String(+b.dataset.hiker === selected));
    $("#roamMap").setAttribute("aria-pressed", String(overview));
    $("#roamEye").setAttribute("aria-pressed", String(eye));
    panel.querySelector('[data-mode="follow"]')!.textContent = selected
      ? "跟着我"
      : "两人跟随";
    panel.querySelector('[data-mode="invite"]')!.textContent = selected
      ? "过来"
      : "邀两人来";
  }
  function close() {
    if (!journey) return;
    inputReset();
    journey = null;
    ui.classList.remove("roaming");
    panel.hidden = tags.hidden = pad.hidden = true;
    marks.visible = false;
    orbit.enableRotate = orbit.enabled = true;
    orbit.maxPolarAngle = 1.465;
    cam.fov = 38;
    cam.updateProjectionMatrix();
    onClose();
  }
  panel.onclick = (e) => {
    if (!journey) return;
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    e.stopPropagation();
    const { trip, hiker, mode } = b.dataset;
    if (hiker !== undefined) {
      selected = +hiker;
      focus(view === "map" ? "map" : "follow");
      say(journey.hikers[selected].name + " · 点地面选择目的地，拖动摇杆行走");
    } else if (trip !== undefined) journey.go(selected, stops[+trip]);
    else if (mode) {
      const ids = selected ? [selected] : mode === "wait" ? [0] : [1, 2];
      let ok = true;
      for (const i of ids) if (!journey.set(i, mode as Mode)) ok = false;
      if (ok)
        say(
          (ids.length === 2 ? "Mochi 和 Pochi" : journey.hikers[ids[0]].name) +
            " · " +
            {
              wait: "停在这里",
              follow: "跟随你的脚步",
              wander: "自行选择路线",
              invite: "前来会合",
            }[mode],
        );
    } else
      switch (b.id) {
        case "roamEnd":
          close();
          break;
        case "roamPace":
          pace = pace === 1 ? 3 : pace === 3 ? 8 : 1;
          b.textContent = pace + "×";
          break;
        case "roamMap":
          focus(view === "map" ? "follow" : "map");
          if (view === "map")
            say("点选陆地或下方景点出发 · 拖动平移，双指缩放");
          break;
        case "roamEye":
          focus(view === "eye" ? "follow" : "eye");
          if (view === "eye") say("拖动环顾 · 左下摇杆或 WASD 行走");
          break;
      }
  };
  const movement = new Set([
    "a",
    "w",
    "s",
    "d",
    "arrowleft",
    "arrowright",
    "arrowup",
    "arrowdown",
  ]);
  window.addEventListener("keydown", (e) => {
    if (!journey || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === "Escape") {
      close();
      return;
    }
    const k = e.key.toLowerCase();
    if (movement.has(k)) {
      keys.add(k);
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", inputReset);
  document.addEventListener("visibilitychange", inputReset);
  function movePad(e: PointerEvent) {
    if (!journey || !pad.hasPointerCapture(e.pointerId)) return;
    const rect = pad.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2;
    const d = Math.max(rect.width * 0.33, Math.hypot(dx, dy));
    stick.x = dx / d;
    stick.z = dy / d;
    $("#roamPad i").style.transform =
      "translate(" + stick.x * 23 + "px," + stick.z * 23 + "px)";
  }
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    movePad(e);
  };
  pad.onpointermove = movePad;
  pad.onlostpointercapture = pad.onpointercancel = pad.onpointerup = inputReset;
  // Ray march the same terrain function used to resolve movement, including edits.
  const ray = new T.Raycaster();
  function pick(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    cam.updateMatrixWorld();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height,
      ),
      cam,
    );
    const r = ray.ray,
      p = new T.Vector3();
    let d =
      r.direction.y < 0 ? Math.max(0, (r.origin.y - 155) / -r.direction.y) : 0;
    if (d > 6400) return;
    for (let k = 0; k < 1600; k++) {
      r.at(d, p);
      const h = p.y - paths.height(p.x, p.z);
      if (h <= 0.025) return { x: p.x, z: p.z };
      if ((p.y > 155 && r.direction.y >= 0) || d > 6500) return;
      d += clamp(h * 0.42, 0.025, 6);
    }
  }
  let drag: {
    id: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    valid: boolean;
  } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (!journey || e.button !== 0) return;
    if (drag) {
      drag.valid = false;
      return;
    }
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      valid: true,
    };
    if (view === "eye") canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!journey || !drag || e.pointerId !== drag.id) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6)
      drag.valid = false;
    if (view === "eye") {
      yaw -= (e.clientX - drag.lastX) * 0.005;
      pitch = clamp(pitch - (e.clientY - drag.lastY) * 0.005, -1.25, 1.2);
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
    }
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerup", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const click =
      drag.valid && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7;
    drag = null;
    if (!journey || !click || town.active()) return;
    const dest = pick(e.clientX, e.clientY);
    if (dest) journey.go(selected, dest);
    else say("请点选地面，或打开地图选择目的地");
  });
  function project(j: Journey) {
    const h = j.hikers[selected],
      end = h.path.at(-1);
    const map = view === "map",
      eye = view === "eye";
    cam.updateMatrixWorld();
    if (h.path !== lastRoute || h.path.length !== lastCount) {
      const old = lines.geometry;
      lines.geometry = new T.BufferGeometry().setFromPoints([
        pt(h, 0.3),
        ...h.path.map((q) => pt(q, 0.3)),
      ]);
      lines.frustumCulled = false;
      old.dispose();
      lastRoute = h.path;
      lastCount = h.path.length;
    }
    target.visible = lines.visible = !!end && !eye;
    if (end) {
      target.position.copy(pt(end, 0.25));
      target.scale.setScalar(
        map
          ? Math.max(1.5, cam.position.y / 190)
          : 1 + 0.12 * Math.sin(j.time * 4),
      );
      lines.geometry.attributes.position.setXYZ(
        0,
        h.x,
        paths.height(h.x, h.z) + 0.24,
        h.z,
      );
      lines.geometry.attributes.position.needsUpdate = true;
    }
    const locations: { x: number; z: number }[] = [];
    j.hikers.forEach((t, i) => {
      const tag = tags.children[i] as HTMLElement;
      const ring = rings[i];
      ring.position.copy(pt(t, 0.17));
      ring.scale.setScalar(map ? Math.max(1, cam.position.y / 325) : 1);
      ring.visible = (map || !i || i === selected) && !(eye && !i);
      const p = pt(t, map ? 0 : i ? 2.13 : 0.18).project(cam);
      tag.hidden =
        (eye && !i) ||
        Math.abs(p.x) > 1 ||
        Math.abs(p.y) > 1 ||
        p.z > 1 ||
        p.z < 0;
      if (tag.hidden) return;
      const x = (canvas.clientWidth * (p.x + 1)) / 2;
      let y = (canvas.clientHeight * (1 - p.y)) / 2 + (!i && !map ? 30 : -7);
      while (
        locations.some((s) => Math.abs(s.x - x) < 54 && Math.abs(s.z - y) < 24)
      )
        y -= 25;
      locations.push({ x, z: y });
      tag.style.left = x + "px";
      tag.style.top = y + "px";
    });
    if (performance.now() > until) {
      const msg = j.hikers
        .slice(1)
        .map(
          (t) =>
            t.name +
            " " +
            (t.walking ? (t.mode === "follow" ? "随行" : "散步") : t.activity),
        )
        .join("　");
      const status = end
        ? h.name + " · 还余 " + Math.round(distance(h, end)) + " 米　" + msg
        : msg;
      if (notice.textContent !== status) notice.textContent = status;
    }
    for (const b of panel.querySelectorAll<HTMLElement>("[data-mode]")) {
      const mode = b.dataset.mode;
      const pressed =
        selected || mode === "wait"
          ? h.mode === mode
          : j.hikers.slice(1).every((t) => t.mode === mode);
      const value = String(pressed);
      if (b.getAttribute("aria-pressed") !== value)
        b.setAttribute("aria-pressed", value);
    }
  }
  const update = (dt: number) => {
    if (!journey) return;
    const j = journey,
      h = j.hikers[selected];
    const key = (a: string, b: string) => +(keys.has(a) || keys.has(b));
    const walk = new T.Vector3(
      stick.x + key("d", "arrowright") - key("a", "arrowleft"),
      0,
      stick.z + key("s", "arrowdown") - key("w", "arrowup"),
    ).clampLength(0, 1);
    walk.applyAxisAngle(
      new T.Vector3(0, 1, 0),
      view === "eye" ? yaw : view === "map" ? 0 : orbit.getAzimuthalAngle(),
    );
    j.tick(dt * pace, selected, walk);
    if (view === "eye") {
      cam.position.copy(pt(h, 1.65));
      cam.rotation.set(pitch, yaw, 0, "YXZ");
    } else {
      if (view === "follow") {
        const target = pt(h, 1.16);
        cam.position.add(target.clone().sub(orbit.target));
        orbit.target.copy(target);
        cam.position.y = Math.max(
          cam.position.y,
          paths.height(cam.position.x, cam.position.z) + 1.3,
        );
      } else {
        const prev = orbit.target.clone();
        orbit.target.x = clamp(prev.x, -480, 480);
        orbit.target.z = clamp(prev.z, -480, 480);
        cam.position.add(orbit.target).sub(prev);
      }
      orbit.update();
    }
    project(j);
  };
  return {
    open(v: State, p: Spot) {
      journey = new Journey(paths, v, p, say);
      selected = 0;
      drag = null;
      pace = 1;
      $("#roamPace").textContent = "1×";
      ui.classList.add("roaming");
      panel.hidden = tags.hidden = false;
      marks.visible = true;
      focus("follow");
      say("先选我或一位居民，再点地面出发 · 地图可选远处");
      update(0);
    },
    active: () => !!journey,
    close,
    update,
    center: () => pt(journey.hikers[selected], 0.12),
    overview: () => view === "map",
    read: () =>
      journey
        ? {
            active: true,
            view,
            selected,
            pace,
            hikers: journey.hikers.map(
              ({ name, x, z, walking, activity, mode, path }) => ({
                name,
                x,
                z,
                walking,
                activity,
                mode,
                destination: path.at(-1) ?? null,
              }),
            ),
          }
        : { active: false },
    pose(i: number, a: any, shade: T.Mesh, clock: number) {
      const h = journey.hikers[i + 1],
        other = journey.hikers[2 - i];
      a.p.visible = shade.visible = view !== "map";
      a.p.position.copy(pt(h, 0.12));
      a.p.rotation.y = h.bearing;
      shade.position.copy(a.p.position);
      shade.position.y += 0.005;
      const together = distance(h, other) < 4.5;
      const action = h.walking
        ? 1
        : h.activity === "跳舞"
          ? 5
          : h.activity === "歇脚"
            ? 6
            : together && h.idle < 3
              ? 2
              : 0;
      const t =
        action === 1
          ? (h.stride / 0.78) % 1
          : action === 2
            ? h.idle
            : action === 6
              ? h.idle % 6
              : (clock + i * 0.36) % 4;
      a.pose(action, t);
      const c = Math.cos(h.bearing),
        s = Math.sin(h.bearing);
      const meal = h.activity === "野餐" && !h.walking;
      a.contact(
        meal ? "eat" : "",
        meal ? Math.min(1, h.idle * 2) : 0,
        t,
        (x: number, z: number) =>
          paths.height(h.x + c * x + s * z, h.z + c * z - s * x) -
          a.p.position.y +
          0.12,
        h.walking,
      );
      if (together)
        a.glance(Math.sin(clock * 1.14) * (i ? -0.37 : 0.37), clock);
      for (const f of a.fuzz)
        f.visible = cam.position.distanceTo(a.p.position) < 17;
    },
  };
}
