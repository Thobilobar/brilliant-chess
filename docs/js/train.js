/* The training loop. One round is: play a game on your level, see what it taught, fix your own mistakes, then practise
 * the one thing that needs it most. Then the next game. This file only decides what comes next; the screens do the work.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as R from "./rating.js"; import * as skills from "./skills.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { deck } from "./drills.js"; import * as log from "./log.js";
export const STEPS = ["play", "review", "fix", "work"], GOAL = 5;
const blank = () => ({ step: "play", gid: "", foes: [], misses: [], work: null, from: null, ready: false, at: 0, fixed: [], extra: null, did: null, counted: false, won: false });
export const state = () => { const s = store.read("train", null); return s && STEPS.includes(s.step) ? { ...blank(), ...s } : blank(); };
const save = (s) => { store.write("train", s); return s; };
export const finding = () => !R.placed(store.profile);
/** Where the round stands right now, checked against what really exists. */
export function now() {
  const s = state(), cur = store.current();
  if (cur?.train) return { ...s, step: "play", resume: true, bot: cur.bot };
  if (s.step !== "play" && s.step !== "work" && !store.games.some((g) => g.id === s.gid)) return save({ ...s, step: "play" });
  if (s.step === "play") { const l = lesson(); if (l) return { ...s, lesson: l }; }
  return s;
}
/* ---------- lessons put off: a lost game the player did not want to look at comes back a few games later ---------- */
const AGAIN = 3, /* games until it is offered again; every refusal waits a little longer */ lessons = () => { const l = store.read("lessons", []); return Array.isArray(l) ? l.filter((x) => x && typeof x.g === "string" && Number.isFinite(x.at)) : []; }, keepLessons = (l) => store.write("lessons", l.slice(-8));
export function putOff(gid) { const l = lessons(), n = Math.min(4, (l.find((x) => x.g === gid)?.n || 0) + 1); keepLessons([...l.filter((x) => x.g !== gid), { g: gid, at: store.profile.botGames + AGAIN * n, n }]); }
export const lesson = () => lessons().find((x) => x.at <= store.profile.botGames && !skills.learned(x.g) && store.games.some((g) => g.id === x.g))?.g || "";
export function recall(gid) { keepLessons(lessons().filter((x) => x.g !== gid)); const s = state(); save({ ...blank(), foes: s.foes, last: s.last, step: "review", gid, counted: true }); }
/** Leave the round where it is and go on with the next game. A loss nobody looked at is put off, not forgotten. */
export function moveOn() { const s = state(); if (s.step === "play") { const l = lesson(); if (l) putOff(l); return; } if (s.step === "review" && !s.ready && !s.won) putOff(s.gid); if (!s.counted) { store.profile.rounds++; store.saveProfile(); } save({ ...blank(), foes: s.foes, last: s.last }); }
/** From a result card: on to the next game. A lesson that is due stays due, so it is offered instead of slipping away unseen. */
export const goOn = () => { if (state().step !== "play") moveOn(); return !!lesson(); };
/** After a game that was not lost nothing is asked of the player. These two are for those who want more. */
export function look(gid) { const s = state(); if (s.step === "play") save({ ...s, ...blank(), foes: s.foes, last: s.last, step: "review", gid, counted: true, won: true }); }
export const foe = () => R.opponent(store.profile, state().foes);
/** Colours alternate, so nobody learns only one side. */
export const side = () => (store.profile.botGames % 2 ? "b" : "w");
export function started(bot) { const s = state(); save({ ...blank(), foes: [bot, ...s.foes].slice(0, 4), from: { r: store.profile.bot, at: Date.now() } }); }
export function played(gid, change, plies = 99, score = 0) {
  if (plies >= 10 && score === 0) return void save({ ...state(), step: "review", gid, change, errors: 0, ready: false, at: 0, fixed: [], did: null, work: null, extra: null, counted: false });
  store.profile.rounds++; store.saveProfile(); save({ ...blank(), foes: state().foes, last: { gid, change } });
}
/** After the review: what was missed decides the rest of the round. The step ends once the player has walked through the game. */
export function reviewed(gid, misses, errors) { const s = state(); if (s.gid !== gid || s.step !== "review" || s.ready) return; save({ ...s, ready: true, errors, misses, ...plan(misses) }); }
export const walking = (gid) => { const s = state(); return s.step === "review" && s.gid === gid; };
export function at(gid, ply) { if (walking(gid)) save({ ...state(), at: ply }); }
/** Seen from start to end, or skipped. Works without a review too, so a missing engine never blocks the round. */
export function walked(gid) { const s = state(); if (!walking(gid)) return; save({ ...s, step: s.errors ? "fix" : "work", at: 0, ...(s.work ? {} : plan(s.misses)) }); }
export function fixedOne(id) { const s = state(); if (s.step === "fix" && !s.fixed.includes(id)) save({ ...s, fixed: [...s.fixed, id] }); }
export function solvedOne(won) { const s = state(); if (s.step === "work" && s.work?.kind === "puzzles") save({ ...s, work: { ...s.work, past: [...(s.work.past || []), won] } }); }
export function fixed() { const s = state(); if (s.step === "fix") save({ ...s, step: "work", ...(s.work ? {} : plan(s.misses)) }); }
/** The round's exercise: puzzles on what the game missed, the most frequent first and the others mixed in. Every few rounds
 * a line, an ending, a look at safe moves or a check-up comes after them, or instead of them when nothing was missed. */
export function plan(misses = []) {
  const p = store.profile, open = new Set(skills.open()), lvl = Math.max(p.bot, p.puzzle), r = p.rounds, due = log.due(), hit = misses.filter((m) => open.has(m)).slice(0, 3); let other = null;
  if (r % 10 === 9) other = { kind: "checkup" }; else if (r % 5 === 3) other = { kind: "safe" };
  else if (r % 5 === 1) { const x = due.lines[0] || log.lines().filter((l) => l.o.from <= lvl + 100 && !log.level(l.k)).sort((a, b) => a.i - b.i || a.o.from - b.o.from)[0]; if (x) other = { kind: "opening", id: x.o.id, line: x.i }; }
  else if (r % 5 === 4) { const x = due.endings[0] || ENDINGS.find((e) => e.from <= lvl + 100 && !log.level(e.id)); if (x) other = { kind: "ending", id: x.id }; }
  if (other && !hit.length) return { work: other, extra: null };
  const keys = hit.length ? hit : [skills.weakest(1)[0] || "hangingPiece"], n = other ? 3 : GOAL, order = [0, 1, 0, 2, 1]; // a b a c b
  return { work: { kind: "puzzles", id: keys[0], was: skills.skill(keys[0]).r, mix: order.slice(0, n).map((i) => keys[i] ?? keys[i % keys.length]) }, extra: other };
}
/** True when one more exercise waits after the puzzles. */
export function more() { const s = state(); if (s.step !== "work" || !s.extra) return false; save({ ...s, did: { ...s.work, now: skills.skill(s.work.id).r }, work: s.extra, extra: null }); return true; }
/** The round is complete. Returns what changed, for the summary. */
export function complete() {
  const s = state(); if (s.step !== "work") return null; const p = store.profile, out = { round: s.counted ? p.rounds : ++p.rounds, change: s.change ?? 0, work: s.did || s.work, now: s.did ? s.did.now : s.work?.kind === "puzzles" ? skills.skill(s.work.id).r : 0, errors: s.errors || 0 };
  store.saveProfile(); save({ ...blank(), foes: s.foes, last: out }); return out;
}
export const waiting = () => deck().filter((d) => d.due <= Date.now()).length;
