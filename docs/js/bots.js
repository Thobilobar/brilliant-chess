/* The opponents and how they think. SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Up to about 2000 the moves come from Maia, a network that imitates human play,
 * so bots miss things for human reasons. Stronger bots let Maia suggest the
 * human-looking moves and use Stockfish to choose among them. Only the last
 * opponent is plain Stockfish.
 *
 *   net    which Maia network (trained on players of that rating)
 *   temp   how loosely it samples: higher means more variety and more slips
 *   slip   chance per move of not really looking
 *   sf     {nodes, top, floor, human}: Stockfish check over Maia's candidates
 *   style  small nudges to the move choice; open = favourite first moves */
import { t } from "./i18n.js";
export const BOTS = [
  { id: "tobi", name: "Tobi", rating: 400, tier: "Beginner", net: 1100, temp: 1.7, slip: 0.28, bio: "Learned the rules last week. Loves moving the queen.", style: { q: 0.8 }, hi: "I just learned how the horse moves!" },
  { id: "lena", name: "Lena", rating: 600, tier: "Beginner", net: 1100, temp: 1.5, slip: 0.17, bio: "Plays quickly and forgets to look back.", hi: "Fast game? I never think long." },
  { id: "marco", name: "Marco", rating: 800, tier: "Beginner", net: 1100, temp: 1.3, slip: 0.09, bio: "Goes for checkmate in four moves, every time.", style: { check: 0.7 }, open: { w: ["e2e4", "d1h5", "f1c4"] }, hi: "Watch your f7 square, my friend." },
  { id: "amara", name: "Amara", rating: 1000, tier: "Beginner", net: 1100, temp: 1.15, slip: 0.04, bio: "Careful with her pieces, less careful with her king.", hi: "Let's have a good one." },
  { id: "kofi", name: "Kofi", rating: 1100, tier: "Intermediate", net: 1100, temp: 0.95, bio: "Trades whenever he can.", style: { cap: 0.5 }, hi: "I'll take everything you leave hanging." },
  { id: "sana", name: "Sana", rating: 1200, tier: "Intermediate", net: 1300, temp: 1, bio: "Solid opening, patient middlegame.", open: { w: ["d2d4"], b: ["d7d5"] }, hi: "No rush. Show me your plan." },
  { id: "diego", name: "Diego", rating: 1300, tier: "Intermediate", net: 1300, temp: 0.85, bio: "Attacks first, counts material later.", style: { check: 0.6, cap: 0.2 }, open: { w: ["e2e4"], b: ["c7c5"] }, hi: "I didn't come here for a draw." },
  { id: "yuki", name: "Yuki", rating: 1400, tier: "Intermediate", net: 1500, temp: 0.95, bio: "Quiet positions, sharp endgames.", open: { w: ["c2c4"], b: ["e7e6"] }, hi: "Good luck." },
  { id: "nadia", name: "Nadia", rating: 1500, tier: "Intermediate", net: 1500, temp: 0.8, bio: "Knows her Caro-Kann ten moves deep.", open: { w: ["d2d4"], b: ["c7c6"] }, hi: "I prepared something for you." },
  { id: "emeka", name: "Emeka", rating: 1600, tier: "Advanced", net: 1700, temp: 0.68, bio: "Club champion. Punishes loose pieces.", hi: "Every loose piece is a gift." },
  { id: "freya", name: "Freya", rating: 1700, tier: "Advanced", net: 1700, temp: 0.52, bio: "Reads your plan before you finish it.", open: { b: ["e7e5"] }, hi: "I read three books about this opening." },
  { id: "ravi", name: "Ravi", rating: 1800, tier: "Advanced", net: 1900, temp: 0.5, bio: "Blitz specialist with a deep opening file.", open: { w: ["e2e4"], b: ["c7c5"] }, hi: "Music on. Let's play." },
  { id: "hugo", name: "Hugo", rating: 1900, tier: "Advanced", net: 1900, temp: 0.3, bio: "Forty years of tournament scars.", open: { w: ["d2d4"] }, hi: "I've seen this position before you were born." },
  { id: "zainab", name: "Zainab", rating: 2000, tier: "Advanced", net: 1900, sf: { nodes: 3000, top: 5, floor: 0.06, human: 4 }, bio: "Calculates while she smiles.", hi: "May the best plan win." },
  { id: "viktor", name: "Viktor", rating: 2200, tier: "Master", net: 1900, sf: { nodes: 12000, top: 6, floor: 0.03, human: 2.2 }, bio: "Squeezes tiny advantages for sixty moves.", open: { w: ["d2d4"], b: ["e7e6"] }, hi: "You will not enjoy the endgame." },
  { id: "mei", name: "Mei", rating: 2400, tier: "Master", net: 1900, sf: { nodes: 40000, top: 8, floor: 0.015, human: 1.1 }, bio: "Finds the quiet move nobody expects.", hi: "Show me something new." },
  { id: "okoro", name: "Prof. Okoro", rating: 2600, tier: "Master", net: 1900, sf: { nodes: 120000, top: 12, floor: 0.005, human: 0.5 }, bio: "Explains your mistake while making you resign.", hi: "Class is in session." },
  { id: "stockfish", name: "Stockfish 19", rating: 3200, tier: "Engine", engine: true, bio: "The open-source engine that beats every human alive.", hi: "Evaluating." },
];
export const TIERS = ["Beginner", "Intermediate", "Advanced", "Master", "Engine"];
export const botById = (id) => BOTS.find((b) => b.id === id) || BOTS[4];

export const PHRASES = {
  capture: ["Thanks for that.", "I'll take it.", "That was loose."], check: ["Check.", "Careful with the king."],
  lostPiece: ["Ouch. I missed that.", "Okay, that one hurt.", "You saw it. Nice."], checked: ["I'm fine. I think.", "Good check."],
  win: ["Good game! Want another?", "That was fun. Again?"], lose: ["Well played. You earned it.", "You got me. Rematch?"], draw: ["A fair result.", "Neither of us blinked."],
  declineDraw: ["I'd like to play on.", "Not yet. There's still a game here."],
};
export const say = (k) => t(PHRASES[k][(Math.random() * PHRASES[k].length) | 0]);

/* ---------- Maia worker ---------- */
let worker, seq = 0; const wait = new Map();
export function maia(net, fens, legal) {
  if (!worker) {
    worker = new Worker(new URL("./maia-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => { const w = wait.get(data.id); wait.delete(data.id); data.error ? w?.no(Error(data.error)) : w?.ok(data.policy); };
    worker.onerror = () => { for (const w of wait.values()) w.no(Error("worker")); wait.clear(); worker = null; };
  }
  return new Promise((ok, no) => { const id = ++seq; wait.set(id, { ok, no }); worker.postMessage({ id, net, fens, legal }); });
}
const uci = (m) => m.from + m.to + (m.promotion || "");
const pick = (list) => { let r = Math.random() * list.reduce((s, x) => s + x.w, 0); for (const x of list) if ((r -= x.w) <= 0) return x.move; return list[0].move; };

/** moves: verbose legal moves; fens: whole game. deps lets tests run it in Node. */
export async function chooseMove(bot, fens, moves, { policy = maia, engine, winPct, left }) {
  const fen = fens[fens.length - 1], legal = moves.map(uci);
  if (legal.length === 1) return legal[0];
  if (bot.engine) return (await engine.go({ fen, movetime: left ? Math.max(60, Math.min(900, left / 30)) : 900 })).best;
  const p = await policy(bot.net, fens, legal);
  const info = new Map(moves.map((m) => [uci(m), m])), st = bot.style || {}, ply = fens.length - 1;
  const fav = ply < 6 ? bot.open?.[ply % 2 ? "b" : "w"] || [] : [];
  if (bot.slip && Math.random() < bot.slip) return pick(p.map((x) => ({ move: x.move, w: x.p ** 0.25 + 0.04 })));
  const nudge = (u) => { const m = info.get(u); return (m.captured ? st.cap || 0 : 0) + (/[+#]/.test(m.san) ? st.check || 0 : 0) + (m.piece === "q" ? st.q || 0 : 0) + (fav.includes(u) ? 2.2 : 0); };
  if (!bot.sf || ply < 6) { // sample like a person of this level; drop moves almost nobody plays
    const T = bot.temp || 0.8, top = p[0].p, list = p.filter((x) => x.p > top * (bot.slip ? 0.002 : 0.02));
    return pick(list.map((x) => ({ move: x.move, w: Math.exp((Math.log(x.p) + nudge(x.move)) / T) })));
  }
  const { nodes, top, floor, human } = bot.sf, cand = p.filter((x, i) => i < 2 || (i < top && x.p > floor));
  const { lines } = await engine.go({ fen, nodes, multipv: cand.length, only: cand.map((c) => c.move) });
  const score = new Map(lines.map((l) => [l.pv[0], winPct(l)]));
  return cand.map((c) => ({ move: c.move, s: (score.get(c.move) ?? -50) + human * (Math.log(c.p) + nudge(c.move)) })).sort((a, b) => b.s - a.s)[0].move;
}
/** Seconds of apparent thought: quick in the opening and on forced or obvious replies, slower when it is busy. */
export function thinkTime(bot, ply, moves, last, left) {
  let sec = ply < 8 ? 0.5 + Math.random() * 0.6 : 0.7 + Math.random() * 1.5 + Math.min(moves.length, 40) / 45;
  if (moves.length === 1 || (last?.captured && moves.some((m) => m.to === last.to))) sec *= 0.55;
  if (bot.engine) sec = 0.3;
  if (left != null) sec = Math.min(sec, Math.max(0.15, left / 25000));
  return sec * 1000;
}
