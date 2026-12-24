/* Build docs/data/openings.json from lichess-org/chess-openings (CC0).
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Usage: node tools/pack-openings.mjs <folder with a.tsv..e.tsv> */
import fs from "node:fs"; import { Chess } from "../docs/vendor/chess.js"; import { posKey } from "../docs/js/openings.js";
const names = [], pos = new Map();
for (const f of "abcde") for (const line of fs.readFileSync(`${process.argv[2]}/${f}.tsv`, "utf8").trim().split("\n").slice(1)) {
  const [eco, name, pgn] = line.split("\t"); const c = new Chess(); c.loadPgn(pgn);
  names.push(eco + " " + name);
  const h = c.history({ verbose: true });
  h.forEach((m, i) => { const k = posKey(m.after); if (i === h.length - 1) pos.set(k, names.length - 1); else if (!pos.has(k)) pos.set(k, -1); });
}
fs.writeFileSync(new URL("../docs/data/openings.json", import.meta.url), JSON.stringify({ source: "lichess-org/chess-openings, CC0 1.0", names, pos: [...pos].map(([k, i]) => k + (i < 0 ? "" : ":" + i.toString(36))).join(" ") }));
console.log(names.length, "names", pos.size, "positions");
