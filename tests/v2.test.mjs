/* Quests, coins, The Climb, ad pacing and the coach's report. SPDX-License-Identifier: GPL-3.0-or-later */
import test from "node:test"; import assert from "node:assert/strict"; globalThis.dispatchEvent ||= () => true;
import { Chess } from "../docs/vendor/chess.js"; import * as store from "../docs/js/store.js"; import * as W from "../docs/js/wallet.js"; import * as Q from "../docs/js/quests.js"; import * as C from "../docs/js/climb.js"; import * as P from "../docs/js/pacing.js"; import { read } from "../docs/js/insights.js"; import { CONFIG } from "../docs/js/config.js"; import { BOARDS } from "../docs/js/board.js"; import { PIECE_SETS } from "../docs/js/art.js"; import { BOTS } from "../docs/js/bots.js";
test("a day deals one quest of each kind, and pays once", () => {
  for (let i = 0; i < 60; i++) { const l = Q.deal("2027-01-" + i, { mistakes: i % 3 }); assert.deepEqual(l.map((x) => Q.GOALS[x.m][0]), ["play", "solve", "learn"]); if (i % 3 < 2) assert.ok(!l.some((x) => x.m === "fix"), "nothing to fix"); assert.deepEqual(l, Q.deal("2027-01-" + i, { mistakes: i % 3 })); }
  const p = store.profile; p.coins = 0; const q = Q.today(); assert.equal(Q.open(), 0); for (const x of q.list) { Q.hit(x.m, x.n); Q.hit(x.m, x.n); } assert.equal(p.coins, 30); assert.equal(Q.double(), 0); assert.equal(Q.open(), 30); assert.equal(Q.open(), 0); assert.equal(Q.double(), 30); assert.equal(Q.double(), 0); assert.equal(p.coins, 90); assert.equal(Q.openBig(), 0);
});
test("the shop sells only what exists, never what used to be free", () => {
  for (const x of W.SHOP) assert.ok(x.kind === "effect" || (x.kind === "board" ? BOARDS : PIECE_SETS)[x.k], x.id); assert.ok(W.owns("board", "tournament") && W.owns("board", "walnut") && !W.owns("board", "gold"));
  const p = store.profile; p.coins = 200; p.owned = {}; assert.equal(W.buy("b:gold"), false); assert.equal(W.buy("b:ocean"), true); assert.equal(p.coins, 50); assert.equal(W.buy("b:ocean"), false); assert.equal(store.settings.board, "ocean");
});
test("every floor of The Climb is playable and gets harder", () => {
  for (const seed of ["a", "b", "c"]) for (const base of [400, 1100, 1900]) { for (let n = 1; n <= 30; n++) { const f = C.floor({ seed, base }, n), g = new Chess(f.startFen); assert.ok(g.moves().length && !g.isGameOver()); assert.ok(BOTS.some((b) => b.id === f.bot)); assert.deepEqual(f, C.floor({ seed, base }, n)); if (f.kind === "ending") assert.equal(f.color, g.turn()); } }
  const r = (n) => BOTS.find((b) => b.id === C.floor({ seed: "a", base: 600 }, n).bot).rating; assert.ok(r(26) > r(1));
});
test("hearts, one revival and bosses", () => {
  C.begin(); const c0 = store.profile.coins; assert.equal(C.result(2, 1), null); assert.equal(C.result(1, 1).coins, 5); assert.equal(store.profile.coins, c0 + 5); assert.equal(C.result(2, 0.5).hearts, 3, "a draw is only not enough"); assert.equal(C.result(2, 0).hearts, 2); C.result(2, 0); const last = C.result(2, 0); assert.ok(last.over && last.again); assert.equal(C.result(2, 1), null); assert.ok(C.revive()); assert.equal(C.revive(), false); assert.equal(C.result(2, 0).again, false); assert.equal(C.revive(), false); assert.equal(C.pays(5), 20);
});
test("automatic ads keep their distance", () => {
  const B = CONFIG.ads.breaks, T = 1.9e12, c = { now: T, since: 1e12, games: 50, started: T - 30 * 6e4, losses: 0 }, s = { breaks: 0, loads: 0, lastBreak: 0, lastAd: 0, strikes: 0, chosen: 0 };
  assert.ok(P.may(s, B, c)); assert.ok(!P.may(s, B, { ...c, since: T - 36e5 }), "new player"); assert.ok(!P.may(s, B, { ...c, games: 2 })); assert.ok(!P.may(s, B, { ...c, started: T - 6e4 }), "just opened"); assert.ok(!P.may(s, B, { ...c, losses: 2 }), "losing streak"); assert.ok(!P.may({ ...s, lastAd: T - 6e5 }, B, c), "watched one by choice"); assert.ok(!P.may({ ...s, breaks: B.perDay }, B, c)); assert.ok(!P.may({ ...s, lastBreak: T - 3e5 }, B, c));
  let x = P.left(s); assert.ok(P.gap(x, B) > P.gap(s, B) && P.most(x, B) < P.most(s, B)); for (let i = 0; i < 9; i++) x = P.left(x); assert.ok(x.strikes === 3 && P.most(x, B) >= 1); for (let i = 0; i < 20; i++) x = P.stayed(x); assert.equal(x.strikes, 0);
});
test("reviews are free, and every reward has a size", () => { assert.equal(CONFIG.ads.placements.review, undefined); for (const k of ["chest", "heart", "swap", "coins"]) assert.ok(CONFIG.ads.placements[k], k); });
test("the coach's report names clear habits only", () => {
  const moves = "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 f1e1 a7a6 c4b3 c5a7 h2h3 h7h6 b1d2 c8e6", mk = (i, won, evals, bad) => [{ id: "g" + i, ts: 1e12 + i * 864e5, color: "w", result: won ? "1-0" : "0-1", moves, opening: "Italian Game", acc: { w: 80, b: 80 } }, { evals: Array.from({ length: 21 }, (_, k) => ({ w: evals(k) })), moves: Array.from({ length: 20 }, (_, k) => ({ q: k === bad ? "blunder" : "best", t: k === bad ? ["This loses a knight."] : [] })) }];
  assert.deepEqual(read([mk(1, 1, () => 50), mk(2, 1, () => 50)]), [], "two games say nothing");
  const l = read(Array.from({ length: 6 }, (_, i) => mk(i, i > 3, (k) => (k > 8 ? 95 : 50), 12))), k = l.map((x) => x.k); assert.ok(k.includes("slipped") && k.includes("loose") && k.includes("early") && k.includes("worst"), k.join()); assert.deepEqual(l.find((x) => x.k === "slipped").v, { n: 4, m: 6 }); assert.ok(!k.includes("tilt"));
});
test("switching networks: a long day, a light player and networks that fail", async () => {
  const { rank, learn, dawn, toured } = await import("../docs/js/mediation.js"), N = ["adsgram", "monetag", "richads"], T = 1.9e12, B = CONFIG.ads.breaks, turn = CONFIG.ads.turn;
  let s = {}, seen = "", auto = 0; for (let i = 0; i < 9; i++) { const k = rank(N, s, T + i, turn)[0]; if (!toured(N, s, turn)) auto++; learn(s, k, "done", T + i, undefined, turn); seen += k[0]; } assert.equal(seen, "aammrraam", "asked-for ads go on after the round"); assert.equal(auto, 6, "automatic ones stop after it"); assert.ok(B.perDay >= turn * N.length, "a full round fits into a day");
  s = {}; seen = ""; for (let d = 0; d < 12; d++) { s = dawn(s); const k = rank(N, s, T + d * 864e5, turn)[0]; learn(s, k, "done", T + d * 864e5, undefined, turn); seen += k[0]; } assert.equal(seen, "aammrraammrr", "one ad a day still visits everyone");
  s = {}; seen = ""; let t = T; while (!toured(N, s, turn)) { t += 10 * 6e4; for (const k of rank(N, s, t, turn)) { if (k === "monetag") { learn(s, k, "none", t); continue; } learn(s, k, "done", t, undefined, turn); seen += k[0]; break; } } assert.equal(seen.length, 6); assert.ok(seen === "aarraa", seen);
  s = {}; for (const k of ["adsgram", "richads"]) learn(s, k, "fault", T); assert.equal(rank(N, s, T, turn)[0], "monetag"); assert.equal(toured([], {}, turn), false);
  s = { adsgram: { n: 2 } }; assert.equal(rank(N, s, T, turn).at(-1), "adsgram", "saves from an older version still work");
});
