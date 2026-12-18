// Local server for Human Nature (npm run dev). Serves the project like `serve .` did, and also
// keeps the garden in a file on this computer so it survives restarts, a different port, a
// cleared browser or a different browser:
//   GET  /api/garden?mode=show|classic   -> the saved garden (404 if none yet)
//   POST /api/garden?mode=show|classic   -> save it (saves/garden-<mode>.json)
// An hourly copy is kept too, in saves/backups/. The saves/ folder is not committed.
//   POST /api/head-fit                    -> save the head positions from app/head-fit.html
//                                            (app/characters/head-fit.json, committed)
//
// Port 3000 by default (PORT=xxxx to change). It stops with a message if the port is busy
// rather than quietly moving to another one: a different address means a different browser
// storage, which looked like the garden had been deleted.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SAVES = path.join(ROOT, "saves");
const BACKUPS = path.join(SAVES, "backups");
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8",
};
// Never serve these (secrets, source art with personal details, saves).
const HIDDEN = [/^\/\.git/, /^\/node_modules/, /^\/SVG\//i, /^\/saves\//, /\.gemini-key$/, /^\/\.env/];

const modeOf = (url) => (url.searchParams.get("mode") === "classic" ? "classic" : "show");
const saveFile = (mode) => path.join(SAVES, `garden-${mode}.json`);

function sendJSON(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function handleGarden(req, res, url) {
  const mode = modeOf(url);
  if (req.method === "GET") {
    fs.readFile(saveFile(mode), "utf8", (err, data) => (err ? sendJSON(res, 404, { error: "no save yet" }) : sendJSON(res, 200, data)));
    return;
  }
  if (req.method !== "POST") return sendJSON(res, 405, { error: "GET or POST" });
  let body = "";
  req.on("data", (c) => {
    body += c;
    if (body.length > 5e6) { req.destroy(); }
  });
  req.on("end", () => {
    try { JSON.parse(body); } catch { return sendJSON(res, 400, { error: "not JSON" }); }
    fs.mkdirSync(BACKUPS, { recursive: true });
    // Write to a temp file, then rename, so a crash mid-write never leaves half a garden.
    const file = saveFile(mode);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, body);
    fs.renameSync(tmp, file);
    // One backup an hour.
    const stamp = new Date().toISOString().slice(0, 13).replace("T", "-");
    const backup = path.join(BACKUPS, `garden-${mode}-${stamp}.json`);
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, body);
    sendJSON(res, 200, { ok: true });
  });
}

// The head editor (app/head-fit.html) saves here: { name: { x, y, size, flip } }.
const HEAD_FIT = path.join(ROOT, "app", "characters", "head-fit.json");
function handleHeadFit(req, res) {
  if (req.method !== "POST") return sendJSON(res, 405, { error: "POST" });
  let body = "";
  req.on("data", (c) => { body += c; if (body.length > 1e5) req.destroy(); });
  req.on("end", () => {
    let fit;
    try { fit = JSON.parse(body); } catch { return sendJSON(res, 400, { error: "not JSON" }); }
    if (!fit || typeof fit !== "object" || Array.isArray(fit)) return sendJSON(res, 400, { error: "expected an object" });
    const clean = {};
    for (const [name, f] of Object.entries(fit)) {
      if (!/^[a-z]+$/.test(name) || !f || typeof f !== "object") continue;
      const num = (v, lo, hi, dflt) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 1000) / 1000)) : dflt);
      clean[name] = { x: num(f.x, -3, 3, 0), y: num(f.y, -3, 3, 0), size: num(f.size, 0.3, 3, 1), flip: !!f.flip };
    }
    const tmp = `${HEAD_FIT}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(clean, null, 1) + "\n");
    fs.renameSync(tmp, HEAD_FIT);
    sendJSON(res, 200, { ok: true });
  });
}

function handleStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (HIDDEN.some((re) => re.test(rel))) { res.writeHead(404); res.end("Not found"); return; }
  let file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      if (!rel.endsWith("/")) { res.writeHead(301, { Location: rel + "/" + url.search }); res.end(); return; }
      file = path.join(file, "index.html");
    } else if (err && !path.extname(file)) {
      file += ".html";   // clean URLs, like serve
    }
    fs.readFile(file, (e2, data) => {
      if (e2) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found"); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
      res.end(data);
    });
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/api/garden") return handleGarden(req, res, url);
  if (url.pathname === "/api/head-fit") return handleHeadFit(req, res);
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); res.end(); return; }
  handleStatic(req, res, url);
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error(`\nPort ${PORT} is already in use. Is Human Nature already running in another terminal?\nClose that one (Ctrl+C), or run with another port: PORT=3001 npm run dev\n(The garden is saved per address, so stick to one.)\n`);
    process.exit(1);
  }
  throw e;
});

server.listen(PORT, () => {
  console.log(`\nHuman Nature is running: http://localhost:${PORT}/app/`);
  console.log(`The garden is also saved on this computer in saves/ (survives restarts).\n`);
});
