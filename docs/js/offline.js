/* Downloads the offline pack and reports on it. Files are kept under their SHA-256, and a file whose bytes do
 * not match the published hash is refused. SPDX-License-Identifier: GPL-3.0-or-later */
import { t } from "./i18n.js"; import { settings, profile, read, write } from "./store.js";
const CACHE = "brilliant-files", subs = new Set(); let langs = {}, list = null, busy = null, have = 0, tight = false;
const manifest = async () => (list ||= await fetch("offline.json").then((r) => r.json()).then((d) => ((langs = d.lang || {}), Object.entries(d.pack))));
/* Only the language in use is kept, not all of them. */
const speech = () => { const l = document.documentElement.lang; return Object.entries(langs).filter(([f]) => f === `js/lang/${l}.js` || (l === "vi" && f.startsWith("assets/"))); };
/* Files that only decorate, or that the player has not come near yet. They go first when the phone has no room. */
const spare = (f) => /^js\/(pieces|boards)\//.test(f) ? !f.endsWith(`/${settings.pieces}.js`) && !f.endsWith(`/${settings.board}.js`) : /^data\/puzzles-\d|^js\/art\//.test(f);
const wanted = async () => { const m = await manifest(); return [...speech(), ...m]; };
const id = (f, h) => new URL(f + "?h=" + h, location.href).href;
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function count() { const c = await caches.open(CACHE), k = new Set((await c.keys()).map((r) => r.url)); return (have = (await wanted()).filter(([f, h]) => k.has(id(f, h))).length); }
const slimmed = () => Date.now() - (read("copied-less", 0) || 0) < 7 * 864e5;
export const offline = {
  watch(f) { subs.add(f); return () => subs.delete(f); },
  async status() { if (!("serviceWorker" in navigator) || !("caches" in window)) return { text: t("Not supported in this browser") }; if (tight || slimmed()) return { full: true, text: t("Your phone is short of space. The game works, some extras need the internet.") }; try { const n = (await wanted()).length; await count(); return have >= n ? { done: true, text: t("Ready. Everything works without internet.") } : { text: busy ? t("Downloading, {a} of {b} files", { a: have, b: n }) : t("{a} of {b} files saved. Tap to finish.", { a: have, b: n }) }; } catch { return { text: t("Connect once to get everything") }; } },
  /** Frees space by removing what can be fetched again. True when something was removed. */
  async trim() { try { const c = await caches.open(CACHE), l = (await c.keys()).filter((r) => { const u = new URL(r.url), f = u.pathname.slice(new URL("./", location.href).pathname.length); return spare(f); }); for (const r of l) await c.delete(r); if (l.length) write("copied-less", Date.now()); return l.length > 0; } catch { return false; } },
  /** Only the files whose names match, ahead of time: what the next screen is going to need. */
  async near(re) { try { if (!navigator.onLine || !("caches" in self) || !navigator.serviceWorker?.controller) return; for (const [f] of (await wanted()).filter(([f]) => re.test(f))) await fetch(f); } catch {} },
  fetchAll() {
    tight = false; if (slimmed()) write("copied-less", 0);
    return (busy ||= (async () => {
      const c = await caches.open(CACHE), first = ([f]) => (/^vendor|lang|assets/.test(f) ? 0 : /^nets/.test(f) ? 1 : /^data/.test(f) ? 2 : 3), queue = (await wanted()).sort((x, y) => first(x) - first(y)); // opponents before decoration
      const one = async (f, h) => {
        if (await c.match(id(f, h))) return; const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw Error(f); const b = await r.clone().arrayBuffer();
        if (hex(await crypto.subtle.digest("SHA-256", b)) !== h) throw Error("integrity " + f); await c.put(id(f, h), r); subs.forEach((x) => x());
      };
      let bad = null; const lane = async () => { for (let q; (q = queue.shift()); ) try { await one(...q); } catch (e) { bad ||= e; if (/quota/i.test(`${e?.name} ${e?.message}`)) { tight = true; return; } if (!navigator.onLine) return; } }; // one bad file does not hold up the rest
      await Promise.all([lane(), lane(), lane()]); if (bad) throw bad;
    })().finally(() => { busy = null; subs.forEach((x) => x()); }));
  },
};
/* The whole pack is fetched once somebody has really started to use the app. Until then every file comes when it is needed, which
 * spares the data plan of people who only look in, and the server when many of them come at once. */
const settled = () => profile.botGames + profile.puzzleDone + profile.steps > 0 || Date.now() - profile.since > 864e5;
let reg = null, asked = 0;
/** Asks the server whether there is something newer. At most every half hour. */
export const checkUpdate = (now) => { if (!reg || !navigator.onLine || (!now && Date.now() - asked < 18e5)) return; asked = Date.now(); reg.update().catch(() => {}); };
/** The new release that waits for its turn, once it is complete: { version, must, take() }. */
export function onUpdate(f) {
  if (!reg) return void addEventListener("sw-ready", () => onUpdate(f), { once: true });
  const tell = (w) => { if (!w || !navigator.serviceWorker.controller) return; const c = new MessageChannel(), go = (d) => { if (tell.done) return; tell.done = true; f({ version: d?.version || "", must: d?.must === true, take: () => { navigator.serviceWorker.addEventListener("controllerchange", () => location.reload()); w.postMessage("go"); setTimeout(() => location.reload(), 6000); } }); }; c.port1.onmessage = (e) => go(e.data); w.postMessage("about", [c.port2]); setTimeout(go, 1500); };
  const see = () => { const w = reg.installing; w?.addEventListener("statechange", () => w.state === "installed" && ((tell.done = false), tell(reg.waiting || w))); }; tell(reg.waiting); reg.addEventListener("updatefound", see); see();
}
export function startOffline() {
  if (!("serviceWorker" in navigator) || !isSecureContext) return;
  if (["localhost", "127.0.0.1"].includes(location.hostname) && !location.search.includes("sw=1")) return; // the local preview always shows your latest edit
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => { reg = r; asked = Date.now(); dispatchEvent(new Event("sw-ready")); return navigator.serviceWorker.ready; }).then(() => {
    document.addEventListener("visibilitychange", () => !document.hidden && checkUpdate()); setInterval(() => !document.hidden && checkUpdate(), 36e5);
    if (navigator.connection?.saveData || slimmed()) return; let on = false; const go = (n) => offline.fetchAll().catch(() => { if (n && !tight) setTimeout(() => go(n - 1), 20000); }), look = () => { if (on || !settled()) return; on = true; setTimeout(() => go(3), 1500); };
    look(); addEventListener("screen", look); addEventListener("online", () => on && go(1));
  }).catch(() => {});
}
