import { read, save, clamp } from "./rig";
export const styles = ["禅意", "陪伴", "电影", "固定", "智能"];
export const delays = [0, 30, 60, 180, 300, 600];
type Context = {
  night: boolean;
  rain: boolean;
  sunset: boolean;
  close: boolean;
  active: boolean;
  rest: boolean;
  preferred: number;
  marks: number[];
  energy: number[];
  fun: number[];
};
export class Director {
  prefs = {
    style: 4,
    delay: 60,
    allowed: [true, true, false, true, false],
    pace: 1,
    travel: 1,
    events: true,
    ...read("director", {}),
  };
  active = false;
  lastInput = performance.now();
  next = 0;
  shot = "";
  style = 4;
  preferred = -1;
  previous: string[] = [];
  speed = 0;
  start(preferred = -1) {
    this.active = true;
    this.preferred = preferred;
    this.next = 0;
    this.speed = 0;
  }
  stop() {
    this.lastInput = performance.now();
    this.active = false;
    this.speed = 0;
    this.shot = "";
  }
  persist() {
    return save("director", this.prefs);
  }
  due(now: number, mode: number, blocked: boolean) {
    if (blocked) this.lastInput = now;
    return (
      !this.active &&
      !blocked &&
      this.prefs.delay > 0 &&
      this.prefs.allowed[mode] &&
      now - this.lastInput >= this.prefs.delay * 1000
    );
  }
  choose(now: number, c: Context, random = Math.random) {
    const pref = this.prefs;
    const style = (this.style =
      pref.style !== 4
        ? pref.style
        : c.active && c.close
          ? 2
          : c.night || c.rain || c.rest
            ? 0
            : 1);
    if (style === 3) {
      this.next = Infinity;
      this.speed = 0;
      return (this.shot = "fixed");
    }
    const [low, high] = [
      [60, 180],
      [30, 90],
      [10, 30],
    ][style];
    this.next = now + 1000 * (low + (high - low) * random()) * pref.pace;
    const options: [string, number][] = [
      ["garden", style === 0 ? 7 : 1],
      ["lake", c.sunset ? 9 : style === 0 ? 5 : 1],
      ["porch", c.rain ? 10 : 1],
      ["duo", c.close ? (c.active ? 12 : 6) : 0.3],
      ...[0, 1].map(
        (i) =>
          [
            "actor" + i,
            (style === 1 ? 6 : 2) +
              (c.preferred === i ? 6 : 0) +
              (c.energy[i] < 30 || c.fun[i] > 75 ? 2 : 0),
          ] as [string, number],
      ),
      ...c.marks.map((i) => ["mark" + i, 4] as [string, number]),
    ];
    const weighted = options.map(([key, w]) => ({
      key,
      w:
        this.previous[0] === key
          ? 0
          : this.previous.includes(key)
            ? w * 0.3
            : w,
    }));
    let t = random() * weighted.reduce((n, a) => n + a.w, 0);
    this.shot =
      c.preferred >= 0 && !this.shot
        ? "actor" + c.preferred
        : (weighted.find((a) => (t -= a.w) < 0)?.key ?? "garden");
    this.previous = [this.shot, ...this.previous].slice(0, 3);
    this.speed = this.shot.startsWith("mark")
      ? 0
      : (random() < 0.5 ? -1 : 1) *
        [0.002, 0.007, 0.021][style] *
        clamp(pref.travel, 0, 2);
    return this.shot;
  }
}
