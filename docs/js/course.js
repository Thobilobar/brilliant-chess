/* The long road: stages with things to reach. Nothing is locked by them; they show what is worth doing next.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { STAGES } from "./lessons.js"; import * as skills from "./skills.js"; import * as log from "./log.js"; import { BOTS } from "./bots.js"; import { CLASSICS } from "./classics.js";
/** Each goal: what, how far, how much, done. */
export function goals(st) {
  const c = log.counts(), p = store.profile, top = Math.max(0, ...BOTS.filter((b) => p.crowns[b.id] === 3).map((b) => b.rating)), g = [];
  g.push({ kind: "games", have: p.rounds, want: st.games }); for (const k of st.skills) { const s = skills.skill(k); g.push({ kind: "skill", k, have: s.n >= 6 ? s.r : 0, want: st.at }); }
  g.push({ kind: "lines", have: c.lines, want: st.lines }, { kind: "ends", have: c.endings, want: st.ends }, { kind: "safe", have: log.best("safe"), want: st.safe }, { kind: "beat", have: top, want: st.beat });
  return g.map((x) => ({ ...x, done: x.have >= x.want }));
}
/** The stage the player is in: the first unfinished one from their level on. */
export function stage() { let i = STAGES.filter((s) => s.from <= store.profile.bot).length - 1; i = Math.max(0, i); while (i < STAGES.length - 1 && goals(STAGES[i]).every((g) => g.done)) i++; return i; }
const TIERS = { games: [1, 10, 50, 100, 250, 500, 1000], puzzles: [10, 100, 500, 1000, 2500, 5000, 10000], rounds: [1, 10, 25, 50, 100, 250, 500], lines: [1, 5, 10, 20, 35, 50], ends: [1, 5, 10, 15, 19], run: [5, 10, 20, 30, 50], bots: [1, 5, 10, 15, 18], streak: [3, 7, 14, 30, 60, 100, 365], classics: [1, 4, 8] };
/** Milestones with their tiers: how many are reached, and the next number to aim for. */
export function milestones() {
  const p = store.profile, c = log.counts(), have = { games: p.w + p.l + p.d, puzzles: p.puzzleRight, rounds: p.rounds, lines: c.lines, ends: c.endings, run: p.runBest, bots: Object.keys(p.crowns).length, streak: p.daily.best, classics: CLASSICS.filter((x) => log.best("c-" + x.id)).length };
  return Object.entries(TIERS).map(([k, t]) => { const n = t.filter((x) => have[k] >= x).length; return { k, have: have[k], got: n, of: t.length, next: t[n] || 0, from: t[n - 1] || 0 }; });
}
