/* Ads. Dormant until CONFIG.ads.enabled is true: no script loads and nothing is limited.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Rewarded, always the player's choice:
 *   gate("review")    may the player do this now? A daily allowance first, then an offer to watch an ad.
 *   reward("revive")  one ad for one thing, straight after the player pressed a button that says so.
 * Automatic, deliberately rare:
 *   pause("game")     a natural break after a finished game or run. Usually does nothing; see BREAKS below.
 * The Worker (worker/) decides whether a reward was earned, using the ad network's own server callback.
 * A player is never punished for a missing ad: offline or with no ad to show, the reward is simply given. */
import { CONFIG } from "./config.js";
import * as store from "./store.js";
import * as tg from "./tg.js";
import { sheet, closeSheet, toast, icon, pic } from "./ui.js"; import { t } from "./i18n.js";

/* Practice mode for the developer: http://localhost:8080/?ads=demo shows every placement with a pretend ad. */
const demo = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get("ads") === "demo";
const A = CONFIG.ads, B = A.breaks, live = A.enabled && !!CONFIG.apiBase, on = () => demo || live, HOUR = 3600e3;
const fail = (code, msg = "No ad is available right now.") => Object.assign(Error(t(msg)), { code });
/* used, breaks, grace: today only. totals, spent: for good. lastAd, lastBreak, weight: carried over midnight. */
const state = () => { const s = store.read("ads", {}), day = store.dayKey(), keep = { totals: s.totals || {}, spent: s.spent || {}, lastAd: s.lastAd || 0, lastBreak: s.lastBreak || 0, server: s.server || {}, synced: !!s.synced, weight: s.weight || 0 }; return s.day === day ? { used: {}, breaks: 0, grace: 0, ...s, ...keep } : { day, used: {}, breaks: 0, grace: 0, ...keep }; };
const change = (f) => { const s = state(); f(s); store.write("ads", s); };
export const enabled = on;
const bought = (s, p) => Math.max(0, (s.totals[p] || 0) - (s.spent[p] || 0));
export function left(p) { if (!on()) return Infinity; const s = state(); return Math.max(0, (A.placements[p]?.free || 0) - (s.used[p] || 0)) + bought(s, p); }
function take(p) { change((s) => { if ((s.used[p] || 0) < (A.placements[p]?.free || 0)) s.used[p] = (s.used[p] || 0) + 1; else s.spent[p] = (s.spent[p] || 0) + 1; }); }

/** Plays one rewarded ad. Returns the error to show, or "" when the player has their reward. */
async function watch(p) {
  const gift = () => { if (state().grace >= 5) return false; change((s) => { s.grace++; s.totals[p] = (s.totals[p] || 0) + (A.placements[p]?.grant || 1); }); toast(t("No ad right now, so this one is on us.")); return true; };
  if (!navigator.onLine && gift()) return "";
  try { await earn(p); change((s) => { s.lastAd = Date.now(); }); return ""; }
  catch (e) { if (["OFFLINE", "NO_AD", "NO_PROVIDER", "UNAVAILABLE", "SDK"].includes(e.code) && gift()) return ""; return e.code ? e.message : t("The ad could not be shown. Try again later."); }
}
const waiting = async (b, f) => { const h = b.innerHTML; b.disabled = true; b.textContent = t("Loading ad…"); const m = await f(); b.disabled = false; b.innerHTML = h; if (m) toast(m); return !m; };

export async function gate(p) {
  if (!on()) return true;
  if (left(p) > 0) { take(p); return true; }
  const c = A.placements[p];
  return new Promise((ok) => {
    let done = false; const end = (v) => { if (!done) { done = true; ok(v); } };
    sheet(`<h1>${t(c.title)}</h1><p class="soft">${t("You have used today's free {a}. Watch a short ad to get {b} more, or come back tomorrow.", { a: c.free, b: c.grant })}</p><button class="btn gold" data-a="watch">${icon("ad")}${t("Watch ad")}</button><button class="btn plain" data-a="close">${t("Not now")}</button>`, {
      watch: async (_, b) => { if (await waiting(b, () => watch(p))) { take(p); end(true); closeSheet(); } },
    }, { onClose: () => end(false) });
  });
}
export async function reward(p, button) { if (!on()) return true; if (left(p) < 1 && !(await waiting(button, () => watch(p)))) return false; take(p); return true; }

/** Everything an ad can top up, in one place. */
export function extras() {
  const list = Object.entries(A.placements).filter(([, c]) => c.title);
  sheet(`<div class="topper">${pic("gift", "big")}<h1>${t("Free extras")}</h1></div><p class="soft">${t("You get a fresh set every day. Want more? One short ad tops one up, and switches off automatic ads for an hour.")}</p><div class="list">${list.map(([k, c]) => `<div class="item">${k === "hint" ? `<span class="chip">${icon("hint")}</span>` : pic(k, "md")}<span class="grow"><b>${t(c.title)}</b><small class="num">${t("{n} left", { n: left(k) })}</small></span><button class="pill gold" style="margin:0" data-a="top" data-v="${k}">${icon("ad")}<span dir="ltr">+${c.grant}</span></button></div>`).join("")}</div><p class="soft" style="font-size:14px">${t("Playing, rated puzzles and the daily puzzle are always unlimited.")}</p>`, {
    top: async (k, b) => { if (await waiting(b, () => watch(k))) { tg.haptic("success"); extras(); } },
  });
}

/* BREAKS. An automatic ad only when every line below agrees; otherwise the player goes straight on.
 * Never on launch, during play, before a result or a review, for newcomers, or soon after another ad. */
const WEIGHT = { game: 1, rush: 1, puzzle: 0.1 };
const unit = () => (A.adsgram.breakBlockId ? "adsgram" : A.monetag.breakZoneId ? "monetag" : "");
export async function pause(kind) {
  if (!on() || !B?.enabled) return; change((s) => { s.weight += WEIGHT[kind] || 0; });
  const s = state(), now = Date.now(); if (s.weight < B.everyGames - 0.001 || s.breaks >= B.perDay || now - s.lastBreak < B.minMinutes * 60e3 || now - s.lastAd < B.quietHoursAfterReward * HOUR || !navigator.onLine) return;
  if (!demo && (now - store.profile.since < B.newcomerHours * HOUR || store.games.filter((g) => g.bot).length < 3 || !unit())) return;
  const v = document.createElement("div"); v.className = "veil v-over"; v.innerHTML = `<p class="wait">${t("Short break…")}</p>`; document.body.append(v); change((x) => { x.lastBreak = now; });
  try { await (demo ? pretend() : interstitial()); change((x) => { x.breaks++; x.weight = 0; }); } catch {} finally { v.remove(); }
}
/* Fetch the ad script while the result card is up, so a break never keeps anyone waiting. */
export function warm() { if (!live || demo || !navigator.onLine || !B?.enabled || state().breaks >= B.perDay) return; const u = unit(); (u === "adsgram" ? adsgram() : u === "monetag" ? monetag(A.monetag.breakZoneId) : Promise.resolve()).catch(() => {}); }
async function interstitial() {
  if (unit() === "monetag") { const f = await monetag(A.monetag.breakZoneId); return f({ type: "end", requestVar: "break", timeout: 5 }); }
  await adsgram(); const c = window.Adsgram.init({ blockId: A.adsgram.breakBlockId });
  return new Promise((ok, no) => { const late = setTimeout(() => { c.destroy?.(); no(fail("SDK")); }, 6000); c.addEventListener?.("onStart", () => clearTimeout(late)); c.show().then(ok, no).finally(() => clearTimeout(late)); });
}
function pretend() { // developer practice only
  return new Promise((ok) => { const d = document.createElement("div"); let n = 3; d.className = "pretend"; d.innerHTML = `<b>Pretend ad</b><span>A real one appears here once ads are on.</span><strong>3</strong>`; document.body.append(d); const i = setInterval(() => { d.lastChild.textContent = --n; if (n < 1) { clearInterval(i); d.remove(); ok(); } }, 700); });
}

async function api(path, body = {}) {
  if (!tg.initData()) throw fail("TELEGRAM", "Open the app inside Telegram to watch ads.");
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 10000);
  try {
    const r = await fetch(CONFIG.apiBase + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "tma " + tg.initData() }, body: JSON.stringify(body), signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" });
    const d = await r.json(); if (!r.ok) throw fail(d.code || "SERVER", d.error); return d;
  } catch (e) { throw e.code && typeof e.code === "string" ? e : fail("OFFLINE", "Ads need a connection. Try again when you are online."); } finally { clearTimeout(timer); }
}
/* The Worker's count only grows. The first sync on a phone sets the baseline, so moving to a new phone
 * does not hand out old rewards again; after that, any increase we have not seen is credited. */
const keep = (totals, kind) => { if (totals) change((s) => { for (const [k, n] of Object.entries(totals)) if (Number.isSafeInteger(n) && n > (s.server[k] || 0)) { s.totals[k] = (s.totals[k] || 0) + (s.synced ? n - (s.server[k] || 0) : k === kind ? A.placements[k]?.grant || 1 : 0); s.server[k] = n; } s.synced = true; }); };
export const refresh = () => (live && tg.initData() ? api("/v1/totals").then((d) => keep(d.totals)).catch(() => {}) : null);
let busy = false;
async function earn(kind) {
  if (busy) throw fail("BUSY", "An ad is already open.");
  if (demo) { await pretend(); return change((s) => { s.totals[kind] = (s.totals[kind] || 0) + (A.placements[kind]?.grant || 1); }); }
  busy = true;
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
    keep(r.totals, kind);
  } finally { busy = false; }
}
/* ---------- Network adapters ---------- */
const scripts = new Map();
function load(src, ready, attrs = {}) {
  if (ready()) return Promise.resolve(); const id = src + (attrs["data-zone"] || "");
  if (!scripts.has(id)) { const p = new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); const t = setTimeout(() => no(fail("SDK")), 8000); s.onload = () => { clearTimeout(t); ready() ? ok() : no(fail("SDK")); }; s.onerror = () => { clearTimeout(t); no(fail("SDK")); }; document.head.append(s); }); p.catch(() => scripts.delete(id)); scripts.set(id, p); }
  return scripts.get(id);
}
const adsgram = () => load("https://sad.adsgram.ai/js/sad.min.js", () => !!window.Adsgram?.init);
async function monetag(zone) { const fn = "show_" + zone; await load("https://libtl.com/sdk.js", () => typeof window[fn] === "function", { "data-zone": zone, "data-sdk": fn }); return window[fn]; }
const noFill = (e) => /no ads?|not found|empty feed|timeout|network|not ready/i.test(String(e?.description || e?.message || ""));
async function show(a) {
  if (a.provider === "adsgram") {
    await adsgram();
    try { const r = await window.Adsgram.init({ blockId: A.adsgram.blockId }).show(); if (r?.done !== true || r.error) throw r; } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else if (a.provider === "monetag") {
    const show = await monetag(A.monetag.zoneId);
    try { await show({ type: "end", ymid: a.ymid, requestVar: a.kind, timeout: 8 }); } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else if (a.provider === "onclicka") {
    await load("https://js.onclckvd.com/in-stream-ad-admanager/tma.js", () => typeof window.initCdTma === "function");
    let f; try { f = await window.initCdTma({ id: A.onclicka.spotId }); } catch { throw fail("SDK"); }
    try { await f(); } catch (e) { throw fail(noFill(e) ? "NO_FILL" : "SKIPPED"); }
  } else throw fail("SDK");
}
