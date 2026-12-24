/* Rewarded-ad piping. Dormant until CONFIG.ads.enabled is true: no script loads, nothing is locked.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * gate("review") answers one question: may the player do this now? With ads on, each
 * placement has a small free daily allowance; past it a rewarded ad buys more. The Worker
 * (worker/) decides whether a reward was earned, using the ad network's own server callback. */
import { CONFIG } from "./config.js";
import * as store from "./store.js";
import * as tg from "./tg.js";
import { sheet, closeSheet, toast, icon } from "./ui.js"; import { t } from "./i18n.js";

const A = CONFIG.ads, on = () => A.enabled && !!A.apiBase;
const fail = (code, msg = "No ad is available right now.") => Object.assign(Error(t(msg)), { code });
const state = () => { const s = store.read("ads", {}), day = store.dayKey(); return s.day === day ? s : { day, used: {}, totals: s.totals || {}, spent: s.spent || {} }; };
export const enabled = on;
export function left(p) { if (!on()) return Infinity; const s = state(); return Math.max(0, A.placements[p].free - (s.used[p] || 0)) + Math.max(0, (s.totals[p] || 0) - (s.spent[p] || 0)); }
function take(p) { const s = state(); if ((s.used[p] || 0) < A.placements[p].free) s.used[p] = (s.used[p] || 0) + 1; else s.spent[p] = (s.spent[p] || 0) + 1; store.write("ads", s); }

export async function gate(p) {
  if (!on()) return true;
  if (left(p) > 0) { take(p); return true; }
  const c = A.placements[p];
  return new Promise((ok) => {
    let done = false; const end = (v) => { if (!done) { done = true; ok(v); } };
    const s = sheet(`<h1>${t(c.title)}</h1><p class="soft">${t("You have used today's free {a}. Watch a short ad to get {b} more, or come back tomorrow.", { a: c.free, b: c.grant })}</p><button class="btn gold" data-a="watch">${icon("ad")}${t("Watch ad")}</button><button class="btn plain" data-a="close">${t("Not now")}</button>`, {
      watch: async (_, b) => {
        b.disabled = true; b.textContent = t("Loading ad…");
        try { await earn(p); take(p); end(true); closeSheet(); }
        catch (e) { toast(e.code ? e.message : t("The ad could not be shown. Try again later.")); b.disabled = false; b.innerHTML = icon("ad") + t("Watch ad"); }
      },
    }, { onClose: () => end(false) });
    void s;
  });
}

async function api(path, body = {}) {
  if (!tg.initData()) throw fail("TELEGRAM", "Open the app inside Telegram to watch ads.");
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 10000);
  try {
    const r = await fetch(A.apiBase + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "tma " + tg.initData() }, body: JSON.stringify(body), signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" });
    const d = await r.json(); if (!r.ok) throw fail(d.code || "SERVER", d.error); return d;
  } catch (e) { throw e.code && typeof e.code === "string" ? e : fail("OFFLINE", "Ads need a connection. Try again when you are online."); } finally { clearTimeout(timer); }
}
const keep = (totals) => { if (totals) { const s = state(); s.totals = { ...s.totals, ...totals }; store.write("ads", s); } };
export const refresh = () => (on() && tg.initData() ? api("/v1/totals").then((d) => keep(d.totals)).catch(() => {}) : null);
let busy = false;
async function earn(kind) {
  if (busy) throw fail("BUSY", "An ad is already open."); busy = true;
  try {
    let a = await api("/v1/begin", { kind, requestId: crypto.randomUUID() });
    for (;;) {
      try { await show(a); break; } catch (e) {
        if (!["NO_FILL", "SDK"].includes(e.code)) { await api("/v1/cancel", { attemptId: a.attemptId }).catch(() => {}); throw fail("SKIPPED", "The ad was closed early, so there is no reward."); }
        a = await api("/v1/fallback", { attemptId: a.attemptId, deliveryId: a.deliveryId, reason: e.code });
      }
    }
    let r = await api("/v1/complete", { attemptId: a.attemptId, deliveryId: a.deliveryId });
    for (let i = 0; i < 12 && r.status !== "granted"; i++) { await new Promise((x) => setTimeout(x, 1500)); r = await api("/v1/status", { attemptId: a.attemptId }); }
    if (r.status !== "granted") throw fail("PENDING", "Your reward is being confirmed. It will appear shortly.");
    keep(r.totals);
  } finally { busy = false; }
}
/* ---------- Network adapters ---------- */
const scripts = new Map();
function load(src, ready, attrs = {}) {
  if (ready()) return Promise.resolve();
  if (!scripts.has(src)) { const p = new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); const t = setTimeout(() => no(fail("SDK")), 8000); s.onload = () => { clearTimeout(t); ready() ? ok() : no(fail("SDK")); }; s.onerror = () => { clearTimeout(t); no(fail("SDK")); }; document.head.append(s); }); p.catch(() => scripts.delete(src)); scripts.set(src, p); }
  return scripts.get(src);
}
const noFill = (e) => /no ads?|not found|empty feed/i.test(String(e?.description || e?.message || ""));
async function show(a) {
  if (a.provider === "adsgram") {
    await load("https://sad.adsgram.ai/js/sad.min.js", () => !!window.Adsgram?.init);
    try { const r = await window.Adsgram.init({ blockId: A.adsgram.blockId }).show(); if (r?.done !== true || r.error) throw r; } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else if (a.provider === "monetag") {
    const fn = "show_" + A.monetag.zoneId; await load("https://libtl.com/sdk.js", () => typeof window[fn] === "function", { "data-zone": A.monetag.zoneId, "data-sdk": fn });
    try { await window[fn]({ type: "end", ymid: a.ymid, requestVar: a.kind, timeout: 8 }); } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else if (a.provider === "onclicka") {
    await load("https://js.onclckvd.com/in-stream-ad-admanager/tma.js", () => typeof window.initCdTma === "function");
    let f; try { f = await window.initCdTma({ id: A.onclicka.spotId }); } catch { throw fail("SDK"); }
    try { await f(); } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else throw fail("SDK");
}
