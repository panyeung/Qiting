// Local secondary motion only. No animation or save state is written by this solver.
export class FollowThrough {
  private heading = NaN;
  private velocity = 0;
  lean = 0;
  phase = 0;
  lids = 1;
  gust = 0;
  constructor(private index: number) {}
  update(dt: number, heading: number, weather: number) {
    if (!(dt > 0) || !Number.isFinite(heading)) return;
    dt = Math.min(dt, 0.12);
    const d = Number.isFinite(this.heading) ? heading - this.heading : 0;
    this.heading = heading;
    const rate = Math.atan2(Math.sin(d), Math.cos(d)) / dt;
    const target = Math.max(-0.12, Math.min(0.12, -rate * 0.038));
    const steps = Math.ceil(dt * 120),
      h = dt / steps;
    for (let k = 0; k < steps; k++) {
      this.velocity += ((target - this.lean) * 160 - 18 * this.velocity) * h;
      this.lean += this.velocity * h;
    }
    this.phase += dt;
    const t = this.phase;
    const age = (t + this.index * 1.85) % (4.21 + this.index * 0.68);
    const beat = Math.min(1, Math.abs(age - 2.18) / 0.118);
    this.lids = 0.086 + 0.914 * beat * beat * (3 - 2 * beat);
    this.gust =
      (0.0035 * Math.sin(t * 1.54) + 0.0014 * Math.sin(3.7 * t + this.index)) *
      (weather === 1 ? 1.6 : 0.8);
  }
}
