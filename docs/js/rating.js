/* How strong is this player? A Glicko rating: a number and how sure we are of it. A new player starts from what they
 * said about themselves with almost no certainty, so the first games against bots of different strengths move it a
 * long way, and later games only nudge it. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { lean } from "./me.js"; import { BOTS } from "./bots.js";
const Q = Math.LN10 / 400, FLOOR = 55, OPP = 40;
export const START = 480, NEED = 5, MOST = 10;
/** Uncertainty. Players from before this system existed have games behind them and are not asked to start over. */
export const rd = (p) => p.rd || (p.botGames >= 10 ? 80 : p.botGames >= NEED ? 120 : START);
export const placed = (p) => p.placed || (!p.rd && p.botGames >= NEED);
export const shaky = (p) => rd(p) > 110;
const g = (d) => 1 / Math.sqrt(1 + (3 * Q * Q * d * d) / Math.PI ** 2);
/** One result. same: how many results in a row went this way so far (placement only). Returns the new pair. */
export function step(r, dev, opp, s, same = 0) {
  const k = g(OPP), e = 1 / (1 + 10 ** ((-k * (r - opp)) / 400)), inv = 1 / (dev * dev) + Q * Q * k * k * e * (1 - e); let d = (Q / inv) * k * (s - e);
  if (same > 0) d *= 1 + 0.5 * Math.min(4, same); // still nothing but wins, or nothing but losses: the true level is further away
  return { r: Math.max(100, Math.min(3000, Math.round(r + d))), rd: Math.max(FLOOR, Math.round(Math.sqrt(1 / inv))) };
}
/** Applies a rated game to the profile. Returns the change. */
export function rate(p, opp, s) {
  const was = p.bot, find = !placed(p), run = store.read("placing", { dir: 0, n: 0, w: 0, l: 0 }), dir = s === 1 ? 1 : s === 0 ? -1 : 0, same = find && dir && run.dir === dir ? run.n : 0;
  const x = step(p.bot, rd(p), opp, s, find && !(run.w && run.l) ? same : 0); p.bot = x.r; p.rd = x.rd;
  if (find) { // puzzles and skills started from the same guess, so they move along with it
    const go = Math.round((p.bot - was) * 0.75); p.puzzle = Math.max(400, Math.min(2400, p.puzzle + go)); p.puzzleBest = p.puzzle; for (const k of Object.keys(p.skills)) p.skills[k][0] = Math.max(200, p.skills[k][0] + go);
    p.pg++; const now = { dir, n: dir && run.dir === dir ? run.n + 1 : 1, w: run.w + (s >= 0.5), l: run.l + (s <= 0.5) }; store.write("placing", now);
    if (p.pg >= MOST || (p.pg >= NEED && now.w && now.l) || (p.bot >= 2700 || p.bot <= 250) && p.pg >= NEED) { p.placed = true; store.drop("placing"); }
  }
  return p.bot - was;
}
/** What the quality of the moves says, for the case where results and play disagree while the level is still open. */
export function hear(p, quality) {
  if (placed(p) || quality == null) return 0; const like = quality < 74 ? 650 : quality < 81 ? 950 : quality < 88 ? 1350 : quality < 93 ? 1800 : 2300, gap = like - p.bot; if (Math.abs(gap) < 450) return 0;
  const d = Math.round(gap * 0.2); p.bot += d; return d;
}
/** A rating brought from another site is a good start, not the last word. */
export function trust(p, r) { p.bot = Math.max(100, Math.min(3000, r)); p.rd = 190; p.pg = Math.max(p.pg, 2); }
/** The next opponent: on the player's level, with a little variety so nobody plays the same bot forever. */
/** After a long break nobody is quite as sure of a rating as before, so the first games back move it more. */
export function rest(p, days) { if (days < 21 || !placed(p)) return false; const d = Math.min(130, Math.round(Math.sqrt(rd(p) ** 2 + (12 * Math.sqrt(days)) ** 2))); if (d <= rd(p)) return false; p.rd = d; return true; }
export function opponent(p, last = []) {
  const swing = placed(p) ? [0, 90, -60, 150, 30, -120][(p.botGames || 0) % 6] : 0, want = p.bot + (placed(p) ? lean() || swing : 0), near = BOTS.slice().sort((a, b) => Math.abs(a.rating - want) - Math.abs(b.rating - want));
  return near.slice(0, 3).find((b) => !last.slice(0, 1).includes(b.id)) || near[0];
}
