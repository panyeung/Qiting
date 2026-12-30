const assert = require("node:assert/strict");
const pkg = {exports:{}};
new Function("module","exports",require("esbuild").buildSync({
  stdin:{contents:["life","travel","mind-panel","homecoming"].map(k=>'export * from "./src/'+k+'";').join("\n"),resolveDir:__dirname},
  bundle:true,write:false,platform:"node",format:"cjs",
}).outputFiles[0].text)(pkg,pkg.exports);
const {start,Travel,mindPanel,Homecoming} = pkg.exports;
const v=start(), t=new Travel(v), greeting=new Homecoming();
v.people[1].reason="<img src=x onerror='bad()'>";
v.mind.diary.push({activity:6,who:2,at:0,furniture:false,away:false});
const saved=structuredClone(v);
for(const [language,tea,game,art,hello] of [
  ["zh","喜欢品茶","喜欢游戏","两只 · 协同创作","欢迎回来"],
  ["en","Likes tea","Likes games","Creating together","Welcome back"],
  ["ja","好きなこと · お茶","好きなこと · ゲーム","一緒に創作","おかえり"],
]) {
  const text=mindPanel(v,t,language);
  for (const expected of [tea,game,art]) assert(text.includes(expected),expected);
  assert(!text.includes("onerror"));
  greeting.arrive(t,4000,true);
  assert(greeting.take(t,true,language).includes(hello));
  greeting.arrive(t,4000,false);
  assert.equal(greeting.take(t,true,language),"");
}
assert.deepEqual(v,saved);
console.log("Local dialogue OK: three languages, real activity, muted greeting, imported text ignored.");

v.household = {...start().household, plan:"gathering", growth:2, stock:{wood:1},shared:{wood:0}};
for (const [lang,word] of [["zh","还差 1 块木料"],["en","1 more piece"],["ja","あと 1 個"]]) {
 const text=mindPanel(v,t,lang);
 assert(text.includes("2/3"));
 assert(text.includes(word));
 assert(!/相框|frame|写真立て/i.test(text));
}
