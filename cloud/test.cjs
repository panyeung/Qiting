const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {once} = require("node:events");
const {randomUUID} = require("node:crypto");
const {createBackupServer} = require("./server.cjs");

async function test() {
  const origin = "https://app.example.invalid", token = randomUUID();
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "qiting-test-"));
  const server = createBackupServer({origin, token, directory});
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const local = "http://127.0.0.1:" + server.address().port;
  const endpoint = "https://vault.example.invalid/qiting";
  let calls = 0;
  // Never resolve the example domains. Map browser fetch to this process only.
  const localFetch = (url, opts) => {
    assert.equal(url,endpoint+"/1");
    assert.equal(opts.redirect,"error");
    assert.equal(opts.credentials,"omit");
    calls++;
    return fetch(local+"/qiting/1",{...opts,headers:{origin,...opts.headers}});
  };
  const makeBrowser = () => {
    const m = {exports:{}};
    const code = require("esbuild").buildSync({
      stdin:{contents:"export * from './src/sync';export * from './src/life';",resolveDir:path.join(__dirname,"..")},
      bundle:true,platform:"node",write:false,format:"cjs",
    }).outputFiles[0].text;
    new Function("module","exports","fetch",code)(m,m.exports,localFetch);
    return m.exports;
  };
  try {
    const first = makeBrowser(), other = makeBrowser();
    const v = first.start();
    let restored = null;
    const run = (browser,upload,ask=()=>true) =>
      browser.syncOnce(endpoint,1,token,upload,()=>v,data=>{restored=data},ask);
    for(const url of ["http://bad.invalid","https://user@bad.invalid","https://bad.invalid/?k=a","file:///"]) {
      assert.throws(()=>first.syncUrl(url,1));
    }
    await run(first,true,()=>false);
    assert.equal(calls,0);
    const route = local + "/qiting/1";
    const send = (headers={},method="GET",body) => fetch(route,{headers,method,body});
    const auth = {origin,authorization:"Bearer "+token};
    assert.equal((await send()).status,403);
    assert.equal((await send({origin})).status,401);
    assert.equal((await send({origin},"OPTIONS")).status,204);
    assert.equal((await send(auth)).status,404);
    const json = {...auth,"content-type":"application/json"};
    assert.equal((await send(json,"PUT",JSON.stringify(v))).status,428);
    assert.equal((await send(json,"PUT","{")).status,400);
    assert.equal((await send(json,"PUT","{}")).status,422);
    assert.equal((await send(json,"PUT","x".repeat(1000001))).status,413);
    assert.match(await run(first,true),/已上传/);
    assert.equal("pets" in (await (await send(auth)).json()),false);
    await assert.rejects(run(other,true),/已有更新/);
    let decisions = 0;
    await run(other,false,()=>++decisions === 1);
    assert.equal(restored,null);
    await assert.rejects(run(other,true),/已有更新/);
    // A transfer that failed to commit locally must not authorize the next
    // upload to overwrite a remote version that the player has not restored.
    await assert.rejects(
      other.syncOnce(endpoint,1,token,false,()=>v,async()=>{
        await Promise.resolve();
        throw Error("Local transaction aborted");
      },()=>true),
      /Local transaction aborted/,
    );
    await assert.rejects(run(other,true),/已有更新/);
    await run(other,false);
    assert.deepEqual(restored,v);
    await run(first,true);
    await assert.rejects(run(other,true),/已有更新/);
    const etag = (await send(auth)).headers.get("etag");
    const race = await Promise.all([1,2].map(()=>send({...json,"if-match":etag},"PUT",JSON.stringify(v))));
    assert.deepEqual(race.map(r=>r.status).sort(),[204,412]);
    assert(!fs.readFileSync(path.join(directory,"1.json"),"utf8").includes(token));
    console.log("Backup OK: loopback, origin/token checks, limits, cancellation, round trip, stale writes and race.");
  } finally {
    server.closeAllConnections();
    server.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
}

test().catch(error=>{console.error(error);process.exitCode=1;});
