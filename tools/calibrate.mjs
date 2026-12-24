/* Bot ladder check: plays the bots against each other in Node and reviews the games, to confirm
 * that each step up is really stronger and to see how review accuracy tracks strength.
 * SPDX-License-Identifier: GPL-3.0-or-later      node tools/calibrate.mjs [games per pair] [first] [last]
 * node tools/calibrate.mjs strength [games] [first] [step]   average move quality per bot, for level() in review.js */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { Chess } from "../docs/vendor/chess.js"; import { MaiaNet } from "../docs/js/maia-net.js"; import { BOTS, chooseMove } from "../docs/js/bots.js"; import { Engine, winPct } from "../docs/js/engine.js"; import { reviewGame } from "../docs/js/review.js";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../docs");
export function nodeEngine() {
  const js = path.join(root, "vendor/stockfish/stockfish-19-lite-single.js");
  return new Engine(() => { const { spawn } = createRequire(import.meta.url)("node:child_process"); const p = spawn(process.execPath, [js], { stdio: ["pipe", "pipe", "ignore"] }); const w = { postMessage: (s) => p.stdin.write(s + "\n"), terminate: () => p.kill() }; let buf = ""; p.stdout.on("data", (d) => { buf += d; const l = buf.split("\n"); buf = l.pop(); l.forEach((x) => w.onmessage({ data: x.trim() })); }); return w; });
}
const nets = {}; const net = (r) => (nets[r] ||= (() => { const b = fs.readFileSync(path.join(root, `nets/maia-${r}.bin`)); return new MaiaNet(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); })());
const policy = async (r, fens, legal) => net(r).policy(fens, legal);
const main = process.argv[1] === fileURLToPath(import.meta.url);
async function playGame(white, black, engine, max = 240) { const c = new Chess(), fens = [c.fen()], ms = []; while (!c.isGameOver() && ms.length < max) { const u = await chooseMove(c.turn() === "w" ? white : black, fens, c.moves({ verbose: true }), { policy, engine, winPct }); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); ms.push(u); fens.push(c.fen()); } return ms.join(" "); }
if (main && process.argv[2] === "strength") {
  const N = +process.argv[3] || 4, engine = nodeEngine();
  for (let i = +process.argv[4] || 0; i < BOTS.length; i += +process.argv[5] || 1) { const v = []; for (let g = 0; g < N; g++) { const r = await reviewGame({ moves: await playGame(BOTS[i], BOTS[i], engine, 120) }, engine, { nodes: 60000 }); v.push(...[r.str.w, r.str.b].filter((x) => x != null)); } console.log(BOTS[i].rating, (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1), v.map((x) => Math.round(x)).join(" ")); }
  process.exit(0);
}
if (main) {
  const N = +process.argv[2] || 10, a = +process.argv[3] || 0, b = +process.argv[4] || BOTS.length - 2, engine = nodeEngine(), acc = {};
  for (let i = a; i < b; i++) {
    const lo = BOTS[i], hi = BOTS[i + 1]; let s = 0, plies = 0;
    for (let g = 0; g < N; g++) {
      const c = new Chess(), fens = [c.fen()], ms = [];
      while (!c.isGameOver() && ms.length < 240) { const bot = (c.turn() === "w") === (g % 2 === 0) ? hi : lo; const u = await chooseMove(bot, fens, c.moves({ verbose: true }), { policy, engine, winPct }); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); ms.push(u); fens.push(c.fen()); }
      let r = c.isCheckmate() ? ((c.turn() === "b") === (g % 2 === 0) ? 1 : 0) : 0.5;
      if (!c.isGameOver()) { const e = await engine.go({ fen: c.fen(), nodes: 50000 }), w = winPct(e.lines[0]), hiToMove = (c.turn() === "w") === (g % 2 === 0); r = w > 80 ? +hiToMove : w < 20 ? +!hiToMove : 0.5; }
      s += r; plies += ms.length;
      if (g < 6) { const rv = await reviewGame({ moves: ms.join(" ") }, engine, { nodes: 40000 }); (acc[hi.id] ||= []).push(g % 2 === 0 ? rv.acc.w : rv.acc.b); (acc[lo.id] ||= []).push(g % 2 === 0 ? rv.acc.b : rv.acc.w); }
    }
    console.log(`${hi.name} ${hi.rating} vs ${lo.name} ${lo.rating}: ${s}/${N}  avg ${Math.round(plies / N)} plies`);
  }
  for (const [k, v] of Object.entries(acc)) console.log(k, "accuracy", (v.reduce((x, y) => x + y, 0) / v.length).toFixed(1), v.map((x) => Math.round(x)).join(" "));
  process.exit(0);
}
