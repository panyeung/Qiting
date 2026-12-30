import * as T from "three";
// Fold a single blossom around its calyx. The notch at the tip of each petal
// breaks the outline while the pale edge catches grazing light from behind.
export function blossom() {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = [];
  const color = new T.Color();
  function vertex(a: number, r: number, z: number, hex: number) {
    p.push(Math.cos(a) * r, Math.sin(a) * r, z);
    c.push(...color.setHex(hex).toArray());
  }
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5,
      base = p.length / 3,
      fold = 0.18 + 0.08 * Math.sin(9 * k);
    vertex(a, 0.02, -0.26, 0xa44a5a);
    vertex(a - 0.61, 0.64, fold * 0.38, 0xffc8ca);
    vertex(a - 0.33, 1.01, fold, 0xfffaf3);
    vertex(a, 0.87, fold - 0.11, 0xffe9db);
    vertex(a + 0.32, 1, fold + 0.045, 0xfff9f2);
    vertex(a + 0.61, 0.63, fold * 0.41, 0xffcece);
    vertex(a, 0.58, -0.09, 0xffd6cc);
    for (let i = 0; i < 6; i++)
      index.push(base + i, base + ((i + 1) % 6), base + 6);
    vertex(a - 0.2, 0.15, -0.15, 0xff9c42);
    vertex(a + 0.22, 0.15, -0.15, 0xffcd62);
    vertex(a + 0.22, 0.24, 0.03, 0xffdc82);
    index.push(base + 7, base + 8, base + 9);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
