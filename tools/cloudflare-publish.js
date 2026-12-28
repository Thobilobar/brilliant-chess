/* Helper Worker: fetches the finished game (docs) from the public GitHub repository and uploads it as static files. It holds no keys: each run gets a short-lived upload pass. No public address. SPDX-License-Identifier: GPL-3.0-or-later */
import { DurableObject } from "cloudflare:workers";
const TAR = "https://codeload.github.com/thobilobar/brilliant-chess/tar.gz/refs/heads/main", T = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", webmanifest: "application/manifest+json", webp: "image/webp", png: "image/png", jpg: "image/jpeg", woff2: "font/woff2", txt: "text/plain; charset=utf-8", svg: "image/svg+xml", wasm: "application/wasm", bin: "application/octet-stream" };
async function files() {
  const r = await fetch(TAR, { headers: { "User-Agent": "brilliant-chess-publish", "Cache-Control": "no-cache" }, cf: { cacheTtl: 0 } }); if (!r.ok) throw new Error("GitHub " + r.status);
  const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), d = new TextDecoder(), out = {}, str = (o, n) => d.decode(b.subarray(o, o + n)).replace(/\0.*$/s, "");
  for (let o = 0; o + 512 <= b.length && b[o]; ) { const n = parseInt(str(o + 124, 12).trim() || "0", 8), p = (str(o + 345, 155) ? str(o + 345, 155) + "/" : "") + str(o, 100), k = String.fromCharCode(b[o + 156] || 48), m = /^[^/]+\/docs\/(.+)$/.exec(p); if (k === "0" && m) out[m[1]] = b.slice(o + 512, o + 512 + n); o += 512 + Math.ceil(n / 512) * 512; }
  return out;
}
const hex = async (u, x) => { const e = new TextEncoder().encode("\n" + x), a = new Uint8Array(u.length + e.length); a.set(u); a.set(e, u.length); return [...new Uint8Array(await crypto.subtle.digest("SHA-256", a))].slice(0, 16).map(v => v.toString(16).padStart(2, "0")).join(""); };
const ext = f => f.split(".").pop().toLowerCase(), skip = f => /^(_headers|_redirects|\.nojekyll)$/.test(f);
const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 8190) s += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return s; };
export class Job extends DurableObject {
  async run() {
    const kv = this.env.KV, job = await kv.get("job", "json"); if (!job || await kv.get("done-" + job.id)) return;
    try {
      const all = await files();
      if (job.step === "list") { const manifest = {}; for (const f in all) if (!skip(f)) manifest["/" + f] = { hash: await hex(all[f], ext(f)), size: all[f].length }; const d = new TextDecoder(); await kv.put("done-" + job.id, JSON.stringify({ manifest, headers: all._headers ? d.decode(all._headers) : "", version: (/version: "([\d.]+)"/.exec(d.decode(all["js/config.js"])) || [])[1], release: (/Release (\w+)/.exec(d.decode(all["sw.js"].subarray(0, 200))) || [])[1] }), { expirationTtl: 3600 }); return; }
      const by = {}; for (const f in all) if (!skip(f)) by[await hex(all[f], ext(f))] = f; let jwt = "", n = 0;
      for (const list of job.buckets) { const form = new FormData(); for (const h of list) { const f = by[h]; if (!f) throw new Error("changed meanwhile"); form.append(h, new File([b64(all[f])], h, { type: T[ext(f)] || "application/octet-stream" }), h); n++; }
        const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${job.account}/workers/assets/upload?base64=true`, { method: "POST", headers: { Authorization: "Bearer " + job.jwt }, body: form }), j = await r.json(); if (!r.ok) throw new Error(`upload ${r.status} ${JSON.stringify(j.errors)}`); jwt = j.result?.jwt || jwt; }
      await kv.put("done-" + job.id, JSON.stringify({ jwt, n }), { expirationTtl: 3600 });
    } catch (e) { await kv.put("done-" + job.id, JSON.stringify({ error: String(e?.message || e) }), { expirationTtl: 3600 }); }
  }
}
export default { async scheduled(_, env) { await env.JOB.get(env.JOB.idFromName("one")).run(); } };
