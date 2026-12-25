/* The training loop. One round is: play a game on your level, see what it taught, fix your own mistakes, then practise
 * the one thing that needs it most. Then the next game. This file only decides what comes next; the screens do the work.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as R from "./rating.js"; import * as skills from "./skills.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { deck } from "./drills.js"; import * as log from "./log.js";
export const STEPS = ["play", "review", "fix", "work"], GOAL = 5;
const blank = () => ({ step: "play", gid: "", foes: [], misses: [], work: null, from: null });
export const state = () => { const s = store.read("train", null); return s && STEPS.includes(s.step) ? { ...blank(), ...s } : blank(); };
const save = (s) => { store.write("train", s); return s; };
export const finding = () => !R.placed(store.profile);
/** Where the round stands right now, checked against what really exists. */
export function now() {
  const s = state(), cur = store.current();
  if (cur?.train) return { ...s, step: "play", resume: true, bot: cur.bot };
  if (s.step !== "play" && s.step !== "work" && !store.games.some((g) => g.id === s.gid)) return save({ ...s, step: "play" });
  return s;
}
export const foe = () => R.opponent(store.profile, state().foes);
/** Colours alternate, so nobody learns only one side. */
export const side = () => (store.profile.botGames % 2 ? "b" : "w");
export function started(bot) { const s = state(); save({ ...blank(), foes: [bot, ...s.foes].slice(0, 4), from: { r: store.profile.bot, at: Date.now() } }); }
export function played(gid, change, plies = 99) { const short = plies < 10; save({ ...state(), step: short ? "work" : "review", gid, change, errors: 0, work: short ? plan() : null }); } // nothing to learn from a game that never began
/** After the review: what was missed decides the rest of the round. */
export function reviewed(gid, misses, errors) { const s = state(); if (s.gid !== gid || s.step !== "review") return; save({ ...s, step: errors ? "fix" : "work", errors, misses, work: plan(misses) }); }
export function fixed() { const s = state(); if (s.step === "fix") save({ ...s, step: "work", work: s.work || plan(s.misses) }); }
/** The round's exercise. Most rounds: puzzles on what was missed. In between: a line or an ending that is due or new,
 * a look at safe moves, and a check-up every tenth round. */
export function plan(misses = []) {
  const p = store.profile, open = new Set(skills.open()), lvl = Math.max(p.bot, p.puzzle), r = p.rounds, due = log.due(), k = misses.find((m) => open.has(m)) || skills.weakest(1)[0] || "hangingPiece", puzzles = { kind: "puzzles", id: k, was: skills.skill(k).r };
  if (r % 10 === 9) return { kind: "checkup" }; if (r % 5 === 3) return { kind: "safe" };
  if (r % 5 === 1) { const x = due.lines[0] || log.lines().filter((l) => l.o.from <= lvl + 100 && !log.level(l.k)).sort((a, b) => a.i - b.i || a.o.from - b.o.from)[0]; return x ? { kind: "opening", id: x.o.id, line: x.i } : puzzles; }
  if (r % 5 === 4) { const x = due.endings[0] || ENDINGS.find((e) => e.from <= lvl + 100 && !log.level(e.id)); return x ? { kind: "ending", id: x.id } : puzzles; }
  return puzzles;
}
/** The round is complete. Returns what changed, for the summary. */
export function complete() {
  const s = state(); if (s.step !== "work") return null; const p = store.profile, out = { round: ++p.rounds, change: s.change ?? 0, work: s.work, now: s.work?.kind === "puzzles" ? skills.skill(s.work.id).r : 0, errors: s.errors || 0 };
  store.saveProfile(); save({ ...blank(), foes: s.foes, last: out }); return out;
}
export const waiting = () => deck().filter((d) => d.due <= Date.now()).length;
