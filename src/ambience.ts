import { walkPace, type Travel } from "./travel";
import { stepLength } from "./layout";
import { room, zones } from "./routine";
export class Soundscape {
  ctx: AudioContext;
  ambient = false;
  music = false;
  listener = 0;
  private master: GainNode;
  private tap: GainNode;
  private loops: Record<string, GainNode> = {};
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private feet = [0, 0];
  private shot = 0;
  private async buffer(id: string) {
    if (!this.buffers.has(id)) {
      const data = (window as any).QitingSound?.[id];
      const loading = data
        ? Promise.resolve(
            Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
          )
        : fetch("audio/" + id + ".mp3").then((r) => r.arrayBuffer());
      this.buffers.set(
        id,
        loading.then((b) => this.ctx.decodeAudioData(b)),
      );
    }
    return this.buffers.get(id);
  }
  private async loop(id: string) {
    if (this.loops[id]) return;
    const c = this.ctx;
    let buffer: AudioBuffer;
    if (id === "rain" || id === "wind") {
      const rate = c.sampleRate;
      buffer = c.createBuffer(2, rate * 7, rate);
      for (let j = 0; j < 2; j++) {
        let b = buffer.getChannelData(j),
          prev = 0;
        for (let i = 0; i < b.length; i++) {
          const noise = Math.random() * 2 - 1;
          prev = 0.984 * prev + 0.016 * noise;
          b[i] =
            id === "wind"
              ? prev * (0.48 + 0.22 * Math.sin((Math.PI * 4 * i) / b.length))
              : noise * 0.035 + prev * 0.26;
        }
        if (id === "rain")
          for (let n = 0; n < 430; n++) {
            const phase = Math.floor(Math.random() * (b.length - 2048)),
              pitch = 0.17 + Math.random() * 0.34;
            for (let i = 0; i < 2048; i++)
              b[phase + i] += 0.049 * Math.sin(i * pitch) * Math.exp(-i / 199);
          }
      }
    } else {
      const original = await this.buffer(id);
      if (id === "dusk") buffer = original;
      else {
        let overlap = Math.floor(original.sampleRate * 0.65),
          size = original.length - overlap;
        buffer = c.createBuffer(
          original.numberOfChannels,
          size,
          original.sampleRate,
        );
        for (let j = 0; j < original.numberOfChannels; j++) {
          const src = original.getChannelData(j),
            dst = buffer.getChannelData(j);
          dst.set(src.subarray(0, size));
          for (let i = 0; i < overlap; i++)
            dst[i] = src[i] * (i / overlap) + src[size + i] * (1 - i / overlap);
        }
      }
    }
    if (this.loops[id]) return;
    const src = c.createBufferSource(),
      gain = (this.loops[id] = c.createGain());
    gain.gain.value = 0;
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    gain.connect(this.master);
    src.start();
  }
  async toggle(kind: "music" | "ambient") {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.master = c.createGain();
      this.master.gain.value = 0;
      this.master.connect(c.destination);
      this.tap = c.createGain();
      this.tap.connect(this.master);
    }
    await this.ctx.resume();
    if (!this[kind])
      await Promise.all(
        (kind === "music" ? ["dusk"] : ["wind", "spring", "rain"]).map((k) =>
          this.loop(k),
        ),
      );
    this[kind] = !this[kind];
    if (!this[kind])
      for (const [id, g] of Object.entries(this.loops))
        if ((kind === "music") === (id === "dusk"))
          g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }
  private hit(hz: number, amp: number, pan: number) {
    const c = this.ctx,
      now = c.currentTime;
    const src = c.createOscillator(),
      gain = c.createGain(),
      pos = c.createStereoPanner();
    pos.pan.value = pan;
    src.type = "triangle";
    src.frequency.setValueAtTime(hz, now);
    src.frequency.exponentialRampToValueAtTime(hz * 0.46, now + 0.062);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(amp, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.077);
    src.connect(gain).connect(pos).connect(this.tap);
    src.start(now);
    src.stop(now + 0.08);
  }
  update(t: Travel, focus: any, clock: number) {
    const v = t.v,
      z = (this.listener = room(focus));
    if (!this.ctx) return;
    const now = this.ctx.currentTime,
      outside = [2, 3, 4, 13].includes(z);
    this.master.gain.setTargetAtTime(v.routine.volume / 100, now, 0.07);
    const levels = {
      spring:
        z === 12
          ? 0.82
          : z === 2
            ? 0.62
            : z === 4
              ? 0.27
              : z === 11
                ? 0.13
                : 0.024,
      wind:
        z === 13
          ? 0.68
          : outside
            ? 0.48
            : z === 11
              ? 0.23
              : z === 10
                ? 0.055
                : 0.117,
      rain: v.weather === 1 ? (outside ? 0.89 : 0.4) : 0,
      dusk: z === 6 ? 0.25 : z === 10 ? 0.69 : z === 11 ? 0.4 : 0.56,
    };
    for (const [id, g] of Object.entries(this.loops))
      g.gain.setTargetAtTime(
        (id === "dusk" ? this.music : this.ambient) ? levels[id] : 0,
        now,
        0.48,
      );
    if (!this.ambient || !v.speed) return;
    t.walkers.forEach((w, i) => {
      // Feet land a quarter cycle after the start of a stride.
      const current = Math.floor(w.stride / stepLength + .5),
        p = w.actual,
        dx = p.x - focus.x;
      let strength =
        1 / (1 + Math.hypot(dx, p.y - focus.y, p.z - focus.z) * 0.38);
      if (current !== this.feet[i] && w.walk) {
        const pace = walkPace(w, t.walkers[1-i], t.rhythm.filming);
        this.hit(p.y > 0.9 ? 184 : 119, 0.11 * strength * pace, Math.tanh(dx * 0.43));
      }
      this.feet[i] = current;
      if (w.active?.mode === "type" && clock > this.shot) {
        this.hit(
          1050 + Math.random() * 410,
          0.032 * strength,
          Math.tanh(dx * 0.43),
        );
        this.shot = clock + 0.105 + Math.random() * 0.22;
      }
    });
  }
  hide(hidden: boolean) {
    if (this.ctx)
      (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }
  state() {
    return {
      ambient: this.ambient,
      music: this.music,
      zone: zones[this.listener],
    };
  }
}
