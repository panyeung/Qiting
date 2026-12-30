// Single-user, single-process, loopback-only storage. HTTPS belongs to the
// owner's reverse proxy. No public listener, analytics or remote dependencies.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { randomUUID, timingSafeEqual } = require("node:crypto");
const limit = 1000000;

function createBackupServer({origin, token, directory}) {
  if (!origin || new URL(origin).origin !== origin || !origin.startsWith("https://"))
    throw Error("Set QITING_ORIGIN to one exact HTTPS origin, without a trailing slash.");
  if (!token || !/^[\x21-\x7e]{32,256}$/.test(token))
    throw Error("Set QITING_TOKEN to 32–256 printable non-space ASCII characters.");
  fs.mkdirSync(directory, {recursive:true, mode:0o700});
  const auth = Buffer.from("Bearer " + token);
  return http.createServer({requestTimeout:15000,headersTimeout:10000}, async (req,res) => {
    const send = (code, data) => {
      res.writeHead(code);
      res.end(data);
    };
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Vary","Origin");
    if (req.headers.origin !== origin) return send(403);
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Access-Control-Expose-Headers","ETag");
    const match = /^\/qiting\/([123])$/.exec(req.url);
    if (!match) return send(404);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods","GET, PUT");
      res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type, If-Match, If-None-Match");
      return send(204);
    }
    const supplied = Buffer.from(req.headers.authorization || "");
    if (auth.length !== supplied.length || !timingSafeEqual(auth,supplied)) return send(401);
    if (!["GET","PUT"].includes(req.method)) return send(405);
    const file = path.join(directory, match[1] + ".json");
    let data;
    if (req.method === "PUT") {
      if (req.headers["content-type"]?.split(";")[0] !== "application/json") return send(415);
      if (+req.headers["content-length"] > limit) return send(413);
      const chunks = [];
      let length = 0;
      try {
        for await (const chunk of req) {
          length += chunk.length;
          if (length > limit) return send(413);
          chunks.push(chunk);
        }
        data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (data?.version !== 3 || !Array.isArray(data.people) || data.people.length !== 2 ||
            data.people[0]?.name !== "Mochi" || data.people[1]?.name !== "Pochi" ||
            !Array.isArray(data.items) || !Number.isFinite(data.stamp)) return send(422);
      } catch { return send(400); }
    }
    // No await between the version check and atomic rename. Run one server
    // process per private directory so simultaneous PUTs cannot both win.
    try {
      const current = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,"utf8")) : null;
      if (req.method === "GET") {
        if (!current) return send(404);
        res.setHeader("ETag",current.etag);
        res.setHeader("Content-Type","application/json; charset=utf-8");
        return send(200,JSON.stringify(current.data));
      }
      const prior = req.headers["if-match"], absent = req.headers["if-none-match"];
      if ((!prior && !absent) || (prior && absent)) return send(428);
      if (current ? prior !== current.etag : absent !== "*") return send(412);
      const etag = '"' + randomUUID() + '"';
      const tmp = file + "." + randomUUID();
      try {
        fs.writeFileSync(tmp, JSON.stringify({etag, data}), {flag:"wx",mode:0o600});
        fs.renameSync(tmp,file);
      } finally {
        fs.rmSync(tmp,{force:true});
      }
      res.setHeader("ETag",etag);
      send(204);
    } catch { send(500); }
  });
}

module.exports = {createBackupServer};
if (require.main === module) {
  const server = createBackupServer({
    origin:process.env.QITING_ORIGIN,
    token:process.env.QITING_TOKEN,
    directory:path.join(os.homedir(),".qiting-backups"),
  });
  server.listen(8787, "127.0.0.1", () => console.log("Qiting backups listening on 127.0.0.1:8787"));
}
