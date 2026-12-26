/* Game review: Stockfish scores every position, then each move is graded by how much
 * winning chance it gave away. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../vendor/chess.js";
import { winPct, flipLine } from "./engine.js";
import { inBook, openingOf } from "./openings.js";

export const DEPTHS = { quick: { name: "Quick", nodes: 40000 }, standard: { name: "Standard", nodes: 120000 }, deep: { name: "Deep", nodes: 500000 } };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
export const split = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export function replay(moves, startFen) {
  const c = startFen ? new Chess(startFen) : new Chess(), fens = [c.fen()], list = [];
  for (const u of moves.split(" ").filter(Boolean)) { const m = c.move(split(u)); list.push(m); fens.push(c.fen()); }
  return { chess: c, fens, list };
}
const material = (fen, side) => { let s = 0; for (const ch of fen.split(" ")[0]) { const v = VAL[ch.toLowerCase()]; if (v) s += (ch < "a") === (side === "w") ? v : -v; } return s; };
export function pvSan(fen, pv, n = 6) { const c = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { try { out.push(c.move(split(u)).san); } catch { break; } } return out; }
/* Net material for the side to move along a line, following captures until things settle, and the piece that explains it. */
function gain(fen, pv, plies) {
  const c = new Chess(fen), side = c.turn(), base = material(fen, side), took = []; let net = 0;
  for (let i = 0; i < pv.length && i < 10; i++) {
    let m; try { m = c.move(split(pv[i])); } catch { break; }
    if (i >= plies && !m.captured) break;
    if (m.captured && m.color === side) took.push(m); net = material(c.fen(), side) - base;
  }
  return { net, won: took.filter((m) => Math.abs(VAL[m.captured] - net) <= 1).sort((x, y) => Math.abs(VAL[x.captured] - net) - Math.abs(VAL[y.captured] - net))[0] || null };
}

/* Does the piece that just moved hit two bigger or loose targets at once? */
export function forks(m) {
  const c = new Chess(m.after), foe = m.color === "w" ? "b" : "w"; let n = 0; if (c.attackers(m.to, foe).length && VAL[m.promotion || m.piece] > 3) return false;
  for (const row of c.board()) for (const s of row) if (s && s.color === foe && s.type !== "p" && (s.type === "k" || VAL[s.type] > VAL[m.promotion || m.piece] || !c.attackers(s.square, foe).length) && c.attackers(s.square, m.color).includes(m.to)) n++;
  return n > 1;
}
const first = (fen, u) => { try { return new Chess(fen).move(split(u)); } catch { return null; } };
export const moveAccuracy = (before, after) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, before - after)) - 3.1669));
function gameAccuracy(wins, accs, side, first) { // volatility-weighted and harmonic means, averaged
  const mine = accs.map((a, i) => [a, i]).filter(([, i]) => (i + first) % 2 === side); if (!mine.length) return null;
  const size = Math.max(2, Math.min(8, Math.ceil(accs.length / 10)));
  const sd = (i) => { const a = wins.slice(Math.max(0, i - size + 1), i + 2), m = a.reduce((x, y) => x + y, 0) / a.length; return Math.max(0.5, Math.min(12, Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length))); };
  let w = 0, s = 0, h = 0; for (const [a, i] of mine) { const k = sd(i); w += k; s += a * k; h += 1 / Math.max(a, 1); }
  return Math.round(((s / w + mine.length / h) / 2) * 10) / 10;
}
/* How one game's play felt. Measured on this app's own bots (tools/calibrate.mjs strength): average move
 * quality is about 70 for the 400-800 bots, 84-88 from 1100 to 1900, and 93-96 from 2200 up. It does not
 * separate 1100 from 1900 in a single game, so we name a level instead of inventing a rating. */
export const level = (q) => (q == null ? "" : q < 77 ? "Beginner level" : q < 91 ? "Club level" : "Master level");

const cpOf = (l) => (l.mate != null ? (l.mate > 0 ? 1 : -1) * (2000 - Math.min(20, Math.abs(l.mate)) * 20) : Math.max(-1500, Math.min(1500, l.cp)));
function grade(o) {
  const { m, fen, after, best, second, played, legal, mover, wBefore, wAfter, prevLoss, over } = o, loss = Math.max(0, wBefore - wAfter), isBest = played === best.pv[0];
  if (legal === 1) return "forced";
  if (o.book && o.wBefore - o.wAfter < 12) return "book";
  if (isBest || loss < 0.6) {
    const drop = second ? wBefore - winPct(second) : 0;
    if (!over && wAfter > 45 && (wBefore < 97 || (best.mate > 0 && second && !(second.mate > 0))) && sacrifice(fen, m)) return "brilliant";
    if (isBest && second && drop > 13 && wAfter > 35 && !(m.captured && o.prevTo === m.to)) return "great";
    return isBest ? "best" : "excellent";
  }
  if (best.mate > 0 && best.mate <= 5 && !(o.lineAfter.mate > 0) && wAfter > 55) return "miss";
  if (o.lineAfter.mate > 0 && o.lineAfter.mate <= 3 && !(best.mate < 0)) return loss < 20 ? "mistake" : "blunder";
  if (loss < 2) return o.cpLoss > 150 ? "good" : "excellent"; if (loss < 5) return "good"; // once a game is decided, careless moves cost few winning chances but are still careless
  if (prevLoss > 12 && loss > 9 && wAfter > 38) return "miss"; // the opponent slipped and it went unpunished
  return loss < 10 ? "inaccuracy" : loss < 20 ? "mistake" : "blunder";
}
/* A real sacrifice: the reply can win at least two points of material that is not simply traded back. */
function sacrifice(fen, m) {
  if (m.piece === "p" || m.promotion) return false;
  const c = new Chess(m.after), side = m.color; const took = m.captured ? VAL[m.captured] : 0;
  let worst = 0;
  for (const r of c.moves({ verbose: true })) {
    if (!r.captured || VAL[r.captured] < 3) continue;
    c.move(r); const back = c.moves({ verbose: true }).some((b) => b.to === r.to && b.captured); c.undo();
    worst = Math.max(worst, VAL[r.captured] - (back ? VAL[r.piece] : 0));
  }
  if (worst - took < 2) return false;
  const before = new Chess(fen), foe = side === "w" ? "b" : "w"; // it must not already have been lost anyway
  const parts = fen.split(" "); parts[1] = foe; parts[3] = "-";
  try { const t = new Chess(parts.join(" ")); let prior = 0; for (const r of t.moves({ verbose: true })) if (r.captured && VAL[r.captured] >= 3) { t.move(r); const back = t.moves({ verbose: true }).some((b) => b.to === r.to && b.captured); t.undo(); prior = Math.max(prior, VAL[r.captured] - (back ? VAL[r.piece] : 0)); } return worst - took > prior; } catch { return before.inCheck(); }
}

/* Why a move got its grade, as [sentence, values]. i18n.js words it in the player's language. */
function explain(o, q) {
  const { m, fen, best: line, lineAfter, wBefore, wAfter } = o, best = pvSan(fen, line.pv, 1)[0], reply = lineAfter.pv?.length ? pvSan(m.after, lineAfter.pv, 1)[0] : null;
  if (m.san.includes("#")) return ["Checkmate. Nothing beats that."];
  if (q === "book") return ["A known opening move."];
  if (q === "forced") return ["The only legal move."];
  if (q === "brilliant") return ["You give up material and it works. The best move on the board."];
  if (q === "great") return line.mate > 0 ? ["The only move that keeps the mate in {n}.", { n: line.mate }] : [wBefore > 60 ? "The only move that keeps your advantage." : "The only move that holds the position."];
  if (q === "best") { const g = gain(fen, line.pv, 3); return line.mate > 0 ? ["Right on track: mate in {n}.", { n: line.mate }] : g.net >= 2 && g.won ? [forks(m) ? "Best. A fork that wins {piece}." : "Best. This wins {piece}.", { piece: g.won.captured }] : [m.captured ? "Best. The capture is right." : /^O/.test(m.san) ? "Best. The king is safe and the rook is in play." : "The strongest move here."]; }
  if (lineAfter.mate > 0 && !(line.mate < 0)) return ["This allows checkmate in {n}, starting with {reply}. {best} was needed.", { n: lineAfter.mate, reply, best }];
  if (q === "good" && o.cpLoss > 150) return [wBefore > 90 ? "Still winning, but {best} finishes faster." : wBefore < 10 ? "The game was already slipping away. {best} would have made it harder for them." : "Playable, though {best} was cleaner.", { best }];
  if (q === "excellent" || q === "good") return [q === "good" ? "A sensible move. {best} was a touch stronger." : "Nearly the best. {best} was a touch stronger.", { best }];
  if (line.mate > 0) return ["You had mate in {n} with {best}.", { n: line.mate, best }];
  const lost = gain(m.after, lineAfter.pv || [], 3), had = gain(fen, line.pv, 3);
  if (lost.net >= 1 && lost.won) return lost.net >= 2 ? forks(first(m.after, lineAfter.pv[0]) || m) ? ["{reply} is a fork and wins {piece}. {best} was better.", { reply, piece: lost.won.captured, best }] : ["This loses {piece} on {sq} after {reply}. {best} was better.", { piece: lost.won.captured, sq: lost.won.to, reply, best }] : ["This drops a pawn after {reply}. {best} was better.", { reply, best }];
  if (had.net >= 1 && had.won) return had.net >= 2 ? forks(first(fen, line.pv[0]) || m) ? ["{best} was a fork, winning {piece}.", { best, piece: had.won.captured }] : ["{best} would have won {piece} on {sq}.", { best, piece: had.won.captured, sq: had.won.to }] : ["{best} would have won a pawn.", { best }];
  if (lost.net >= 2) return ["This loses material after {reply}. {best} was better.", { reply, best }];
  return wBefore > 60 && wAfter < 55 ? ["Most of your advantage is gone. {best} kept it.", { best }] : reply ? ["{reply} is a strong answer. {best} was better.", { reply, best }] : ["{best} was better.", { best }];
}
/** Grades one move during play, for the coach. before: two lines from the mover's view; after: one line from the replier's view. */
export function assess(m, fen, before, after, prev, book) {
  const best = before[0], over = new Chess(m.after).isGameOver(), wBefore = winPct(best), wAfter = m.san.includes("#") ? 100 : over ? 50 : 100 - winPct(after);
  const o = { m, fen, best, second: before[1], played: m.lan, legal: new Chess(fen).moves().length, wBefore, wAfter, prevLoss: 0, over, prevTo: prev?.captured ? prev.to : null, book, lineAfter: after || { cp: 0, mate: null, pv: [] } };
  o.cpLoss = over ? 0 : cpOf(best) + cpOf(o.lineAfter); const q = m.san.includes("#") ? "best" : grade(o); return { q, t: explain(o, q), best: best.pv[0] };
}
/** Splits a game into opening, middlegame and endgame, and grades each side's play in each. */
export function phases(fens, list, evals) {
  const big = (f) => (f.split(" ")[0].match(/[nbrqNBRQ]/g) || []).length, n = list.length; let end = fens.findIndex((f) => big(f) <= 6); if (end < 0) end = n + 1;
  let mid = fens.findIndex((f, i) => i >= 16 && (i >= 24 || big(f) <= 12)); if (mid < 0) mid = n + 1; mid = Math.min(mid, end);
  const part = (i) => (i >= end ? 2 : i >= mid ? 1 : 0), acc = { w: [[], [], []], b: [[], [], []] };
  list.forEach((m, i) => { const s = m.color === "w" ? 1 : -1, a = s > 0 ? evals[i].w : 100 - evals[i].w, b = s > 0 ? evals[i + 1].w : 100 - evals[i + 1].w; acc[m.color][part(i)].push(moveAccuracy(a, b)); });
  const g = (l) => { if (l.length < 3) return null; const a = l.reduce((x, y) => x + y, 0) / l.length; return a >= 95 ? "best" : a >= 88 ? "excellent" : a >= 80 ? "good" : a >= 68 ? "inaccuracy" : "mistake"; };
  return ["Opening", "Middlegame", "Endgame"].map((name, k) => ({ name, w: g(acc.w[k]), b: g(acc.b[k]) }));
}
/** Seconds spent on each move, when the game came with its clock times. */
export function spent(g, list) {
  if (!g.clk || !g.tc) return null; const left = { w: g.tc.base * 10, b: g.tc.base * 10 };
  return list.map((m, i) => { if (g.clk[i] == null) return null; const s = (left[m.color] - g.clk[i]) / 10 + g.tc.inc; left[m.color] = g.clk[i]; return Math.max(0, Math.round(s * 10) / 10); });
}
/** The turning points, and what to work on, for the player's side of a reviewed game. */
export function insights(g, fens, list, rv) {
  const bad = new Set(["mistake", "miss", "blunder"]), swing = (i) => Math.abs(rv.evals[i + 1].w - rv.evals[i].w), mine = rv.moves.map((_, i) => i).filter((i) => list[i].color === g.color), errors = mine.filter((i) => bad.has(rv.moves[i].q)), key = (i) => rv.moves[i].t[0];
  const moments = rv.moves.map((m, i) => ({ i, v: m.q === "brilliant" ? 60 : m.q === "great" ? 25 : bad.has(m.q) ? swing(i) * (list[i].color === g.color ? 1.3 : 0.8) : 0 })).filter((x) => x.v > 8).sort((a, b) => b.v - a.v).slice(0, 4).map((x) => x.i).sort((a, b) => a - b);
  const tips = [], has = (re) => errors.filter((i) => re.test(key(i))).length, loose = has(/^This (loses|drops)|is a fork and/), mated = has(/^This allows checkmate/), missed = has(/^You had mate|would have won|was a fork/), time = spent(g, list);
  if (loose) tips.push(["Loose pieces cost you here. Before each move, look at what can be captured next."]);
  if (mated) tips.push(["You walked into checkmate. When pieces gather around your king, look for every check first."]);
  if (missed) tips.push(["You had a winning shot and played something else. Look at checks and captures first, then make plans."]);
  if (time && errors.length) {
    const low = errors.filter((i) => g.clk[i] < Math.min(300, g.tc.base)).length, fast = errors.filter((i) => time[i] != null && time[i] < 4 && g.clk[i] > g.tc.base * 4).length;
    if (low > 1) tips.push(["{n} of your mistakes came with almost no time left. Try to save some for the end.", { n: low }]); else if (fast > 1) tips.push(["You played {n} of your mistakes in under four seconds, with plenty of time left.", { n: fast }]);
  }
  const ph = phases(fens, list, rv.evals), rank = ["mistake", "inaccuracy", "good", "excellent", "best"], own = ph.map((p) => (p[g.color] ? rank.indexOf(p[g.color]) : 9)), low = Math.min(...own);
  if (tips.length < 3 && low < 2 && own.filter((x) => x === low).length === 1) tips.push([["Your opening was the shakiest part. Get your pieces out and castle before anything else.", "The middlegame was the shakiest part. Puzzles are the quickest way to improve it.", "The endgame was the shakiest part. Bring your king forward and push passed pawns."][own.indexOf(low)]]);
  if (!tips.length) tips.push([errors.length ? "Only small slips here. Practise them once and move on." : "No real mistakes on your side. Try a stronger opponent next."]);
  return { moments, tips: tips.slice(0, 3), errors, time };
}
/** The game as PGN, with marks, scores and better moves written in. */
export function annotated(g, head, fens, list, rv) {
  const NAG = { brilliant: "$3", great: "$1", inaccuracy: "$6", mistake: "$2", miss: "$2", blunder: "$4" }, out = []; let first = true;
  list.forEach((m, i) => { const r = rv.moves[i], e = rv.evals[i + 1], no = fens[i].split(" ")[5], sc = e.over ? "" : `[%eval ${e.mate != null ? "#" + e.mate : (e.cp / 100).toFixed(2)}]`, b = r.t[1]?.best; out.push(`${m.color === "w" ? no + ". " : first || out.at(-1)?.endsWith("}") ? no + "... " : ""}${m.san}${NAG[r.q] ? " " + NAG[r.q] : ""}${sc || b ? ` { ${[sc, b && NAG[r.q] ? `Better: ${b}` : ""].filter(Boolean).join(" ")} }` : ""}`); first = false; });
  return head + "\n\n" + out.join(" ") + " " + g.result;
}
/** Resolves to the full review, or null when aborted. onProgress(done, total, whiteWin%)
 * raw: answers from an earlier, unfinished run; they are kept and only the rest is searched. low: see engine.js. helper: a
 * second engine, or a function that gives one for as long as it may be used. */
export async function reviewGame(game, engine, { nodes = 120000, onProgress, signal, helper, low, raw = [], most } = {}) {
  const { chess, fens, list } = replay(game.moves, game.startFen), n = list.length, spare = typeof helper === "function" ? helper : () => helper;
  const value = (r) => (r.lost ? 0 : r.over ? 50 : winPct(r.lines[0])); // for the side to move
  /* Each worker goes from the last move to the first: its memory then already holds what comes next, which steadies the scores. */
  let count = raw.filter(Boolean).length;
  const run = async (eng, from, to, may = () => true) => {
    let first = true;
    for (let i = from; i >= to; i--) {
      if (raw[i]) continue; if (signal?.aborted || !may()) return;
      const c = new Chess(fens[i]);
      if (c.isGameOver() || !c.moves().length) raw[i] = { over: true, lines: [{ cp: 0, mate: c.isCheckmate() ? 0 : null, pv: [] }], lost: c.isCheckmate() };
      else { const r = await look(eng, i, 1, first); first = false; if (!r?.lines.length || signal?.aborted) return; raw[i] = r; }
      const w = value(raw[i]); onProgress?.(count++, n, fens[i].split(" ")[1] === "w" ? w : 100 - w, eng === engine ? fens[i] : null, list[i - 1]);
    }
  };
  const look = (eng, i, k = 1, fresh = false) => eng.go({ fen: fens[i], nodes: nodes * k, multipv: 2, fresh, signal, low, ...(most && !low?.() ? { movetime: Math.round(most * k) } : {}) }); // most: milliseconds a position may take while somebody is waiting
  const mid = spare() && n > 24 ? Math.floor(n * 0.45) : 0, two = spare(); // endings search faster, so the first half is a little smaller
  await Promise.all(mid ? [run(engine, n, mid + 1), run(two, mid, 0, () => spare() === two).catch(() => {})] : [run(engine, n, 0)]);
  if (signal?.aborted) return null;
  if (mid) await run(engine, mid, 0); // the helper could not start, or had to stop: carry on alone
  if (signal?.aborted) return null; for (let i = 0; i <= n; i++) if (!raw[i]) throw Error("engine");
  /* The best move was played, yet the score jumped: one of the two searches missed something. Look longer at both. */
  for (let i = n - 1; i >= 0; i--) if (!raw[i + 1].over && raw[i].best === list[i].lan && Math.abs(value(raw[i]) - (100 - value(raw[i + 1]))) > 10) { raw[i + 1] = (await look(engine, i + 1, 4)) || raw[i + 1]; raw[i] = (await look(engine, i, 3)) || raw[i]; if (signal?.aborted) return null; }
  for (let i = mid; i >= 0; i--) if (!raw[i]) await run(engine, i, i); // the helper could not start: carry on alone
  /* The best move was played, yet the score jumped: one of the two searches missed something. Look longer at both. */
  for (let i = n - 1; i >= 0; i--) if (!raw[i + 1].over && raw[i].best === list[i].lan && Math.abs(value(raw[i]) - (100 - value(raw[i + 1]))) > 10) { raw[i + 1] = (await look(engine, i + 1, 4)) || raw[i + 1]; raw[i] = (await look(engine, i, 3)) || raw[i]; if (signal?.aborted) return null; }
  const whiteWin = raw.map((r, i) => { const w = value(r); return fens[i].split(" ")[1] === "w" ? w : 100 - w; });
  const moves = [], accs = [], first = fens[0].split(" ")[1] === "w" ? 0 : 1; let prevLoss = 0, book = !game.startFen;
  list.forEach((m, i) => {
    const side = m.color, wBefore = side === "w" ? whiteWin[i] : 100 - whiteWin[i], wAfter = side === "w" ? whiteWin[i + 1] : 100 - whiteWin[i + 1];
    const best = raw[i].lines[0], second = raw[i].lines[1]; book = book && inBook(m.after);
    const o = { m, fen: fens[i], best, second, played: m.lan, legal: new Chess(fens[i]).moves().length, wBefore, wAfter, prevLoss, over: raw[i + 1].over, prevTo: list[i - 1]?.captured ? list[i - 1].to : null, book, lineAfter: raw[i + 1].lines[0], mover: side };
    o.cpLoss = raw[i + 1].over ? 0 : cpOf(best) + cpOf(raw[i + 1].lines[0]);
    const q = m.san.includes("#") ? "best" : grade(o); prevLoss = Math.max(0, wBefore - wAfter);
    accs.push(moveAccuracy(wBefore, wAfter));
    moves.push({ q, t: explain(o, q), best: best.pv[0], pv: best.pv.slice(0, 8) });
  });
  const evals = raw.map((r, i) => { const l = fens[i].split(" ")[1] === "w" ? r.lines[0] : flipLine(r.lines[0]); return r.over ? { over: r.lost ? (fens[i].split(" ")[1] === "w" ? "0–1" : "1–0") : "½–½", w: whiteWin[i] } : { cp: l.cp, mate: l.mate, w: Math.round(whiteWin[i] * 10) / 10 }; });
  /* Strength looks only at moves made while the game was still in the balance, outside the book. */
  const str = { w: null, b: null };
  for (const c of ["w", "b"]) { const a = accs.filter((_, i) => list[i].color === c && moves[i].q !== "book" && moves[i].q !== "forced" && whiteWin[i] > 8 && whiteWin[i] < 92); if (a.length >= 8) str[c] = Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10; }
  const acc = { w: gameAccuracy(whiteWin, accs, 0, first), b: gameAccuracy(whiteWin, accs, 1, first) };
  return { v: 2, nodes, moves, evals, acc, str, opening: openingOf(fens), end: chess.isCheckmate() ? "mate" : "" };
}
