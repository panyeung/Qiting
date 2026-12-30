type Contact = {
  x: number;
  y: number;
  sx: number;
  sy: number;
  b: number;
  start: number;
};
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function pair([a, b]: Contact[]) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.max(8, gap(a, b)),
    a: Math.atan2(b.y - a.y, b.x - a.x),
  };
}
export interface Actions {
  enabled(): boolean;
  begin(e: PointerEvent): void;
  drag(x: number, y: number, button: number): void;
  two(
    x: number,
    y: number,
    dx: number,
    dy: number,
    angle: number,
    scale: number,
  ): void;
  zoom(x: number, y: number, amount: number): void;
  tap(x: number, y: number, double: boolean): void;
  hold(x: number, y: number): void;
  stick(e: PointerEvent, dx: number, dy: number, phase: string): boolean;
  release(): void;
}
export function input(el: HTMLCanvasElement, a: Actions) {
  const points = new Map<number, Contact>();
  let moved = false,
    multi = false,
    hold,
    tap,
    previous,
    base,
    prior,
    twist = false,
    pinch = false,
    tilt = false;
  const resetPair = () => {
    twist = pinch = tilt = false;
    base = prior = pair([...points.values()]);
  };
  const cancelTap = () => {
    clearTimeout(tap);
    previous = null;
  };
  el.style.touchAction = "none";
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("pointerdown", (e) => {
    if (!a.enabled()) return;
    el.setPointerCapture(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    a.begin(e);
    clearTimeout(hold);
    points.set(e.pointerId, {
      x,
      y,
      sx: x,
      sy: y,
      b: e.button,
      start: performance.now(),
    });
    if (points.size === 1) {
      moved = multi = false;
      if (previous && gap(previous, { x, y }) > 26) cancelTap();
      hold = setTimeout(() => {
        if (!moved && !multi && a.enabled()) {
          moved = true;
          cancelTap();
          a.hold(x, y);
        }
      }, 500);
      a.stick(e, 0, 0, "start");
    } else {
      multi = true;
      cancelTap();
      a.stick(e, 0, 0, "end");
      if (points.size === 2) resetPair();
    }
  });
  el.addEventListener("pointermove", (e) => {
    const p = points.get(e.pointerId);
    if (!p || !a.enabled()) return;
    const x = e.clientX,
      y = e.clientY,
      dx = x - p.x,
      dy = y - p.y;
    p.x = x;
    p.y = y;
    if (points.size === 2) {
      const q = pair([...points.values()]);
      const angle = (t) => Math.atan2(Math.sin(q.a - t.a), Math.cos(q.a - t.a));
      twist ||= Math.abs(angle(base)) > Math.PI / 30;
      pinch ||= Math.abs(q.d / base.d - 1) > 0.03;
      tilt ||=
        Math.abs(q.y - base.y) > 12 &&
        Math.abs(q.y - base.y) > Math.abs(q.x - base.x);
      a.two(
        q.x,
        q.y,
        q.x - prior.x,
        tilt ? q.y - prior.y : 0,
        twist ? angle(prior) : 0,
        pinch ? Math.log(prior.d / q.d) : 0,
      );
      prior = q;
      return;
    }
    if (points.size !== 1) return;
    const first = !moved;
    if (first && Math.hypot(x - p.sx, y - p.sy) < 8) return;
    moved = true;
    cancelTap();
    clearTimeout(hold);
    if (!multi && a.stick(e, x - p.sx, y - p.sy, "move")) return;
    a.drag(first ? x - p.sx : dx, first ? y - p.sy : dy, p.b);
  });
  function end(e: PointerEvent) {
    const p = points.get(e.pointerId);
    if (!p) return;
    points.delete(e.pointerId);
    clearTimeout(hold);
    a.stick(e, 0, 0, "end");
    if (points.size === 2) resetPair();
    if (points.size === 1) {
      const [q] = points.values();
      q.sx = q.x;
      q.sy = q.y;
      moved = false;
    }
    if (points.size) return;
    a.release();
    if (
      !a.enabled() ||
      multi ||
      moved ||
      p.b ||
      e.type !== "pointerup" ||
      Math.hypot(e.clientX - p.sx, e.clientY - p.sy) >= 8
    )
      return;
    const now = performance.now(),
      dbl = previous && now - previous.at <= 300 && gap(previous, p) < 26;
    cancelTap();
    if (dbl) a.tap(p.x, p.y, true);
    else {
      previous = { ...p, at: now };
      tap = setTimeout(() => {
        previous = null;
        if (a.enabled()) a.tap(p.x, p.y, false);
      }, 300);
    }
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    el.addEventListener(type, end);
  window.addEventListener("blur", () => {
    points.clear();
    clearTimeout(hold);
    cancelTap();
    a.release();
  });
  el.addEventListener(
    "wheel",
    (e) => {
      if (a.enabled()) {
        e.preventDefault();
        a.zoom(
          e.clientX,
          e.clientY,
          Math.max(
            -0.4,
            Math.min(0.4, e.deltaY * (e.deltaMode ? 0.038 : 0.0012)),
          ),
        );
      }
    },
    { passive: false },
  );
  return { cancelTap, busy: () => points.size > 0 };
}
