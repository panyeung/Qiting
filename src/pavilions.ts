import { ironPot } from "./craft";
import * as T from "three";
import { placeTea } from "./upholstery";
import { wings, posts, studioKeyboard } from "./layout";
const V = (x, y, z) => new T.Vector3(x, y, z),
  pi = Math.PI;
const ink = 0x303936,
  cedar = 0xb57544,
  dark = 0x573825,
  linen = 0xf8edd4,
  moss = 0x657867,
  brass = 0xd7a664;
export function furnish({
  B,
  C,
  S,
  R,
  U,
  L,
  panel,
  beam,
  shape,
  canopy,
  greenery,
  books,
  pendant,
  garden,
  front,
  high,
  oak,
  stone,
  plaster,
  glass,
  bulb,
  steamWater,
  group,
  roof,
}) {
  const ring = (p, x, y, z, r, c) =>
    shape(p, new T.TorusGeometry(r, 0.042, 7, 44), x, y, z, 1, 1, 1, c);
  function lamp(p, x, y, z) {
    B(p, x, y + 0.41, z, 0.38, 0.73, 0.38, bulb);
    for (const d of [-1, 1]) {
      B(p, x, y + 0.42 + d * 0.39, z, 0.47, 0.075, 0.47, dark);
      for (const s of [-1, 1])
        B(p, x + d * 0.191, y + 0.41, z + s * 0.191, 0.03, 0.77, 0.03, ink);
    }
    for (let j = 1; j < 5; j++)
      B(p, x, y + 0.15 * j, z, 0.4, 0.014, 0.4, cedar);
  }
  function branch(p, x, y, z) {
    S(p, x, y + 0.26, z, 0.39, 0.49, 0.39, moss);
    C(p, x, y + 0.48, z, 0.19, 0.16, 0.19, moss);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.19,
        dx = Math.cos(a) * 0.64,
        dz = Math.sin(a) * 0.34,
        h = 1.05 + 0.16 * j;
      beam(p, V(x, y + 0.48, z), V(x + dx, y + h, z + dz), 0.022, dark);
      for (let k = 0; k < 6; k++) {
        const r = 0.59 + 0.085 * k;
        S(
          p,
          x + dx * r + 0.081 * Math.cos(k * 3),
          y + 0.48 + (h - 0.48) * r,
          z + dz * r,
          0.147,
          0.136,
          0.147,
          k % 3 ? 0xf5ac9e : 0xffdfca,
        );
      }
    }
  }
  for (const { x, z, d, entry, name, key } of wings) {
    const p = group(garden);
    p.name = name;
    const tint =
      key === "atelier" ? 0x4e6f6f : key === "matcha" ? 0x788353 : 0x384c65;
    if (key === "matcha") {
      // The north step overlaps the foundation by 22 cm. Recess only the
      // stone beneath it to its underside (y=.14), keeping the base at -.095.
      const shoulder = (9.43 - 2.85) / 2;
      B(p, x, 0.065, z + 0.11, 9.43, 0.32, d + 0.22, stone);
      const frontZ = z - d / 2 - 0.11;
      for (const s of [-1, 1])
        B(
          p,
          x + (s * (2.85 + shoulder)) / 2,
          0.065,
          frontZ,
          shoulder,
          0.32,
          0.22,
          stone,
        );
      B(p, x, 0.0225, frontZ, 2.85, 0.235, 0.22, stone);
    } else B(p, x, 0.065, z, 9.43, 0.32, d + 0.44, stone);
    B(p, x, 0.24, z, 9.25, 0.08, d + 0.2, key === "hinoki" ? stone : oak);
    canopy(x, z, 10.72, d + 1.5, 4.05);
    B(roof, x, 3.95, z, 9.25, 0.17, d + 0.28, cedar);
    for (let j = -4; j <= 4; j++)
      B(roof, x + j, 3.79, z, 0.14, 0.21, d + 0.76, dark);
    for (const s of [-1, 1]) {
      let side = x + 4.5 * s,
        end = z + (d / 2) * s,
        wall = s > 0 ? front : p;
      B(front, side, 1.98, z, 0.12, 3.48, d, glass);
      for (let j = 0; j <= d; j++)
        B(
          front,
          side,
          2,
          z - d / 2 + j,
          j % 2 ? 0.06 : 0.18,
          3.67,
          j % 2 ? 0.06 : 0.18,
          dark,
        );
      for (const y of [0.58, 1.03, 2.66, 3.54])
        B(front, side, y, z, 0.2, 0.09, d, dark);
      B(front, side, 0.59, z, 0.16, 0.67, d, plaster);
      B(wall, x, 3.45, end, 9.3, 0.71, 0.21, dark);
      B(wall, x, 3.45, end, 9.36, 0.4, 0.226, tint);
      for (let i = -17; i <= 17; i++)
        B(wall, x + 0.256 * i, 3.45, end, 0.039, 0.48, 0.28, cedar);
      for (const t of [-1, 1]) {
        let a = x + t * 2.96;
        B(
          wall,
          a,
          1.7,
          end,
          3.08,
          2.84,
          0.14,
          key === "hinoki" ? oak : plaster,
        );
        for (const q of [-1, 1])
          B(wall, a + q * 1.5, 1.72, end, 0.15, 3.07, 0.26, dark);
        for (const y of [0.38, 3.03])
          B(wall, a, y, end, 3.06, 0.15, 0.24, dark);
        for (let j = -5; j <= 5; j++)
          B(
            wall,
            a + j * 0.24,
            1.76,
            end + 0.097 * s,
            0.065,
            2.61,
            0.08,
            cedar,
          );
        if (s === entry) {
          panel(
            wall,
            x + t * 0.71,
            2.91,
            end + s * 0.22,
            1.39,
            0.55,
            tint,
            true,
          );
        }
      }
      if (s !== entry) B(wall, x, 1.71, end, 3.1, 2.91, 0.17, plaster);
    }
    B(p, x, 0.19, z + entry * (d / 2 + 0.21), 2.85, 0.1, 0.42, oak);
    if (key === "atelier") {
      books(p, 19.45, 0.28, -10.45, 4);
      books(p, 24.55, 0.28, -10.45, 4);
      B(p, 22, 1.86, -10.76, 2.08, 2.44, 0.12, dark);
      B(p, 22, 1.86, -10.68, 1.95, 2.3, 0.07, 0xd6be93);
      C(p, 22.24, 2.29, -10.61, 0.85, 0.08, 0.85, 0xb84f34, pi / 2);
      for (let i = 0; i < 3; i++)
        S(
          p,
          21.66 + i * 0.36,
          1.29,
          -10.59 + i * 0.04,
          1.11,
          0.92 - i * 0.18,
          0.11,
          [moss, 0x426564, ink][i],
        );
      R(p, 22, 1.04, -5.26, 4.8, 0.16, 1.24, oak);
      for (let s of [-1, 1]) {
        let a = x + s * 1.13,
          b = x + s * 3.95;
        B(p, x + s * 2.18, 0.64, -5.26, 0.13, 0.74, 1.04, dark);
        chairAt(a);
        R(p, b, 0.62, -8.47, 0.9, 0.68, 1.68, dark);
        greenery(p, b, 0.96, -8.65, 0.86);
        pendant(p, a, 0.28, -7.92, 3.44);
        // low drawing tablet, brass stylus, keyboard and jointed light
        B(p, a, 1.15, studioKeyboard.z, studioKeyboard.width, 0.044, studioKeyboard.depth, ink);
        for (let j = -4; j <= 4; j++)
          for (let k = 0; k < 3; k++)
            B(
              p,
              a + j * 0.087,
              1.18,
              studioKeyboard.z + (k - 1) * 0.1,
              0.072,
              0.029,
              0.077,
              linen,
            );
        B(p, a, 1.35, -4.99, 0.96, 0.52, 0.054, 0x696b65, -0.26);
        C(p, a, 1.35, -4.938, 0.075, 0.015, 0.075, brass, pi / 2 + 0.26);
        B(p, a, 1.35, -5.02, 0.9, 0.46, 0.008, 0x629995, -0.26);
        C(p, a + s * 0.74, 1.15, -4.95, 0.3, 0.068, 0.3, brass);
        beam(
          p,
          V(a + s * 0.74, 1.18, -4.95),
          V(a + s * 0.9, 1.88, -4.95),
          0.05,
          ink,
        );
        beam(
          p,
          V(a + s * 0.9, 1.88, -4.95),
          V(a + s * 0.56, 2.09, -5.15),
          0.052,
          brass,
        );
        C(p, a + s * 0.56, 2.04, -5.15, 0.29, 0.16, 0.29, moss);
        C(p, a + s * 0.56, 1.95, -5.15, 0.26, 0.04, 0.26, bulb);
        C(p, a - s * 0.69, 1.25, -5.22, 0.155, 0.26, 0.155, cedar);
        for (let i = -1; i <= 1; i++)
          B(
            p,
            a - s * 0.69 + i * 0.036,
            1.41,
            -5.22,
            0.027,
            0.34,
            0.027,
            i ? ink : brass,
            0,
            0,
            -i * 0.26,
          );
      }
      function chairAt(a) {
        U(p, a, 0.7, -6.48, 0.91, 0.19, 0.81, moss);
        R(p, a, 1.02, -6.84, 0.9, 0.75, 0.14, cedar);
        for (let i of [-1, 1])
          for (let j of [-1, 1])
            B(
              p,
              a + i * 0.34,
              0.46,
              -6.48 + j * 0.31,
              0.073,
              0.36,
              0.073,
              dark,
            );
      }
    } else if (key === "matcha") {
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          const a = x + 1.72 * i,
            b = z + 1.5 * j;
          // Split the binding at the same corners as the mat. Adjacent top
          // edges then have identical end points, even when viewed edge-on.
          const borderX = (1.72 - 1.65) / 2,
            borderZ = (1.5 - 1.48) / 2;
          for (const sign of [-1, 1]) {
            const edgeX = a + (sign * (1.65 + borderX)) / 2;
            B(p, edgeX, 0.304, b, borderX, 0.048, 1.48, 0x59654b);
            const edgeZ = b + (sign * (1.48 + borderZ)) / 2;
            B(p, a, 0.304, edgeZ, 1.65, 0.048, borderZ, 0x59654b);
            for (const side of [-1, 1])
              B(
                p,
                edgeX,
                0.304,
                b + (side * (1.48 + borderZ)) / 2,
                borderX,
                0.048,
                borderZ,
                0x59654b,
              );
          }
          L(
            p,
            a,
            0.304,
            b,
            1.65,
            0.048,
            1.48,
            (i + j) % 2 ? 0xd9c598 : 0xe6d6ad,
          );
        }
      for (let s of [-1, 1]) {
        const a = x + s * 2.95;
        C(p, a, 1.91, 5.61, 2.19, 0.05, 2.19, 0xb5c4b2, pi / 2);
        C(p, a + s * 0.29, 2.22, 5.66, 0.65, 0.04, 0.65, 0xffda9b, pi / 2);
        for (let i = -1; i <= 1; i++)
          S(
            p,
            a + 0.38 * i,
            1.5,
            5.66 + i * 0.042,
            1.22,
            0.67 + i * 0.14,
            0.12,
            i === 0 ? moss : 0x548180,
          );
        ring(p, a, 1.91, 5.77, 1.12, dark);
        for (let i = -2; i <= 2; i++)
          B(
            p,
            a + 0.385 * i,
            1.91,
            5.78,
            0.035,
            2 * Math.sqrt(1.21 - 0.148 * i * i),
            0.04,
            cedar,
          );
        B(p, a, 1.81, 5.79, 2.21, 0.052, 0.05, dark);
        U(
          p,
          x + s * 0.97,
          0.416,
          9.14,
          0.93,
          0.14,
          0.87,
          s < 0 ? 0x47746e : 0x984938,
        );
        B(p, x + s * 3.58, 0.49, 11.4, 0.96, 0.36, 2.1, oak);
        branch(p, x + s * 3.58, 0.67, 11.72);
        lamp(p, x + s * 3.58, 0.67, 10.85);
        pendant(p, a, 0.28, 7.47, 3.4);
        B(p, x + s * 1.62, 0.51, 10.22, 0.2, 0.38, 0.88, dark);
      }
      R(p, x, 0.749, 10.22, 3.95, 0.16, 1.15, dark);
      R(p, x, 0.84, 10.22, 2.77, 0.034, 0.83, 0xa87b4f);
      ironPot(p, x);
      for (let s of [-1, 1]) {
        let a = x + s * 0.95;
        C(p, a, 0.89, 10.01, 0.4, 0.04, 0.4, dark);
        placeTea(p, a, 0.977, 10.01, s < 0 ? 0 : 1);
        C(p, a, 0.89, 10.52, 0.42, 0.038, 0.3, linen);
        shape(
          p,
          new T.TorusGeometry(0.202, 0.004, 6, 40),
          a,
          0.91,
          10.52,
          1,
          0.69,
          1,
          brass,
          Math.PI / 2,
        );
        for (let d of [-1, 1])
          beam(
            p,
            V(a + d * 0.014, 0.882, 10.69),
            V(a + 0.37 + d * 0.021, 0.883, 10.67),
            0.009,
            cedar,
          );
        for (let i = -1; i <= 1; i++)
          S(
            p,
            a + i * 0.12,
            0.97,
            10.52,
            0.119,
            0.118,
            0.119,
            [0xfac1b5, linen, 0x90b16e][i + 1],
          );
      }
    } else {
      B(p, x, 0.59, 6.61, 5.49, 0.61, 3.28, cedar);
      B(p, x, 0.935, 6.61, 5.11, 0.095, 2.91, steamWater);
      for (let s of [-1, 1]) {
        let a = x + 3.89 * s;
        B(p, x + s * 2.65, 0.68, 6.61, 0.24, 0.8, 3.28, oak);
        B(p, x, 0.68, 6.61 + s * 1.535, 5.4, 0.8, 0.21, oak);
        if (s > 0)
          for (let j = 0; j < 18; j++)
            B(p, x - 2.56 + 0.3 * j, 0.64, 8.26, 0.285, 0.69, 0.045, 0xc98e58);
        B(p, a, 1.56, 1.67, 0.98, 2.56, 2.52, dark);
        for (let j = -1; j <= 1; j++)
          for (let k = 0; k < 3; k++) {
            let b = 1.67 + 0.81 * j,
              c = 0.73 + 0.8 * k;
            B(p, a - 0.51 * s, c, b, 0.071, 0.75, 0.756, cedar);
            B(p, a - 0.562 * s, c, b, 0.05, 0.042, 0.21, brass);
          }
        for (let j = -6; j <= 6; j++)
          B(p, x + s * 3.26 + j * 0.19, 1.53, 3.51, 0.104, 2.53, 0.14, dark);
        for (let j of [0, 1]) {
          let b = x + s * (1.12 + j * 1.52);
          B(front, b, 1.92, 9.79, 1.25, 2.82, 0.11, stone);
          C(front, b, 1.73, 9.69, 0.84, 0.054, 0.84, 0x98acac, pi / 2);
          ring(front, b, 1.73, 9.64, 0.43, brass);
          C(front, b, 1.93, 9.57, 0.047, 1.89, 0.047, brass);
          C(front, b, 2.87, 9.39, 0.32, 0.064, 0.32, ink);
          C(front, b, 0.49, 9.09, 0.44, 0.4, 0.44, cedar);
          B(front, b, 0.93, 9.48, 1.17, 0.1, 0.46, dark);
          for (let k = -1; k < 2; k++)
            C(
              front,
              b + k * 0.17,
              1.12,
              9.41,
              0.12,
              0.268,
              0.12,
              k === 0 ? moss : linen,
            );
        }
        lamp(p, x + s * 2.25, 0.29, 3.87);
        for (let i = 0; i < 3; i++)
          C(
            p,
            x + s * 2.58,
            1.17 + i * 0.134,
            7.67,
            0.155,
            0.6,
            0.155,
            linen,
            pi / 2,
          );
      }
    }
  }
  // Covered walks. Keep elevated parts separate for a continuous cutaway.
  for (let [x, z, w, d] of [
    [14.18, 4.55, 18.39, 2.41],
    [22, 1.15, 2.41, 4.4],
    [-9.5, -1.27, 23.4, 2.41],
    [-16, -2.98, 2.71, 1],
  ]) {
    const along = w > d;
    // Share endpoints across the whole T joint to avoid subpixel cracks.
    // The perpendicular run used to overlap the main walk by 5 mm.
    const trim = 0.067,
      span = along ? d : w;
    const inner = span - 2 * trim,
      edge = (span - trim) / 2;
    const cuts = along
      ? x === 14.18
        ? [
            x - w / 2,
            22 - span / 2,
            22 - inner / 2,
            22 + inner / 2,
            22 + span / 2,
            x + w / 2,
          ]
        : [x - w / 2, x + w / 2]
      : [z - d / 2, z + d / 2 - 0.005];
    for (let k = 1; k < cuts.length; k++) {
      const mid = (cuts[k] + cuts[k - 1]) / 2,
        length = cuts[k] - cuts[k - 1];
      for (const s of [-1, 0, 1]) {
        const width = s ? trim : inner;
        B(
          garden,
          along ? mid : x + s * edge,
          0.056,
          along ? z + s * edge : mid,
          along ? length : width,
          0.152,
          along ? width : length,
          s ? dark : oak,
        );
      }
    }
    if (d === 1) continue;
    B(high, x, 3.16, z, w + 0.24, 0.18, d + 0.22, ink);
    for (const s of [-1, 1])
      B(
        high,
        x + (along ? 0 : 1.16 * s),
        2.91,
        z + (along ? 1.16 * s : 0),
        along ? w : 0.16,
        0.32,
        along ? 0.16 : d,
        dark,
      );
    for (let i = 0.22; i < (along ? w : d); i += 0.45)
      B(
        high,
        x + (along ? i - w / 2 : 0),
        3.27,
        z + (along ? 0 : i - d / 2),
        along ? 0.045 : w,
        0.061,
        along ? d : 0.045,
        0x4e5b60,
      );
  }
  const lantern = bulb.clone();
  lantern.name = "GalleryLanterns";
  for (const [x, z] of posts) {
    B(high, x, 1.53, z, 0.15, 2.88, 0.15, dark);
    B(garden, x, 0.25, z, 0.24, 0.24, 0.24, stone);
    B(high, x, 2.19, z, 0.209, 0.39, 0.209, lantern);
    for (let j of [-1, 1])
      B(high, x, 2.19 + j * 0.22, z, 0.27, 0.064, 0.27, ink);
  }
  return lantern;
}
