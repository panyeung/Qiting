import * as T from "three";
import { studio } from "./stage";
import { clip, moves, actor } from "./plush";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
let canvas = document.createElement("canvas"),
  out = document.createElement("canvas"),
  r = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
const w = 1280,
  h = 832;
r.setSize(w, h);
out.width = w;
out.height = h;
let c = out.getContext("2d");
let studioA = studio(1.28);
Object.assign(window, {
  shot: (t, k = -1, angle = 0.08 * Math.sin(t * 0.7854)) => {
    let { scene, cam, frame } = studioA;
    frame(t, k, w / h, angle);
    r.render(scene, cam);
    const grad = c.createRadialGradient(
      w * 0.5,
      h * 0.4,
      60,
      w * 0.5,
      h * 0.45,
      w * 0.65,
    );
    grad.addColorStop(0, "#fffcf6");
    grad.addColorStop(1, "#e7e0d6");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.drawImage(canvas, 0, 0);
    return out.toDataURL("image/jpeg", 0.958).split(",")[1];
  },
  save: async (i) => {
    let a = actor(i, 1.04),
      animations = Array.from({ length: 14 }, (_, j) => clip(a, j));
    a.pose(0, 0);
    a.contact("", 0, 0, () => 0, false);
    let bytes = await new GLTFExporter().parseAsync(a.p, {
      animations,
      binary: true,
    });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([bytes as ArrayBuffer]));
    link.download = a.p.name + ".glb";
    link.click();
  },
});
