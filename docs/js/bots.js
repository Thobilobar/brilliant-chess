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
/* What each character says in their own way: after winning, after losing, taking a piece, losing one, giving check. */
export const LINES = {
  tobi: ["Did I win? I won!", "Nice! Teach me that trick.", "Is this piece free? Thanks!", "Oh no, I forgot about that one.", "Check! I think."],
  lena: ["Too fast for you?", "I moved too quickly. Again!", "Snap! Mine.", "Oops. I never looked.", "Check, your turn, hurry!"],
  marco: ["My famous attack never gets old.", "You stopped my attack? Respect.", "One step closer to your king.", "Who needs that piece anyway?", "Check! Here I come."],
  amara: ["That was a lovely game.", "You really earned that one.", "I'll keep this one safe.", "I was careful, just not careful enough.", "Check. Mind your king."],
  kofi: ["I traded my way to victory.", "You kept the better pieces. Well done.", "A fair trade, for me.", "You got the better deal this time.", "Check. Want to trade?"],
  sana: ["Patience pays.", "You had more patience than I did.", "I waited for this.", "That was not in my plan.", "Check. No rush."],
  diego: ["Attack wins games!", "What a fight! One more?", "Charge!", "I can still attack without it.", "Check! Feel the heat."],
  yuki: ["Thank you for the game.", "Quietly done. I'm impressed.", "As expected.", "Hm. I missed that.", "Check."],
  nadia: ["I know this position by heart.", "I'll study this game tonight.", "My notes said you'd allow this.", "That wasn't in my notes.", "Check, straight from my notes."],
  emeka: ["That's how champions do it.", "The club will hear about this. Great game.", "Loose pieces fall.", "You punished me. Fair enough.", "Check. Stay sharp."],
  freya: ["I saw the end ten moves ago.", "I read your plan, but too late.", "Page one: protect your pieces.", "A plot twist. Interesting.", "Check. Turn the page."],
  ravi: ["Good rhythm today.", "You played the better tune.", "Right on the beat.", "I missed a beat there.", "Check. Turn it up."],
  hugo: ["Experience still counts.", "You remind me of myself when I was young.", "An old trick, my friend.", "My eyes aren't what they were.", "Check. I've done this a few times."],
  zainab: ["The plan worked. Thank you for the game.", "Your plan was better. Beautiful.", "I counted on that.", "A small slip. Let me think again.", "Check. Still smiling?"],
  viktor: ["One small advantage was enough.", "You did not blink. Good.", "Thank you. That is all I need.", "A mistake. It will not happen again.", "Check. It gets worse."],
  mei: ["Did you see the quiet move?", "You showed me something new.", "Nobody expects that one.", "Ooh. I like that idea.", "Check. Surprised?"],
  okoro: ["Today's lesson: every move matters.", "Top marks. Class dismissed.", "Note this down, please.", "Excellent. You did your homework.", "Check. Pay attention, please."],
  stockfish: ["Result as calculated.", "Unexpected result. Recalculating.", "Material gained.", "Evaluation updated.", "Check."],
};
const OWN = ["win", "lose", "capture", "lostPiece", "check"], spoken = new Map();
/** A line for the moment. The character's own line usually comes first, but not twice within a few minutes. */
export function say(k, id, now = Date.now()) {
  const own = LINES[id]?.[OWN.indexOf(k)], key = id + k; if (own && now - (spoken.get(key) ?? -1e12) > 4 * 60e3 && Math.random() < 0.8) { spoken.set(key, now); return t(own); }
  return t(PHRASES[k][(Math.random() * PHRASES[k].length) | 0]);
}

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
export async function chooseMove(bot, fens, moves, { policy = maia, engine, winPct, left, note }) {
  const fen = fens[fens.length - 1], legal = moves.map(uci);
  if (legal.length === 1) return legal[0];
  if (bot.engine) return (await engine.go({ fen, movetime: left ? Math.max(60, Math.min(900, left / 30)) : 900 })).best;
  const p = await policy(bot.net, fens, legal), seen = (u, slip) => { note?.({ p: p.find((x) => x.move === u)?.p ?? 0, spread: -p.reduce((s, x) => s + (x.p > 0 ? x.p * Math.log(x.p) : 0), 0), slip }); return u; };
  const info = new Map(moves.map((m) => [uci(m), m])), st = bot.style || {}, ply = fens.length - 1;
  const fav = ply < 6 ? bot.open?.[ply % 2 ? "b" : "w"] || [] : [];
  if (bot.slip && Math.random() < bot.slip) return seen(pick(p.map((x) => ({ move: x.move, w: x.p ** 0.25 + 0.04 }))), true);
  const nudge = (u) => { const m = info.get(u); return (m.captured ? st.cap || 0 : 0) + (/[+#]/.test(m.san) ? st.check || 0 : 0) + (m.piece === "q" ? st.q || 0 : 0) + (fav.includes(u) ? 2.2 : 0); };
  if (!bot.sf || ply < 6) { // sample like a person of this level; drop moves almost nobody plays
    const T = bot.temp || 0.8, top = p[0].p, list = p.filter((x) => x.p > top * (bot.slip ? 0.002 : 0.02));
    return seen(pick(list.map((x) => ({ move: x.move, w: Math.exp((Math.log(x.p) + nudge(x.move)) / T) }))));
  }
  const { nodes, top, floor, human } = bot.sf, cand = p.filter((x, i) => i < 2 || (i < top && x.p > floor));
  const { lines } = await engine.go({ fen, nodes, multipv: cand.length, only: cand.map((c) => c.move) });
  const score = new Map(lines.map((l) => [l.pv[0], winPct(l)]));
  return seen(cand.map((c) => ({ move: c.move, s: (score.get(c.move) ?? -50) + human * (Math.log(c.p) + nudge(c.move)) })).sort((a, b) => b.s - a.s)[0].move);
}
/** When a character's own network cannot be used (not downloaded yet, no memory): the engine looks at several moves and the
 *  weaker the character, the more often a worse one is played. Never the full engine against a beginner. */
export async function standIn(bot, fen, moves, { engine, winPct }) {
  if (moves.length === 1) return uci(moves[0]); if (Math.random() < Math.max(0, (900 - bot.rating) / 2200)) return uci(moves[(Math.random() * moves.length) | 0]);
  const { best, lines } = await engine.go({ fen, nodes: 6000, multipv: Math.min(8, moves.length) }), l = lines.filter((x) => x?.pv?.[0]).map((x) => ({ move: x.pv[0], s: winPct(x) })); if (l.length < 2) return best;
  const top = Math.max(...l.map((x) => x.s)), T = Math.max(0.8, 16 * 2 ** ((400 - bot.rating) / 450)); return pick(l.map((x) => ({ move: x.move, w: Math.exp((x.s - top) / T) })));
}
/* How long a bot thinks. People do not take the same time for every move: they play known openings and recaptures at once,
 * look longer when several moves seem possible, stop short when the other side surprises them, hurry when the clock runs
 * down, and pick up some of the other player's rhythm. All of that is imitated here; nothing waits for a fixed number.
 *
 *   PACE   how fast this character plays by nature (1 is average)
 *   mind   what chooseMove noticed: how likely people play the chosen move (p), how open the position is (spread), a slip
 *   clock  {left, inc, base, theirs}, in milliseconds, or null when there is no clock
 *   tempo  the average time the player has been taking lately, in milliseconds, or 0
 *   shock  the player's last move was one that few people would expect */
const PACE = { lena: 0.6, stockfish: 0.45, viktor: 1.25, okoro: 1.15, mei: 1.1, zainab: 0.95 };
const bell = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / 0.7071; }; // near enough to a normal spread
const between = (a, x, b) => Math.max(a, Math.min(b, x));
export function thinkTime(bot, { ply, moves, last, mind = {}, clock = null, tempo = 0, shock = false, men = 32 }) {
  const pace = PACE[bot.id] || 0.85 + (([...bot.id].reduce((s, c) => s + c.charCodeAt(0), 0) % 7) * 0.05), only = moves.length === 1, back = last?.captured && moves.some((m) => m.to === last.to), open = ply < 10;
  let sec = open ? 1.1 : 2.3; // an ordinary move in a game without a clock
  if (clock) { const n = Math.max(16, 42 - ply / 2), share = clock.left / 1000 / n + (clock.inc / 1000) * 0.7; sec = open ? Math.min(2.2, share * 0.3) : Math.min(4.2, share * 0.58); } // nobody wants to watch a bot think for a minute, however long the game
  /* How hard is this one? */
  const spread = mind.spread ?? 1.6; let k = between(0.45, 0.4 + spread * 0.38, 1.7);
  if (only) k = 0.25; else if (back && (mind.p ?? 0.5) > 0.35) k = Math.min(k, 0.45); else if (mind.p > 0.75) k = Math.min(k, 0.55); else if (mind.p != null && mind.p < 0.12 && !mind.slip) k *= 1.25;
  if (mind.slip) k *= 0.6; if (shock && !only && !open) k *= 1.35; if (men < 9) k *= 0.75;
  sec *= k * pace * Math.exp(bell() * 0.38); if (!only && !open && spread > 1.9 && Math.random() < 0.07) sec *= 1.9; // now and then a real think
  if (tempo) sec *= between(0.72, (tempo / 1000 / 5) ** 0.22, 1.25);
  let low = 0.42, high = clock ? 9 : 6.5;
  if (clock) {
    const left = clock.left / 1000, theirs = (clock.theirs ?? clock.left) / 1000; high = Math.min(high, Math.max(0.5, left * 0.09 + (clock.inc / 1000) * 0.8));
    if (theirs < 15 && left > theirs * 2) sec *= 0.75; if (left < theirs * 0.5) sec *= 0.8;
    if (left < 30) sec *= between(0.25, left / 30, 1); if (left < 20) low = between(0.12, left / 48, 0.42); // hands move faster than thoughts now
  }
  return between(low, sec, Math.max(low, high)) * 1000;
}
