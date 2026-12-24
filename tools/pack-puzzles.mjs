/* Turn Lichess puzzles (CC0) into Brilliant Chess's five small text packs.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 *   node tools/pack-puzzles.mjs file.json [more.json ...]      JSON rows {id,fen,moves,rating,themes}
 *   node tools/pack-puzzles.mjs lichess_db_puzzle.csv [--per 3000]   the official CSV
 *
 * The CSV comes from https://database.lichess.org/#puzzles (unpack the .zst first).
 * Every solution is replayed with chess.js; anything illegal is dropped.
 */
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline"; import { fileURLToPath } from "node:url";
import { Chess } from "../docs/vendor/chess.js";
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../docs/data");
const args = process.argv.slice(2), per = args.includes("--per") ? +args[args.indexOf("--per") + 1] : 1e9;
const files = args.filter((a, i) => a !== "--per" && args[i - 1] !== "--per");
export const BANDS = [0, 1000, 1400, 1800, 2200];
const bands = BANDS.map(() => []), seen = new Set(); let bad = 0;
function add(p) {
  if (seen.has(p.id)) return;
  let b = BANDS.length - 1; while (p.rating < BANDS[b]) b--;
  if (bands[b].length >= per) return;
  try {
    const c = new Chess(p.fen);
    for (const m of p.moves.split(" ")) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    if (/\bmate/.test(p.themes) && !c.isCheckmate()) throw 0;
  } catch { bad++; return; }
  seen.add(p.id); bands[b].push(p);
}
for (const f of files) {
  if (f.endsWith(".json")) {
    const j = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const x of j.puzzles || j) add({ id: x.id || x.i, fen: x.fen || x.f, moves: [].concat(x.moves || x.m).join(" "), rating: x.rating || x.r, themes: [].concat(x.themes || x.t).join(" ") });
  } else for await (const line of readline.createInterface({ input: fs.createReadStream(f) })) {
    const [id, fen, moves, rating, , pop, plays, themes] = line.split(",");
    if (+pop >= 90 && +plays >= 500) add({ id, fen, moves, rating: +rating, themes });
  }
}
const names = [...new Set(bands.flat().flatMap((p) => p.themes.split(" ")))].sort();
bands.forEach((b, i) => {
  b.sort((x, y) => (x.id < y.id ? -1 : 1));
  fs.writeFileSync(path.join(out, `puzzles-${i}.txt`), b.map((p) => [p.id, p.fen, p.moves, p.rating, p.themes.split(" ").map((t) => names.indexOf(t).toString(36)).join(" ")].join("|")).join("\n"));
});
fs.writeFileSync(path.join(out, "puzzles.json"), JSON.stringify({ source: "Lichess puzzle database, CC0 1.0", bands: BANDS, counts: bands.map((b) => b.length), themes: names }));
console.log("kept", seen.size, "dropped", bad, bands.map((b) => b.length));
