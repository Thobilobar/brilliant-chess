/* Ads. Dormant until CONFIG.ads.enabled is true: no script loads and nothing is limited.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Rewarded, always the player's choice:
 *   gate("hint")      may the player do this now? A daily allowance first, then an offer to watch an ad.
 *   reward("revive")  one ad for one thing, straight after the player pressed a button that says so.
 * Automatic, deliberately rare:
 *   pause("game")     a natural break after a finished game or run. Usually does nothing; see BREAKS below.
 * The Worker (worker/) decides whether a reward was earned, using the ad network's own server callback.
 * A player is never punished for a missing ad: offline or with no ad to show, the reward is simply given. */
import { CONFIG } from "./config.js";
import * as store from "./store.js";
import * as tg from "./tg.js";
import { sheet, closeSheet, toast, icon, pic } from "./ui.js"; import { t } from "./i18n.js"; import * as net from "./networks.js"; import { rank, learn, dawn, toured } from "./mediation.js"; import * as pacing from "./pacing.js";

/* Practice mode for the developer: http://localhost:8080/?ads=demo shows every placement with a pretend ad. */
const demo = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get("ads") === "demo";
const A = CONFIG.ads, B = A.breaks, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), live = A.enabled && !!CONFIG.apiBase && !local, L = A.loading, on = () => demo || live, HOUR = 3600e3;
const fail = (code, msg = "No ad is available right now.") => Object.assign(Error(t(msg)), { code });
/* used, breaks, loads, grace, loans: today only. net: how each network is doing. owed: rewards given before their confirmation. totals, spent: for good. lastAd, lastBreak, weight: carried over midnight. */
const state = () => { const s = store.read("ads", {}), day = store.dayKey(), keep = { totals: s.totals || {}, spent: s.spent || {}, lastAd: s.lastAd || 0, lastBreak: s.lastBreak || 0, server: s.server || {}, synced: !!s.synced, weight: s.weight || 0, reviews: s.reviews || 0, owed: s.owed || [], strikes: s.strikes || 0, away: s.away || 0 }; return s.day === day ? { used: {}, breaks: 0, loads: 0, grace: 0, loans: 0, chosen: 0, seen: {}, net: {}, ...s, ...keep } : { day, used: {}, breaks: 0, loads: 0, grace: 0, loans: 0, chosen: 0, seen: {}, net: dawn(s.net), ...keep }; };
const change = (f) => { const s = state(); f(s); store.write("ads", s); };
export const enabled = on;
const bought = (s, p) => Math.max(0, (s.totals[p] || 0) - (s.spent[p] || 0));
export function left(p) { if (!on()) return Infinity; const s = state(); return Math.max(0, (A.placements[p]?.free || 0) - (s.used[p] || 0)) + bought(s, p); }
function take(p) { change((s) => { if ((s.used[p] || 0) < (A.placements[p]?.free || 0)) s.used[p] = (s.used[p] || 0) + 1; else s.spent[p] = (s.spent[p] || 0) + 1; }); }

/** Plays one rewarded ad. Returns the error to show, or "" when the player has their reward. */
async function watch(p) {
  const gift = () => { if (state().grace >= 5) return false; change((s) => { s.grace++; s.totals[p] = (s.totals[p] || 0) + (A.placements[p]?.grant || 1); }); toast(t("No ad right now, so this one is on us.")); return true; };
  if (!navigator.onLine && gift()) return "";
  try { await earn(p); change((s) => { s.lastAd = Date.now(); s.chosen++; s.seen[p] = (s.seen[p] || 0) + 1; }); return ""; }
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

/** How many more ads may be watched for this today. */
export const chances = (p) => (on() ? Math.max(0, (A.placements[p]?.perDay || 99) - (state().seen[p] || 0)) : 0);

/* BREAKS. An automatic ad only when every line below agrees; otherwise the player goes straight on.
 * Never on launch, during play, before a result or a review, for newcomers, or soon after or soon after another ad. */
const WEIGHT = { game: 1, rush: 1, puzzle: 0.1 };
/* One ad from the best network that has one. Automatic ads ask the third only if the first two answered quickly, so nobody waits for an ad they did not ask for. */
const options = (list, place) => rank(list.filter((k) => demo || net.has(k, place)), state().net, Date.now(), A.turn);
const broken = demo ? (new URLSearchParams(location.search).get("fail") || "").split(",") : [];
async function play(name, place, o) { const r = demo ? await pretend(name, place) : await net.play(name, place, o); change((s) => { learn(s.net, name, r.result, Date.now(), r.price, A.turn); }); return r; }
async function auto(place, still = () => true) { const from = Date.now(), l = options(A.autoOrder, place); for (const k of l) { if (!still() || (l.indexOf(k) > 1 && Date.now() - from > 5000)) return false; const r = await play(k, place); if (r.result === "done" || r.result === "skip") return true; } return false; }
/* What every automatic ad needs, wherever it appears: see pacing.js. */
const started = Date.now(), losses = () => { let n = 0; for (const g of store.games) { if (!g.bot || Date.now() - g.ts > 4 * HOUR) break; if ((g.result === "1-0") === (g.color === "w") || g.result === "1/2-1/2") break; n++; } return n; };
/* Every network has had its turn with this player today: no more automatic ads until tomorrow. The ones they ask for go on. */
const complete = (s) => toured(A.autoOrder.filter((k) => demo || net.has(k, "break")), s.net, A.turn);
export const today = () => { const s = state(); return { views: Object.fromEntries(A.order.map((k) => [k, s.net[k]?.n || 0])), auto: s.breaks + s.loads, chosen: s.chosen, next: options(A.order, "reward")[0], complete: complete(s) }; };
const allowed = (s, now) => on() && navigator.onLine && !complete(s) && (demo ? now - s.lastBreak > 2e4 : tg.inside && pacing.may(s, B, { now, since: store.profile.since, games: store.games.filter((g) => g.bot).length, started, losses: losses() }));
/* Did the player leave because of an ad? Gone within a minute of one and away for ten: ads become rarer. */
document.addEventListener("visibilitychange", () => { if (!on()) return; const s = state(), now = Date.now(); if (document.hidden) { if (s.lastBreak && now - s.lastBreak < 6e4) change((x) => { x.away = now; }); } else back(); });
const back = () => { const s = state(); if (!s.away) return; const far = Date.now() - s.away > 6e5; change((x) => { x.away = 0; if (far) x.strikes = pacing.left(x).strikes; }); };
export const greet = () => { if (on()) back(); };
export async function pause(kind) {
  if (!on() || !B?.enabled) return; change((s) => { s.weight += WEIGHT[kind] || 0; });
  const s = state(), now = Date.now(); if (s.weight < B.everyGames - 0.001 || !allowed(s, now)) return;
  const v = document.createElement("div"); v.className = "veil v-over"; v.innerHTML = `<p class="wait">${t("Short break…")}</p>`; document.body.append(v);
  try { if (await auto("break")) change((x) => { x.breaks++; x.weight = 0; x.lastBreak = Date.now(); x.strikes = pacing.stayed(x).strikes; }); else change((x) => { x.lastBreak = now - (B.minMinutes - 2) * 60e3; }); } catch {} finally { v.remove(); }
}
/** Now and then, an ad while a review is being prepared. still() is false once the review is ready: then no new ad starts. */
export async function during(still) {
  if (!on() || !L?.enabled) return; change((s) => { s.reviews++; }); const s = state(); if ((!demo && s.reviews < L.everyReviews) || s.loads >= L.perDay || !allowed(s, Date.now())) return;
  await new Promise((x) => setTimeout(x, 900)); if (!still()) return; try { if (await auto("loading", still)) change((x) => { x.loads++; x.reviews = 0; x.lastBreak = Date.now(); x.strikes = pacing.stayed(x).strikes; }); } catch {}
}
/* Fetch the ad script while the result card is up, so a break never keeps anyone waiting. */
export function warm() { const s = state(); if (!live || !B?.enabled || !allowed({ ...s, lastBreak: 0 }, Date.now())) return; const k = options(A.autoOrder, "break")[0]; if (k && k !== "richads") net.ready(k).catch(() => {}); }
function pretend(name, place) { // developer practice only: ?ads=demo, and ?ads=demo&fail=adsgram,monetag to see the backup take over
  if (broken.includes(name)) return new Promise((ok) => setTimeout(() => ok({ result: "none" }), 500));
  return new Promise((ok) => { const d = document.createElement("div"), end = (result) => { clearInterval(i); d.remove(); delete document.documentElement.dataset.ad; ok({ result }); }; let n = 4; document.documentElement.dataset.ad = "on"; d.className = "pretend"; d.innerHTML = `<b>Pretend ad: ${name}</b><span>${place}. A real one appears here once ads are on.</span><strong>4</strong><button class="btn" style="width:auto">Skip</button>`; d.lastChild.onclick = () => end("skip"); document.body.append(d); const i = setInterval(() => { d.querySelector("strong").textContent = --n; if (n < 1) end("done"); }, 700); });
}

async function api(path, body = {}) {
  if (!tg.initData()) throw fail("TELEGRAM", "Open the app inside Telegram to watch ads.");
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 10000);
  try {
    const r = await fetch(CONFIG.apiBase + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "tma " + tg.initData() }, body: JSON.stringify(body), signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" });
    const d = await r.json(); if (!r.ok) throw fail(d.code || "SERVER", d.error); return d;
  } catch (e) { throw e.code && typeof e.code === "string" ? e : fail("OFFLINE", "Ads need a connection. Try again when you are online."); } finally { clearTimeout(timer); }
}
/* The Worker's count only grows. The first sync on a phone sets the baseline, so moving to a new phone does not hand out old
 * rewards again; after that, any increase we have not seen is credited. A reward already given on trust (see lend) is not given twice. */
const keep = (totals, kind) => { if (totals) change((s) => { s.owed = s.owed.filter((o) => Date.now() - o.at < 3 * 864e5); for (const [k, n] of Object.entries(totals)) if (Number.isSafeInteger(n) && n > (s.server[k] || 0)) { let more = s.synced ? n - (s.server[k] || 0) : k === kind ? A.placements[k]?.grant || 1 : 0; const sure = k === kind ? A.placements[k]?.grant || 1 : 0; for (const o of s.owed.filter((x) => x.k === k)) if (more - sure >= o.n) { more -= o.n; s.owed.splice(s.owed.indexOf(o), 1); } s.totals[k] = (s.totals[k] || 0) + more; s.server[k] = n; } s.synced = true; }); };
/* The ad was watched, but the network's confirmation is late. The player gets the reward now; a few times a day at most. */
const lend = (kind) => { if (state().loans >= 4) return false; change((s) => { const n = A.placements[kind]?.grant || 1; s.loans++; s.owed.push({ k: kind, n, at: Date.now() }); s.totals[kind] = (s.totals[kind] || 0) + n; }); return true; };
export const identity = () => api("/v1/totals").then(() => "You are recognised", (e) => e.message);
/** Opened in an ordinary browser, for example by RichAds' connection check. */
export const presence = () => { if (live && !tg.inside && navigator.onLine) net.showTag(); };
export const refresh = () => (live && tg.initData() ? api("/v1/totals").then((d) => keep(d.totals)).catch(() => {}) : null);
let busy = false;
async function earn(kind) {
  if (busy) throw fail("BUSY", "An ad is already open.");
  busy = true;
  try {
    const order = options(A.order, "reward"); if (!order.length) throw fail("NO_AD");
    if (demo) { for (const k of order) { const r = await play(k, "reward"); if (r.result === "done") return change((s) => { s.totals[kind] = (s.totals[kind] || 0) + (A.placements[kind]?.grant || 1); }); if (r.result === "skip") throw fail("SKIPPED", "The ad was closed early, so there is no reward."); } throw fail("NO_AD"); }
    let a = await api("/v1/begin", { kind, requestId: crypto.randomUUID(), order: order.join() }), r;
    for (;;) {
      r = await play(a.provider, "reward", { ymid: a.ymid }); if (r.result === "done") break;
      if (r.result === "skip") { await api("/v1/cancel", { attemptId: a.attemptId }).catch(() => {}); throw fail("SKIPPED", "The ad was closed early, so there is no reward."); }
      a = await api("/v1/fallback", { attemptId: a.attemptId, deliveryId: a.deliveryId, reason: r.result === "none" ? "NO_FILL" : "SDK" });
    }
    let d = await api("/v1/complete", { attemptId: a.attemptId, deliveryId: a.deliveryId });
    for (let i = 0; i < 6 && d.status !== "granted" && r.valued !== false; i++) { await new Promise((x) => setTimeout(x, 1300)); d = await api("/v1/status", { attemptId: a.attemptId }); }
    if (d.status === "granted") keep(d.totals, kind); else if (!lend(kind)) throw fail("PENDING", "Your reward is being confirmed. It will appear shortly.");
  } finally { busy = false; }
}
