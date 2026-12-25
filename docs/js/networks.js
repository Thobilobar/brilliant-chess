/* The ad networks, each behind the same small face: play(name, place) answers
 *   { result: "done" | "skip" | "none" | "fault", price?, valued? }
 * done: watched. skip: an ad was shown but closed early. none: nothing to show. fault: the network did not work.
 * Nothing here is loaded until an ad is wanted. SPDX-License-Identifier: GPL-3.0-or-later */
import { CONFIG } from "./config.js";
const A = CONFIG.ads, scripts = new Map(), root = document.documentElement;
function load(src, ready, attrs = {}) {
  if (ready()) return Promise.resolve();
  if (!scripts.has(src)) { const p = new Promise((ok, no) => { const s = document.createElement("script"), end = (good) => { clearTimeout(t); s.onload = s.onerror = null; if (good) ok(); else { s.remove(); no(Error("script")); } }, t = setTimeout(() => end(false), 6000); s.src = src; s.async = true; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); s.onload = () => end(ready()); s.onerror = () => end(false); document.head.append(s); }); p.catch(() => scripts.delete(src)); scripts.set(src, p); }
  return scripts.get(src);
}
/* Networks do not all say when an ad appears, so the middle of the screen is watched: once something that is not ours covers it, an ad is up. */
const covered = () => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && e !== document.body && e !== root && !e.closest("#app,.veil,.toast,.note,.burst"); };
export const adUp = () => root.dataset.ad === "on";
/** Follows one ad to its end. Resolves to { ok, value, seen } or { ok: false, error, seen }; seen false means nothing appeared. */
function follow(promise, wait = 9000) {
  return new Promise((end) => {
    let seen = false, gone = 0; const from = Date.now();
    const stop = (r) => { clearInterval(timer); if (seen) setTimeout(() => { if (!covered()) delete root.dataset.ad; }, 250); end({ ...r, seen }); };
    const timer = setInterval(() => {
      if (covered()) { seen = true; gone = 0; root.dataset.ad = "on"; } else if (seen) { gone ||= Date.now(); delete root.dataset.ad; if (Date.now() - gone > 4000) stop({ ok: true }); }
      if (!seen && Date.now() - from > wait) stop({ ok: false, error: Error("late") }); if (Date.now() - from > 240e3) { delete root.dataset.ad; stop({ ok: seen }); }
    }, 250);
    Promise.resolve(promise).then((value) => stop({ ok: true, value }), (error) => stop({ ok: false, error }));
  });
}
const block = (place) => (place === "break" ? A.adsgram.breakBlockId : place === "loading" ? A.adsgram.loadingBlockId : A.adsgram.blockId);
let rich = null;
const NETS = {
  adsgram: {
    has: (place) => !!block(place), load: () => load("https://sad.adsgram.ai/js/sad.min.js", () => !!window.Adsgram?.init),
    async play(place, o) {
      const c = window.Adsgram.init({ blockId: block(place), ...(o.debug ? { debug: true } : {}) }), r = await follow(c.show()), v = r.ok ? r.value : r.error;
      if (!r.seen && !r.ok && r.error?.message === "late") { try { c.destroy?.(); } catch {} return { result: "fault", why: "no answer" }; }
      if (r.ok && !(v?.error === true) && v?.done !== false) return { result: "done" };
      return { result: v?.error === true || !r.seen ? "none" : "skip", why: v?.description };
    },
  },
  monetag: {
    has: () => /^\d+$/.test(A.monetag.zoneId), load: () => load("https://libtl.com/sdk.js", () => typeof window["show_" + A.monetag.zoneId] === "function", { "data-zone": A.monetag.zoneId, "data-sdk": "show_" + A.monetag.zoneId }),
    async play(place, o) {
      const r = await follow(window["show_" + A.monetag.zoneId]({ type: "end", requestVar: place, timeout: 7, ...(o.ymid ? { ymid: o.ymid } : {}) }), 12000), v = r.value;
      if (r.ok) return { result: "done", valued: v?.reward_event_type !== "non_valued", price: v?.estimated_price == null ? undefined : +v.estimated_price };
      return { result: r.seen ? "skip" : "none", why: r.error?.message || String(r.error || "") };
    },
  },
  /* RichAds rejects in the same way for "nothing to show" and "closed early", so what was on the screen decides. Its script listens
   * to every tap once started, which is why it starts only when its turn has come. */
  richads: {
    has: () => !!(A.richads.pubId && A.richads.appId), load: () => load("https://richinfo.co/richpartners/telegram/js/tg-ob.js", () => typeof window.TelegramAdsController === "function" || !!rich),
    async start(debug) { if (!rich) { const c = new window.TelegramAdsController(); await c.initialize({ pubId: A.richads.pubId, appId: A.richads.appId, ...(debug ? { debug: true } : {}) }); rich = window.TelegramAdsController = c; } return rich; },
    async play(place, o) {
      const c = await this.start(o.debug); let r;
      for (const k of ["triggerInterstitialVideo", "triggerInterstitialBanner"]) { if (typeof c[k] !== "function") continue; r = await follow(c[k](), 7000); if (r.ok || r.seen || r.error?.message === "late") break; }
      if (r?.ok) return { result: "done" }; return { result: r?.seen ? "skip" : r?.error?.message === "late" ? "fault" : "none", why: String(r?.error?.message || r?.error || "") };
    },
  },
};
export const has = (name, place) => !!NETS[name]?.has(place);
export const ready = (name) => NETS[name].load();
export async function play(name, place, o = {}) { try { await NETS[name].load(); return await NETS[name].play(place, o); } catch (e) { return { result: "fault", why: String(e?.message || e) }; } }
/** RichAds checks its connection by opening the page in an ordinary browser. Players never go this way. */
export const showTag = () => NETS.richads.load().then(() => NETS.richads.start()).catch(() => {});
/* Addresses the security rules refused, for the ad check and for problem reports. */
export const refused = new Set();
addEventListener("securitypolicyviolation", (e) => { try { refused.add(`${e.effectiveDirective} ${/^https?:/.test(e.blockedURI) ? new URL(e.blockedURI).host : e.blockedURI}`); } catch {} });
