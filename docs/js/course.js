/* Milestones: what has been done so far, and the next round number to aim for.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as log from "./log.js"; import { CLASSICS } from "./classics.js";
const TIERS = { games: [1, 10, 50, 100, 250, 500, 1000], puzzles: [10, 100, 500, 1000, 2500, 5000, 10000], steps: [7, 25, 50, 100, 250, 500, 1000, 2500], chapters: [1, 5, 10, 25, 50, 100, 250], lines: [1, 5, 10, 20, 35, 50], ends: [1, 5, 10, 15, 19], run: [5, 10, 20, 30, 50], bots: [1, 5, 10, 15, 18], streak: [3, 7, 14, 30, 60, 100, 365], classics: [1, 4, 8] };
/** Milestones with their tiers: how many are reached, and the next number to aim for. */
export function milestones() {
  const p = store.profile, c = log.counts(), have = { games: p.w + p.l + p.d, puzzles: p.puzzleRight, steps: p.steps, chapters: p.chapter, lines: c.lines, ends: c.endings, run: p.runBest, bots: Object.keys(p.crowns).length, streak: p.daily.best, classics: CLASSICS.filter((x) => log.best("c-" + x.id)).length };
  return Object.entries(TIERS).map(([k, t]) => { const n = t.filter((x) => have[k] >= x).length; return { k, have: have[k], got: n, of: t.length, next: t[n] || 0, from: t[n - 1] || 0 }; });
}
