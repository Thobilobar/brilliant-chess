/* The copy in Telegram's own storage. It brings a player's progress to a new phone, or back after this phone's data was
 * cleared. Telegram gives each player 1024 records of 4096 characters in this app; a bigger package is cut into pieces.
 *
 *   profile, settings, log, book   one record each
 *   g_<id>                         the latest finished games
 *   x, xa0.. / xb0..               everything else (store.extras), packed; two sets take turns, and x names the good one,
 *                                  so a save that breaks off half way never harms the one before
 *
 * Whatever goes wrong here, the game goes on: it is tried again later, and the player can see how things stand under You.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as tg from "./tg.js"; import { pack, unpack } from "./pack.js";
const ROOM = 4096, PIECE = 4000, MOST = 24, WAITS = [15e3, 60e3, 300e3, 900e3];
let state = "off", /* off | wait | ok | error | full */ last = 0, games = 40, tries = 0, timer = 0, busy = null, set = "a", seen = new Set();
export const status = () => (state === "off" && tg.app && !can() ? "old" : state);
/** When the last complete copy was made, in ms, or 0. */
export const at = () => store.read("copied", 0);
const can = () => !!tg.app?.isVersionAtLeast?.("6.9") && !!tg.app.CloudStorage;
const go = (s) => { if (s !== state) { state = s; dispatchEvent(new Event("cloud-state")); } };
const ask = (m, ...a) => new Promise((ok, no) => { const wait = setTimeout(() => no(Error("timeout")), 9000); try { tg.app.CloudStorage[m](...a, (e, v) => { clearTimeout(wait); e ? no(Error(String(e?.message || e))) : ok(v); }); } catch (e) { clearTimeout(wait); no(e); } });
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } }, isFull = (e) => /quota|exceed|limit|too_?much|full/i.test(e?.message || "");
const slim = ({ left, opts, clk, ...g }) => g;

/** Reads the copy, joins it with what is here, and writes back what is missing. Resolves to true when something came in. */
export function sync() { return (busy ||= run().finally(() => { busy = null; })); }
async function run() {
  if (!can()) return false; if (state === "off") go("wait");
  try {
    let keys = await ask("getKeys"); if (erased()) { if (keys.length) await ask("removeItems", keys); erased(false); keys = []; } // erased while Telegram was out of reach
    const plain = keys.filter((k) => ["profile", "settings", "x"].includes(k) || store.travels.includes(k) || k.startsWith("g_")), got = plain.length ? await ask("getItems", plain) : {}, was = store.empty, before = store.profile.botGames + store.profile.puzzleDone;
    let news = store.mergeProfile(parse(got.profile)); if (store.mergeSettings(parse(got.settings))) dispatchEvent(new Event("settings-merged"));
    for (const k of store.travels) if (store.mergeTravel(k, parse(got[k]))) news = true;
    const h = parse(got.x); if (h && ["a", "b"].includes(h.s) && h.n > 0 && h.n <= MOST) { set = h.s; const names = Array.from({ length: h.n }, (_, i) => `x${h.s}${i}`), p = await ask("getItems", names), text = names.map((n) => p[n] || "").join(""); if (text.length === h.len && store.mergeExtras(await unpack(text))) news = true; }
    const have = new Set(store.games.map((g) => g.id)), gone = new Set(store.read("gone", []));
    for (const [k, v] of Object.entries(got)) if (k.startsWith("g_")) { const g = store.cleanGame(parse(v)); if (g && !have.has(g.id) && !gone.has(g.id)) { store.saveGame(g); news = true; } }
    last = Date.now(); tries = 0; const lost = !keys.length && at() > 0 && before > 0; // somebody emptied Telegram's storage: the copy is made again below
    seen = new Set(keys); go("ok"); for (const k of ["profile", "settings", ...store.travels]) want(k); if (store.read("xat", 0) > (h?.at || 0) || !h) want("extras"); store.games.slice(0, games).forEach((g) => !got["g_" + g.id] && want("game:" + g.id));
    const stale = keys.filter((k) => k.startsWith("g_") && !store.games.slice(0, games).some((g) => "g_" + g.id === k)); if (stale.length) ask("removeItems", stale).catch(() => {});
    if (news) dispatchEvent(new CustomEvent("cloud-merged", { detail: { back: was && store.profile.level !== "" && store.profile.botGames + store.profile.puzzleDone > before } })); if (lost) dispatchEvent(new Event("cloud-emptied")); return news;
  } catch (e) { fail(e); return false; }
}
function fail(e) { go(isFull(e) ? "full" : "error"); clearTimeout(timer); timer = setTimeout(() => (last ? flush() : sync()), WAITS[Math.min(tries++, WAITS.length - 1)]); }

/* ---------- writing: what changed is collected and sent a moment later ---------- */
const open = new Set();
function want(what) {
  if (what.startsWith("ungame:")) { const id = what.slice(7); store.write("gone", [...store.read("gone", []), id].slice(-200)); open.delete("game:" + id); } // remembered even without a connection, so it does not come back
  open.add(what); if (state === "ok") { clearTimeout(timer); timer = setTimeout(flush, open.size > 1 || what !== "extras" ? 1500 : 6000); }
}
let sending = null; export const flush = () => (sending ||= send().finally(() => { sending = null; }));
async function send() {
  if (!can() || !last || erased()) return; clearTimeout(timer);
  for (const what of [...open]) {
    open.delete(what);
    try {
      if (what === "extras") await sendExtras();
      else if (what.startsWith("game:")) { const g = store.games.slice(0, games).find((x) => x.id === what.slice(5)), s = g && JSON.stringify(slim(g)); if (s && s.length <= ROOM) await ask("setItem", "g_" + g.id, s); }
      else if (what.startsWith("ungame:")) await ask("removeItem", "g_" + what.slice(7));
      else if (what === "profile") { const p = { ...store.profile }; let s = JSON.stringify(p); for (const n of [40, 15, 0]) if (s.length > ROOM) s = JSON.stringify({ ...p, days: Object.fromEntries(Object.entries(p.days).sort().slice(-n || 99)), ...(n ? {} : { days: {} }) }); if (s.length <= ROOM) { await ask("setItem", what, s); store.sent("profile", p.at); } }
      else { const s = JSON.stringify(store.travels.includes(what) ? store.read(what, {}) : store[what]); if (s && s.length <= ROOM) await ask("setItem", what, s); }
    } catch (e) {
      open.add(what); if (isFull(e) && games > 10) { games = Math.floor(games / 2); const old = store.games.slice(games).map((g) => "g_" + g.id).filter((k) => seen.has(k)); if (old.length) { await ask("removeItems", old).catch(() => {}); return send(); } } return fail(e);
    }
  }
  tries = 0; go("ok"); store.write("copied", Date.now());
}
async function sendExtras() {
  const x = store.extras(), text = await pack(x), n = Math.ceil(text.length / PIECE); if (n > MOST) throw Error("too big to copy"); const s = set === "a" ? "b" : "a";
  for (let i = 0; i < n; i++) await ask("setItem", `x${s}${i}`, text.slice(i * PIECE, (i + 1) * PIECE)); await ask("setItem", "x", JSON.stringify({ s, n, len: text.length, at: x.at })); set = s; store.sent("extras", x.at);
}
store.onSave(want);

/* Coming back after a while: another phone may have played in the meantime. Going away: send what is still open. */
let away = 0;
export function start(calm) {
  addEventListener("tg-ready", () => sync()); addEventListener("online", () => { if (state !== "ok") sync(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { away = Date.now(); if (state === "ok" && open.size) flush(); } else if (last && away && Date.now() - away > 10 * 6e4 && calm()) flush().then(sync); });
}
/** Waits for the copy for at most so many ms: "none" when there is nothing to wait for, "slow" when Telegram did not answer. */
export const first = (ms) => (!tg.inside ? Promise.resolve("none") : new Promise((ok) => { const t = setTimeout(() => ok("slow"), ms), look = () => { if (["ok", "error", "full"].includes(state)) { clearTimeout(t); removeEventListener("cloud-state", look); ok(state === "ok" ? "done" : "slow"); } }; addEventListener("cloud-state", look); look(); }));

/* Erasing everything also has to reach the copy. If Telegram does not answer now, it is done on the next start. */
const ERASED = "brilliant-erased:" + (tg.user?.id || "guest"), erased = (v) => { try { if (v === undefined) return !!localStorage.getItem(ERASED); v ? localStorage.setItem(ERASED, "1") : localStorage.removeItem(ERASED); } catch {} return false; };
export async function wipe() { if (tg.inside) erased(true); clearTimeout(timer); open.clear(); if (last) { state = "off"; try { const k = await ask("getKeys"); if (k.length) await ask("removeItems", k); erased(false); } catch {} } }
