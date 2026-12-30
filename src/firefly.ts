import * as T from "three";
import { flight, Position } from "./acting";

export function firefly(parent: T.Group, glowMap: T.Texture) {
  const group = new T.Group();
  group.name = "PalmFirefly";
  const core = new T.Mesh(
    new T.SphereGeometry(0.025, 16, 10),
    new T.MeshBasicMaterial({ color: 0xfffcd1, toneMapped: false }),
  );
  const haze = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      transparent: true,
      depthWrite: false,
      color: 0xffbd35,
      blending: T.AdditiveBlending,
    }),
  );
  const wings = [-1, 1].map((sign) => {
    const wing = new T.Mesh(
      new T.SphereGeometry(1, 12, 8),
      new T.MeshBasicMaterial({
        color: 0xffffce,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    wing.scale.set(0.033, 0.012, 0.006);
    group.add(wing);
    return { sign, wing };
  });
  group.add(core, haze);
  parent.add(group);
  const light = new T.PointLight(0xffb432, 0, 1.9, 1.65);
  // Keep light count constant across cuts, including when the bug leaves.
  parent.add(light);
  function off() {
    group.visible = false;
    light.intensity = 0;
  }
  off();
  function update(u: number, seconds: number, a: Position, b: Position) {
    const p = flight(u, a, b),
      pulse =
        0.78 + 0.17 * Math.sin(8.7 * seconds) + 0.05 * Math.sin(17.2 * seconds);
    group.visible = p.glow > 0.001;
    group.position.set(p.x, p.y, p.z);
    group.scale.setScalar(Math.sqrt(p.glow));
    core.scale.set(0.78, 1.19, 0.85);
    const beat = 0.63 + 0.44 * Math.sin(seconds * 39);
    for (const { wing, sign } of wings) {
      wing.rotation.z = sign * beat;
      wing.position.set(
        sign * 0.029 * Math.cos(beat),
        0.011 + 0.029 * Math.sin(beat),
        0,
      );
    }
    haze.scale.setScalar(0.41 + 0.16 * pulse);
    haze.material.opacity = pulse * p.glow;
    light.position.copy(group.position);
    light.intensity = 0.21 * p.glow * pulse;
  }
  return { off, update };
}
