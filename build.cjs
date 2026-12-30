const fs = require("fs");
const js = require("esbuild").buildSync({
  entryPoints: ["src/main.ts"],
  banner: { js: "window.QitingBoot.start(() => {" },
  footer: { js: "});" },
  bundle: true,
  write: false,
  minify: true,
  target: "es2020",
}).outputFiles[0].text;
const sound = {};
fs.mkdirSync("dist/audio", { recursive: true });
for (const name of ["spring", "dusk"]) {
  const file = "assets/audio/" + name + ".mp3";
  fs.copyFileSync(file, "dist/audio/" + name + ".mp3");
  sound[name] = fs.readFileSync(file).toString("base64");
}
const boot = require("esbuild").buildSync({
  entryPoints: ["src/boot.ts"],
  bundle: true,
  write: false,
  minify: true,
  target: "es2020",
}).outputFiles[0].text;
const page = fs
  .readFileSync("src/page.html", "utf8")
  .replace("/*BOOT*/", () => boot)
  .replace("/*APP*/", () => js.replace(/<\/script/gi, "<\\/script"));
for (let f of ["index.html", "dist/index.html"]) fs.writeFileSync(f, page);
fs.writeFileSync(
  "dist/index.html",
  page
    .replace(
      "<title>",
      '<link rel="manifest" href="./manifest.webmanifest"><meta name="theme-color" content="#214a3e"><title>',
    )
    .replace(
      "</body>",
      '<script>if(location.protocol.startsWith("http")&&"serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(console.warn)</script></body>',
    ),
);
const files = fs
  .readdirSync("assets/materials")
  .filter((f) => f.endsWith(".jpg"));
fs.mkdirSync("dist/maps", { recursive: true });
let maps = {};
for (const f of files) {
  maps[f] =
    "data:image/jpeg;base64," +
    fs.readFileSync("assets/materials/" + f).toString("base64");
  fs.copyFileSync("assets/materials/" + f, "dist/maps/" + f);
}
fs.writeFileSync(
  "index.html",
  page.replace(
    "<script>",
    () =>
      "<script>window.QitingSound=" +
      JSON.stringify(sound) +
      ";window.QitingMaps=" +
      JSON.stringify(maps) +
      ";</script><script>",
  ),
);
