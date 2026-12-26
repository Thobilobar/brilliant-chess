/* What this player is good at and what slips. Every skill has its own rating; puzzles solved or missed and moves found
 * or overlooked in real games all move it. The weakest skills are trained first. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { motifs, ending } from "./tactics.js"; import { nextPuzzle, puzzleById } from "./puzzles.js";
/* key (as in the puzzle data), group, the level at which it starts to matter */
export const SKILLS = [
  ["hangingPiece", "tactics", 0], ["fork", "tactics", 0], ["pin", "tactics", 500], ["skewer", "tactics", 700], ["discoveredAttack", "tactics", 900], ["trappedPiece", "tactics", 1000], ["deflection", "tactics", 1200], ["sacrifice", "tactics", 1200],
  ["mateIn1", "mates", 0], ["mateIn2", "mates", 600], ["backRankMate", "mates", 600], ["mateIn3", "mates", 1200], ["kingsideAttack", "mates", 1000],
  ["defensiveMove", "play", 700], ["opening", "play", 500], ["quietMove", "play", 1500],
  ["promotion", "endings", 400], ["pawnEndgame", "endings", 700], ["rookEndgame", "endings", 1000],
];
export const GROUPS = [["tactics", "Tactics"], ["mates", "Checkmates"], ["play", "Opening and defence"], ["endings", "Endgames"]];
const KEYS = new Set(SKILLS.map((s) => s[0])), clampR = (r) => Math.max(200, Math.min(2900, Math.round(r)));
/* skills[key] = [rating, tries, misses still open, found in games] */
export const base = () => store.profile.puzzle;
export const skill = (k) => { const s = store.profile.skills[k]; return { r: s ? s[0] : base(), n: s ? s[1] : 0, miss: s ? s[2] : 0, found: s ? s[3] : 0 }; };
export const open = (p = store.profile) => SKILLS.filter(([, , gate]) => gate <= Math.max(p.bot, p.puzzle) + 100).map((s) => s[0]);
function touch(k, against, score, K, miss = 0, found = 0) { const s = skill(k), e = 1 / (1 + 10 ** ((against - s.r) / 400)); store.profile.skills[k] = [clampR(s.r + K * (score - e)), Math.min(9999, s.n + 1), Math.max(0, Math.min(9, s.miss + miss)), Math.min(999, s.found + found)]; }
/** A puzzle's first answer counts for every skill it belongs to. The caller saves the profile. */
export function solved(p, right) { for (const k of p.themes) if (KEYS.has(k)) touch(k, p.rating, right ? 1 : 0, skill(k).n < 6 ? 56 : 28, right ? -1 : 0); }
/** How badly a skill needs work: below the player's own level, missed in games, or never tested. */
export const need = (k) => { const s = skill(k); return Math.max(-2, Math.min(3, (base() - s.r) / 90)) + 0.7 * Math.min(4, s.miss) + (s.n < 3 ? 0.9 : 0); };
export const weakest = (n = 3) => open().sort((a, b) => need(b) - need(a)).slice(0, n);
export const known = () => Object.values(store.profile.skills).reduce((a, s) => a + s[1], 0);

/* ---------- learning from games ---------- */
const WRONG = new Set(["mistake", "miss", "blunder"]), RIGHT = new Set(["best", "great", "brilliant"]);
/** What each of the player's moves says about their skills. */
export function evidence(g, fens, list, rv) {
  const out = []; list.forEach((m, i) => {
    if (m.color !== g.color) return; const r = rv.moves[i], bad = WRONG.has(r.q); if (!bad && !RIGHT.has(r.q)) return;
    const seen = motifs(fens[i], r.pv).filter((k) => KEYS.has(k)); if (!bad) { seen.forEach((k) => out.push([k, 1, i])); return; }
    const had = new Set(seen), reply = rv.moves[i + 1]; if (reply && /^This (loses|drops|allows)|is a fork and/.test(r.t[0])) { had.add("defensiveMove"); motifs(m.after, reply.pv).filter((k) => KEYS.has(k)).forEach((k) => had.add(k)); }
    const end = ending(fens[i]); if (KEYS.has(end)) had.add(end); if (i < 20 && !g.startFen) had.add("opening"); had.forEach((k) => out.push([k, 0, i]));
  });
  if (list.length > 24 && !g.startFen && !out.some(([k, s]) => k === "opening" && !s)) out.push(["opening", 1, 0]); return out;
}
export const learned = (id) => store.read("learned", []).includes(id);
/** Takes a reviewed game into account, once. Returns the skills it missed, worst first. */
export function learn(g, fens, list, rv) {
  const ev = evidence(g, fens, list, rv), misses = {}; for (const [k, s] of ev) if (!s) misses[k] = (misses[k] || 0) + 1;
  if (!learned(g.id)) { const at = g[g.color === "w" ? "white" : "black"]?.rating || store.profile.bot, lvl = Math.min(at || base(), base() + 200); for (const [k, s] of ev) touch(k, lvl, s, s ? 10 : 22, s ? 0 : 1, s); store.write("learned", [g.id, ...store.read("learned", [])].slice(0, 500)); store.saveProfile(); }
  return Object.keys(misses).sort((a, b) => misses[b] - misses[a] || need(b) - need(a));
}

/* ---------- the next puzzle, chosen for this player ---------- */
const DAY = 864e5; const again = () => { const l = store.read("again", []); return Array.isArray(l) ? l.filter((x) => x && typeof x.id === "string" && Number.isFinite(x.due)) : []; };
/** A missed puzzle returns after one, four and twelve days. */
export function remember(id, right) { const l = again(), x = l.find((y) => y.id === id); if (right) { if (!x) return; x.n++; x.due = Date.now() + [1, 4, 12][x.n] * DAY; store.write("again", x.n > 2 ? l.filter((y) => y !== x) : l); } else store.write("again", [{ id, n: 0, due: Date.now() + DAY - 36e5 }, ...l.filter((y) => y.id !== id)].slice(0, 80)); }
/** Resolves to {p, why, k}: why is "again", "new", "weak" or "mix". */
export async function choose({ avoid = new Set(), theme, rnd = Math.random } = {}) {
  if (!theme && rnd() < 0.25) { const x = again().find((y) => y.due <= Date.now() && !avoid.has(y.id)), p = x && (await puzzleById(x.id)); if (p) return { p, why: "again" }; }
  let k = theme, why = "weak";
  if (!k) { // someone new is sampled across everything; someone known is trained where it helps most
    const l = open(), fresh = l.filter((x) => !skill(x).n); if (known() < 24 && fresh.length) { k = fresh[Math.floor(rnd() * fresh.length)]; why = "new"; }
    else if (rnd() < 0.2) return { p: await nextPuzzle(base(), { avoid }), why: "mix" };
    else { const w = l.map((x) => Math.exp(need(x))); let r = rnd() * w.reduce((a, b) => a + b, 0); k = l[w.findIndex((x) => (r -= x) <= 0)] || l[0]; }
  }
  const s = skill(k), at = Math.max(400, Math.min(2800, s.n ? Math.round((s.r + base()) / 2) : base())); return { p: await nextPuzzle(at, { theme: k, avoid, spread: 80 }), why, k };
}
