// Local, self-contained model viewer. Separate from the household and saves.
const fs = require("node:fs");
const { buildSync } = require("esbuild");
const out = "artifacts/pets";
fs.mkdirSync(out, { recursive: true });
function build(script) {
  const js = buildSync({
    stdin: { contents: script, resolveDir: __dirname },
    bundle: true,
    minify: true,
    write: false,
  }).outputFiles[0].text;
  const html = fs
    .readFileSync("src/pet-preview.html", "utf8")
    .replace(
      "<!--license-->",
      () => "<!--" + fs.readFileSync("THREE-LICENSE.txt", "utf8") + "-->",
    )
    .replace(
      "<!--viewer-->",
      () => "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>",
    );
  return html;
}
module.exports = build;
if (require.main === module) {
  fs.writeFileSync(
    out + "/Qiting-Pets.html",
    build("import {start} from './src/pet-preview';start();"),
  );
  console.log(out + "/Qiting-Pets.html");
}
