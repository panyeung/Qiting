// Optional deep check of the saved silent film. Requires ffprobe and ffmpeg.
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const name = process.argv[2];
const count = Number(process.argv[3]) * 24;
assert(
  name && Number.isSafeInteger(count) && count > 0 && count <= 720,
  "Usage: node film-verify.cjs <film> <expected seconds>",
);
const info = JSON.parse(
  execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name,width,height,r_frame_rate:frame=best_effort_timestamp_time:format=duration",
      "-of",
      "json",
      "-i",
      name,
    ],
    { encoding: "utf8" },
  ),
);
assert.equal(info.streams.length, 1);
const track = info.streams[0];
assert.equal(track.codec_type, "video");
assert.equal(track.r_frame_rate, "24/1");
assert.equal(info.frames.length, count);
assert(Math.abs(Number(info.format.duration) - count / 24) < 0.002);
info.frames.forEach((frame, n) => {
  const pts = Number(frame.best_effort_timestamp_time);
  assert(
    Math.abs(pts - n / 24) < 0.0011,
    "Unexpected presentation time at " + n,
  );
});
const digests = execFileSync(
  "ffmpeg",
  ["-v", "error", "-xerror", "-i", name, "-f", "framemd5", "-"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .filter((s) => !s.startsWith("#"))
  .map((s) => s.split(",").pop().trim());
assert.equal(digests.length, count);
const unique = new Set(digests).size;
assert(unique > 1, "Static video");
console.log(
  track.codec_name,
  track.width,
  track.height,
  count,
  "frames at 24 fps,",
  unique,
  "distinct decoded images",
);
