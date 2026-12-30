import * as T from "three";

// Keep UVs, joints and normals on a single surface. Only swap the triangle list.
// Rows meet at a welded meridian and may end on an incomplete stride.
export function gridIndices(
  cols: number,
  rows: number,
  step: number,
  face = false,
) {
  const index: number[] = [];
  for (let y = 0; y < rows; y += step) {
    const r = Math.min(y + step, rows);
    for (let x = 0; x < cols; x += step) {
      const next = x + step < cols ? x + step : 0;
      const a = y * cols + x,
        b = y * cols + next,
        c = r * cols + x,
        d = r * cols + next;
      if (face) index.push(a, c, d, d, b, a);
      else index.push(a, b, c, c, b, d);
    }
  }
  return index;
}
export function meshDetail() {
  const levels: Array<(n: number) => void> = [];
  let tier = 0;
  function add(g: T.BufferGeometry, w: number, h: number, face = false) {
    const indices = [g.index];
    levels.push((level) => {
      indices[level] ??= new T.Uint16BufferAttribute(
        gridIndices(w, h, level === 1 ? 2 : 4, face),
        1,
      );
      g.setIndex(indices[level]);
    });
  }
  function update(height: number) {
    const next =
      height < (tier === 2 ? 101 : 81)
        ? 2
        : height < (tier > 0 ? 245 : 210)
          ? 1
          : 0;
    if (next === tier) return;
    tier = next;
    for (const set of levels) set(tier);
  }
  return { add, update };
}
