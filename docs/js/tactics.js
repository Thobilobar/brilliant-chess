/* Names the idea behind a line of moves, with the same names the puzzles use. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../vendor/chess.js"; import { forks, split } from "./review.js";
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, F = "abcdefgh", DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const sum = (fen, side) => { let s = 0; for (const ch of fen.split(" ")[0]) { const v = VAL[ch.toLowerCase()]; if (v && v < 100) s += (ch < "a") === (side === "w") ? v : -v; } return s; };
/* Two enemy pieces on one ray: the front one is pinned to something bigger, or must move and leave the one behind. */
function ray(c, m) {
  const t = m.promotion || m.piece, dirs = t === "b" ? DIAG : t === "r" ? LINE : t === "q" ? [...DIAG, ...LINE] : [], x0 = F.indexOf(m.to[0]), y0 = +m.to[1]; const out = [];
  for (const [dx, dy] of dirs) {
    const hit = []; for (let x = x0 + dx, y = y0 + dy; x >= 0 && x < 8 && y > 0 && y < 9 && hit.length < 2; x += dx, y += dy) { const p = c.get(F[x] + y); if (p) { if (p.color === m.color) break; hit.push({ ...p, square: F[x] + y }); } }
    if (hit.length === 2 && hit[0].type !== "p") { const [a, b] = hit.map((p) => VAL[p.type]); if (b > a) out.push(["pin", hit[0].square]); else if (a > b && b > 1) out.push(["skewer", hit[1].square]); }
  }
  return out;
}
const targets = (c, foe) => c.board().flat().filter((s) => s && s.color === foe && s.type !== "p");
/** Themes shown by the side to move in this line, or [] when it wins nothing in particular. */
export function motifs(fen, pv = []) {
  const c = new Chess(fen), side = c.turn(), foe = side === "w" ? "b" : "w", base = sum(fen, side), mine = [], out = new Set(); let best = 0, dip = 0;
  for (let i = 0; i < Math.min(pv.length, 8); i++) {
    let m; try { m = c.move(split(pv[i])); } catch { break; } if (m.color === side) mine.push(m);
    if (c.isCheckmate()) { if (m.color !== side) return []; const n = mine.length, k = c.findPiece({ type: "k", color: foe })[0]; if (n < 4) out.add("mateIn" + n); const row = foe === "w" ? "1" : "8", up = foe === "w" ? "2" : "7", x = F.indexOf(k[0]); if (k[1] === row && m.to[1] === row && [x - 1, x, x + 1].filter((f) => f >= 0 && f < 8).every((f) => { const p = c.get(F[f] + up); return p && p.color === foe && !c.attackers(F[f] + up, side).length; })) out.add("backRankMate"); if (dip <= -2) out.add("sacrifice"); return [...out]; }
    if (m.color === foe || i === pv.length - 1) best = sum(c.fen(), side) - base;
    if (m.color === side && mine.length > 1 && !mine.some((x) => x.promotion)) dip = Math.min(dip, sum(c.fen(), side) - base);
  }
  if (!mine.length || (best < 2 && !mine.some((m) => m.promotion))) return [];
  const m = mine[0], after = new Chess(m.after), before = new Chess(fen);
  if (mine.some((x) => x.promotion)) out.add("promotion");
  if (m.captured && VAL[m.captured] > 2 && !after.attackers(m.to, foe).length) out.add("hangingPiece");
  for (const x of mine.slice(0, 2)) if (forks(x)) out.add("fork");
  for (const x of mine.slice(0, 2)) for (const [k, at] of ray(new Chess(x.after), x)) if (mine.some((y) => y !== x && y.to === at && y.captured)) out.add(k);
  if (targets(after, foe).some((t) => VAL[t.type] > 2 && after.attackers(t.square, side).some((a) => a !== m.to && "bqr".includes(after.get(a).type) && !before.attackers(t.square, side).includes(a)))) out.add("discoveredAttack");
  if (dip <= -2) out.add("sacrifice");
  return [...out];
}
/** Which kind of ending this is, by the pieces left. */
export function ending(fen) { const p = fen.split(" ")[0].replace(/[^nbrqNBRQ]/g, "").toLowerCase(); return p.length > 6 ? "" : !p ? "pawnEndgame" : /^r+$/.test(p) ? "rookEndgame" : "endgame"; }
