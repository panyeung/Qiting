// Render just the real footfall signal, with no audio device or asset requests.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const source = `
import { start } from "./src/life";
import { Travel } from "./src/travel";
import { Soundscape } from "./src/ambience";

window.measureStep = async (mode, stride) => {
  const v = start();
  v.routine.mode = 2;
  const bed = new Travel(v).options.find(s => s.key === "bed1");
  v.people[1].location = {...bed.dock, seat:"bed1", manual:false};
  const t = new Travel(v), w = t.walkers[0];
  w.pos = {x:12.15, z:-8.85, l:1};
  w.walk = true;
  w.stride = stride;
  w.manual = mode === "manual";
  t.rhythm.filming = mode === "film";
  const sound = new Soundscape();
  const ctx = new OfflineAudioContext(2,4800,48000);
  sound.ctx = ctx;
  sound.master = ctx.createGain();
  sound.tap = ctx.createGain();
  // Measure ahead of the listener's volume control.
  sound.tap.connect(ctx.destination);
  sound.ambient = mode !== "muted";
  sound.update(t,w.actual,.4);
  const buffer = await ctx.startRendering();
  return Math.max(...buffer.getChannelData(0).map(Math.abs));
};
`;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium", args:["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    const bundle = buildSync({stdin:{contents:source,resolveDir:__dirname},bundle:true,write:false});
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const peak = (mode, distance = .2) =>
      page.evaluate(args => window.measureStep(...args), [mode,distance]);
    assert.equal(await peak("muted"),0);
    assert.equal(await peak("quiet",.19),0);
    const quiet = await peak("quiet"), manual = await peak("manual");
    assert(quiet > 0 && quiet < manual * .7);
    assert(Math.abs(manual - await peak("film")) < .0001);
    console.log("Footfalls OK · landing and silence, quiet vs normal peak",quiet,manual);
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e); process.exitCode=1;});
