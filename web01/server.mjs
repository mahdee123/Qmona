// Local preview only: serves public/ and forwards /api and /media to the Qmona backend.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const api = new URL(process.env.API_URL ?? "http://localhost:4000");
const port = Number(process.env.PORT ?? 3001);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (pathname.startsWith("/api/") || pathname.startsWith("/media/")) {
    const headers = { ...req.headers, host: api.host };
    delete headers.origin; // the local preview origin is not in the backend's allowed list
    const up = http.request({ host: api.hostname, port: api.port, path: req.url, method: req.method, headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", () => { res.writeHead(502); res.end(); });
    return void req.pipe(up);
  }
  let file = path.join(root, path.normalize(pathname));
  if (!path.extname(file)) file = path.join(file, pathname === "/" ? "index.html" : "") .replace(/[\\/]$/, "") + (pathname === "/" ? "" : ".html");
  if (!file.startsWith(root)) { res.writeHead(403); return void res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": types[".html"] });
    res.end(await readFile(path.join(root, "404.html")));
  }
}).listen(port, "127.0.0.1", () => console.log(`web01 preview: http://localhost:${port}`));
