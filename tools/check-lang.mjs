/* Lists every phrase the app shows and reports any that a language is missing, or whose {values} differ.
 * SPDX-License-Identifier: GPL-3.0-or-later      node tools/check-lang.mjs [--list] */
import fs from "node:fs"; import { QUALITY, PIECE_SETS } from "../docs/js/art.js"; import { BOTS, TIERS, PHRASES } from "../docs/js/bots.js"; import { LANGS } from "../docs/js/i18n.js"; import { LESSONS, OPENINGS, ENDINGS } from "../docs/js/lessons.js"; import { GROUPS } from "../docs/js/skills.js";
const dir = new URL("../docs/js/", import.meta.url), keys = new Set(), add = (...a) => a.flat().forEach((k) => k && keys.add(k));
const src = Object.fromEntries([...fs.readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => [f, new URL(f, dir)]), ...fs.readdirSync(new URL("screens/", dir)).map((f) => ["screens/" + f, new URL("screens/" + f, dir)])].map(([f, u]) => [f, fs.readFileSync(u, "utf8")]));
const S = '"((?:[^"\\\\]|\\\\.)*)"', un = (s) => JSON.parse('"' + s + '"');
for (const [f, s] of Object.entries(src)) {
  if (f === "i18n.js" || f === "engine.js") continue;
  /* any string inside a t(...) or tr(...) call, including both sides of a ? : and {map}[key] choices */
  for (const m of s.matchAll(/\b(?:t|tr|sw|head|ask|err|fail|finish)\(/g)) { let d = 1, i = m.index + m[0].length, st = i; for (; i < s.length && d; i++) { if (s[i] === '"') { for (i++; s[i] !== '"'; i++) if (s[i] === "\\") i++; } else if (s[i] === "(") d++; else if (s[i] === ")") d--; } for (const q of s.slice(st, i).matchAll(new RegExp(S, "g"))) { const v = un(q[1]); if (/^[A-Z{].*[a-z]/.test(v) || /^\{/.test(v) || v === "accuracy") keys.add(v); } }
  if (f === "review.js") for (const q of s.matchAll(new RegExp(S, "g"))) { const v = un(q[1]); if (/^[A-Z{].* .*[.]$/.test(v) || / level$/.test(v)) keys.add(v); }
}
const grab = (f, a, b) => { const s = src[f], i = s.indexOf(a), part = s.slice(i, s.indexOf(b, i)); for (const q of part.matchAll(new RegExp(S, "g"))) { const v = un(q[1]); if (/^[A-Z]/.test(v)) keys.add(v); } };
grab("nav.js", "const TABS", "]];"); grab("screens/games.js", "const WHY", "};"); grab("screens/train.js", "const NAMES", "};"); add(Object.values(LESSONS), OPENINGS.map((x) => x.idea), ENDINGS.flatMap((x) => [x.name, x.tip]), GROUPS.map((x) => x[1])); add("fetching games…", "not fetched yet", "Finish round", "From memory", "Again", "Restart", "First", "Try again", "Done", "Back to game", "Flip"); grab("puzzles.js", "export const THEMES", "];\n"); grab("screens/you.js", "const L = ", "]];"); grab("config.js", "placements", "},\n    },");
for (const [f, a] of [["screens/puzzle.js", "buttons(["], ["screens/review.js", "tools(["], ["screens/drill.js", "tools(["], ["screens/train.js", "tools(["]]) for (const p of src[f].split(a).slice(1)) for (const q of p.slice(0, p.indexOf("]])") > 0 ? Math.min(p.indexOf("]])"), 420) : 420).matchAll(/", "([A-Z][a-z][A-Za-z ]+)"/g)) keys.add(q[1]);
const { REASONS_TEXT, BOARD_NAMES } = { REASONS_TEXT: [...src["ui.js"].match(/const REASON = \{(.*?)\}/s)[1].matchAll(new RegExp(S, "g"))].map((m) => m[1]), BOARD_NAMES: [...src["board.js"].matchAll(/name: "([^"]+)"/g)].map((m) => m[1]) };
add(REASONS_TEXT, BOARD_NAMES, TIERS, Object.values(QUALITY).map((q) => q.label), Object.values(PIECE_SETS).map((p) => p.name), Object.values(PHRASES).flat(), ["Quick", "Standard", "Deep", "Skip", "Leave", "Flip", "Back to game", "Pawn", "Knight", "Bishop", "Rook", "Queen", "King", "Opening", "Middlegame", "Endgame", "for a win", "As White", "As Black", "obj.p", "obj.n", "obj.b", "obj.r", "obj.q"]);
for (const k of ["Telegram Premium", "Telegram", "PGN", "FEN", "Shift", "GPL-3.0"]) keys.delete(k); for (const k of keys) if (/^(You: |SHA|Content|TELEGRAM|NO_|SDK|OFFLINE|SKIPPED|PENDING|BUSY|SERVER)/.test(k) || k.includes("http") || k.includes("</")) keys.delete(k);
if (process.argv.includes("--list")) { console.log([...keys].join("\n")); process.exit(); }
let bad = 0; const vars = (s) => [...String(typeof s === "object" ? s.other : s).matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
for (const l of Object.keys(LANGS).filter((x) => x !== "en")) {
  const D = (await import(`../docs/js/lang/${l}.js`)).default, miss = [...keys].filter((k) => D[k] === undefined), extra = Object.keys(D).filter((k) => !["names", "bots"].includes(k) && !keys.has(k)), off = [...keys].filter((k) => D[k] !== undefined && /\{/.test(k) && vars(D[k]) !== vars(k));
  const noBot = BOTS.filter((b) => !D.bots?.[b.id]?.[1]).map((b) => b.id); bad += miss.length + off.length + noBot.length;
  console.log(l, "phrases", Object.keys(D).length - 2, "missing", miss.length, "value mismatch", off.length, "bots missing", noBot.length); if (miss.length) console.log("  missing:", l === "ru" ? miss.join("\n") : miss.length); if (off.length) console.log("  mismatch:", off); if (extra.length) console.log("  unused:", extra);
}
process.exit(bad ? 1 : 0);
