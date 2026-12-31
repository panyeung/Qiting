// Run from the Qiting repository root after npm ci. No saves or app changes.
// Isolate nearly coincident top faces using the original transforms and material order.
// Red means the lower layer won at a pixel inside the green upper layer.
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const main = fs.readFileSync("src/main.ts", "utf8");
const [, fov, near, far] = main
  .match(/new T\.PerspectiveCamera\(([\d.]+), 1, ([\d.]+), ([\d.]+)\)/)
  .map(Number);
const bundle = buildSync({
  stdin: {
    contents: `
  import * as T from "three";
  import {base,upper} from "./src/art";
  import {timber} from "./src/upholstery";
  import {ready} from "./src/estate";
  window.source={T,base,upper,timber,ready};
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
}).outputFiles[0].text;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addScriptTag({ content: bundle });
    const result = await p.evaluate(
      ({ fov, near, far }) => {
        const { T, base, upper, timber } = source,
          w = 640,
          h = 360;
        const r = new T.WebGLRenderer({
          antialias: false,
          preserveDrawingBuffer: true,
        });
        r.setSize(w, h);
        const gl = r.getContext(),
          depth = gl.getParameter(gl.DEPTH_BITS);
        const cam = new T.PerspectiveCamera(fov, w / h, near, far);
        const results = [];
        for (const [group, y] of [
          [base, 0.91],
          [upper, 4.51],
        ]) {
          const scene = new T.Scene(),
            nodes = [];
          for (const m of group.children) {
            if (
              !m.isMesh ||
              (m.material !== timber && m.material.name !== "wood_floor")
            )
              continue;
            const { position: a, normal: n } = m.geometry.attributes,
              coords = [];
            for (let i = 0; i < a.count; i += 3) {
              if (n.getY(i) < 0.9999 || Math.abs(a.getY(i) - y) > 0.002)
                continue;
              const dx = a.getX(i + 1) - a.getX(i),
                dz = a.getZ(i + 1) - a.getZ(i);
              const area =
                Math.abs(
                  dx * (a.getZ(i + 2) - a.getZ(i)) -
                    dz * (a.getX(i + 2) - a.getX(i)),
                ) / 2;
              if (area < 1) continue;
              for (let j = i; j < i + 3; j++)
                coords.push(a.getX(j), a.getY(j), a.getZ(j));
            }
            if (coords.length)
              nodes.push({
                coords,
                lower: m.material === timber,
                id: m.material.id,
              });
          }
          nodes.sort((a, b) => a.id - b.id);
          let lower;
          for (const item of nodes) {
            const geo = new T.BufferGeometry();
            geo.setAttribute(
              "position",
              new T.Float32BufferAttribute(item.coords, 3),
            );
            const mesh = new T.Mesh(
              geo,
              new T.MeshBasicMaterial({
                color: item.lower ? 0xff0000 : 0x00ff00,
              }),
            );
            scene.add(mesh);
            if (item.lower) lower = mesh;
          }
          if (!nodes.some((n) => !n.lower)) throw Error("no oak geometry");
          const draw = (enabled) => {
            if (lower) lower.visible = enabled;
            r.render(scene, cam);
            const frame = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, frame);
            return frame;
          };
          const rows = [];
          for (const radius of [12, 35, 60, 90, 120, 180, 260, 340]) {
            const counts = [];
            let seen = 0;
            for (let i = 0; i < 12; i++) {
              const angle = 0.31 + i * 0.001,
                el = 0.94;
              cam.position.set(
                3 + radius * Math.cos(el) * Math.sin(angle),
                y + radius * Math.sin(el),
                -8 + radius * Math.cos(el) * Math.cos(angle),
              );
              cam.lookAt(3, y, -8);
              const front = draw(false),
                both = draw(true);
              let red = 0;
              for (
                let k = 4 * (w + 1);
                k < front.length - 4 * (w + 1);
                k += 4
              ) {
                if (
                  front[k + 1] !== 255 ||
                  !front[k - 3] ||
                  !front[k + 5] ||
                  !front[k + 1 - 4 * w] ||
                  !front[k + 1 + 4 * w]
                )
                  continue;
                seen++;
                if (both[k] === 255) red++;
              }
              counts.push(red);
            }
            rows.push({
              radius,
              seen,
              wrong: counts.reduce((a, b) => a + b),
              counts,
            });
          }
          results.push({
            group: group.name,
            layers: nodes.map((n) => [
              n.lower ? "base" : "oak",
              n.coords.length / 9,
              n.coords[1],
            ]),
            rows,
          });
        }
        return { w, h, depth, fov, near, far, results };
      },
      { fov, near, far },
    );
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ browser: b.version(), ...result }));
    for (const g of result.results) {
      const top = g.layers.find((l) => l[0] === "oak");
      assert.equal(
        top[1],
        g.group === "Ground_floor" ? 10 : 12,
        "expected five ground and six upper slabs",
      );
      assert.ok(
        Math.abs(top[2] - (g.group === "Ground_floor" ? 0.9115 : 4.5115)) <
          1e-5,
        "oak height",
      );
      assert.ok(
        !g.layers.some((l) => l[0] === "base"),
        "unexpected structural top within 2 mm of floor level: " + g.group,
      );
    }
    for (const g of result.results)
      for (const v of g.rows) {
        assert.ok(v.seen > 0, "empty reference");
        assert.equal(v.wrong, 0, g.group + " at " + v.radius);
      }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
