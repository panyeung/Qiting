const assert = require("node:assert/strict");
const bundle = require("esbuild").buildSync({
  stdin: {
    contents: `
import {playground} from './src/physics'
import {Plan} from './src/nav'
import {start} from './src/life'
export async function test(){
 let p=await playground(),v=start(),plan=new Plan(v.items,false)
 const folk=[{p:{position:{x:-18,y:0,z:0}}},{p:{position:{x:18,y:0,z:0}}}]
 p.rebuild(plan)
 p.toss({x:4,y:.14,z:5},0,0)
 const y=[]
 for(let f=0;f<180;f++){
 p.tick(1/60,folk)
 y.push(p.props[0].ball.position.y)
 }
 const max=Math.max(...y),low=Math.min(...y),impact=y.findIndex((u,i)=>i>1&&u<.26&&u<y[i-1])
 const rebound=Math.max(...y.slice(impact+1))
 for(let f=0;f<12;f++)p.toss({x:8+f*.65,y:0,z:7},0,0)
 let n=p.props.length
 p.rebuild(new Plan(v.items,true))
 p.tick(.16,folk);p.clear()
 return {max,low,impact,rebound,n,remaining:p.props.length}
}`,
    resolveDir: process.cwd(),
  },
  mainFields: ["module", "main"],
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
}).outputFiles[0].text;
const m = { exports: {} };
new Function("module", "exports", "require", bundle)(m, m.exports, require);
m.exports
  .test()
  .then((report) => {
    console.log(report);
    assert(
      report.impact > 1 &&
        report.low > 0.13 &&
        report.max > 1.5 &&
        report.rebound > 0.55,
    );
    assert.equal(report.n, 8);
    assert.equal(report.remaining, 0);
    console.log("bounce, cap and reset OK");
  })
  .catch((e) => {
    console.error(String(e).slice(0, 240));
    process.exitCode = 1;
  });
