import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AnimationMixer, Box3, Vector3 } from "three";
import { readFileSync } from "node:fs";
import assert from "node:assert";
for (let name of ["Mochi", "Pochi"]) {
  let data = readFileSync("assets/" + name + ".glb");
  let result = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
  );
  assert.equal(result.animations.length, 14);
  const fingerprint = (c) =>
    JSON.stringify(c.tracks.map((t) => Array.from(t.values)));
  assert.equal(new Set(result.animations.map(fingerprint)).size, 14);
  let mixer = new AnimationMixer(result.scene);
  for (let clip of result.animations) {
    let a = mixer.clipAction(clip).play();
    mixer.update(clip.duration * 0.5);
    result.scene.updateMatrixWorld(true);
    let box = new Box3().setFromObject(result.scene, true);
    let size = box.getSize(new Vector3());
    console.log(
      name,
      clip.name,
      clip.tracks.length,
      size
        .toArray()
        .map((x) => x.toFixed(2))
        .join(" "),
    );
    assert(
      size.y > (clip.name === "Lie" ? 0.6 : 1) && size.y < 2.3 && size.x < 2.8,
    );
    if (clip.name === "Lie") assert(size.z > 1.6 && size.y < 1.4);
    assert(clip.tracks.every((t) => t.values.every(Number.isFinite)));
    a.stop();
  }
}
