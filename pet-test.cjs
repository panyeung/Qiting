const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const out = buildSync({
  entryPoints: ["src/pets.ts"],
  platform: "node",
  bundle: true,
  write: false,
  external: ["three"],
});
const mod = { exports: {} };
new Function("module", "require", out.outputFiles[0].text)(mod, require);
const { createPet } = mod.exports;
const { Vector3 } = require("three");
for (const species of ["kitten", "shiba"]) {
  const p = createPet(species);
  const dt = 1 / 60,
    feet = p.legs,
    counts = feet.map(() => 0);
  let drift = 0,
    contacts = 0,
    maxGap = 0;
  const world = () => feet.map((l) => l.paw.getWorldPosition(new Vector3()));
  p.update(dt);
  for (let i = 0; i < 1080; i++) {
    const before = world(),
      planted = feet.map((l) => l.swing === 1);
    const speed = i < 180 ? 0.44 : i < 360 ? 0.82 : i < 540 ? 0.42 : 0;
    if (i >= 360 && i < 720) p.root.rotation.y += dt * 1.15;
    p.root.translateZ(speed * dt);
    p.update(dt, i > 930 ? "sleep" : i > 825 ? "sit" : "stand");
    const after = world();
    feet.forEach((l, k) => {
      assert(Number.isFinite(after[k].z) && after[k].y >= -1e-6);
      maxGap = Math.max(
        maxGap,
        Math.hypot(l.paw.position.x - l.x, l.paw.position.z - l.z),
      );
      if (l.swing === 1) {
        assert(Math.abs(after[k].y) < 1e-6);
        if (planted[k]) {
          contacts++;
          drift = Math.max(drift, after[k].distanceTo(before[k]));
        } else counts[k]++;
      }
    });
    assert(feet.some((l) => l.swing === 1));
  }
  assert(drift < 1e-6 && counts.every((c) => c > 5));
  assert(maxGap < 0.65);
  assert(feet.every((l) => l.swing === 1));
  const triangles = () => {
    let count = 0;
    p.root.traverseVisible((o) => {
      if (o.isMesh) count += o.geometry.index.count / 3;
    });
    return count;
  };
  const high = triangles();
  const near = () => feet[0].paw.children[1].visible;
  for (const [pixels, visible] of [
    [200, false],
    [225, false],
    [246, true],
    [213, true],
    [70, false],
  ]) {
    p.update(dt, "sleep", pixels);
    assert.equal(near(), visible);
  }
  assert(triangles() < high / 2);
  p.pet();
  p.update(dt, "stand", 300, true);
  assert(!near());
  console.log({ species, contacts, counts, drift, maxGap });
  p.dispose();
}
