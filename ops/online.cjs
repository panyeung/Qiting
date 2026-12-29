const fs = require('node:fs');
const { chromium } = require('playwright-core');
const url = process.env.QITING_LIVE_URL;
fs.mkdirSync('artifacts', {recursive:true});
async function main(){
  let status = {status:'blocked', reason:'QITING_LIVE_URL not configured'};
  let browser;
  try {
    if (!url) return;
    const u = new URL(url);
    if(u.protocol !== 'https:' || u.hostname !== 'muse.ai') throw Error('Unexpected online target');
    browser = await chromium.launch({executablePath:process.env.CHROME || undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    if(!response || !response.ok()) throw Error('Live URL inaccessible');
    let bridge;
    const deadline=Date.now()+45000;
    while(Date.now()<deadline&&!bridge){
      for(const f of page.frames()){
        try { if(await f.evaluate(()=>typeof window.MuseBridge?.read==='function')){bridge=f;break;} } catch{}
      }
      if(!bridge) await new Promise(r=>setTimeout(r,1000));
    }
    if(!bridge){status={status:'blocked',reason:'MuseBridge not accessible; may require authenticated preview'};return;}
    const evidence=await bridge.evaluate(()=>{const s=MuseBridge.read();return {release:s.release, names:s.people.map(p=>p.name),sites:s.sites.length};});
    await page.screenshot({path:'artifacts/online.png'});
    const ok=evidence.names.join(',')==='Mochi,Pochi' && evidence.sites>=20;
    status={status:ok?'pass':'fail',reason:ok?'Read-only bridge checks passed':'Resident or location invariant failed',evidence};
  } catch(e){status={status:'blocked',reason:String(e.message).slice(0,250)};}
  finally {
    fs.writeFileSync('artifacts/online.json',JSON.stringify(status,null,2));
    if(browser) await browser.close();
    if(status.status!=='pass') process.exitCode=1;
  }
}
main();
