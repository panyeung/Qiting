// Drive the public panels in a fresh profile. Freeze the animation loop until
// stepping game time deliberately, so test host speed cannot choose outcomes.
const {chromium}=require("playwright-core");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME || "/usr/bin/chromium",
   args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
 try{
  const p=await browser.newPage({viewport:{width:390,height:780}});
  p.setDefaultTimeout(120000);
  const errors=[];
  p.on("pageerror", e=>errors.push(e.message));
  p.on("console",m=>{if(m.text().startsWith("Frame error"))errors.push(m.text());});
  await p.addInitScript(()=>{
    const frames=[];
    window.requestAnimationFrame=fn=>frames.push(fn);
    let clock;
    window.stepGarden=()=>{
      clock=(clock??performance.now())+550;
      frames.splice(0).forEach(f=>f(clock));
    };
  });
  const ready=()=>p.waitForFunction(()=>!!window.MuseBridge,null,{polling:100});
  await p.goto(pathToFileURL(process.cwd()+"/index.html").href+"#safe");
  await ready();
  const click=selector=>p.evaluate(s=>{
    const el=document.querySelector(s);
    if(!el)throw Error("Missing control "+s);
    el.click();
  },selector);
  const action=(a,i)=>click('[data-a="'+a+'"][data-i="'+i+'"]');
  const tab=i=>action("dailyTab",i);
  const button=(root,label)=>p.evaluate(([root,label])=>{
    const btn=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.trim()===label);
    if(!btn)throw Error("Missing button "+label);
    btn.click();
  },[root,label]);
  await click("#daily");
  assert.equal(await p.locator('[data-a="dailyTab"]').count(),6);
  await tab(3);
  await action("lifeLanguage",1);
  assert.match(await p.locator("#mindPanel").innerText(),/Likes tea/);
  await action("lifeLanguage",2);
  assert.match(await p.locator("#mindPanel").innerText(),/好きなこと/);
  await action("lifeLanguage",0);
  await tab(4);
  await button("#chroniclePanel","添加纪念日");
  await p.evaluate(()=>{
    const kind=document.querySelector("#chroniclePanel select");
    kind.value="custom"; kind.dispatchEvent(new Event("change"));
    const inputs=document.querySelectorAll("#chroniclePanel input[type=number]");
    inputs[0].value="6"; inputs[1].value="10";
    document.querySelector('#chroniclePanel [placeholder="自定义名称"]').value="本机纪念 <i>test</i>";
  });
  await button("#chroniclePanel","保存");
  assert((await p.locator("#chroniclePanel").innerText()).includes("本机纪念 <i>test</i>"));
  assert(!await p.evaluate(()=>JSON.stringify(MuseBridge.read()).includes("本机纪念")));
  await action("menu",3);
  await click("#time");
  await action("season",1);
  await click("#daily");
  await tab(5);
  await p.evaluate(()=>{
    const b=[...document.querySelectorAll("#householdPanel button")].find(el=>el.textContent==="允许展示");
    b.closest("details").open=true;
    b.click();
  });
  await button("#householdPanel","预约野餐");
  assert.equal(await p.evaluate(()=>MuseBridge.read().companion.picnic.phase),"waiting");
  await button("#householdPanel","取消约定");
  assert.equal(await p.evaluate(()=>MuseBridge.read().companion.picnic),undefined);
  // Leave Home open during background recovery. Cancel must stop the
  // current walkers as well as removing the booking from the saved state.
  await p.evaluate(()=>{
    const now=Date.now;
    try {
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
      Date.now=()=>now()+120000;
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    } finally {
      Date.now=now;
      delete document.hidden;
    }
  });
  await button("#householdPanel","预约野餐");
  await p.evaluate(()=>window.stepGarden());
  const trip=await p.evaluate(()=>MuseBridge.read());
  assert.equal(trip.companion.picnic.phase,"going");
  assert.deepEqual(trip.travel.map(w=>w.seat),["matcha0","matcha1"]);
  await button("#householdPanel","取消约定");
  const stopped=await p.evaluate(()=>MuseBridge.read());
  assert.equal(stopped.companion.picnic,undefined);
  assert.deepEqual(stopped.travel.map(w=>w.seat),[null,null]);
  assert.deepEqual(stopped.travel.map(w=>w.remaining),[0,0]);
  await click("#time");
  await button("#info","60 倍");
  assert.equal(await p.evaluate(()=>MuseBridge.read().fastRate),60);
  await p.evaluate(()=>{for(let i=0;i<5;i++)window.stepGarden();});
  const world=await p.evaluate(()=>MuseBridge.read());
  assert(world.household.decor.frame.item>0);
  assert(world.graphics.ready);
  await click("#daily");
  await tab(5);
  assert(!/送给 Mochi 的相框/.test(await p.locator("#householdPanel").innerText()));
  await p.evaluate(()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open("QitingEstate3");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const read=db.transaction("world").objectStore("world").get(401);
      read.onsuccess=()=>read.result.chronicle.events.some(e=>e.kind==="custom") ?
        resolve() : reject(new Error("Private date was not saved in this garden"));
      read.onerror=()=>reject(read.error);
      db.close();
    };
  }));
  await p.reload();
  await ready();
  await click("#daily");
  await tab(4);
  const calendar=p.locator("#chroniclePanel details").filter({hasText:"纪念日 · "});
  assert.equal(await calendar.count(),1);
  await calendar.locator("summary").first().evaluate(s=>s.click());
  assert((await p.locator("#chroniclePanel").innerText()).includes("本机纪念 <i>test</i>"));
  await tab(5);
  assert(await p.evaluate(()=>MuseBridge.read().household.decor.frame.allowed));
  if (process.env.QITING_EVIDENCE) {
    await p.evaluate(()=>{
      for(let n=0;n<4 && !MuseBridge.read().graphics.ready;n++) window.stepGarden();
    });
    await p.waitForFunction(()=>document.querySelector("#launchGuard").hidden,null,{polling:100});
  }
  for (const i of [3,4,5]) {
    await tab(i);
    if(process.env.QITING_EVIDENCE) await p.screenshot({path:process.env.QITING_EVIDENCE+"/living-"+i+".png"});
    assert(await p.evaluate(()=>document.querySelector("#info").scrollWidth<=document.querySelector("#info").clientWidth+1));
  }
  await p.addInitScript(()=>{
    for(const key of ["indexedDB","localStorage"]) Object.defineProperty(window,key,{
      get(){ throw new DOMException("no access","SecurityError"); }
    });
  });
  await p.reload();
  await ready();
  await click("#daily");
  await tab(4);
  assert(!(await p.locator("#chroniclePanel").textContent()).includes("开启相册"));
  assert(!(await p.locator("#chroniclePanel").textContent()).includes("本机相册 · 缩略图"));
  assert.deepEqual(errors,[]);
  console.log("Living panels OK: language, private dates, safe text, time, decoration and reload.");
 }finally{await browser.close();}
})().catch(error=>{ console.error(error);process.exitCode=1; });
