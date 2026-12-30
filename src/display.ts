// Keep operating policy independent of WebGL so it can be replayed in tests.
export type Profile = "auto" | "eco" | "balanced" | "cinema";
export const profiles: Profile[] = ["auto", "eco", "balanced", "cinema"];
export const labels = ["自动", "轻量", "均衡", "精细"];
export const tiers = ["轻量", "均衡", "精细"];
export class Budget {
  profile: Profile;
  tier: number;
  scale = 1;
  fps = 0;
  slow = 0;
  samples = 0;
  private frames: number[] = [];
  private elapsed = 0;
  private highs = 0;
  private lows = 0;
  constructor(
    public mobile: boolean,
    choice: string,
    public safe = false,
  ) {
    this.choose(choice);
  }
  get goal() {
    return this.mobile ? 30 : 60;
  }
  choose(choice: string) {
    this.profile = this.safe
      ? "eco"
      : profiles.find((p) => p === choice) || "auto";
    this.tier =
      this.profile === "auto"
        ? this.mobile
          ? 1
          : 2
        : profiles.indexOf(this.profile) - 1;
    this.scale = 1;
    this.reset();
  }
  reset() {
    this.frames = [];
    this.elapsed =
      this.highs =
      this.lows =
      this.fps =
      this.slow =
      this.samples =
        0;
  }
  ratio(w: number, h: number, dpr: number, area: string, limit = 4096) {
    const base = this.mobile ? [0.94, 1.25, 1.65] : [1, 1.25, 1.65];
    const ceiling = this.safe
      ? 350000
      : (this.mobile ? [460000, 860000, 1550000] : [970000, 1870000, 3300000])[
          this.tier
        ];
    const cap = Math.min(
      Math.sqrt(ceiling / Math.max(1, w * h)),
      limit / Math.max(1, w, h),
    );
    const native = Math.min(
      dpr,
      base[this.tier],
      area === "island" ? 1.25 : 2,
      cap,
    );
    return Math.min(cap, Math.max(0.62, native * this.scale));
  }
  // Two slow windows to degrade, four strong windows to increase resolution.
  add(ms: number) {
    if (!Number.isFinite(ms) || ms <= 0) return false;
    this.frames.push(ms);
    this.elapsed += ms;
    if (this.elapsed < 2200 || this.frames.length < 2) return false;
    this.samples = this.frames.length;
    this.fps = (1000 * this.samples) / this.elapsed;
    this.slow = this.frames.sort((a, b) => a - b)[
      Math.ceil(0.95 * this.samples) - 1
    ];
    this.frames = [];
    this.elapsed = 0;
    if (this.profile !== "auto") return false;
    this.highs =
      this.fps > this.goal * 0.94 && this.slow < 1600 / this.goal
        ? this.highs + 1
        : 0;
    this.lows =
      this.fps < this.goal * 0.78 || this.slow > 2600 / this.goal
        ? this.lows + 1
        : 0;
    const prev = this.scale,
      level = this.tier;
    if (this.lows >= 2) {
      if (this.scale > 0.8) this.scale = 0.8;
      else if (this.tier > 0) {
        this.tier--;
        this.scale = 0.8;
      } else this.scale = 0.67;
      this.lows = 0;
    }
    if (this.highs >= 4) {
      this.highs = 0;
      if (this.scale < 1) this.scale = Math.min(1, this.scale + 0.1);
      else if (this.tier < (this.mobile ? 1 : 2)) {
        this.tier++;
        this.scale = 1;
      }
    }
    return prev !== this.scale || level !== this.tier;
  }
}
