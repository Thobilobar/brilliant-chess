/* Three small goals a day, one to play, one to solve, one to learn. All three open a chest; five chests in a week open a big one.
 * Nothing is lost by skipping a day. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { earn } from "./wallet.js"; import { due } from "./drills.js";
export const PAY = { quest: 10, chest: 30, big: 120 }, WEEK = 5;
/* what is counted: [group, target] */
export const GOALS = { game: ["play", 2], win: ["play", 1], climb: ["play", 1], puzzle: ["solve", 10], right: ["solve", 6], rush: ["solve", 1], exercise: ["learn", 1], step: ["learn", 3], fix: ["learn", 2], review: ["learn", 1] };
const GROUPS = ["play", "solve", "learn"];
export function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const monday = () => { const d = new Date(); return store.dayKey(d.getTime() - ((d.getDay() + 6) % 7) * 864e5); };
export function deal(day, { fresh = false, mistakes = 0 } = {}) {
  if (fresh) return [["game", 1], ["puzzle", 5], ["review", 1]].map(([m, n]) => ({ m, n, have: 0 }));
  const r = rng(day); return GROUPS.map((g) => { const l = Object.keys(GOALS).filter((m) => GOALS[m][0] === g && (m !== "fix" || mistakes >= GOALS.fix[1])), m = l[(r() * l.length) | 0]; return { m, n: GOALS[m][1], have: 0 }; });
}
export function today() {
  let q = store.read("quests", null); const day = store.dayKey(), week = monday(); const good = q && Array.isArray(q.list) && q.list.length === 3 && q.list.every((x) => GOALS[x.m]);
  if (!good || q.day !== day) { q = { day, list: deal(day, { fresh: store.profile.botGames + store.profile.puzzleDone < 6, mistakes: due().length }), chest: 0, week: q?.week || week, full: q?.full || 0, big: q?.big || 0 }; store.write("quests", q); }
  if (q.week !== week) { if (q.full >= WEEK && !q.big) earn(PAY.big); q = { ...q, week, full: 0, big: 0 }; store.write("quests", q); } return q;
}
export const done = (x) => x.have >= x.n;
export const full = (q = today()) => q.list.every(done);
/** Something was done. Tells the screen when a goal has just been reached. */
export function hit(m, n = 1) {
  const q = today(), x = q.list.find((i) => i.m === m); if (!x || done(x)) return; x.have = Math.min(x.n, x.have + n); store.write("quests", q);
  if (done(x)) { earn(PAY.quest); dispatchEvent(new CustomEvent("quest", { detail: { m, all: full(q) } })); }
}
/** chest: 0 closed, 1 opened, 2 doubled */
export function open() { const q = today(); if (!full(q) || q.chest) return 0; q.chest = 1; q.full++; store.write("quests", q); return earn(PAY.chest); }
export function double() { const q = today(); if (q.chest !== 1) return 0; q.chest = 2; store.write("quests", q); return earn(PAY.chest); }
export function openBig() { const q = today(); if (q.full < WEEK || q.big) return 0; q.big = 1; store.write("quests", q); return earn(PAY.big); }
/** Another goal of the same kind instead of this one. */
export function swap(i) { const q = today(), x = q.list[i]; if (!x || done(x)) return false; const l = Object.keys(GOALS).filter((m) => GOALS[m][0] === GOALS[x.m][0] && m !== x.m && (m !== "fix" || due().length >= GOALS.fix[1])); if (!l.length) return false; const m = l[(Math.random() * l.length) | 0]; q.list[i] = { m, n: GOALS[m][1], have: 0 }; store.write("quests", q); return true; }
