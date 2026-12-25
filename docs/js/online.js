/* The optional online extras: the weekly rush board, daily puzzle numbers, and knowing whether picture sharing is on.
 * Chess never waits for any of this. Offline, or without the Worker, these parts simply do not appear.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { CONFIG } from "./config.js"; import * as store from "./store.js"; import * as tg from "./tg.js"; import { t } from "./i18n.js"; import { sheet, seg, esc, $, toast, icon, pic } from "./ui.js";
let caps = {}; const HOUR = 3600e3;
export const can = (what) => !!CONFIG.apiBase && !!caps[what] && !!tg.initData() && navigator.onLine;
async function ask(path, body, ms = 8000) {
  const c = new AbortController(), w = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(CONFIG.apiBase + path, body ? { method: "POST", headers: { "Content-Type": "application/json", Authorization: "tma " + tg.initData() }, body: JSON.stringify(body), signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" } : { signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" }), d = await r.json(); if (!r.ok) throw Error(d.code || "SERVER"); return d; } finally { clearTimeout(w); }
}
/** What the Worker offers right now. A yes is remembered for six hours. */
export async function start() {
  if (!CONFIG.apiBase) return; const kept = store.read("online"); if (kept && kept.share && kept.board && Date.now() - kept.at < 6 * HOUR && kept.at <= Date.now()) { caps = kept; return; }
  try { const d = await ask("/health"); caps = { at: Date.now(), share: d.share === true, board: d.board === true }; store.write("online", caps); } catch {}
}
const num = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
/* Only a player who joined, or has not decided yet, announces a run. Nothing is published until they say so. */
export const beginRun = (kind) => (can("board") && store.settings.weekly !== "off" ? ask("/v1/run", { kind }).then((d) => (typeof d.runId === "string" ? d.runId : null)).catch(() => null) : Promise.resolve(null));
const clean = (d) => ({ top: (Array.isArray(d.top) ? d.top : []).slice(0, 50).map((r) => ({ name: String(r?.name || "").slice(0, 24), score: num(r?.score), me: r?.me === true })), me: d.me ? { rank: num(d.me.rank), score: num(d.me.score) } : null });
export const sendScore = async (runId, score) => clean(await ask("/v1/score", { runId, score }));
export const leave = () => (CONFIG.apiBase && tg.initData() ? ask("/v1/leave", {}).then(() => true, () => false) : Promise.resolve(true));
/** Share of players who solved today's puzzle at the first try, once enough have played. */
export async function daily(day, first) { if (!can("board")) return null; try { const d = await ask("/v1/daily", { day, first }), n = num(d.players), f = Math.min(n, num(d.first)); return n >= 10 ? Math.round((f / n) * 100) : null; } catch { return null; } }
export function board(kind = "3") {
  const s = sheet(`<div class="topper">${pic("trophy", "big")}<h1>${t("This week's best")}</h1></div>${seg("k", [["3", t("{n} min", { n: 3 })], ["5", t("{n} min", { n: 5 })], ["s", t("No clock")]], kind)}<div class="ranks" id="rk"></div><p class="soft" style="font-size:14px">${t("A new board starts every Monday.")}</p>${store.settings.weekly === "on" ? `<button class="btn plain" data-a="off">${t("Take me off the board")}</button>` : ""}`, {
    k: (v) => { s.el.querySelectorAll('[data-a="k"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v)); tg.haptic("select"); show(v); },
    off: async (_, b) => { b.disabled = true; if (await leave()) { store.settings.weekly = "off"; store.saveSettings(); toast(t("You are off the board.")); s.close(); } else { b.disabled = false; toast(t("The board did not answer. Try again later.")); } },
  });
  let last; async function show(k) {
    last = k; const el = $("#rk", s.el); el.innerHTML = `<p class="soft" style="padding:22px;text-align:center">${t("Loading…")}</p>`;
    try { const d = clean(await ask("/v1/board", { kind: k })); if (last !== k) return; const inTop = d.top.some((r) => r.me); el.innerHTML = d.top.length ? d.top.map((r, i) => row(i + 1, r)).join("") + (d.me && !inTop ? row(d.me.rank, { name: tg.firstName(), score: d.me.score, me: true }) : "") : `<p class="soft" style="padding:22px;text-align:center">${t("Nobody is on this board yet. Be the first.")}</p>`; }
    catch { if (last === k) el.innerHTML = `<p class="soft" style="padding:22px;text-align:center">${t("The board did not answer. Try again later.")}</p>`; }
  }
  show(kind);
}
const row = (n, r) => `<div class="rk ${r.me ? "me" : ""}"><b class="num">${n < 4 ? icon("crown", "c" + n) : n}</b><span class="grow cut"><bdi>${esc(r.name)}</bdi></span><b class="num">${r.score}</b></div>`;
