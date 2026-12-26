/* The coach's report: what the reviewed games say when they are read together. Pure over (game, review) pairs, so it can be
 * tested. Only clear patterns are reported, each with something to do about it. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { replay } from "./review.js"; import { ending } from "./tactics.js";
const BAD = new Set(["mistake", "miss", "blunder"]);
const score = (g) => (g.result === "1/2-1/2" ? 0.5 : (g.result === "1-0") === (g.color === "w") ? 1 : 0), mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), pct = (x) => Math.round(x * 100);
export function read(pairs) {
  const out = [], add = (k, weight, good, v = {}) => out.push({ k, weight, good, v }), G = pairs.map(([g]) => g); if (pairs.length < 3) return out;
  const n = { opening: 0, middle: 0, end: 0 }, e = { opening: 0, middle: 0, end: 0 }, first = []; let slipped = 0, ahead = 0, saved = 0, behind = 0, loose = 0;
  for (const [g, rv] of pairs) {
    const { fens, list } = replay(g.moves, g.startFen), side = (w) => (g.color === "w" ? w : 100 - w); let top = 0, low = 100, one = 0;
    list.forEach((m, i) => { const w = side(rv.evals[i + 1].w); if (i < list.length - 1) { top = Math.max(top, w); low = Math.min(low, w); } if (m.color !== g.color) return; const part = i < 20 ? "opening" : ending(fens[i]) || fens[i].split(" ")[0].replace(/[^nbrqNBRQ]/g, "").length < 7 ? "end" : "middle", bad = BAD.has(rv.moves[i].q); n[part]++; if (bad) { e[part]++; one ||= Math.ceil((i + 1) / 2); if (/^This (loses|drops)/.test(rv.moves[i].t?.[0] || "")) loose++; } });
    if (one) first.push(one); const s = score(g); if (top >= 88) { ahead++; if (s < 1) slipped++; } if (low <= 12) { behind++; if (s > 0) saved++; }
  }
  const rate = (k) => e[k] / Math.max(1, n[k]), all = (e.opening + e.middle + e.end) / Math.max(1, n.opening + n.middle + n.end), parts = Object.keys(n).filter((k) => n[k] >= 24).sort((a, b) => rate(b) - rate(a));
  if (parts.length > 1 && all > 0.02 && rate(parts[0]) > all * 1.3) add("phase:" + parts[0], 3 + rate(parts[0]) / all, false);
  if (slipped >= 2 && slipped / ahead > 0.25) add("slipped", 5 + slipped / ahead, false, { n: slipped, m: ahead }); else if (ahead >= 4 && slipped / ahead < 0.13) add("closer", 2, true, { n: pct(1 - slipped / ahead) });
  if (saved >= 2 && saved / behind >= 0.25) add("fighter", 2.5, true, { n: saved });
  if (loose / pairs.length >= 0.8) add("loose", 4 + Math.min(2, loose / pairs.length), false, { n: +(loose / pairs.length).toFixed(1) });
  if (first.length >= 4) { const m = Math.round(mean(first)); add(m < 13 ? "early" : "late", m < 13 ? 3.2 : 1.5, m >= 20, { n: m }); }
  const by = (c) => G.filter((g) => g.color === c).map(score), W = by("w"), B = by("b"); if (W.length > 4 && B.length > 4 && Math.abs(mean(W) - mean(B)) >= 0.2) add(mean(W) > mean(B) ? "black" : "white", 3 + Math.abs(mean(W) - mean(B)), false, { a: pct(mean(W)), b: pct(mean(B)) });
  const op = {}; for (const g of G) if (g.opening) (op[g.opening] ||= []).push(score(g)); const ops = Object.entries(op).filter(([, l]) => l.length > 2).sort((a, b) => mean(a[1]) - mean(b[1])); if (ops.length && mean(ops[0][1]) <= 0.36) add("worst", 3.4, false, { x: ops[0][0], n: pct(mean(ops[0][1])) }); if (ops.length && mean(ops.at(-1)[1]) >= 0.65) add("best", 2.2, true, { x: ops.at(-1)[0], n: pct(mean(ops.at(-1)[1])) });
  const T = G.slice().sort((a, b) => a.ts - b.ts), after = [], other = []; T.forEach((g, i) => { if (!i) return; (score(T[i - 1]) === 0 && g.ts - T[i - 1].ts < 45 * 6e4 ? after : other).push(score(g)); }); if (after.length > 4 && other.length > 4 && mean(other) - mean(after) >= 0.2) add("tilt", 4.2, false, { n: pct(mean(after)), m: pct(mean(other)) });
  const acc = T.map((g) => g.acc?.[g.color]).filter((x) => x != null); if (acc.length >= 8) { const d = mean(acc.slice(-4)) - mean(acc.slice(-8, -4)); if (Math.abs(d) >= 3) add(d > 0 ? "rising" : "falling", 2.8, d > 0, { n: +Math.abs(d).toFixed(1) }); }
  return out.sort((a, b) => b.weight - a.weight);
}
/** Reads the latest reviewed games of this player. */
export async function report(most = 40) {
  const pairs = []; for (const g of store.games) { if (pairs.length >= most) break; if (!g.acc || g.two || g.climb || g.startFen || g.result === "*") continue; const r = await store.getReview(g.id), n = g.moves.split(" ").length; if (r?.moves?.length === n && r.evals?.length === n + 1 && n > 15) pairs.push([g, r]); }
  const l = read(pairs), bad = l.filter((x) => !x.good), good = l.filter((x) => x.good); return { games: pairs.length, list: [...bad.slice(0, 3), ...good.slice(0, bad.length ? 1 : 3)] };
}
export const reviewed = () => store.games.filter((g) => g.acc && !g.two && !g.climb).length;
