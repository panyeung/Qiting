import * as T from "three";
import { actor, moves, lengths, clip } from "./plush";
export function studio(quality = 1) {
  let scene = new T.Scene(),
    cam = new T.PerspectiveCamera(24, 1, 0.1, 40);
  let pair = [actor(0, quality), actor(1, quality)];
  let hemi = new T.HemisphereLight(0xfff9f6, 0xffe2d5, 1.57);
  scene.add(hemi);
  function light(x, y, z, c, power) {
    let d = new T.DirectionalLight(c, power);
    d.position.set(x, y, z);
    scene.add(d);
  }
  light(4, 6, 4, 0xfff4e1, 1.69);
  light(-4, 3, -4, 0xfff9ef, 2.35);
  light(-5, 2, 4, 0xe0efff, 0.81);
  let shadows = [],
    contact = [];
  let tex = document.createElement("canvas");
  tex.width = tex.height = 192;
  let ctx = tex.getContext("2d"),
    grad = ctx.createRadialGradient(96, 96, 0, 96, 96, 96);
  grad.addColorStop(0, "#714432");
  grad.addColorStop(0.46, "#79443b75");
  grad.addColorStop(1, "#79443b00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 192, 192);
  let blob = new T.CanvasTexture(tex);
  blob.colorSpace = T.SRGBColorSpace;
  pair.forEach((a, i) => {
    scene.add(a.p);
    for (let k = 0; k < 2; k++) {
      let m = new T.Mesh(
        new T.PlaneGeometry(k ? 1.09 : 2.22, k ? 0.72 : 1.32),
        new T.MeshBasicMaterial({
          transparent: true,
          map: blob,
          opacity: 0.3,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      scene.add(m);
      (k ? contact : shadows).push(m);
    }
  });
  function frame(t, action = -1, aspect = 1.5, angle = 0, zoom = 1, solo = -1) {
    let u = t % 16;
    let k =
      action < 0
        ? u < 3
          ? 2
          : u < 7
            ? 5
            : u < 11
              ? 7
              : u < 13
                ? 4
                : 3
        : action;
    let local = action < 0 ? u - [0, 0, 0, 13, 11, 3, 0, 7][k] : t % lengths[k];
    pair.forEach((a, i) => {
      let j = i * 2 - 1;
      let time = local;
      if (i && k === 2) time = Math.max(0, time - 0.21) * 1.0752688;
      if (i && k === 4) time = Math.max(0, time - 0.13) * 1.0695187;
      a.p.visible =
        shadows[i].visible =
        contact[i].visible =
          solo === -1 || solo === i;
      a.pose(k, time);
      a.p.position.x =
        solo < 0
          ? j *
            (0.89 +
              (k === 7
                ? 0.118 *
                  Math.min(1, Math.sin((Math.PI * local) / 4) ** 2 * 1.7)
                : 0))
          : 0;
      a.p.rotation.y = -j * 0.085 + (k === 1 ? Math.sin(t * 0.95) * 0.78 : 0);
      let h = a.rig[0].position.y;
      shadows[i].position.set(a.p.position.x - 0.09, 0, -0.05);
      shadows[i].material.opacity = 0.235 - h * 0.21;
      contact[i].position.set(a.p.position.x, 0.002, 0.035);
      contact[i].material.opacity = 0.48 * Math.exp(-h * 9);
    });
    let d = Math.max(6.18, (solo < 0 ? 9.35 : 5.3) / aspect) / zoom;
    cam.aspect = aspect;
    cam.position.set(d * Math.sin(angle), 1 + d * 0.103, d * Math.cos(angle));
    cam.lookAt(0, 1, 0);
    cam.updateProjectionMatrix();
  }
  return { scene, cam, pair, frame };
}
