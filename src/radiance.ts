import * as T from "three";
// A procedural reflection probe: bright shoji, treeline and a low sun at the lake.
let shared: T.Texture;
export function probe() {
  if (shared) return shared;
  const w = 256,
    h = 128,
    data = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x * Math.PI) / 128,
        v = (y - 64) / 64,
        sky = v > 0.04 + Math.sin(a * 13) * 0.031 + 0.014 * Math.sin(a * 37),
        key = Math.exp(-((a - 2.1) ** 2 + (v - 0.25) ** 2) * 36) * 6,
        pane =
          (a < 1.04 || a > 5.3) &&
          v < 0.44 &&
          v > -0.08 &&
          x % 9 > 0 &&
          y % 12 > 0
            ? 2
            : 0;
      const c = sky
        ? [0.94 - v * 0.6, 1 - v * 0.42, 1.14 - v * 0.16]
        : [0.2 - v * 0.23, 0.22 - v * 0.18, 0.15 - v * 0.12];
      [...c.map((n, i) => n + (key + pane) * [1, 0.83, 0.59][i]), 1].forEach(
        (n, i) => (data[(y * w + x) * 4 + i] = T.DataUtils.toHalfFloat(n)),
      );
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  shared = map;
  return map;
}
