/* Local-first state. Everything lives on the device, sealed by vault.js; tg.js mirrors a small part of it
 * to Telegram CloudStorage. Nothing read back is trusted: every record is rebuilt from an allowlist.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as vault from "./vault.js";
let mem = new Map();
export const read = (k, fallback = null) => { const v = mem.get(k); return v == null ? fallback : structuredClone(v); };
export const write = (k, v) => { v = structuredClone(v); mem.set(k, v); vault.put(k, v); };
export const drop = (k) => { mem.delete(k); vault.put(k, undefined); };
export const settled = vault.idle, trouble = vault.troubled;

const SETTINGS = { at: 0, lang: "auto", theme: "auto", accent: "gold", look: 0, board: "tournament", pieces: "classic", sound: true, haptics: true, coords: true, legal: true, autoQueen: false, premove: true, depth: "standard", fullscreen: true, speech: true, shareName: true, weekly: "ask", chesscom: "", lichess: "", edge: false, guide: true, pace: "normal" };
const PROFILE = { v: 1, at: 0, since: 0, level: "", bot: 800, botGames: 0, puzzle: 800, puzzleDone: 0, puzzleRight: 0, puzzleBest: 800, run: 0, runBest: 0, rush: {}, daily: { last: "", streak: 0, best: 0 }, w: 0, l: 0, d: 0, rd: 0, pg: 0, placed: false, rounds: 0, skills: {}, beaten: {}, crowns: {}, days: {} };
const ONE_OF = { pace: ["slow", "normal", "fast"], weekly: ["ask", "on", "off"], theme: ["auto", "dark", "light"], accent: ["gold", "telegram"], lang: ["auto", "en", "ru", "uk", "pt", "es", "id", "hi", "fil", "tr", "ar", "fa", "ur", "vi"], board: ["tournament", "wood", "stone", "harbour", "green", "walnut", "slate", "plum", "clay"], pieces: ["classic", "staunton", "wood", "stone", "metal", "club", "ink"], depth: ["quick", "standard", "deep"], level: ["", "new", "casual", "club", "strong", "master"] };
const LIKE = { chesscom: /^$|^[\w-]{3,25}$/, lichess: /^$|^[\w-]{2,30}$/ };
const int = (v, lo, hi) => (Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null);
function shape(def, v) {
  const o = structuredClone(def);
  if (v && typeof v === "object") for (const k of Object.keys(def)) {
    const x = v[k]; if (typeof x !== typeof def[k]) continue;
    if (typeof x === "number") { if (int(x, 0, 9e15) !== null) o[k] = Math.round(x); }
    else if (typeof x === "string") { if (ONE_OF[k]?.includes(x) || LIKE[k]?.test(x)) o[k] = x; }
    else if (typeof x === "boolean") o[k] = x;
  }
  return o;
}
/* 1.2 introduced the 3D pieces and textured boards: everyone starts on them once. */
function freshLook(s) { if (s.look < 2) { s.look = 2; s.board = "tournament"; s.pieces = "staunton"; } if (s.look < 3) { s.look = 3; s.fullscreen = true; } if (s.look < 4) { s.look = 4; if (s.pieces === "staunton") s.pieces = "classic"; } return s; }
const RATE = [100, 4000];
function cleanProfile(v) {
  const o = shape(PROFILE, v); if (!v || typeof v !== "object") return o;
  for (const k of ["bot", "puzzle", "puzzleBest"]) o[k] = Math.min(RATE[1], Math.max(RATE[0], o[k]));
  const d = v.daily || {}; o.daily = { last: /^\d{4}-\d\d-\d\d$/.test(d.last) ? d.last : "", streak: int(d.streak, 0, 1e5) ?? 0, best: int(d.best, 0, 1e5) ?? 0 };
  o.rush = {}; for (const k of ["3", "5", "s"]) if (int(v.rush?.[k], 1, 5000)) o.rush[k] = v.rush[k];
  o.beaten = {}; for (const [k, n] of Object.entries(v.beaten || {}).slice(0, 40)) if (/^[a-z]{2,12}$/.test(k) && int(n, 1, 1e6)) o.beaten[k] = n;
  o.crowns = {}; for (const [k, n] of Object.entries(v.crowns || {}).slice(0, 40)) if (/^[a-z]{2,12}$/.test(k) && int(n, 1, 3)) o.crowns[k] = n;
  for (const k of Object.keys(o.beaten)) o.crowns[k] = 3; // wins from before crowns existed were all rated
  o.skills = {}; for (const [k, s] of Object.entries(v.skills || {}).slice(0, 40)) if (/^[A-Za-z0-9]{2,20}$/.test(k) && Array.isArray(s) && s.length === 4 && s.every((n) => int(n, 0, 9999) !== null)) o.skills[k] = s.map(Math.round);
  if (o.rd > 500) o.rd = 0; o.days = {}; for (const [k, n] of Object.entries(v.days || {}).slice(-80)) if (/^\d{4}-\d\d-\d\d$/.test(k) && int(n, 100, 4000)) o.days[k] = n; // puzzle rating at the end of each day
  return o;
}
const RESULT1 = ["w", "d", "l"], RESULTS = ["1-0", "0-1", "1/2-1/2", "*"], REASONS = ["", "mate", "resign", "time", "stalemate", "repetition", "material", "fifty", "agreed"], FEN = /^([rnbqkpRNBQKP1-8]{1,8}\/){7}[rnbqkpRNBQKP1-8]{1,8} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d{1,3} \d{1,4}$/;
const text = (s, n) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, n) : "");
/** Rebuilds a game record field by field, or returns null if it is not one. */
export function cleanGame(g) {
  if (!g || typeof g !== "object" || typeof g.id !== "string" || !/^[\w-]{1,24}$/.test(g.id) || typeof g.moves !== "string" || g.moves.length > 6000 || !/^([a-h][1-8][a-h][1-8][qrbn]? ?)*$/.test(g.moves) || int(g.ts, 1, 9e15) === null || !RESULTS.includes(g.result)) return null;
  const who = (p) => ({ name: text(p?.name, 40) || "?", rating: int(p?.rating, 0, 4000) ?? 0 }), num = (n) => (Number.isFinite(n) && n >= 0 && n <= 100 ? n : null);
  const o = { id: g.id, ts: g.ts, mode: g.mode === "bot" ? "bot" : "import", color: g.color === "b" ? "b" : "w", moves: g.moves.trim(), result: g.result, reason: REASONS.includes(g.reason) ? g.reason : "", assist: g.assist === true, coach: g.coach === true, ...(g.train === true ? { train: true } : {}), white: who(g.white), black: who(g.black) };
  if (typeof g.bot === "string" && /^[a-z]{2,12}$/.test(g.bot)) o.bot = g.bot; else if (o.mode === "bot") return null;
  if (g.tc && int(g.tc.base, 1, 1e5) !== null) o.tc = { base: int(g.tc.base, 1, 1e5), inc: int(g.tc.inc, 0, 600) ?? 0 }; else o.tc = null;
  if (g.vs && RESULT1.includes(g.vs.result) && int(g.vs.moves, 0, 1295) !== null) o.vs = { name: text(g.vs.name, 24), moves: int(g.vs.moves, 0, 1295), result: g.vs.result };
  if (["chesscom", "lichess"].includes(g.site)) o.site = g.site;
  if (Array.isArray(g.clk) && g.clk.length < 900 && g.clk.every((n) => int(n, 0, 9e6) !== null)) o.clk = g.clk; // time left after each move, in tenths of a second
  if (g.startFen) { if (!FEN.test(g.startFen)) return null; o.startFen = g.startFen; }
  if (int(g.after, 100, 4000)) o.after = g.after; if (g.opening) o.opening = text(g.opening, 80); if (g.acc) o.acc = { w: num(g.acc.w), b: num(g.acc.b) };
  if (o.tc && g.left) o.left = { w: int(g.left.w, 0, 1e9) ?? o.tc.base * 1000, b: int(g.left.b, 0, 1e9) ?? o.tc.base * 1000 };
  if (g.opts && typeof g.opts === "object") o.opts = { color: ["w", "b", "r"].includes(g.opts.color) ? g.opts.color : "r", tc: /^\d{1,5}\+\d{1,3}$/.test(g.opts.tc) ? g.opts.tc : "", assist: ["1", "2"].includes(g.opts.assist) ? g.opts.assist : "0" };
  return o;
}
export let settings = shape(SETTINGS), profile = cleanProfile(), games = [], seen = new Set();
const subs = new Set();
export const onSave = (f) => subs.add(f);
const ping = (what) => subs.forEach((f) => f(what));

export async function load(owner) {
  mem = await vault.open(owner ? "u" + owner : "guest");
  settings = freshLook(shape(SETTINGS, mem.get("settings"))); profile = cleanProfile(mem.get("profile"));
  const list = mem.get("games"); games = Array.isArray(list) ? list.map(cleanGame).filter(Boolean).slice(0, MAX_GAMES) : [];
  const ids = mem.get("seen"); seen = new Set(Array.isArray(ids) ? ids.filter((x) => typeof x === "string" && x.length < 9) : []);
  if (!profile.since) { profile.since = Date.now(); write("profile", profile); }
  navigator.storage?.persist?.().catch(() => {});
}
export const saveSettings = () => { settings.at = Date.now(); write("settings", settings); ping("settings"); };
export function saveProfile() { profile.at = Date.now(); write("profile", profile); ping("profile"); }
export function markSeen(id) { seen.delete(id); seen.add(id); if (seen.size > 6000) seen.delete(seen.values().next().value); write("seen", [...seen]); }
export function current() { const g = cleanGame(mem.get("current")); return g?.bot ? g : null; }

const MAX_GAMES = 200;
export function saveGame(raw) {
  const g = cleanGame(raw); if (!g) return;
  games = [g, ...games.filter((x) => x.id !== g.id)].sort((a, b) => b.ts - a.ts);
  for (const old of games.splice(MAX_GAMES)) drop("review:" + old.id);
  write("games", games); ping("game:" + g.id);
}
export function deleteGame(id) { games = games.filter((g) => g.id !== id); write("games", games); drop("review:" + id); ping("ungame:" + id); }
export const getReview = (id) => vault.get("review:" + id);
export const setReview = (id, r) => vault.put("review:" + id, r);

/* Two more records follow the player: the daily log and what is known by heart. */
const TRAVEL = { log: [/^\d{4}-\d\d-\d\d$/, 5, 90], book: [/^[a-z][a-z0-9-]{0,24}(:[a-z0-9-]{1,16})?$/, 2, 170] };
export const travels = Object.keys(TRAVEL);
function tidy(name, v) { const [key, n, max] = TRAVEL[name], o = {}; for (const [k, a] of Object.entries(v && typeof v === "object" ? v : {}).sort().slice(-max)) if (key.test(k) && Array.isArray(a) && a.length === n && a.every((x) => int(x, 0, 1e6) !== null)) o[k] = a.map(Math.round); return o; }
export function keep(name, v) { write(name, tidy(name, v)); ping(name); }
/** Joins a copy from another device: the higher number wins, day by day and line by line. */
export function mergeTravel(name, v) { const a = tidy(name, read(name, {})), b = tidy(name, v); let changed = false; for (const [k, x] of Object.entries(b)) { const y = a[k]; if (!y || x.some((n, i) => n > y[i])) { a[k] = y ? x.map((n, i) => Math.max(n, y[i])) : x; changed = true; } } if (changed) write(name, tidy(name, a)); return changed; }

export function mergeProfile(p) { // newest save wins; records and streak bests never go down
  const o = cleanProfile(p);
  if (o.at <= profile.at || o.at > Date.now() + 864e5) return false;
  const old = profile; profile = o;
  profile.since = Math.min(old.since || Infinity, o.since || Infinity);
  profile.runBest = Math.max(old.runBest, o.runBest); profile.puzzleBest = Math.max(old.puzzleBest, o.puzzleBest); profile.daily.best = Math.max(old.daily.best, o.daily.best);
  for (const [k, v] of Object.entries(old.rush)) profile.rush[k] = Math.max(v, profile.rush[k] || 0);
  write("profile", profile); return true;
}
export function mergeSettings(s) { const o = freshLook(shape(SETTINGS, s)); if (o.at <= settings.at || o.at > Date.now() + 864e5) return false; o.fullscreen = settings.fullscreen; o.edge = false; settings = o; write("settings", settings); return true; }
export const wipe = () => { mem = new Map(); return vault.destroy(); };

export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/* A missed day ends the daily streak, but one missed day can be repaired, at most once a week. */
export function checkStreak() {
  const d = profile.daily, day = dayKey(), ago = (n) => dayKey(Date.now() - n * 864e5); if (!d.streak || d.last >= ago(1)) return;
  if (d.streak >= 3 && d.last === ago(2)) write("lost", { day, streak: d.streak, used: read("lost", {}).used || 0 }); d.streak = 0; saveProfile();
}
export const lostStreak = () => { const l = read("lost", {}); return l.day === dayKey() && l.streak > 0 && Date.now() - (l.used || 0) > 7 * 864e5 ? l.streak : 0; };
export function repairStreak() { const n = lostStreak(), d = profile.daily; if (!n) return; if (d.last === dayKey()) d.streak += n; else { d.streak = n; d.last = dayKey(Date.now() - 864e5); } d.best = Math.max(d.best, d.streak); write("lost", { used: Date.now() }); saveProfile(); }
export const elo = (me, them, score, k) => Math.round(k * (score - 1 / (1 + 10 ** ((them - me) / 400))));
