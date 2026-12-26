/* The practice deck: positions from the player's own games where a better move was missed. Each one comes back
 * after a day, then three, seven and twenty-one, until it has been solved four times. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import { hit } from "./quests.js"; import { winPct } from "./engine.js"; import { Chess } from "../vendor/chess.js";
const DAY = 864e5, STEPS = [1, 3, 7, 21], MAX = 240, WRONG = new Set(["mistake", "miss", "blunder"]);
const FEN = /^[rnbqkpRNBQKP1-8/]{15,90} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d{1,3} \d{1,4}$/, UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const ok = (d) => d && typeof d.id === "string" && typeof d.g === "string" && FEN.test(d.f) && UCI.test(d.b) && Array.isArray(d.pv) && d.pv.every((u) => UCI.test(u)) && typeof d.m === "string" && d.m.length < 12 && WRONG.has(d.q) && Number.isFinite(d.due) && Number.isFinite(d.w);
export const deck = () => { const l = store.read("drills", []); return Array.isArray(l) ? l.filter(ok) : []; };
/** Every mistake one side made in a reviewed game. */
export function fromReview(g, fens, list, rv) {
  return rv.moves.map((r, i) => ({ r, i })).filter(({ r, i }) => list[i].color === g.color && WRONG.has(r.q) && UCI.test(r.best || "")).map(({ r, i }) => {
    const w = list[i].color === "w" ? rv.evals[i].w : 100 - rv.evals[i].w, p = list[i - 1];
    return { id: `${g.id}:${i}`, g: g.id, i, f: fens[i], b: r.best, pv: (r.pv || [r.best]).slice(0, 8), m: list[i].san, q: r.q, w: Math.round(w * 10) / 10, last: p ? p.from + p.to : "", foe: String(g[g.color === "w" ? "black" : "white"]?.name || "").slice(0, 40), due: Date.now(), n: 0 };
  });
}
/** Adds a game's mistakes. Hopeless positions teach little, so they stay out. */
export function add(items) { const old = deck(), have = new Set(old.map((d) => d.id)), fresh = items.filter((d) => d.w > 12 && !have.has(d.id)); if (fresh.length) store.write("drills", [...fresh, ...old].slice(0, MAX)); return fresh.length; }
export const due = () => deck().filter((d) => d.due <= Date.now()).sort((a, b) => a.due - b.due);
export function mark(id, right) {
  if (right) hit("fix");
  const l = deck(), d = l.find((x) => x.id === id); if (!d) return; if (right) d.n++; else d.n = 0;
  store.write("drills", d.n >= STEPS.length ? l.filter((x) => x !== d) : l.map((x) => (x === d ? { ...d, due: Date.now() + (right ? STEPS[d.n] : 1) * DAY - 36e5 } : x)));
}
export const forget = (gid) => store.write("drills", deck().filter((d) => d.g !== gid));
/** Is this move as good as the best one, near enough? m: the move played, d: the drill. */
export async function good(engine, m, best, before, nodes = 120000) {
  if (m.lan === best || m.san.includes("#")) return true; const c = new Chess(m.after); if (c.isGameOver()) return before < 53;
  const e = await engine.go({ fen: m.after, nodes }); return !!e?.lines[0] && 100 - winPct(e.lines[0]) > before - 3;
}
