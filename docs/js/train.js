/* The training path. It never ends: chapters of seven steps, written one at a time from what this player needs next. Games on
 * their level, the skills that slip most, openings and endings that are due, their own old mistakes, and a test at the end.
 * Every step can be skipped, repeated for more stars, or left for another day. Looking at a game afterwards is always a choice
 * and leads straight on; what went wrong there comes back later as a step of its own.
 * This file only decides what comes next; the screens do the work. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as R from "./rating.js"; import * as skills from "./skills.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { deck } from "./drills.js"; import * as log from "./log.js"; import { earn } from "./wallet.js"; import { CLASSICS } from "./classics.js"; import { hit } from "./quests.js"; import { rng } from "./quests.js"; import * as me from "./me.js";
export const LONG = 7, GOAL = 5, PAY = { step: 2, chapter: 25 };
export const KINDS = ["game", "puzzles", "mistakes", "opening", "ending", "safe", "checkup", "classic", "convert", "judge", "squares", "knight"];
/* A step: { k: kind, id, line, mix, past, s: stars, skip } */
const sound = (s) => s && Number.isInteger(s.i) && Array.isArray(s.steps) && s.steps.length === LONG && s.steps.every((x) => x && KINDS.includes(x.k)) && s.i >= 0 && s.i <= LONG;
const save = (s) => { store.write("path", s); return s; };
export function state() { const s = store.read("path", null); if (sound(s)) return { foes: [], rev: null, run: s.i, last: null, ...s }; return save({ i: 0, run: 0, steps: write(), foes: s?.foes || [], rev: null, last: null, from: from() }); }
const from = () => ({ r: store.profile.bot, p: store.profile.puzzle, at: Date.now() });
export const finding = () => !R.placed(store.profile);
export const chapter = () => store.profile.chapter + 1;

/* ---------- writing a chapter ---------- */
/* Something to know by heart. New things and repetitions take turns, so nobody is stuck on one line and nothing is forgotten;
 * when everything that fits is known, whatever sits least firmly comes round again. There is always one. */
function knowledge(lvl, taken, renew) {
  const book = log.book(), old = [...log.due().lines.map((x) => ({ k: "opening", id: x.o.id, line: x.i, key: x.k })), ...log.due().endings.map((e) => ({ k: "ending", id: e.id, key: e.id }))].sort((a, b) => book[a.key][1] - book[b.key][1]), lines = log.lines(), free = (x) => !taken.has(x.key), L = (x) => ({ k: "opening", id: x.o.id, line: x.i, key: x.k }), E = (e) => ({ k: "ending", id: e.id, key: e.id });
  const fresh = lines.filter((l) => l.o.from <= lvl + 100 && !log.level(l.k)).sort((a, b) => a.i - b.i || a.o.from - b.o.from).map(L), ends = ENDINGS.filter((e) => e.from <= lvl + 100 && !log.level(e.id)).map(E), byLevel = [...lines.map((l) => [log.level(l.k) || 9, L(l)]), ...ENDINGS.map((e) => [log.level(e.id) || 9, E(e)])].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const mixed = fresh.flatMap((x, i) => (i % 2 || !ends.length ? [x] : [x, ends[i >> 1]].filter(Boolean))); const novel = [...(renew === 2 ? ends : []), ...mixed, ...ends], pick = [...(renew ? [...novel, ...old] : [...old, ...novel]), ...byLevel].find(free) || L(lines[0]); taken.add(pick.key); const { key, ...step } = pick; void key; return step;
}
const puzzleStep = (keys, n = GOAL) => ({ k: "puzzles", id: keys[0], mix: [0, 1, 0, 2, 0].slice(0, n).map((i) => keys[i] ?? keys[0]) });
/** The seven steps of chapter n (0 is the first). The same player gets the same chapter until something changes. */
export function write(n = store.profile.chapter) {
  const p = store.profile, lvl = Math.max(p.bot, p.puzzle), r = rng(`${p.since}:${n}`), weak = skills.weakest(6), taken = new Set(), mistakes = deck().filter((d) => d.due <= Date.now() + 864e5).length >= 3;
  const seen = CLASSICS.filter((c) => log.best("c-" + c.id)).length, classic = CLASSICS[(seen < CLASSICS.length ? CLASSICS.findIndex((c) => !log.best("c-" + c.id)) : n) % CLASSICS.length];
  const change = [{ k: "judge" }, { k: "convert" }, { k: "safe" }, { k: "classic", id: classic.id }, { k: "convert" }, lvl < 900 ? { k: "squares" } : { k: "judge" }, lvl < 1100 ? { k: "knight" } : { k: "safe" }], wish = p.goal, fits = [...change.slice(n % change.length), ...change.slice(0, n % change.length)], good = fits.filter((x) => !me.dislikes(x.k)), extra = good[0] || fits[0], other = good.find((x) => x.k !== extra.k) || fits.find((x) => x.k !== extra.k), study = me.dislikes("opening") && me.dislikes("ending"), second = mistakes && !me.dislikes("mistakes") ? { k: "mistakes" } : puzzleStep([weak[1] || weak[0], weak[3] || weak[0], weak[4] || weak[0]]);
  const middle = finding() ? { k: "game" } : extra; // until the level is known, games say more than anything else
  const a = [{ k: "game" }, puzzleStep([weak[0] || "hangingPiece", weak[2] || weak[0] || "hangingPiece", weak[5] || weak[0] || "hangingPiece"]), wish === "puzzles" || study ? puzzleStep([weak[1] || "fork", weak[3] || weak[0] || "fork", weak[4] || weak[0] || "fork"]) : wish === "fun" && n % 2 ? other : knowledge(lvl, taken, n % 2 ? 0 : n % 4 ? 2 : 1), { k: "game" }, middle, r() < (wish === "learn" ? 0.9 : wish === "puzzles" || wish === "fun" || study ? 0 : 0.5) && !mistakes ? knowledge(lvl, taken, n % 2 ? 1 : 0) : second]; if (middle.k === "game") a.push(a.splice(4, 1)[0]); return [...a, { k: "checkup" }]; // never two games in a row
}

/* ---------- where the player stands ---------- */
/** What waits now: a game to look at, a skipped loss that is due, or the step itself. */
export function now() {
  const s = state(), cur = store.current(); if (cur?.train) return { ...s, step: s.steps[s.run] || s.steps[s.i], at: "game", resume: true, bot: cur.bot };
  if (s.rev && !store.games.some((g) => g.id === s.rev.gid)) { s.rev = null; save(s); }
  if (s.rev) return { ...s, at: "review" }; const l = lesson(); return { ...s, step: s.steps[Math.min(s.i, LONG - 1)], at: "step", ...(l ? { lesson: l } : {}) };
}
export const starsOf = (n, of) => (n >= of * 0.9 ? 3 : n >= of * 0.6 ? 2 : 1);
/** Which step is about to be played: the next one, or an older one of this chapter once more. */
export function begin(i = state().i) { const s = state(), j = Math.min(i, LONG - 1); if (s.steps[j].past && (s.steps[j].s || s.steps[j].past.length >= (s.steps[j].mix?.length || GOAL))) delete s.steps[j].past; save({ ...s, run: j }); return s.steps[j]; }
export function solvedOne(won) { const s = state(), x = s.steps[s.run]; if (x?.k === "puzzles") { x.past = [...(x.past || []), !!won]; save(s); } }
export const past = () => { const s = state(); return s.steps[s.run]?.past || []; };
/** The step is done. Returns { step, stars, more, chapter } where chapter is the summary when it was the last one. */
export function finish(stars) {
  const s = state(), j = s.run, x = s.steps[j], p = store.profile; if (!x) return null; const old = x.s || 0, first = !old, n = Math.max(1, Math.min(3, Math.round(stars) || 1)); x.s = Math.max(old, n); delete x.skip; delete x.past;
  p.stars += x.s - old; if (first) { p.steps++; earn(PAY.step); hit("step"); me.taste(x.k, true); } store.saveProfile(); s.done = j; ahead(s); save(s);
  return { step: x, stars: n, best: x.s, gained: x.s - old, chapter: s.i >= LONG ? close(s) : null };
}
/** The finished chapter, once. */
export function summary() { const s = state(), r = s.sum; if (r) { delete s.sum; save(s); } return r || null; }
/** Another step in place of the one being played, when it cannot be made. */
export function replace(x) { const s = state(); s.steps[s.run] = x; save(s); }
export const PLAIN = () => puzzleStep(skills.weakest(3));
/** The step that was just finished, once more. */
export function again() { const s = state(); if (Number.isInteger(s.done) && s.steps[s.done]?.s) begin(s.done); }
const ahead = (s) => { while (s.i < LONG && s.steps[s.i].s) s.i++; s.run = Math.min(s.i, LONG - 1); };
function close(s) {
  const p = store.profile, f = s.from || from(), out = { n: p.chapter + 1, stars: s.steps.reduce((a, x) => a + (x.s || 0), 0), of: LONG * 3, bot: p.bot - f.r, puzzle: p.puzzle - f.p, steps: s.steps, coins: PAY.chapter }; p.chapter++; earn(PAY.chapter); me.fade();
  store.saveProfile(); save({ i: 0, run: 0, steps: write(), foes: s.foes, rev: s.rev, last: s.last, from: from(), sum: out }); return out;
}
/** Not now. The step stays open until the chapter ends. */
export function skip() { const s = state(); if (s.rev) return leave(); const l = lesson(); if (l) return void putOff(l); const x = s.steps[s.i]; if (!x) return; if (!x.s) { x.skip = true; me.taste(x.k, false); } s.i++; ahead(s); save(s); if (s.i >= LONG) return close(s); }

/* ---------- games, and looking at them afterwards ---------- */
export const foe = () => R.opponent(store.profile, state().foes);
/** Colours alternate, so nobody learns only one side. */
export const side = () => (store.profile.botGames % 2 ? "b" : "w");
export function started(bot) { const s = state(); save({ ...s, foes: [bot, ...s.foes].slice(0, 4), rev: null }); }
/** A training game is over. The step counts whatever the result; only a loss leads towards a look at the game, and only by itself. */
export function played(gid, change, plies = 99, score = 0, task = "") {
  const s = state(); if (!["game", "convert"].includes(s.steps[s.run]?.k)) return null; const out = plies < 10 && score < 1 ? null : finish(score === 1 ? 3 : score ? 2 : 1), t = state();
  save({ ...t, last: { gid, change }, rev: score === 0 && plies >= 10 && !task ? { gid, lost: true, at: 0, ready: false } : null }); return out;
}
export function look(gid) { const s = state(); if (s.rev?.gid !== gid) save({ ...s, rev: { gid, lost: false, at: 0, ready: false } }); }
export const walking = (gid) => state().rev?.gid === gid;
export function reviewed(gid) { const s = state(); if (s.rev?.gid === gid && !s.rev.ready) save({ ...s, rev: { ...s.rev, ready: true } }); }
export function at(gid, ply) { const s = state(); if (s.rev?.gid === gid) save({ ...s, rev: { ...s.rev, at: ply } }); }
/** Seen, or enough of it. Nothing follows from it: the path goes on. */
export function walked(gid) { const s = state(); if (s.rev?.gid === gid) save({ ...s, rev: null }); }
/** On without looking. A loss nobody looked at is put off, not forgotten. */
export function leave() { const s = state(); if (!s.rev) return; if (s.rev.lost && !s.rev.ready) putOff(s.rev.gid); save({ ...s, rev: null }); }
/** From a result card: on to the next step. True when a skipped game is due and should be offered first. */
export const goOn = () => { leave(); return !!lesson(); };

const AGAIN = 3, /* games until it is offered again; every refusal waits a little longer */ lessons = () => { const l = store.read("lessons", []); return Array.isArray(l) ? l.filter((x) => x && typeof x.g === "string" && Number.isFinite(x.at)) : []; }, keepLessons = (l) => store.write("lessons", l.slice(-8));
export function putOff(gid) { const l = lessons(), n = Math.min(4, (l.find((x) => x.g === gid)?.n || 0) + 1); keepLessons([...l.filter((x) => x.g !== gid), { g: gid, at: store.profile.botGames + AGAIN * n, n }]); }
export const lesson = () => lessons().find((x) => x.at <= store.profile.botGames && !skills.learned(x.g) && store.games.some((g) => g.id === x.g))?.g || "";
export function recall(gid) { keepLessons(lessons().filter((x) => x.g !== gid)); const s = state(); save({ ...s, rev: { gid, lost: true, at: 0, ready: false } }); }

/** What comes back by itself during the next day: lines, endings and old mistakes. */
export function tomorrow() { const t = Date.now() + 864e5, a = log.soon(1); return a + deck().filter((d) => d.due <= t).length; }
