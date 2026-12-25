/* The training loop. One round is: play a game on your level, see what it taught, fix your own mistakes, then practise
 * the one thing that needs it most. Then the next game. This file only decides what comes next; the screens do the work.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as R from "./rating.js"; import * as skills from "./skills.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { deck } from "./drills.js";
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
/** The round's exercise: mostly puzzles, but every third round an opening line or an ending to play out. */
export function plan(misses = []) {
  const p = store.profile, open = new Set(skills.open()), done = store.read("practised", {}), lvl = Math.max(p.bot, p.puzzle), least = (l) => l.filter((x) => x.from <= lvl + 100).sort((a, b) => (done[a.id] || 0) - (done[b.id] || 0))[0];
  if (p.rounds % 3 === 2) { const end = misses.some((k) => /Endgame|promotion/.test(k)) || (!misses.includes("opening") && p.rounds % 2); const x = least(end ? ENDINGS : OPENINGS); if (x) return { kind: end ? "ending" : "opening", id: x.id }; }
  const k = misses.find((m) => open.has(m)) || skills.weakest(1)[0] || "hangingPiece"; return { kind: "puzzles", id: k, was: skills.skill(k).r };
}
export function practised(id) { const d = store.read("practised", {}); d[id] = Math.min(999, (d[id] || 0) + 1); store.write("practised", d); }
/** The round is complete. Returns what changed, for the summary. */
export function complete() {
  const s = state(); if (s.step !== "work") return null; const p = store.profile, out = { round: ++p.rounds, change: s.change ?? 0, work: s.work, now: s.work?.kind === "puzzles" ? skills.skill(s.work.id).r : 0, errors: s.errors || 0 };
  store.saveProfile(); save({ ...blank(), foes: s.foes, last: out }); return out;
}
export const waiting = () => deck().filter((d) => d.due <= Date.now()).length;
