/* Local preview: node tools/serve.mjs [port]. SPDX-License-Identifier: GPL-3.0-or-later */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../docs"), port = +process.argv[2] || 8080;
const T = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", wasm: "application/wasm", woff2: "font/woff2", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json", bin: "application/octet-stream" };
http.createServer((q, r) => {
  let p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)));
  if (p !== path.normalize(root) && !p.startsWith(path.normalize(root + "/"))) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[p.split(".").pop()] || "application/octet-stream", "Cache-Control": "no-cache" }); r.end(e ? "Not found" : d); });
}).listen(port, "127.0.0.1", () => console.log(`Brilliant Chess is running at http://localhost:${port}  (Ctrl+C to stop)`));
