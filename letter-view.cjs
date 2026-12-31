// A full visit through public controls. Only the frame clock is driven by the
// fixture, so a slow software renderer cannot choose how much time passes.
const {chromium}=require("playwright-core");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs");
const assert=require("node:assert/strict");
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME || "/usr/bin/chromium",
    args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
  const out="artifacts/letters";
  fs.mkdirSync(out,{recursive:true});
  try {
    const p=await b.newPage({viewport:{width:1200,height:830}});
    p.setDefaultTimeout(120000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{if(m.text().startsWith("Frame error")) errors.push(m.text());});
    await p.route(/^https?:/,route=>{errors.push("Unexpected network request");return route.abort();});
    await p.addInitScript(()=>{
      let now;
      const queue=[];
      window.requestAnimationFrame=cb=>queue.push(cb);
      window.frame=()=>{
        now=(now??performance.now())+650;
        queue.splice(0).forEach(cb=>cb(now));
        return MuseBridge.read().graphics.ready;
      };
    });
    const ready=()=>p.waitForFunction(()=>!!window.MuseBridge,null,{polling:100});
    const step=async()=>assert(await p.evaluate(()=>frame()),"expected a rendered scene");
    const read=()=>p.evaluate(()=>MuseBridge.read());
    const click=s=>p.evaluate(s=>{
      const node=document.querySelector(s);
      if(!node||node.disabled)throw Error("No usable control "+s);
      node.click();
    },s);
    const action=(a,i)=>click('[data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
    const shot=async name=>{
      const w=await p.locator("#info").evaluate(el=>[el.scrollWidth,el.clientWidth]);
      assert(w[0]<=w[1]+1,name+" overflow "+w);
      await p.screenshot({path:out+"/"+name+".png"});
    };
    const open=async()=>{await click("#daily");await click("#openLetter");};
    await p.goto(pathToFileURL(process.cwd()+"/index.html").href+"#safe");
    await ready();
    await click("#time");
    // Apply three edits in one task just before initial shader compilation.
    // Inspect the real transaction queue before another click can save again.
    const stored=await p.evaluate(async()=>{
      for(const [a,i] of [["season",1],["hour",4],["seasonCycle",0],["festivalView",0]]) {
        const btn=document.querySelector('[data-a="'+a+'"][data-i="'+i+'"]');
        if(!btn || btn.disabled)throw Error("Missing control "+a);
        btn.click();
      }
      if(!frame())throw Error("No initial frame");
      return new Promise((resolve,reject)=>{
        const req=indexedDB.open("QitingEstate3");
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const db=req.result;
          const get=db.transaction("world").objectStore("world").get(401);
          get.onerror=()=>reject(get.error);
          get.onsuccess=()=>{
            const v=get.result;
            resolve([v.season,v.hour,v.weatherClock]);
          };
          db.close();
        };
      });
    });
    assert.deepEqual(stored,[1,21,0]);
    await click("#daily"); await action("dailyTab",1);
    await action("planRhythm",1); await action("planRhythm",6);
    assert.deepEqual((await read()).mind.dayPlan,[1,2]);
    await shot("plans");
    await action("dailyTab",0); await click("#openLetter");
    await action("company",2);
    assert.match(await p.locator("#gardenLetter").innerText(),/协同创作/);
    await shot("letter");
    console.log("Desktop letter and plan OK");
    for(const [width,lang,word] of [[390,1,"Blossom"],[320,2,"桜の灯り"],[390,0,"樱花灯会"]]){
      await p.setViewportSize({width,height:844});
      await p.waitForFunction(width=>document.querySelector("main canvas").clientWidth===width,width,{polling:75});
      await step();
      await action("lifeLanguage",lang);
      assert((await p.locator("#gardenLetter").innerText()).includes(word));
      await shot("letter-"+width+"-"+lang);
    }
    await action("letterInvite",6);
    const goal=await read();
    assert.deepEqual(goal.travel.map(w=>w.seat),["atelier0","atelier1"]);
    assert.equal(goal.routine.counts[6],0);
    await click("#time"); await action("speed",5); await click("#close");
    // The walk, the seat transition and the five-second visit finish separately.
    // Leave enough energy for both residents to decorate after their visit.
    for(let i=0;i<32&&!(await read()).routine.counts[6];i++) await step();
    const after=await read();
    assert.deepEqual(after.travel.map(w=>w.action),["atelier0","atelier1"]);
    assert.equal(after.routine.counts[6],1);
    assert(after.people.every(p=>p.energy>=30));
    assert.deepEqual(after.mind.habits.map(h=>h[6]),[0,0]);
    assert(after.camera.paired);
    assert(after.camera.theta > .12 && after.camera.el < .3, "first portrait studio follow clears the maple");
    await p.screenshot({path:out+"/studio.png"});
    await open();
    assert.match(await p.locator("#gardenLetter").innerText(),/花田/);
    await action("readLetter"); assert.equal(await p.locator('[data-a=readLetter]').count(),0);
    await action("letterBook"); await click("#revisitToggle");
    assert.equal((await read()).mind.revisit,true);
    await p.evaluate(()=>{
      const btn=Array.from(document.querySelectorAll("#chroniclePanel button")).find(el=>el.textContent==="☆ 收藏");
      if(!btn)throw Error("Missing memory");
      btn.click();
    });
    assert((await read()).chronicle.memories[0].favorite);
    console.log("Invitation, arrival, archive, and English/Japanese/Chinese views OK");
    await click("#time"); await action("speed",6); await click("#close");
    await open(); await action("letterHome");
    assert.equal(await p.locator("[data-project]").evaluate(el=>el.open),true);
    const approve='[data-project-action="start"]';
    assert(await p.locator(approve).isDisabled());
    for(const label of ["工作室画墙","冰箱便签"]) await p.evaluate(label=>{
      const h=Array.from(document.querySelectorAll("#householdPanel h3")).find(n=>n.textContent===label);
      h.parentNode.open=true;
      h.nextElementSibling.click();
    },label);
    await click(approve);
    await click('[data-project-action="pause"]');
    await step(); await step();
    assert.equal((await read()).household.project.stage,0);
    await click('[data-project-action="resume"]');
    for(let i=0;i<5&&(await read()).household.project.stage<2;i++)await step();
    assert.equal((await read()).household.project.stage,2);
    await open(); await action("letterHome");
    await shot("decor");
    await click("#time"); await action("speed",0);
    await p.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await p.reload(); await ready();
    const restored=await read();
    assert.equal(restored.mind.company,2);
    assert.equal(restored.mind.revisit,true);
    assert.equal(restored.household.project.stage,2);
    assert.deepEqual(restored.mind.dayPlan,[1,2]);
    assert(restored.mind.readAt>0);
    assert(restored.weatherClock!==undefined);
    await open();
    assert.equal(await p.locator('[data-a=readLetter]').count(),0);
    await action("letterHome");
    await click('[data-project-action="undo"]');
    assert.equal((await read()).household.project,undefined);
    assert.deepEqual(errors,[]);
    console.log("Project permission, pause, two stages, saved settings, reload, and undo OK");
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
