/* First run, first steps, knowing the player, packing. SPDX-License-Identifier: GPL-3.0-or-later */
import test from "node:test"; import assert from "node:assert/strict"; globalThis.dispatchEvent ||= () => true; globalThis.addEventListener ||= () => {};
import fs from "node:fs"; import { Chess } from "../docs/vendor/chess.js"; import * as store from "../docs/js/store.js"; import * as M from "../docs/js/me.js"; import * as R from "../docs/js/rating.js"; import { pack, unpack } from "../docs/js/pack.js";
/* The screens need a page, so their tables are read from the source. */
const table = (file, name) => { const s = fs.readFileSync(new URL(`../docs/js/screens/${file}.js`, import.meta.url), "utf8"), i = s.indexOf(`export const ${name} = `) + `export const ${name} = `.length; return new Function("return " + s.slice(i, s.indexOf(";\n", i)))(); };
const now = Date.now(), games = (r) => r.map((result, i) => ({ id: "g" + i, bot: "kofi", color: "w", result, ts: now - i * 6e5 }));
test("the first position is really won, and in no fewer moves than promised", () => {
  const mates = (c) => c.moves().filter((m) => { const d = new Chess(c.fen()); d.move(m); return d.isCheckmate(); });
  for (const [k, [fen, line]] of Object.entries(table("start", "FIRST"))) { const c = new Chess(fen); assert.equal(c.turn(), "w", k); if (line.length > 1) assert.equal(mates(c).length, 0, k); for (const m of line) { if (c.turn() === "b") assert.equal(c.moves().length, 1, "the reply is forced"); c.move({ from: m.slice(0, 2), to: m.slice(2, 4) }); } assert.ok(c.isCheckmate(), k); }
});
test("every one of the first steps can be done", () => {
  const S = table("basics", "STEPS"); assert.equal(S.length, 12);
  for (const s of S) if (s.fen) { const c = new Chess(s.fen); assert.ok(c.moves({ verbose: true }).some((m) => { const d = new Chess(s.fen); d.move(m); return s.goal(m, d); }), s.name); } else assert.ok(s.stars.length === 3 && !s.stars.includes(s.at), s.name);
});
test("a run of losses brings gentler opponents, a run of wins bolder ones, and old results do not count", () => {
  assert.equal(M.run(games(["0-1", "0-1", "0-1", "1-0"]), now), -3); assert.equal(M.run(games(["1-0", "1-0", "1/2-1/2"]), now), 2); assert.equal(M.run(games(["0-1", "0-1"]), now + 864e5), 0);
  assert.equal(M.lean(-1), 0); assert.equal(M.lean(2), 0); assert.ok(M.lean(-3) < M.lean(-2) && M.lean(-2) < 0); assert.ok(M.lean(4) > M.lean(3) && M.lean(3) > 0); assert.equal(M.lean(-50), M.lean(-4)); assert.equal(M.lean(50), M.lean(5));
});
test("days away are counted by the calendar, and a clock set back does no harm", () => {
  const d = (n) => new Date(2026, 5, n, 9).getTime(); store.write("me", {}); assert.equal(M.arrive(d(1)), 0); assert.equal(M.arrive(d(1) + 3600e3), 0); assert.equal(M.arrive(d(2)), 0); assert.equal(M.arrive(d(9)), 6); assert.equal(M.away(), 6); assert.equal(M.arrive(d(3)), 0);
  store.write("me", { day: "rubbish" }); assert.equal(M.arrive(d(4)), 0);
});
test("what is skipped is offered less, never for good", () => {
  store.write("taste", {}); M.taste("rush", false); assert.ok(!M.dislikes("rush")); M.taste("rush", false); assert.ok(M.dislikes("rush")); M.fade(); assert.ok(!M.dislikes("rush")); store.write("taste", { rush: "x" }); assert.ok(!M.dislikes("rush")); M.taste("rush", true); assert.ok(!M.dislikes("rush"));
});
test("a long break makes the rating less sure, never different", () => {
  const p = { bot: 1200, rd: 60, placed: true, botGames: 40, pg: 40 }; assert.ok(!R.rest({ ...p }, 5)); const q = { ...p }; assert.ok(R.rest(q, 60)); assert.ok(q.rd > 60 && q.rd <= 130); assert.equal(q.bot, 1200);
});
test("the backup code survives a trip and refuses rubbish", async () => {
  const o = { p: { bot: 1333 }, name: "Тест ✓ فارسی", l: Array.from({ length: 900 }, (_, i) => i) }, s = await pack(o); assert.deepEqual(await unpack(s), o); assert.deepEqual(await unpack("  " + s.replace(/(.{60})/g, "$1\n")), o);
  for (const x of ["", "hello", "z", "zAAAA", s.slice(0, -20), s.slice(0, 50) + "AAAA" + s.slice(54), "j" + btoa("[1]"), "j" + btoa("5"), null, {}]) assert.equal(await unpack(x), null);
  assert.equal(await unpack(await pack({ a: "x".repeat(4e6) })), null, "a bomb is refused");
});
test("no comment hides code", () => { // a remark at the end of a line must not be followed by statements
  const dir = new URL("../docs/js/", import.meta.url), bad = []; for (const f of fs.readdirSync(dir, { recursive: true })) if (/\.js$/.test(f) && !/^(lang|art|pieces|boards)/.test(f)) fs.readFileSync(new URL(f, dir), "utf8").split("\n").forEach((l, i) => { const m = l.match(/(?:^|[\s;{}])\/\/ (.*)$/); if (m && /\b(const|let|return|if) ?[({\w]+.*[;{]|=> |\); |;\s*}/.test(m[1])) bad.push(`${f}:${i + 1} ${m[1].slice(0, 90)}`); }); assert.deepEqual(bad, []);
});
