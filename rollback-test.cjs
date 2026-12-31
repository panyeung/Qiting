// Exercise a real download and file picker in two isolated browser profiles,
// then switch the second profile to the previous application and back.
// Only synthetic data is used. Neither profile can reach an outside service.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const checkpoint = require("./ops/checkpoint.cjs");
const preview = require("./package.json").version;
const current = fs.readFileSync("index.html");
const url = "https://garden.invalid/";
const errors = [];
async function profile(browser) {
  const context = await browser.newContext({acceptDownloads:true, serviceWorkers:"block"});
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.on("pageerror", error=>errors.push(error.message));
  let body = current;
  await page.route("**/*", route => route.request().url()===url
    ? route.fulfill({contentType:"text/html; charset=utf-8",body}) : route.abort());
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    window.sharePrivate=false;
    window.confirm=msg=>!msg.includes("自定义纪念日") || window.sharePrivate;
  });
  const open=async (html=current,version=preview)=>{
    body=html;
    await page.goto(url);
    await page.waitForFunction(()=>!!window.MuseBridge,null,{polling:100});
    assert.equal(await page.evaluate(()=>MuseBridge.read().release),version);
  };
  const click=s=>page.evaluate(s=>{
    const b=document.querySelector(s);
    if(!b || b.disabled) throw Error("Unavailable control "+s);
    b.click();
  },s);
  const menu=i=>click('[data-a=menu][data-i="'+i+'"]');
  const saveMenu=async()=>{
    if(!await page.locator('[data-a=export]').count()) await menu(6);
  };
  const download=async include=>{
    await saveMenu();
    await page.evaluate(choice=>window.sharePrivate=choice,include);
    const event=page.waitForEvent("download");
    await click("[data-a=export]");
    const path=await (await event).path();
    return {path, data:JSON.parse(fs.readFileSync(path,"utf8"))};
  };
  const upload=async path=>{
    await saveMenu();
    const chooser=page.waitForEvent("filechooser");
    await click("[data-a=import]");
    await (await chooser).setFiles(path);
    await page.waitForFunction(()=>!document.body.inert && MuseBridge.read().fastRate===60,null,{polling:100});
  };
  await open();
  return {page,open,click,menu,saveMenu,download,upload};
}

(async()=>{
  const prior=checkpoint("4.3");
  const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",
    args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
  try {
    const a=await profile(browser), b=await profile(browser);
    await a.menu(4);
    await a.click('[data-a=speed][data-i="7"]');
    await a.click("#daily");
    await a.click('[data-a=dailyTab][data-i="4"]');
    await a.page.evaluate(()=>{
      const root=document.querySelector("#chroniclePanel");
      const press=label=>[...root.querySelectorAll("button")].find(b=>b.textContent===label).click();
      press("添加纪念日");
      const type=root.querySelector("select");
      type.value="custom";
      type.dispatchEvent(new Event("change"));
      const inputs=root.querySelectorAll("input[type=number]");
      inputs[0].value=12; inputs[1].value=20;
      root.querySelector('[placeholder="自定义名称"]').value="synthetic-date";
      press("保存");
    });
    const privateFile=await a.download(true), publicFile=await a.download(false);
    assert.equal(privateFile.data.fastRate,60);
    assert.equal(privateFile.data.chronicle.events.filter(e=>e.name==="synthetic-date").length,1);
    assert(!JSON.stringify(publicFile.data).includes("synthetic-date"));
    assert(!await b.page.evaluate(()=>MuseBridge.read().fastRate));
    await b.upload(privateFile.path);
    const restored=await b.download(true);
    assert.deepEqual(restored.data.chronicle,privateFile.data.chronicle);
    assert(!await b.page.evaluate(()=>JSON.stringify(MuseBridge.read()).includes("synthetic-date")));
    await b.click("[data-a=backup]");
    await b.page.waitForFunction(()=>!document.body.inert && !MuseBridge.read().fastRate,null,{polling:100});
    const original=await b.download(true);
    assert(!JSON.stringify(original.data).includes("synthetic-date"));
    await b.upload(publicFile.path);
    const stripped=await b.download(true);
    assert.deepEqual(stripped.data.chronicle,publicFile.data.chronicle);
    console.log("Two isolated profiles: download, private opt-in, shareable export, import and undo OK.");

    // Roll back with a redacted synthetic save only. Older apps lack the
    // new private-date filter and must never receive a personal profile.
    await b.open(prior,"4.3.0");
    assert.equal(await b.page.evaluate(()=>MuseBridge.read().speed),1);
    await b.menu(4);
    await b.click('[data-a=speed][data-i="2"]');
    assert.equal(await b.page.evaluate(()=>MuseBridge.read().speed),3);
    const legacy=await b.download(false);
    assert.equal(legacy.data.speed,3);
    await b.open();
    const returned=await b.download(true);
    assert.equal(returned.data.speed,3);
    assert.equal(returned.data.fastRate,undefined);
    assert.deepEqual(returned.data.chronicle,publicFile.data.chronicle);
    assert.deepEqual(returned.data.items,publicFile.data.items);
    assert.equal((await a.download(true)).data.chronicle.events.filter(e=>e.name==="synthetic-date").length,1);
    assert.deepEqual(errors,[]);
    console.log("Actual 4.3 rollback and return: legacy speed wins, history and furniture preserved.");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
