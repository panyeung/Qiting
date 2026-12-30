// Rebuild a missing developer-archive page from the corresponding main merge.
// Only these fixed releases use the current checkout's compatible dependencies.
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const revisions = {
  "3.7": "5a12a13e1655e9a70dbea819592224e1ac22c2ad",
  "4.2": "9ff30cbb44ca2102205768900b62f9cb8d20905f",
  "4.3": "abf0777f52a880eea13abe61834fc1ee0a5e89d9",
};

module.exports = function checkpoint(version) {
  const file = `../checkpoints/Qiting-v${version}.html`;
  if (fs.existsSync(file)) return fs.readFileSync(file);

  const revision = revisions[version];
  if (!revision) throw Error(`No checkpoint source for ${version}`);
  // Build under the repo so Node resolves the installed modules without
  // copying them, checking out old code in place or fetching anything.
  fs.mkdirSync("artifacts", { recursive: true });
  const cwd = fs.mkdtempSync("artifacts/checkpoint-");
  try {
    const archive = cwd + "/source.tar";
    try {
      execFileSync("git", [
        "archive", "--output", archive, revision, "build.cjs", "src",
        "muse-bridge", "world", "assets/audio", "assets/materials",
        ...(version !== "3.7" ? ["examples"] : []),
      ]);
    } catch (cause) {
      throw Error(
        `Cannot rebuild ${version}. Use a full Git clone containing ${revision} or provide ${file}.`,
        { cause },
      );
    }
    execFileSync("tar", ["-xf", archive, "-C", cwd]);
    execFileSync(process.execPath, ["build.cjs"], { cwd, stdio: "inherit" });
    console.log(`Rebuilt ${version} from ${revision}`);
    return fs.readFileSync(cwd + "/index.html");
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
};
