const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const bundle = buildSync({
  entryPoints: ["src/recording.ts"],
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
}).outputFiles[0].text;
const button = {},
  canvas = new EventTarget(),
  windowStub = new EventTarget(),
  doc = new EventTarget();
const timers = new Map(),
  downloads = [],
  messages = [];
let trackStops = 0,
  requests = 0,
  now = 0,
  inStoryboard = false,
  update,
  timeoutMs,
  current;
const track = {
  stop() {
    trackStops++;
  },
  requestFrame() {
    requests++;
  },
};
const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
canvas.captureStream = () => stream;
doc.querySelector = () => button;
windowStub.setInterval = (f) => {
  update = f;
  return 11;
};
windowStub.setTimeout = (f, ms) => {
  timeoutMs = ms;
  timers.set(1, f);
  return 1;
};
class TestRecorder {
  static isTypeSupported = () => true;
  constructor(stream) {
    current = this;
    this.stream = stream;
  }
  start() {
    this.state = "recording";
  }
  push(bytes) {
    this.ondataavailable({ data: new Blob([bytes]) });
  }
  stop() {
    assert.equal(this.state, "recording");
    this.state = "inactive";
    this.onstop();
  }
}
const api = {};
new Function(
  "module",
  "window",
  "document",
  "MediaRecorder",
  "clearTimeout",
  "performance",
  bundle,
)(
  api,
  windowStub,
  doc,
  TestRecorder,
  (id) => timers.delete(id),
  { now: () => now },
);
const r = api.exports.recorder(
  canvas,
  (blob) => downloads.push(blob.size),
  (msg) => messages.push(msg),
  () => inStoryboard,
);
r.start();
button.onclick();
button.onclick();
assert.equal(requests, 1);
assert.equal(current.state, "recording");
current.push("");
assert.equal(r.active(), true);
current.push("first");
assert.deepEqual(downloads, [5]);
assert.equal(r.active(), false);
assert.equal(timers.size, 0);
r.start();
current.push("clip");
button.onclick();
assert.deepEqual(downloads, [5, 4]);
r.start();
button.onclick();
timers.get(1)();
assert.equal(messages.length, 1);
assert.equal(downloads.length, 2);
r.start();
current.push("save");
canvas.dispatchEvent(new Event("webglcontextlost"));
assert.equal(trackStops, 4);
assert.equal(timers.size, 0);
assert.deepEqual(downloads, [5, 4, 4]);
console.log(
  "Recorder handles early stop, blank chunks, timeout, stream cleanup and context loss",
);

// End of a storyboard can happen before the first MediaRecorder chunk.
r.start();
const pendingRequests = requests;
r.finishShortTake({ includeNextFrame: true });
assert.equal(timeoutMs, 2400);
assert.equal(r.active(), true);
assert.equal(requests, pendingRequests + 1);
current.push("");
assert.equal(r.active(), true);
current.push("last shot");
assert.equal(r.active(), false);
assert.equal(downloads.at(-1), 9);
assert.equal(timers.size, 0);
console.log("Automatic end waits for a nonempty chunk and releases the stream");

// Previous chunks do not contain the pose that the renderer is about to draw.
r.start();
current.push("first");
const beforeEnd = requests;
r.finishShortTake({ includeNextFrame: true });
assert.equal(current.state, "recording", "stopped before the last frame");
assert.equal(requests, beforeEnd + 1);
assert.equal(timeoutMs, 500);
button.onclick();
current.push("");
assert(r.active());
current.push("last");
assert.equal(r.active(), false);
assert.equal(downloads.at(-1), 9);
assert.equal(timers.size, 0);

// Some browsers only flush the final data when stopped.
r.start();
current.push("saved");
r.finishShortTake({ includeNextFrame: true });
timers.get(1)();
assert.equal(r.active(), false);
assert.equal(downloads.at(-1), 5);
assert.equal(timers.size, 0);

// Losing the canvas while the final frame is pending must still stop now.
r.start();
current.push("before loss");
const stopsBeforeLoss = trackStops;
r.finishShortTake({ includeNextFrame: true });
canvas.dispatchEvent(new Event("webglcontextlost"));
assert.equal(r.active(), false);
assert.equal(trackStops, stopsBeforeLoss + 1);
assert.equal(downloads.at(-1), 11);
assert.equal(timers.size, 0);
console.log("Storyboard end requests the last frame even after earlier chunks");

// The 30-second clock can run before the final draw of a five-shot board.
r.start();
current.push("camera");
now += 30000;
update();
assert.equal(r.active(), false);
assert.equal(timers.size, 0);
inStoryboard = true;
r.start();
current.push("first");
const beforeLimit = requests;
now += 30000;
update();
assert(r.active(), "30-second limit preempted the last storyboard frame");
assert.equal(requests, beforeLimit + 1);
assert.equal(timeoutMs, 500);
r.finishShortTake({ includeNextFrame: true });
assert.equal(requests, beforeLimit + 1);
current.push("last");
assert.equal(downloads.at(-1), 9);
assert.equal(r.active(), false);
assert.equal(timers.size, 0);
console.log("Only a storyboard drains its last frame at the recording limit");
