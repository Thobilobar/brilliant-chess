/* Run after changing anything in docs/ (Publish.cmd does it for you). No bundler, no dependencies.
 * - regenerates the language files
 * - writes the Content Security Policy, preload hints and logo into index.html
 *   (picture files are left out of the hash list: some tools add metadata to them)
 * - writes sw.js and offline.json with the SHA-256 of every file, so phones download only what changed
 *   and refuse any file that was altered on the way.
 * SPDX-License-Identifier: GPL-3.0-or-later        node tools/build.mjs */
import fs from "node:fs"; import { spawnSync } from "node:child_process"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
import "./build-lang.mjs"; import { CONFIG } from "../docs/js/config.js"; import { LOGO } from "../docs/js/brand.js";
const door = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "door.js"), "utf8").replace(/\r\n/g, "\n").replace("{{HOME}}", CONFIG.home).replace("{{SPARE}}", CONFIG.spare).trim(), doorHash = `'sha256-${crypto.createHash("sha256").update(door).digest("base64")}'`;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../docs"), at = (f) => path.join(root, f);
const walk = (d) => fs.readdirSync(at(d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.posix.join(d, e.name)) : [path.posix.join(d, e.name)]));
const isText = (f) => /\.(js|css|html|json|txt|svg|webmanifest)$/.test(f);
const bytes = (f) => (isText(f) ? Buffer.from(fs.readFileSync(at(f), "utf8").replace(/\r\n/g, "\n")) : fs.readFileSync(at(f)));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const isLang = (f) => /^js\/lang\/|^assets\/jakarta-.*woff2$/.test(f), isPack = (f) => /^(nets|data)\//.test(f) || /^js\/(pieces|boards)\/(?!classic|tournament)|^js\/art\/(moods|places)/.test(f) || /^vendor\/stockfish\/.*\.(js|wasm)$/.test(f), skip = (f) => ["sw.js", "offline.json", ".nojekyll", "_headers", "assets/story.png", "assets/icon.svg", "assets/icon-192.png", "assets/icon-512.png"].includes(f) || /404|LICENSE|NOTICE|Copying|package\.json|privacy/.test(f);

const ads = CONFIG.ads.enabled /* networks load their ads from addresses that change */, tgImg = "https://t.me https://*.t.me https://*.telegram.org https://*.telesco.pe https://*.cdn-telegram.org";
const csp = [
  "default-src 'none'", `script-src 'self' ${doorHash} 'wasm-unsafe-eval' https://telegram.org${ads ? " https:" : ""}`, "script-src-attr 'none'", `style-src 'self' 'unsafe-inline'${ads ? " https:" : ""}`, `font-src 'self'${ads ? " data: https:" : ""}`,
  `img-src 'self' data: blob: ${ads ? "https:" : tgImg}`, `connect-src 'self'${ads ? " https: wss:" : (/^https:\/\/[\w.-]+$/.test(CONFIG.apiBase) ? " " + CONFIG.apiBase : "") + " https://api.chess.com https://lichess.org"}`, `media-src 'self'${ads ? " blob: data: https:" : ""}`, `frame-src ${ads ? "'self' https:" : "'none'"}`, "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join("; ");
let html = fs.readFileSync(at("index.html"), "utf8").replace(/\r\n/g, "\n");
/* Nothing broken is ever published: every program file has to parse. */
for (const f of walk("js").filter((x) => x.endsWith(".js"))) { const r = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: fs.readFileSync(at(f)) }); if (r.status) { console.error("BROKEN FILE", f, "\n" + r.stderr); process.exit(1); } }
const mods = walk("js").filter((f) => f.endsWith(".js") && !/lang\/|pieces\/(?!classic)|boards\/(?!tournament)|art\/(moods|places)|boot|adcheck|worker|maia-net/.test(f)).concat("vendor/chess.js");
html = html.replace(/<!--csp-->.*?<!--\/csp-->/s, `<!--csp--><meta http-equiv="Content-Security-Policy" content="${csp}"><!--/csp-->`).replace(/<!--preload-->.*?<!--\/preload-->/s, `<!--preload-->\n${mods.map((m) => `<link rel="modulepreload" href="${m}">`).join("\n")}\n<!--/preload-->`);
html = html.replace(/<!--door-->.*?<!--\/door-->/s, () => `<!--door--><script>${door}</script><!--/door-->`);
html = html.replace(/<!--logo-->.*?<!--\/logo-->/s, () => `<!--logo--><img src="${LOGO}" alt="${CONFIG.name}" width="96" height="96"><!--/logo-->`);
fs.writeFileSync(at("index.html"), html);
fs.writeFileSync(at("adframe.html"), fs.readFileSync(at("adframe.html"), "utf8").replace(/\r\n/g, "\n").replace(/<!--csp-->.*?<!--\/csp-->/s, `<!--csp--><meta http-equiv="Content-Security-Policy" content="${csp}"><!--/csp-->`));

const all = walk("").sort(), map = (l) => Object.fromEntries(l.map((f) => [f, sha(bytes(f))])), pack = map(all.filter(isPack)), spoken = map(all.filter(isLang)); // languages: each phone keeps only its own
fs.writeFileSync(at("offline.json"), JSON.stringify({ pack, lang: spoken }));
const text = all.filter((f) => /\.(js|css|html|webmanifest)$/.test(f)).map((f) => bytes(f).toString()).join(""), stray = (f) => f.startsWith("assets/") && !text.includes(f.split("/").pop()); // pictures kept here for other uses are not downloaded by players
const core = map([...all.filter((f) => !isPack(f) && !isLang(f) && !skip(f) && !stray(f)), "offline.json"]), release = sha(JSON.stringify([core, pack, spoken])).slice(0, 12);
fs.writeFileSync(at("sw.js"), `/* Generated by tools/build.mjs. Do not edit. Release ${release}. SPDX-License-Identifier: GPL-3.0-or-later */
const FILES = "brilliant-files", OUTSIDE = "brilliant-outside";
const core = ${JSON.stringify(core)};
const pack = ${JSON.stringify({ ...pack, ...spoken })};
const all = { ...core, ...pack }, base = new URL("./", self.location), key = (f) => new URL(f + "?h=" + all[f], base).href, keep = new Set(Object.keys(all).map(key));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/* Fetch one of our own files, check its bytes against the published hash, then store it. */
async function take(c, f, req) {
  const r = await fetch(req || new Request(new URL(f, base), { cache: "no-cache" })); if (!r.ok) throw Error(f + " " + r.status);
  if (hex(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer())) !== all[f]) throw Error("integrity " + f);
  const own = new Response(await r.blob(), { headers: { "Content-Type": r.headers.get("Content-Type") || "" } }); await c.put(key(f), own.clone()); return own; // rebuilt: Cloudflare answers index.html with a redirect, and a browser refuses a redirected copy for a page
}
/* A saved program file is checked again the first time it is used after a start: a copy that was changed on the phone is thrown away and fetched anew. */
const sound = new Set();
async function kept(c, f) {
  const r = await c.match(key(f)); if (!r || sound.has(f) || !/\\.(js|wasm|html|bin)$/.test(f)) return r;
  if (hex(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer())) !== all[f]) { await c.delete(key(f)); return undefined; } sound.add(f); return r;
}
/* A new release is fetched completely while the old one goes on working, and then waits. It takes over when the player agrees or
 * at the next start (js/boot.js), so a running app never gets files from two releases. Only the very first visit does not wait. */
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(FILES), get = () => Promise.all(Object.keys(core).map(async (f) => (await c.match(key(f))) || take(c, f)));
  try { await get(); } catch (x) { if (!/quota/i.test(x.name + x.message)) throw x; for (const r of await c.keys()) if (/\\/(pieces|boards|moods|data|nets|vendor\\/stockfish)\\//.test(r.url) && !/classic|tournament/.test(r.url)) await c.delete(r); await get(); } // a full phone: the app itself matters more than its extras
  if (!self.registration.active) await self.skipWaiting();
})()));
self.addEventListener("message", (e) => { if (e.data === "go") self.skipWaiting(); else if (e.data === "about") e.ports[0]?.postMessage(${JSON.stringify({ version: CONFIG.version, must: CONFIG.mustUpdate === true })}); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const c = await caches.open(FILES); await Promise.all((await c.keys()).filter((r) => !keep.has(r.url)).map((r) => c.delete(r)));
  await Promise.all((await caches.keys()).filter((n) => n.startsWith("chessbound-")).map((n) => caches.delete(n))); await self.clients.claim();
})()));
/* Telegram's own script and the player's photo: show the saved copy at once, refresh it quietly. */
const outside = (u) => u.href === "https://telegram.org/js/telegram-web-app.js" || (/(^|\\.)(t\\.me|telesco\\.pe|cdn-telegram\\.org)$/.test(u.hostname) && u.protocol === "https:");
async function refresh(req, u, e) {
  const c = await caches.open(OUTSIDE), hit = await c.match(u.href);
  const net = fetch(req).then(async (r) => { if (r.ok || r.type === "opaque") { if (req.destination === "image") for (const k of await c.keys()) if (!k.url.startsWith("https://telegram.org/") && k.url !== u.href) await c.delete(k); await c.put(u.href, r.clone()); } return r; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net;
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET") return;
  if (u.origin !== location.origin) { if (outside(u) && ["script", "image"].includes(e.request.destination)) e.respondWith(refresh(e.request, u, e)); return; }
  if (!u.href.startsWith(base.href)) return;
  const f = decodeURIComponent(u.pathname.slice(base.pathname.length)) || "index.html"; if (!all[f]) return;
  e.respondWith(caches.open(FILES).then(async (c) => (await kept(c, f)) || take(c, f).catch(() => fetch(e.request))));
});
`);
const mb = (o) => (Object.keys(o).reduce((s, f) => s + fs.statSync(at(f)).size, 0) / 1048576).toFixed(2) + " MB";
console.log(`release ${release} | app ${Object.keys(core).length} files, ${mb(core)} | offline pack ${Object.keys(pack).length} files, ${mb(pack)} | ads ${ads ? "ON" : "off"}`);
