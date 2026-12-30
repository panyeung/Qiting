import * as T from "three";

export const surface = {
  lakeVP: { value: new T.Matrix4() },
  lakeImage: { value: null as T.Texture | null },
  lakeMix: { value: 0 },
};
export const pondHeight = 0.185;
export function lakeMirror(r: T.WebGLRenderer, scene: T.Scene, pond: T.Mesh) {
  const virtual = new T.PerspectiveCamera(),
    dir = new T.Vector3(),
    vp = new T.Matrix4(),
    bounds = new T.Box3(),
    frustum = new T.Frustum(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4();
  let target: T.WebGLRenderTarget,
    last = -Infinity,
    frames = 0;
  let skipped = 0;
  const prior = new T.Matrix4(),
    forward = new T.Vector3(),
    previousDirection = new T.Vector3();
  function release() {
    surface.lakeMix.value = 0;
    surface.lakeImage.value = null;
    target?.dispose();
    target = undefined;
    last = -Infinity;
  }
  function render(
    c: T.PerspectiveCamera,
    tier: number,
    force = false,
    slow = false,
  ) {
    if (!tier) {
      if (target) release();
      return;
    }
    c.updateMatrixWorld();
    vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    if (bounds.isEmpty()) bounds.setFromObject(pond);
    if (
      c.position.y <= pondHeight + 0.04 ||
      bounds.distanceToPoint(c.position) > 56 ||
      !frustum.setFromProjectionMatrix(vp).intersectsBox(bounds)
    ) {
      surface.lakeMix.value = 0;
      last = -Infinity;
      return;
    }
    const edge = tier === 2 ? 896 : 448;
    const width = Math.max(1, Math.round(edge * Math.min(1, c.aspect)));
    const height = Math.max(1, Math.round(edge * Math.min(1, 1 / c.aspect)));
    const now = performance.now();
    if (!target) target = new T.WebGLRenderTarget(width, height);
    else if (
      !force &&
      target.width === width &&
      target.height === height &&
      surface.lakeMix.value
    ) {
      const stable = prior.equals(vp);
      // Do not multiply an already long frame by a second scene pass.
      // A camera cut must still produce a fresh reflection immediately.
      if (stable && slow && ++skipped < 6) return;
      c.getWorldDirection(forward);
      forward.y *= -1;
      const close =
        virtual.position.distanceToSquared(
          dir.set(c.position.x, 2 * pondHeight - c.position.y, c.position.z),
        ) < 0.15 &&
        virtual.getWorldDirection(previousDirection).dot(forward) > 0.998;
      if (now - last < (tier === 2 ? 65 : 180) && (stable || close)) return;
    }
    prior.copy(vp);
    skipped = 0;
    target.setSize(width, height);
    virtual.copy(c, false);
    virtual.position.y = 2 * pondHeight - c.position.y;
    c.getWorldDirection(dir);
    dir.y *= -1;
    virtual.up.set(0, 1, 0).applyQuaternion(c.quaternion);
    virtual.up.y *= -1;
    virtual.lookAt(dir.add(virtual.position));
    virtual.updateMatrixWorld();
    // Oblique near plane as in Three.js Reflector. Clip the bed and terrain,
    // keeping the normal camera's XY projection for every photograph tile.
    plane.normal.set(0, 1, 0);
    plane.constant = -pondHeight;
    plane.applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = virtual.projectionMatrix.elements;
    q.set(
      (Math.sign(clip.x) + e[8]) / e[0],
      (Math.sign(clip.y) + e[9]) / e[5],
      -1,
      (1 + e[10]) / e[14],
    );
    const denom = clip.dot(q);
    if (denom < 1e-5) {
      surface.lakeMix.value = 0;
      last = -Infinity;
      return;
    }
    clip.multiplyScalar(2 / denom);
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    const old = r.getRenderTarget(),
      pending = r.shadowMap.needsUpdate,
      visible = pond.visible;
    try {
      surface.lakeMix.value = 0;
      pond.visible = false;
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(target);
      r.clear();
      r.render(scene, virtual);
      surface.lakeVP.value.multiplyMatrices(
        virtual.projectionMatrix,
        virtual.matrixWorldInverse,
      );
      surface.lakeImage.value = target.texture;
      surface.lakeMix.value = 1;
      frames++;
      last = performance.now();
    } finally {
      pond.visible = visible;
      r.shadowMap.needsUpdate = pending;
      r.setRenderTarget(old);
    }
  }
  return {
    render,
    release,
    report: () => ({
      frames,
      active: !!surface.lakeMix.value,
      width: target?.width || 0,
      height: target?.height || 0,
    }),
  };
}
