// Exercise the built application in a new origin, without contacting a host.
// With --route, feed each release to the same isolated browser profile.
// Animation is frozen to isolate save migration and real controls from frame rate.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");
const route = ["4.4", "4.5", "4.6", "4.7", "4.8", "4.9", "5.0", "5.1", "5.2", "5.3", "5.4", "5.5", "6.0"];
const current = require("./package.json").version;
const end = route.indexOf(current.split(".").slice(0,2).join("."));
assert(end >= 0);
const all = process.argv.includes("--route");
const folder = process.env.QITING_ROUTE || path.join("artifacts", "route");
const url = "https://qiting-milestones.invalid/";
const label = "test-garden-date";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
      "--disable-dev-shm-usage"],
  });
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    let body;
    await p.route("**/*", r => r.request().url() === url
      ? r.fulfill({contentType:"text/html; charset=utf-8",body}) : r.abort());
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
      window.confirm = msg => !msg.includes("自定义纪念日");
    });
    const open = async version => {
      await p.goto(url);
      await p.waitForFunction(() => !!window.MuseBridge, null, { polling:100 });
      const expected = version === route[end] ? current :
        version==="5.0" ? "5.0.0-preview.3" : version+".0-preview.1";
      assert.equal(await p.evaluate(() => MuseBridge.read().release),expected);
      assert.deepEqual(await p.evaluate(() => MuseBridge.read().people.map(q=>q.name)),["Mochi","Pochi"]);
    };
    const click = s => p.evaluate(s => {
      const el = document.querySelector(s);
      if (!el || el.disabled) throw Error("Missing control " + s);
      el.click();
    },s);
    const action = (a,i) => click('[data-a="'+a+'"][data-i="'+i+'"]');
    const tab = i => action("dailyTab", i);
    const press = (root, text) => p.evaluate(([sel,t]) => {
      const el = [...document.querySelectorAll(sel+" button")].find(b=>b.textContent===t);
      if (!el || el.disabled) throw Error("Missing button " + t);
      el.click();
    }, [root,text]);
    const uiText = root => p.locator(root).textContent();
    const state = () => p.evaluate(() => MuseBridge.read());
    const book = "#chroniclePanel", home = "#householdPanel";
    // Read IndexedDB through its transaction queue before navigating away.
    const saved = () => p.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open("QitingEstate3");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const get = db.transaction("world").objectStore("world").get(401);
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result);
        db.close();
      };
    }));
    for (let i = all ? 0 : end; i <= end; i++) {
      const version = route[i];
      body = fs.readFileSync(all ? path.join(folder,"Qiting-v"+version+"-preview.html") : "index.html");
      await open(version);
      if (all && i > 0 && i <= 4) assert.equal((await state()).speed,3);
      if (all && i > 4) assert.equal((await state()).fastRate,60);
      await click("#daily");
      assert.equal(await p.locator('[data-a="dailyTab"]').count(),Math.min(4+i,6));
      if (i >= 7) {
        await tab(1);
        if (i === 7 || !all) await action("planRhythm",1);
        assert.deepEqual((await state()).mind.dayPlan,[1,0]);
      }
      if (i === 12) {
        await tab(0);
        await click("#openLetter");
        await action("company",2);
        assert.equal((await state()).mind.company,2);
        await click("#letterBack");
      }
      await tab(3);
      assert((await uiText("#mindPanel")).includes("品茶"));
      assert.equal(await p.locator('[data-a="lifeLanguage"]').count(),i >= 3 ? 3 : 0);
      if (i >= 3) {
        await action("lifeLanguage",1);
        assert.match(await uiText("#mindPanel"),/Likes tea/);
        await action("lifeLanguage",2);
        assert.match(await uiText("#mindPanel"),/好きなこと/);
        await action("lifeLanguage",0);
        await action("quiet",0);
        assert((await uiText("#info")).includes("开启问候"));
        await action("quiet",0);
      }
      if (i >= 1) {
        await tab(4);
        if (i >= 9) {
          if (i === 9 || !all) await click("#revisitToggle");
          assert.equal((await state()).mind.revisit,true);
        }
        if (i === 1 || !all) {
          await press(book,"添加纪念日");
          await p.evaluate(label => {
            const root=document.querySelector("#chroniclePanel"), d=new Date();
            const kind=root.querySelector("select");
            kind.value="custom";
            kind.dispatchEvent(new Event("change"));
            const fields=root.querySelectorAll("input[type=number]");
            fields[0].value=d.getMonth()+1;
            fields[1].value=d.getDate();
            root.querySelector('[placeholder="自定义名称"]').value=label;
          },label);
          await press(book,"保存");
        }
        assert((await uiText(book)).includes(label),version+" missing private occasion");
        assert(!JSON.stringify(await state()).includes(label),"Private title visible to bridge");
        const due = () => p.evaluate(()=>[...document.querySelectorAll("#chroniclePanel button")]
          .filter(b=>b.textContent==="庆祝").length);
        const first = i >= 4 && (i === 4 || !all);
        assert.equal(await due(),first ? 1 : 0);
        if (first) await press(book,"庆祝");
        assert.equal(await due(),0);
        if (i >= 2) {
          await tab(5);
          await press(home,"预约野餐");
          assert.equal((await state()).companion.picnic.phase,"waiting");
          await press(home,"取消约定");
          assert.equal((await state()).companion.picnic,undefined);
          assert.equal((await uiText(home)).includes("允许展示"),i>=5);
          if (i === 5 || (!all && i >= 6)) await press(home,"允许展示");
          if (i >= 5) assert((await state()).household.decor.frame.allowed);
        }
      }
      await click("#time");
      if (i >= 10) {
        if (i === 10 || !all) await action("seasonCycle",0);
        assert.equal((await state()).weatherClock,0);
      }
      assert.equal(await p.locator('[data-a="speed"]').count(),i>=4?8:4);
      await action("speed",i>=4?7:2);
      assert.equal(i>=4 ? (await state()).fastRate : (await state()).speed, i>=4?60:3);
      await action("menu",6);
      const event = p.waitForEvent("download");
      await click('[data-a="export"]');
      const exported=JSON.parse(fs.readFileSync(await (await event).path(),"utf8"));
      assert.equal(exported.version,3);
      assert(!JSON.stringify(exported).includes(label));
      // Explicit pagehide follows the same persistence path as leaving a garden.
      await p.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
      const stored = await saved();
      assert.equal(stored.version,3);
      if (i>=1) {
        const events=stored.chronicle.events.filter(e=>e.name===label);
        assert.equal(events.length,1);
        assert.equal(events[0].celebrations.length,i>=4 ? 1 : 0);
      }
      if (i>=7) assert.deepEqual(stored.mind.dayPlan,[1,0]);
      if (i>=9) assert.equal(stored.mind.revisit,true);
      if (i>=10) assert.equal(stored.weatherClock,0);
      if (i>=12) assert.equal(stored.mind.company,2);
      if (i>=5) assert.equal(stored.household.decor.frame.allowed,true);
      if (i===end) {
        await open(version);
        const loaded=await saved();
        if (i>=1) assert.deepEqual(loaded.chronicle.events,stored.chronicle.events);
        if (i>=5) assert.equal((await state()).household.decor.frame.allowed,true);
      }
      assert.deepEqual(errors,[]);
      console.log("v"+version+" OK", all && i ? "upgrade" : "fresh",
        "two residents, v3 save, version controls", i ? "and private date disclosure checks" : "and baseline export");
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
