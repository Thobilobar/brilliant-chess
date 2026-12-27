/* The clockwork behind a game: priorities in the engine, reviews that can be continued, and how long bots think. */
import test from "node:test"; import assert from "node:assert/strict"; import { Chess } from "../docs/vendor/chess.js"; import { Engine } from "../docs/js/engine.js"; import { reviewGame } from "../docs/js/review.js"; import { BOTS, botById, thinkTime } from "../docs/js/bots.js"; import { nodeEngine } from "../tools/calibrate.mjs";
const F = new Chess().fen();
/* A stand-in that answers after a while, or at once when stopped. */
const fake = (log) => () => { const w = { postMessage(s) { if (s === "uci") return say("uciok"); if (s === "isready") return say("readyok"); if (s.startsWith("position")) w.fen = s.slice(13); if (s.startsWith("go")) { log.push(w.fen); w.t = setTimeout(end, 40); } if (s === "stop" && w.t) { clearTimeout(w.t); end(); } }, terminate() { w.dead = true; } }, say = (d) => setTimeout(() => !w.dead && w.onmessage({ data: d })), end = () => { w.t = 0; say("info depth 5 score cp 10 pv e2e4"); say("bestmove e2e4"); }; return w; };
test("the player's question interrupts background work, which is then done again", async () => {
  const log = [], e = new Engine(fake(log)), done = []; const back = (n) => e.go({ fen: n, low: () => true }).then(() => done.push(n)), a = back("back1"), b = back("back2"); await new Promise((r) => setTimeout(r, 20)); await e.go({ fen: "now" }).then(() => done.push("now")); await Promise.all([a, b]);
  assert.deepEqual(done, ["now", "back1", "back2"]); assert.deepEqual(log, ["back1", "now", "back1", "back2"]);
  let rest = true; e.rest = () => rest; const c = back("back3"); await new Promise((r) => setTimeout(r, 90)); assert.ok(!done.includes("back3")); await e.go({ fen: "x" }); rest = false; e.pump(); await c; assert.ok(done.includes("back3"));
  assert.equal(e.sleep(), true); assert.equal((await e.go({ fen: "after a nap" })).best, "e2e4"); const s = new AbortController(), p = e.go({ fen: "long" }), q = e.go({ fen: "never", signal: s.signal }); s.abort(); assert.equal(await q, null); await p;
});
test("an unfinished review is continued, not started again", async () => {
  const engine = await nodeEngine(), g = { moves: "e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7" }, raw = [], stop = new AbortController(); let asked = 0; const count = { go: (o) => { asked++; return engine.go(o); } };
  assert.equal(await reviewGame(g, count, { nodes: 8000, raw, signal: stop.signal, onProgress: (i) => i === 3 && stop.abort() }), null); const had = raw.filter(Boolean).length; assert.ok(had >= 3 && had < 8); asked = 0;
  const kept = JSON.parse(JSON.stringify(Array.from(raw, (r) => r || null))), r = await reviewGame(g, count, { nodes: 8000, raw: kept }); assert.equal(r.moves.length, 7); assert.equal(r.moves[6].q, "best"); assert.match(r.moves[5].q, /mistake|blunder/); assert.ok(asked <= 8 - had + 4, `${asked} searches for ${8 - had} open positions`); engine.w?.terminate?.();
});
test("bots think like people: never instantly without reason, never for ages, and faster when time is short", () => {
  const c = new Chess("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3"), moves = c.moves({ verbose: true }), mid = (o, bot = botById("kofi")) => { const l = Array.from({ length: 400 }, () => thinkTime(bot, { ply: 24, moves, last: null, mind: { p: 0.3, spread: 1.6 }, ...o })).sort((a, b) => a - b); return { lo: l[0], m: l[200], hi: l[399] }; }, clock = (left, inc = 0, theirs = left) => ({ left, inc, theirs });
  for (const b of BOTS) { const x = mid({}, b); assert.ok(x.lo >= 400 && x.hi <= 6500, b.id); assert.ok(x.m > 500 && x.m < 4200, b.id + " " + x.m); }
  const long = mid({ clock: clock(300e3) }), low = mid({ clock: clock(9e3) }), panic = mid({ clock: clock(2e3) }); assert.ok(long.hi <= 9000 && low.m < long.m / 3 && low.hi < 1000 && panic.hi <= 500, JSON.stringify([long, low, panic]));
  assert.ok(mid({ moves: moves.slice(0, 1) }).m < 1000, "a forced move is quick"); assert.ok(mid({ ply: 2 }).m < mid({}).m, "the opening is quicker"); assert.ok(mid({ mind: { p: 0.1, spread: 2.8 } }).m > mid({ mind: { p: 0.9, spread: 0.4 } }).m * 1.8, "hard positions take longer");
  assert.ok(mid({ tempo: 900 }).m < mid({ tempo: 15000 }).m, "they pick up the player's rhythm");
  for (const inc of [0, 3000]) { let left = 180e3; for (let i = 0; i < 70; i++) { left -= thinkTime(botById("nadia"), { ply: 10 + i * 2, moves, last: null, mind: { p: 0.3, spread: 1.7 }, clock: clock(left, inc, 60e3) }); assert.ok(left > 0, "ran out at move " + i); left += inc; } }
});
test("a stand-in plays at the character's level, not at full strength", async () => {
  const { standIn, BOTS } = await import("../docs/js/bots.js"), { Chess } = await import("../docs/vendor/chess.js"), c = new Chess(), moves = c.moves({ verbose: true }), names = moves.slice(0, 8).map((m) => m.from + m.to);
  const engine = { go: async () => ({ best: names[0], lines: names.map((m, i) => ({ pv: [m], s: 60 - i * 6 })) }) }, share = async (b) => { let n = 0; for (let i = 0; i < 600; i++) { const u = await standIn(b, c.fen(), moves, { engine, winPct: (l) => l.s }); assert.ok(moves.some((m) => m.from + m.to === u)); n += u === names[0]; } return n / 600; };
  const by = [...BOTS].sort((a, b) => a.rating - b.rating), low = await share(by[0]), high = await share(by.at(-1)); assert.ok(low < 0.45, `beginner finds the best move ${low}`); assert.ok(high > 0.9, `master ${high}`);
});
test("every character has five lines of their own and does not repeat them at once", async () => {
  const { BOTS, LINES, say } = await import("../docs/js/bots.js"); for (const b of BOTS) { assert.equal(LINES[b.id]?.length, 5, b.id); for (const l of LINES[b.id]) assert.ok(l.length <= 50, l); }
  for (const b of BOTS) { let n = 0; for (let i = 0; i < 40; i++) if (say("win", b.id, 1e12 + i * 1000) === LINES[b.id][0]) n++; assert.equal(n, 1, b.id); } assert.ok(say("draw", "tobi") && say("declineDraw", "mei") && say("win", "nobody"));
});
test("every sound can be made: no clipping, no broken numbers, no click at the end", async () => {
  const { make, NAMES, TAKES } = await import("../docs/js/soundbank.js"); for (const n of NAMES) for (const rate of [22050, 44100, 48000]) for (let t = 0; t < (TAKES[n] || 1); t++) { const d = make(n, rate, t); let top = 0; for (const v of d) { assert.ok(Number.isFinite(v), n); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.15 && top < 0.85, n + top); assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d.at(-1)) < 0.002, n); }
  assert.notDeepEqual(make("move", 22050, 0), make("move", 22050, 1));
});
test("every opponent, rank and shop board has its picture", async () => {
  const fs = await import("node:fs"), { BOTS } = await import("../docs/js/bots.js"), has = (f) => fs.existsSync(new URL("../docs/js/" + f, import.meta.url)), items = (await import("../docs/js/art/items.js")).default, ranks = (await import("../docs/js/art/badges.js")).default, places = (await import("../docs/js/art/places.js")).default;
  for (const b of BOTS) if (!b.engine) assert.deepEqual(Object.keys((await import(`../docs/js/art/moods/${b.id}.js`)).default), ["win", "lose"], b.id); assert.equal(Object.keys(ranks).length, 10); assert.deepEqual(Object.keys(places).sort(), ["climbdark", "climblight", "hall"]);
  for (const b of ["ocean", "forest", "blossom", "ember", "frost", "royal", "night", "gold"]) assert.ok(has(`boards/${b}.js`), b); const src = fs.readdirSync(new URL("../docs/js/screens/", import.meta.url)).map((f) => fs.readFileSync(new URL("../docs/js/screens/" + f, import.meta.url), "utf8")).join("\n"); for (const [, n] of src.matchAll(/pic\("([a-z_]+)"/g)) assert.ok(items[n], "picture " + n);
});
