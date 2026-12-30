import { fps } from "./sequence";
import {
  Output,
  BufferTarget,
  Mp4OutputFormat,
  WebMOutputFormat,
  CanvasSource,
  canEncodeVideo,
  Quality,
} from "mediabunny";

export type Size = { width: number; height: number };
// Prefer explicit bitrates. Older WebCodecs implementations can accept a
// quantizer configuration but silently produce heavily blocked keyframes.
const filmQuality = ({ width, height }: Size) =>
  new Quality({
    bitrate: Math.min(width, height) >= 720 ? 9_000_000 : 2_500_000,
  });

export async function formatFor(size: Size) {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined")
    return null;
  for (const codec of ["avc", "vp9", "vp8"] as const) {
    if (
      await canEncodeVideo(codec, {
        ...size,
        quality: filmQuality(size),
      }).catch(() => false)
    )
      return { codec, ext: codec === "avc" ? "mp4" : "webm" };
  }
  return null;
}

export async function encodeFilm(
  canvas: HTMLCanvasElement,
  format: NonNullable<Awaited<ReturnType<typeof formatFor>>>,
  frames: number,
  signal: AbortSignal,
  draw: (seconds: number) => void,
  progress: (n: number) => void,
) {
  const target = new BufferTarget();
  const output = new Output({
    target,
    format:
      format.ext === "mp4" ? new Mp4OutputFormat() : new WebMOutputFormat(),
  });
  const received = new Set<number>();
  const source = new CanvasSource(canvas, {
    codec: format.codec,
    quality: filmQuality(canvas),
    keyFrameInterval: 1,
    onEncodedPacket(packet) {
      received.add(Math.round(packet.timestamp * fps));
    },
  });
  output.addVideoTrack(source, { frameRate: fps });
  const cancel = () => {
    void output.cancel().catch(() => {});
  };
  signal.throwIfAborted();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await output.start();
    for (let n = 0; n < frames; n++) {
      signal.throwIfAborted();
      draw(n / fps);
      // No wall clock and no frame skipping. Wait for encoder backpressure.
      await source.add(n / fps, 1 / fps, { keyFrame: n % fps === 0 });
      progress(n + 1);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    signal.throwIfAborted();
    await output.finalize();
    signal.throwIfAborted();
    for (let n = 0; n < frames; n++)
      if (!received.has(n)) throw Error("missing frame");
    if (!target.buffer?.byteLength) throw Error("empty film");
    return new Blob([target.buffer], { type: "video/" + format.ext });
  } catch (error) {
    if (!signal.aborted && output.state !== "finalized") cancel();
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
