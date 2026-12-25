/* Downloads the offline pack and reports on it. Files are kept under their SHA-256, and a file whose bytes do
 * not match the published hash is refused. SPDX-License-Identifier: GPL-3.0-or-later */
import { t } from "./i18n.js";
const CACHE = "brilliant-files", subs = new Set(); let langs = {}, list = null, busy = null, have = 0;
const manifest = async () => (list ||= await fetch("offline.json").then((r) => r.json()).then((d) => ((langs = d.lang || {}), Object.entries(d.pack))));
/* Only the language in use is kept, not all of them. */
const speech = () => { const l = document.documentElement.lang; return Object.entries(langs).filter(([f]) => f === `js/lang/${l}.js` || (l === "vi" && f.startsWith("assets/"))); };
const wanted = async () => { const m = await manifest(); return [...speech(), ...m]; };
const id = (f, h) => new URL(f + "?h=" + h, location.href).href;
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function count() { const c = await caches.open(CACHE), k = new Set((await c.keys()).map((r) => r.url)); return (have = (await wanted()).filter(([f, h]) => k.has(id(f, h))).length); }
export const offline = {
  watch(f) { subs.add(f); return () => subs.delete(f); },
  async status() { if (!("serviceWorker" in navigator) || !("caches" in window)) return { text: t("Not supported in this browser") }; try { const n = (await wanted()).length; await count(); return have >= n ? { done: true, text: t("Ready. Everything works without internet.") } : { text: busy ? t("Downloading, {a} of {b} files", { a: have, b: n }) : t("{a} of {b} files saved. Tap to finish.", { a: have, b: n }) }; } catch { return { text: t("Connect once to get everything") }; } },
  fetchAll() {
    return (busy ||= (async () => {
      const c = await caches.open(CACHE), first = ([f]) => (/^vendor|lang|assets/.test(f) ? 0 : /^nets/.test(f) ? 1 : /^data/.test(f) ? 2 : 3), queue = (await wanted()).sort((x, y) => first(x) - first(y)); // opponents before decoration
      const one = async (f, h) => {
        if (await c.match(id(f, h))) return; const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw Error(f); const b = await r.clone().arrayBuffer();
        if (hex(await crypto.subtle.digest("SHA-256", b)) !== h) throw Error("integrity " + f); await c.put(id(f, h), r); subs.forEach((x) => x());
      };
      let bad = null; const lane = async () => { for (let q; (q = queue.shift()); ) try { await one(...q); } catch (e) { bad ||= e; if (!navigator.onLine) return; } }; // one bad file does not hold up the rest
      await Promise.all([lane(), lane(), lane()]); if (bad) throw bad;
    })().finally(() => { busy = null; subs.forEach((x) => x()); }));
  },
};
export function startOffline() {
  if (!("serviceWorker" in navigator) || !isSecureContext) return;
  if (["localhost", "127.0.0.1"].includes(location.hostname) && !location.search.includes("sw=1")) return; // the local preview always shows your latest edit
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready).then(() => { if (!navigator.connection?.saveData) { const go = (n) => offline.fetchAll().catch(() => { if (n) setTimeout(() => go(n - 1), 20000); }); setTimeout(() => go(3), 1500); addEventListener("online", () => go(1)); } }).catch(() => {});
}
