import * as T from "three";
import { group, base, upper, garden } from "./art";
import { portions, galleryLamps } from "./estate";
import { hourOf, lightingPlan, room, roomPoints } from "./routine";
import type { Travel } from "./travel";

function spriteMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  let g = c.getContext("2d"),
    grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.24, "rgba(255,255,255,.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
}
export function homeDetails(lights: T.PointLight[]) {
  const halo = spriteMap();
  const mist = [],
    glows = [],
    launder = [],
    steamSource = [
      [-0.89, 1.69, -8],
      [0.33, 1.69, -8],
      [10, 1.87, -2.18],
      [11.05, 1.09, 10.01],
      [12.95, 1.09, 10.01],
      [-21.55, 1, 6.15],
      [-19.88, 1, 6.85],
      [-18.46, 1, 6.54],
    ];
  function glow(parent, x, y, z, color, scale) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        color,
        map: halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.visible = false;
    s.position.set(x, y, z);
    s.scale.setScalar(scale);
    parent.add(s);
    return s;
  }
  for (let [x, y, z] of steamSource)
    for (let i = 0; i < 6; i++) {
      const s = glow(base, x, y, z, 0xfff6df, 0.19);
      mist.push({ s, x, y, z, i });
    }
  for (let i = 0; i < 2; i++) {
    const x = i ? 12.18 : -0.72;
    const robe = group(upper, x + (i ? -1 : 1) * 1.15, 5.57, -11.38);
    robe.visible = false;
    robe.rotation.y = 0.14 * (i ? 1 : -1);
    for (let j = 0; j < 2; j++) {
      const fabric = new T.Mesh(
        new T.CapsuleGeometry(0.12, 0.56, 6, 14),
        new T.MeshStandardMaterial({
          color: j ? 0xffefdb : i ? 0xc37788 : 0x919a85,
        }),
      );
      fabric.rotation.z = Math.PI / 2;
      fabric.position.set(0, 0.075, j * 0.22);
      robe.add(fabric);
    }
    launder.push(robe);
  }
  const lightPoints = [
    [-2.28, 2.38, -11.18],
    [1.7, 2.38, -11.18],
  ];
  for (let [x, y, z] of lightPoints) {
    const post = group(base, x, 0.93, z);
    for (let [radius, h, dy, c] of [
      [0.29, 0.08, 0.05, 0x4f2f22],
      [0.035, 1.28, 0.66, 0x4f2f22],
      [0.26, 0.55, 1.45, 0xfadd98],
      [0.27, 0.045, 1.735, 0x65432e],
      [0.27, 0.045, 1.16, 0x65432e],
    ]) {
      let mesh = new T.Mesh(
        new T.CylinderGeometry(radius, radius, h, 26),
        new T.MeshStandardMaterial({ color: c }),
      );
      mesh.position.y = dy;
      post.add(mesh);
    }
    for (let j = 0; j < 9; j++) {
      let band = new T.Mesh(
        new T.TorusGeometry(0.261, 0.0065, 5, 32),
        new T.MeshStandardMaterial({ color: 0x976839 }),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.205 + j * 0.061;
      post.add(band);
    }
    glows.push({
      lamp: post.children[2],
      s: glow(base, x, y, z + 0.28, 0xffb451, 1.45),
    });
  }
  const fire = group(garden);
  for (let i = 0; i < 38; i++)
    glow(fire, 0, 0, 0, 0xffda78, 0.135 + (i % 4) * 0.047);
  let last = -1,
    goal = [];
  return (t: Travel, clock: number, dt: number) => {
    const r = t.v.routine,
      h = hourOf(t.v);
    if (clock - last > 0.18 || clock < last) {
      last = clock;
      goal = lightingPlan(
        t.v,
        t.walkers.map((w) => room(w.actual)),
        h,
      );
    }
    for (let i = 0; i < lights.length; i++)
      lights[i].intensity +=
        (goal[i] - lights[i].intensity) * (1 - Math.exp(-dt * 3.6));
    galleryLamps.emissiveIntensity = lights[13].intensity * 0.24;
    for (const { lamp, s } of glows) {
      const lux = lights[0].intensity;
      lamp.material.emissive.setHex(0xffae4c);
      lamp.material.emissiveIntensity = lux * 0.19;
      s.visible = true;
      s.material.opacity = Math.min(0.72, lux * 0.073);
    }
    for (let i = 0; i < 2; i++) {
      const eating = t.walkers.find((w) => w.active?.key === "meal" + i);
      for (let j = 0; j < 2; j++)
        portions[i * 2 + j].visible = eating
          ? t.rhythm.elapsed[eating.i] < (j ? 11 : 6)
          : r.plates[i] <= 0;
      launder[i].visible =
        r.linen[i] > 0 && !t.walkers.some((w) => w.active?.key === "bed" + i);
    }
    for (const { s, x, y, z, i } of mist) {
      const age = (clock * 0.63 + i / 6) % 1;
      const bath = x < -15;
      s.visible = bath || r.tea > 0;
      s.position.set(
        x + Math.sin(clock * 2 + age * 5) * age * 0.088,
        y + age * 0.49,
        z + (0.02 * i) / 6,
      );
      s.scale.set(0.096 + 0.18 * age, 0.16 + 0.17 * age, 1);
      s.material.opacity =
        Math.sin(age * Math.PI) *
        0.13 *
        (bath ? 0.78 : Math.min(1, r.tea / 15));
      if (bath) s.scale.multiplyScalar(3.1);
    }
    fire.visible = (h >= 18 || h < 6) && !t.v.weather;
    if (fire.visible)
      fire.children.forEach((s: T.Sprite, i) => {
        s.visible = true;
        s.position.set(
          -6 + 7.8 * Math.sin(i * 5.3 + clock * 0.045),
          0.62 + 0.61 * Math.sin(clock * 0.65 + i) + (i % 4) * 0.32,
          7 + 4.5 * Math.cos(i * 3.3 + clock * 0.063),
        );
        s.material.opacity = 0.52 + 0.43 * Math.cos(clock * 1.7 + i * 2);
      });
  };
}
