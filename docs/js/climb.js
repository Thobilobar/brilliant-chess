/* The Climb: floor after floor of games with a twist, three hearts, and no end. A run is kept until it is over, however long
 * that takes, and each floor is fixed by the run's number, so coming back shows the same tower. Games here never touch the
 * rating. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { BOTS } from "./bots.js"; import { OPENINGS, ENDINGS } from "./lessons.js"; import { Chess } from "../vendor/chess.js"; import { rng, hit } from "./quests.js"; import { earn } from "./wallet.js";
export const HEARTS = 3, PAY = { floor: 5, boss: 20 };
export const run = () => { const c = store.read("climb", null); return c && c.floor >= 1 && c.seed ? c : null; };
const save = (c) => { store.write("climb", c); return c; };
export const begin = () => save({ seed: Date.now().toString(36), floor: 1, hearts: HEARTS, base: Math.max(400, store.profile.bot - 250), used: false, over: false });
const near = (r) => BOTS.reduce((a, b) => (Math.abs(b.rating - r) < Math.abs(a.rating - r) ? b : a));
const ODDS = [["n", 300], ["r", 500], ["q", 900]], WINS = ENDINGS.filter((e) => e.goal === "win");
/** What waits on floor n: { n, kind, bot, color, startFen?, piece?, name? } */
export function floor(c, n) {
  const r = rng(c.seed + ":" + n), want = c.base + n * 45, kind = n % 5 === 0 ? "boss" : ["duel", "opening", "odds", "ending"][(n % 5) - 1], color = r() < 0.5 ? "w" : "b";
  if (kind === "opening") { const l = OPENINGS.filter((o) => o.from <= want + 200), o = l[(r() * l.length) | 0], x = o.lines[(r() * o.lines.length) | 0], m = x[1].split(" "), g = new Chess(); for (const s of m.slice(0, m.length - (m.length % 2))) g.move(s); return { n, kind, bot: near(want).id, color: o.side, startFen: g.fen(), name: o.name }; }
  if (kind === "odds") { const l = ODDS.filter((_, i) => i < 1 + Math.floor(n / 5)), [piece, plus] = l[(r() * l.length) | 0], g = new Chess(), foe = color === "w" ? "b" : "w", y = foe === "w" ? 1 : 8; g.remove({ n: "b", r: "a", q: "d" }[piece] + y); let fen = g.fen(); if (piece === "r") fen = fen.replace(foe === "w" ? "KQkq" : "KQkq", foe === "w" ? "Kkq" : "KQk"); return { n, kind, bot: near(want + plus).id, color, startFen: fen, piece }; }
  if (kind === "ending") { const l = WINS.filter((e) => e.from <= want + 100), e = l[(r() * l.length) | 0]; return { n, kind, bot: near(want).id, color: e.fen.split(" ")[1], startFen: e.fen, name: e.name, id: e.id }; }
  return { n, kind, bot: near(kind === "boss" ? want + 150 : want).id, color };
}
export const pays = (n) => (n % 5 ? PAY.floor : PAY.boss);
/** A game on the current floor is over. score: 1, 0.5 or 0 for the player. */
export function result(n, score) {
  const c = run(); if (!c || c.over || c.floor !== n) return null; const f = floor(c, n), won = score === 1;
  if (won) { c.floor++; const p = store.profile; if (n > p.climb) { p.climb = n; store.saveProfile(); } save(c); const coins = earn(pays(n)); hit("climb"); return { won, coins, hearts: c.hearts, n }; }
  if (score === 0 || f.kind === "ending") c.hearts--; if (c.hearts < 1) c.over = true; save(c); return { won, hearts: c.hearts, over: c.over, again: !c.used, tie: score === 0.5, n };
}
/** Once per run, a last heart. */
export function revive() { const c = run(); if (!c?.over || c.used) return false; save({ ...c, hearts: 1, over: false, used: true }); return true; }
