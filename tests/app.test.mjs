/* SPDX-License-Identifier: GPL-3.0-or-later */
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { Chess } from "../docs/vendor/chess.js"; import { MaiaNet, POLICY } from "../docs/js/maia-net.js"; import { BOTS, chooseMove } from "../docs/js/bots.js"; import { reviewGame } from "../docs/js/review.js"; import { winPct } from "../docs/js/engine.js"; import { nodeEngine } from "../tools/calibrate.mjs";
const file = (f) => new URL("../docs/" + f, import.meta.url), net = (r) => { const b = fs.readFileSync(file(`nets/maia-${r}.bin`)); return new MaiaNet(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const legal = (c) => c.moves({ verbose: true }).map((m) => m.lan);
test("Maia plays like people do", () => {
  assert.equal(POLICY.size, 1858); const n = net(1500), c = new Chess(), p = n.policy([c.fen()], legal(c)); assert.equal(p[0].move, "e2e4"); assert.ok(Math.abs(p.reduce((s, x) => s + x.p, 0) - 1) < 1e-5);
  const f = [c.fen()]; for (const m of ["e4", "d5", "exd5"]) { c.move(m); f.push(c.fen()); } assert.equal(n.policy(f, legal(c))[0].move, "d8d5", "sees the board correctly as Black");
});
test("every network loads and handles castling and promotion", () => { for (const r of [1100, 1300, 1500, 1700, 1900]) { const n = net(r); for (const fen of ["r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1", "8/P7/8/8/8/8/p7/k1K5 w - - 0 1", "8/P7/8/8/8/8/p5K1/k7 b - - 0 1"]) { const c = new Chess(fen), p = n.policy([fen], legal(c)); assert.equal(p.length, legal(c).length); assert.ok(p.every((x) => Number.isFinite(x.p))); } } });
test("a sample of every puzzle pack is legal and starts with the opponent", () => { const m = JSON.parse(fs.readFileSync(file("data/puzzles.json"))); m.bands.forEach((_, i) => { const l = fs.readFileSync(file(`data/puzzles-${i}.txt`), "utf8").split("\n"); assert.equal(l.length, m.counts[i]); for (let k = 0; k < l.length; k += 40) { const [, fen, mv] = l[k].split("|"), c = new Chess(fen), s = mv.split(" "); assert.equal(s.length % 2, 0); for (const u of s) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } }); });
test("every bot returns a legal move, and review finds the blunder", async () => {
  const engine = nodeEngine(), nets = {}, policy = async (r, f, l) => (nets[r] ||= net(r)).policy(f, l), c = new Chess(), fens = [c.fen()]; for (const m of ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "d3"]) { c.move(m); fens.push(c.fen()); }
  for (const b of BOTS) assert.ok(legal(c).includes(await chooseMove(b, fens, c.moves({ verbose: true }), { policy, engine, winPct })), b.id);
  const r = await reviewGame({ moves: "e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7" }, engine, { nodes: 20000 }); assert.match(r.moves[5].q, /mistake|blunder/); assert.match(r.moves[5].t[0], /This allows checkmate/); assert.equal(r.moves[5].t[1].n, 1); assert.equal(r.evals[7].over, "1–0"); engine.w.terminate();
});

test("every language is complete", async () => { const { execFileSync } = await import("node:child_process"); const { fileURLToPath } = await import("node:url"); execFileSync(process.execPath, [fileURLToPath(new URL("../tools/check-lang.mjs", import.meta.url))]); });
test("saved games are rebuilt field by field", async () => {
  const { cleanGame } = await import("../docs/js/store.js"), g = { id: "a1", ts: 5, mode: "bot", bot: "kofi", color: "w", moves: "e2e4 e7e5", result: "1-0", reason: "mate", white: { name: "A", rating: 900 }, black: { name: "B", rating: 1100 } };
  assert.equal(cleanGame(g).moves, "e2e4 e7e5"); assert.equal(cleanGame({ ...g, extra: "<script>" }).extra, undefined); assert.equal(cleanGame({ ...g, white: { rating: 1e9 } }).white.rating, 0);
  for (const bad of [{ id: "<b>" }, { moves: "e2e4;drop" }, { ts: NaN }, { result: "9-9" }, { bot: "../x" }, { startFen: "<x>" }]) assert.equal(cleanGame({ ...g, ...bad }), null);
});
test("the published hashes match the files", async () => {
  const { createHash } = await import("node:crypto"), sw = fs.readFileSync(file("sw.js"), "utf8"), core = JSON.parse(sw.match(/const core = (.*);/)[1]), pack = JSON.parse(sw.match(/const pack = (.*);/)[1]);
  for (const [f, h] of Object.entries({ ...core, ...pack })) { let b = fs.readFileSync(file(f)); if (/\.(js|css|html|json|txt|svg|webmanifest)$/.test(f)) b = Buffer.from(b.toString().replace(/\r\n/g, "\n")); assert.equal(createHash("sha256").update(b).digest("hex"), h, f + ": run node tools/build.mjs"); }
});
test("shared links survive the trip and reject tampering", async () => {
  const { pack, unpack } = await import("../docs/js/link.js"); const mk = (moves, o = {}) => ({ bot: "stockfish", color: "w", result: "1-0", reason: "mate", moves, tc: { base: 300, inc: 3 }, white: { rating: 912 }, black: { rating: 1 }, ...o });
  const c = pack.challenge(mk("e2e4 e7e5 f1c4"), "Дмитрий Александрович Константинопольский"); assert.ok(c.length <= 64, c.length); assert.match(c, /^[\w-]+$/); const u = unpack(c); assert.equal(u.bot, "stockfish"); assert.equal(u.tc, "300+3"); assert.equal(u.moves, 2); assert.match(u.name, /^Дмитрий/);
  assert.equal(unpack(pack.challenge(mk("e2e4"), "محمد")).name, "محمد"); assert.equal(unpack(pack.challenge(mk("e2e4"), "<b>x</b> t.me/spam @y")).name.match(/[<>@/.]/), null); assert.equal(unpack(pack.challenge(mk("e2e4"), "")).name, "");
  const { Chess } = await import("../docs/vendor/chess.js"); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) { const g = new Chess(), l = []; while (!g.isGameOver() && l.length < 240) { const m = g.moves({ verbose: true }), x = m[(rnd() * m.length) | 0]; l.push(x.lan); g.move(x.san); } const s = pack.game(mk(l.join(" ")), "Thobi"); assert.ok(s.length < 445); const r = unpack(s); assert.equal(r.moves, l.join(" ")); assert.equal(r.rating, 912); assert.equal(unpack(s.slice(0, -5)), null, "cut short"); assert.equal(unpack(s.slice(0, 40) + (s[40] === "A" ? "B" : "A") + s.slice(41)), null); }
  assert.deepEqual(unpack(pack.rush("3", 27, "Ana")), { kind: "beat", rush: "3", score: 27, name: "Ana" }); assert.equal(unpack(pack.puzzle("00-aB", "Ana")).id, "00-aB");
  for (const bad of ["", "x", "c1", "g1", "c1ww0010" + "3xyz", "<script>", "bot_nobody", "p_", "a".repeat(600), null]) assert.equal(unpack(bad), null);
});

/* ---------- games from other sites, in the shapes those sites document ---------- */
const { fromChesscom, fromLichess, whoIs, original } = await import("../docs/js/imports.js"), { insights, spent, annotated, forks, replay } = await import("../docs/js/review.js"), drills = await import("../docs/js/drills.js");
const fx = (f) => JSON.parse(fs.readFileSync(new URL("fixtures/" + f, import.meta.url)));
test("Chess.com archive entries become games", () => {
  const l = fx("chesscom.json").games, [a, b, c, d] = l.map((x) => fromChesscom(x, "thobi_plays"));
  assert.equal(a.color, "w"); assert.equal(a.result, "0-1"); assert.equal(a.reason, "mate"); assert.equal(a.clk.length, a.moves.split(" ").length); assert.deepEqual(a.tc, { base: 600, inc: 0 });
  assert.equal(b.color, "b"); assert.equal(b.reason, "resign"); assert.equal(c.result, "1/2-1/2"); assert.equal(c.reason, "agreed"); assert.equal(d, null, "variants are left out"); assert.equal(original(a), "https://www.chess.com/game/live/123456780");
  for (const bad of [null, {}, { ...l[0], pgn: "nonsense" }, { ...l[0], url: "javascript:alert(1)" }, { ...l[0], pgn: 5 }]) assert.equal(fromChesscom(bad, "x"), null);
});
test("Lichess lines become games", () => {
  const x = fx("lichess.json"), g = fromLichess(x, "ROOSTER983"); assert.equal(g.color, "b"); assert.equal(g.result, "1-0"); assert.equal(g.reason, "mate"); assert.equal(g.site, "lichess"); assert.equal(g.clk.length, x.moves.split(" ").length); assert.equal(g.opening, "French Defense");
  for (const bad of [{ ...x, variant: "atomic" }, { ...x, status: "aborted" }, { ...x, moves: "e4 e9" }, { ...x, id: "../x" }]) assert.equal(fromLichess(bad, "x"), null);
});
test("names are read from text and addresses", () => {
  assert.deepEqual(whoIs(" @Thobi "), { site: "", name: "Thobi" }); assert.deepEqual(whoIs("https://www.chess.com/member/Thobi"), { site: "chesscom", name: "Thobi" }); assert.deepEqual(whoIs("lichess.org/@/thobi-1"), { site: "lichess", name: "thobi-1" });
});
test("insights, practice cards and annotated PGN hold together", () => {
  const g = fromLichess(fx("lichess.json"), "rooster983"), { fens, list } = replay(g.moves), n = list.length;
  const rv = { acc: { w: 90, b: 60 }, moves: list.map((m, i) => ({ q: i === 15 || i === 17 ? "blunder" : "good", t: i === 15 ? ["This loses {piece} on {sq} after {reply}. {best} was better.", { piece: "n", sq: "d7", reply: "a3", best: "a5" }] : ["{best} was better.", { best: "a5" }], best: "a7a5", pv: ["a7a5"] })), evals: fens.map((_, i) => ({ cp: i > 15 ? 400 : 20, w: i > 15 ? 80 : 52 })) };
  const x = insights(g, fens, list, rv); assert.ok(x.moments.includes(15)); assert.ok(x.tips.length >= 1 && x.tips.length <= 3); assert.equal(x.time.length, n); assert.ok(spent(g, list).every((s) => s >= 0));
  const cards = drills.fromReview(g, fens, list, rv); assert.equal(cards.length, 2); assert.equal(cards[0].f, fens[15]); assert.equal(cards[0].w, 48);
  const p = annotated(g, '[Event "x"]', fens, list, rv), back = new Chess(); back.loadPgn(p); assert.equal(back.history().length, n);
  const f = new Chess("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1"); assert.equal(forks(f.move("Nc7+")), true); assert.equal(forks(new Chess().move("Nf3")), false);
});

/* ---------- training ---------- */
const { step: rstep, NEED, MOST } = await import("../docs/js/rating.js"), { motifs, ending } = await import("../docs/js/tactics.js"), { evidence, SKILLS } = await import("../docs/js/skills.js"), { LESSONS, OPENINGS, ENDINGS } = await import("../docs/js/lessons.js");
test("placement finds the true level, whatever the player claims", () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), E = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
  for (const [claim, truth, within] of [[2200, 800, 480], [800, 1700, 330], [1200, 1200, 200], [2200, 2200, 220]]) {
    let off = 0; for (let t = 0; t < 400; t++) { let r = claim, rd = 480, dir = 0, n = 0, w = 0, l = 0, g = 0; while (g < MOST && !(g >= NEED && w && l)) { const o = BOTS.slice().sort((a, b) => Math.abs(a.rating - r) - Math.abs(b.rating - r))[0].rating, s = rnd() < E(truth, o) ? 1 : 0, d = s ? 1 : -1; ({ r, rd } = rstep(r, rd, o, s, w && l ? 0 : d === dir ? n : 0)); n = d === dir ? n + 1 : 1; dir = d; s ? w++ : l++; g++; } off += Math.abs(r - truth); } assert.ok(off / 400 < within, `${claim} -> ${truth}: ${off / 400}`);
  }
  const calm = rstep(1500, 60, 1500, 1); assert.ok(calm.r - 1500 < 12, "a settled rating moves gently");
});
test("tactics are recognised by name", () => {
  assert.deepEqual(motifs("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", ["a1a8"]).sort(), ["backRankMate", "mateIn1"]); assert.ok(motifs("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", ["d5c7", "e8d7", "c7a8"]).includes("fork"));
  assert.ok(motifs("4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1", ["d1d5"]).includes("hangingPiece")); assert.deepEqual(motifs("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", ["e2e4"]), []); assert.equal(ending("4k3/8/8/8/8/8/4P3/R3K3 w - - 0 1"), "rookEndgame");
});
test("every lesson, opening and ending is playable", () => {
  for (const [k] of SKILLS) assert.ok(LESSONS[k], k); for (const o of OPENINGS) { const c = new Chess(); void c; for (const [n, l] of o.lines) { const d = new Chess(); assert.ok(n); for (const s of l.split(" ")) d.move(s); assert.equal(d.isCheck(), false); } }
  for (const e of ENDINGS) { const c = new Chess(e.fen); assert.equal(c.turn(), "w"); assert.ok(c.moves().length); }
});
test("a player's profile stays small enough for Telegram's storage", async () => {
  const { cleanGame } = await import("../docs/js/store.js"); assert.equal(cleanGame({ id: "a", ts: 5, mode: "bot", bot: "kofi", color: "w", moves: "", result: "*", train: true }).train, true);
  const p = { skills: Object.fromEntries(SKILLS.map(([k]) => [k, [2400, 9999, 9, 999]])), days: Object.fromEntries(Array.from({ length: 80 }, (_, i) => ["2026-01-" + i, 2400])), beaten: Object.fromEntries(BOTS.map((b) => [b.id, 999])), crowns: Object.fromEntries(BOTS.map((b) => [b.id, 3])), rush: {}, daily: {} }; assert.ok(JSON.stringify(p).length < 3700, JSON.stringify(p).length);
});
test("famous games are legal and their guessing range fits", async () => {
  const { CLASSICS } = await import("../docs/js/classics.js"); for (const g of CLASSICS) { const c = new Chess(), l = g.moves.split(" "); for (const m of l) c.move(m); assert.ok(g.from < (g.to || l.length) && (g.to || 0) <= l.length, g.id); assert.ok(c.isCheckmate() || g.id === "rotlewi", g.id); }
});
test("an unsupported Telegram language falls back to English", async () => {
  const { match, LANGS } = await import("../docs/js/i18n.js"); assert.equal(Object.keys(LANGS).length, 13);
  for (const [a, b] of [["de", "en"], ["kk", "en"], ["uz", "en"], ["be", "en"], ["", "en"], [undefined, "en"], ["pt-br", "pt"], ["PT-BR", "pt"], ["in", "id"], ["tl", "fil"], ["fil", "fil"], ["uk", "uk"], ["ur-PK", "ur"]]) assert.equal(match(a), b, String(a));
});
test("the daily log and the repetition list survive joining two devices", async () => {
  const s = await import("../docs/js/store.js"); s.write("book", { "italian:0": [2, 100], ladder: [1, 50] }); assert.equal(s.mergeTravel("book", { "italian:0": [3, 90], "caro:1": [1, 60], "<b>": [1, 1], ladder: "x" }), true);
  assert.deepEqual(s.read("book"), { "caro:1": [1, 60], "italian:0": [3, 100], ladder: [1, 50] }); assert.equal(s.mergeTravel("book", { ladder: [1, 50] }), false); assert.equal(s.mergeTravel("log", null), false);
  const full = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`2026-${String(1 + ((i / 28) | 0)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, [12, 120, 100, 14, 2400]])); assert.ok(JSON.stringify(full).length < 4096, "fits Telegram's storage: " + JSON.stringify(full).length);
});
test("every opening line and every title can be reached", async () => {
  const { lines } = await import("../docs/js/log.js"), Y = await import("../docs/js/titles.js"), { SKILLS } = await import("../docs/js/skills.js"), n = lines().length; let was = Y.title(0);
  for (const x of Y.all().slice(1)) { assert.ok(x.lines <= n && x.ends <= ENDINGS.length && (!x.skills || x.skills[0] <= SKILLS.length), x.name); assert.ok(!x.beat || BOTS.some((b) => b.rating >= x.beat && b.rating <= x.r + 200), x.name); assert.ok(x.r > was.r && x.steps > was.steps && x.beat >= was.beat && x.lines >= was.lines && x.ends >= was.ends, x.name + " is harder than " + was.name); was = x; }
  assert.equal(Y.title(Y.LAST + 7).n, 7); assert.ok(Y.title(Y.LAST + 7).steps > Y.title(Y.LAST + 6).steps, "Legend goes on for ever");
});
test("ad networks take turns, rest after failures and never vanish", async () => {
  const { rank, learn, dawn } = await import("../docs/js/mediation.js"), N = ["adsgram", "monetag", "richads"], T = 1.8e12; let s = {}, seen = [];
  for (let i = 0; i < 12; i++) { const k = rank(N, s, T, 3)[0]; seen.push(k[0]); learn(s, k, "done", T + i, undefined, 3); } assert.equal(seen.join(""), "aaammmrrraaa", "three views each, in turn");
  s = {}; learn(s, "adsgram", "none", T); assert.equal(rank(N, s, T, 3)[0], "monetag"); assert.equal(rank(N, s, T, 3).at(-1), "adsgram", "a resting network is still the last resort"); assert.notEqual(rank(N, s, T + 61e3, 3).at(-1), undefined);
  for (let i = 0; i < 9; i++) learn(s, "adsgram", "fault", T); assert.ok(s.adsgram.rest - T <= 45 * 60e3, "the rest has an upper limit"); learn(s, "adsgram", "skip", T); assert.equal(s.adsgram.rest, 0);
  s = {}; learn(s, "monetag", "done", T, 0.004); assert.equal(rank(["monetag", "richads"], s, T, 3)[0], "monetag"); learn(s, "monetag", "done", T, 0.001); assert.equal(rank(["monetag", "richads"], s, T, 3)[0], "richads", "a fallen price ends the turn early");
  const d = dawn(s); assert.equal(d.monetag.n, 0); assert.equal(d.monetag.ask, 1);
});
test("reward sizes are the same in the app and the Worker", async () => { const { CONFIG } = await import("../docs/js/config.js"), { KINDS } = await import("../worker/src/ledger.mjs"); for (const [k, v] of Object.entries(CONFIG.ads.placements)) assert.equal(KINDS[k], v.grant, k); });
