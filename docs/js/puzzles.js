/* Puzzle packs (Lichess database, CC0) and how the next one is chosen. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../vendor/chess.js";
import { IDEAS, PATTERNS } from "./lessons.js"; import { seen, dayKey, read, write } from "./store.js";
let index; const packs = new Map();
const meta = () => (index ||= fetch("data/puzzles.json").then((r) => r.json()).catch((e) => { index = null; throw e; }));
async function pack(i) {
  if (!packs.has(i)) { const p = Promise.all([meta(), fetch(`data/puzzles-${i}.txt`).then((r) => { if (!r.ok) throw Error("pack"); return r.text(); })]).then(([m, t]) => t.split("\n").map((l) => { const [id, fen, moves, rating, th] = l.split("|"); return { id, fen, moves: moves.split(" "), rating: +rating, themes: th.split(" ").map((x) => m.themes[parseInt(x, 36)]) }; })); p.catch(() => packs.delete(i)); packs.set(i, p); }
  return packs.get(i);
}
const all = async () => (await Promise.all((await meta()).bands.map((_, i) => pack(i)))).flat();
export const THEMES = [
  ["mateIn1", "Mate in 1"], ["mateIn2", "Mate in 2"], ["mateIn3", "Mate in 3"], ["fork", "Forks"], ["pin", "Pins"], ["skewer", "Skewers"], ["hangingPiece", "Hanging pieces"], ["discoveredAttack", "Discovered attacks"],
  ["backRankMate", "Back rank mates"], ["sacrifice", "Sacrifices"], ["deflection", "Deflection"], ["attraction", "Attraction"], ["trappedPiece", "Trapped pieces"], ["kingsideAttack", "Kingside attacks"], ["defensiveMove", "Defence"], ["quietMove", "Quiet moves"],
  ["advancedPawn", "Advanced pawns"], ["promotion", "Promotion"], ["pawnEndgame", "Pawn endgames"], ["rookEndgame", "Rook endgames"], ["opening", "Openings"], ["zugzwang", "Zugzwang"],
];
const NAMES = new Map([...THEMES, ...IDEAS, ...PATTERNS]); export const themeName = (t) => NAMES.get(t);
/** How many puzzles carry each theme, once they are on the phone. */
export async function themeCounts() { const o = {}; for (const p of await all()) for (const k of p.themes) o[k] = (o[k] || 0) + 1; return o; }
/** An unseen puzzle close to `rating`; widens the net until something fits. */
export async function nextPuzzle(rating, { theme, avoid = new Set(), spread = 60 } = {}) {
  let pool;
  if (theme) pool = (await all()).filter((p) => p.themes.includes(theme));
  else { const { bands } = await meta(), want = new Set(bands.map((b, i) => (rating + 150 >= b && rating - 150 < (bands[i + 1] || 9999) ? i : -1)).filter((i) => i >= 0)); pool = (await Promise.all([...want].map(pack))).flat(); }
  const near = (s, ok) => pool.filter((p) => Math.abs(p.rating - rating) <= s && !avoid.has(p.id) && ok(p)), any = (l) => l[(Math.random() * l.length) | 0], fresh = (p) => !seen.has(p.id);
  for (let s = spread; s <= 500; s *= 2) { const c = near(s, fresh); if (c.length > (s < 400 ? 4 : 0)) return any(c); }
  const when = new Map([...seen].map((id, i) => [id, i])), old = near(500, (p) => when.has(p.id) && when.get(p.id) < seen.size - 80).sort((a, b) => when.get(a.id) - when.get(b.id)).slice(0, 8); if (old.length) return any(old); // solved long ago
  for (const ok of [fresh, () => true]) for (let s = 1000; s <= 4000; s *= 2) { const c = near(s, ok); if (c.length) return any(c); }
  if (pool.length) return any(pool); if (theme) return nextPuzzle(rating, { avoid, spread }); throw Error("empty");
}
export const puzzleById = async (id) => (/^[\w-]{4,8}$/.test(id) ? (await all()).find((p) => p.id === id) : null);
/** Same puzzle for everyone on the same calendar day, no server needed. */
export async function dailyPuzzle(day = dayKey()) { const kept = read("daily"); if (kept?.day === day && Array.isArray(kept.p?.moves)) return kept.p; const [y, m, d] = day.split("-").map(Number), n = Math.floor(Date.UTC(y, m - 1, d) / 864e5), list = (await pack(n % 3 === 2 ? 2 : 1)).filter((p) => p.moves.length >= 4); const p = list[(n * 7919) % list.length]; write("daily", { day, p }); return p; }
/** Position the player actually sees: after the opponent's first move. */
export function setup(p) { const c = new Chess(p.fen), before = c.fen(), m = c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] }); return { before, fen: c.fen(), first: m, side: c.turn() }; }
