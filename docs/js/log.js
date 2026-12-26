/* What the player did each day, and what they know by heart. Both are small, and both follow the player between
 * devices. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { hit } from "./quests.js";
const DAY = 864e5, today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
/* log[day] = [games, puzzles, first-try answers, exercises, rating] */
const COL = { game: 0, puzzle: 1, right: 2, exercise: 3 };
export const days = () => store.read("log", {});
export const on = (key) => days()[key] || [0, 0, 0, 0, 0];
export function add(what, n = 1) {
  hit(what, n);
  const l = days(), k = store.dayKey(), d = l[k] || [0, 0, 0, 0, 0]; d[COL[what]] = Math.min(9999, d[COL[what]] + n); d[4] = store.profile.bot; l[k] = d;
  const keep = Object.keys(l).sort().slice(-90); store.keep("log", Object.fromEntries(keep.map((x) => [x, l[x]])));
}
/** Sums the seven days that end `back` weeks ago. */
export function week(back = 0) {
  const out = { game: 0, puzzle: 0, right: 0, exercise: 0, active: 0, first: 0, last: 0 };
  for (let i = 6 + back * 7; i >= back * 7; i--) { const d = on(store.dayBack(i)); if (d[0] + d[1] + d[3]) { out.active++; out.first ||= d[4]; out.last = d[4]; } for (const [k, c] of Object.entries(COL)) out[k] += d[c]; }
  return out;
}
/* ---------- known by heart: opening lines ("italian:0"), endings ("lucena"), best scores ("x:safe") ---------- */
const STEPS = [1, 3, 7, 16, 35, 90];
export const book = () => { const b = store.read("book", null); if (b) return b; const old = store.read("practised", {}), o = {}; for (const [k, n] of Object.entries(old)) if (n > 0) o[OPENINGS.some((x) => x.id === k) ? k + ":0" : k] = [Math.min(3, n), today() + 3]; return o; };
export const level = (k) => book()[k]?.[0] || 0;
/** A clean run moves the next repetition further away; a run with slips brings it back tomorrow. */
export function know(k, clean) { const b = book(); if (clean && b[k] && b[k][1] > today()) return; const n = clean ? Math.min(STEPS.length, (b[k]?.[0] || 0) + 1) : Math.max(1, (b[k]?.[0] || 0) - 1); b[k] = [n, today() + (clean ? STEPS[n - 1] : 1)]; store.keep("book", b); }
export function score(k, n) { const b = book(), best = b["x:" + k]?.[0] || 0; if (n > best) { b["x:" + k] = [n, 0]; store.keep("book", b); } return best; }
export const best = (k) => book()["x:" + k]?.[0] || 0;
export const lines = () => OPENINGS.flatMap((o) => o.lines.map((l, i) => ({ o, i, k: `${o.id}:${i}`, name: l[0] })));
export const due = () => { const b = book(), t = today(), hit = (k) => b[k] && b[k][1] <= t; return { lines: lines().filter((x) => hit(x.k)), endings: ENDINGS.filter((e) => hit(e.id)) }; };
/** How many lines and endings are due within the next n days. */
export const soon = (n) => { const b = book(), t = today() + n; return [...lines().map((x) => x.k), ...ENDINGS.map((e) => e.id)].filter((k) => b[k] && b[k][1] <= t).length; };
export const counts = () => { const b = book(); return { lines: lines().filter((x) => b[x.k]).length, endings: ENDINGS.filter((e) => b[e.id]).length }; };
