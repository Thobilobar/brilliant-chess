/* Short exercises: is this move safe, find the squares, knight trips, and the check-up. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, bar, esc, pieceImg, sheet, closeSheet, clock, toast, lead } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr } from "../i18n.js"; import { back, go } from "../nav.js";
import { Board, boardCSS } from "../board.js"; import { split } from "../review.js"; import { nextPuzzle, themeName } from "../puzzles.js"; import * as S from "../skills.js"; import * as log from "../log.js"; import { play, moveSound } from "../sound.js"; import { CLASSICS, asGame } from "../classics.js"; import { finishRound } from "./train.js"; import { starsOf } from "../train.js"; import { engine, evalText, flipLine } from "../engine.js"; import { setup } from "../puzzles.js"; import { solver } from "./puzzle.js";
function frame(root, title, opts = {}) {
  root.classList.add("play"); root.innerHTML = `${bar(title, '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="ct" dir="ltr"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="dots"></div></div><div class="tools"></div>`;
  const board = new Board($("#bd", root), opts), ask = (h, s, c = "", art = "") => { const p = $(".panel", root); p.className = "panel " + c; p.innerHTML = `<div class="ask">${art}<div class="grow"><h2>${h}</h2><span class="soft">${s}</span></div></div>`; };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, x, hot]) => `<button data-a="${a}" class="${hot ? "hot" : ""}">${icon(i)}${tr(x)}</button>`).join(""); }, dots = (marks, k, n) => { $(".dots", root).innerHTML = Array.from({ length: n }, (_, i) => `<i class="${marks[i] ?? (i === k ? "on" : "")}"></i>`).join(""); $("#ct", root).textContent = `${Math.min(k + 1, n)}/${n}`; };
  return { board, ask, tools, dots, count: (x) => { $("#ct", root).textContent = x; } };
}
/** The end of any exercise: the score, the best so far, and the way on. */
function result(key, n, of, again, inRound, extra = "") {
  const old = log.score(key, n), rec = n > old; log.add("exercise"); play(rec || n === of ? "win" : "right"); tg.haptic("success");
  const box = sheet(`${pic(rec ? "trophy" : "drill", "big")}<h1>${tr("Exercise done")}</h1><p class="rate num" style="font-size:62px;margin:4px 0" dir="ltr">${n}${of ? `<small style="font-size:28px;color:var(--soft)">/${of}</small>` : ""}</p><p class="soft num">${rec ? tr("New personal best") : tr("Your best is {n}", { n: Math.max(old, n) })}</p>${extra}<button class="btn gold big" data-a="${inRound ? "out" : "again"}">${tr(inRound ? "Finish step" : "Again")}</button><button class="btn plain" data-a="${inRound ? "again" : "out"}">${tr(inRound ? "Again" : "Done")}</button>`,
    { again: () => { closeSheet(); again(); }, out: () => { closeSheet(); inRound ? finishRound(of ? starsOf(n, of) : Math.min(3, 1 + Math.floor(n / 8))) : back(true); } }, { cls: "over", still: true, locked: true }); if (inRound) lead($("[data-a=out]", box.el), 6);
}
const noNet = (ask) => ask(tr("Puzzles are not downloaded yet"), tr("Connect once and they stay on your phone."), "no", icon("cloud"));

/* ---------- Safe or not? ---------- */
export function safe(root, { train: inRound }) {
  const N = 10, { board, ask, tools, dots } = frame(root, tr("Safe or not?"), { can: () => false }); let k = 0, right = 0, marks = [], q = null, used = new Set(), dead = false, seq = 0, open = false;
  async function next() {
    const my = ++seq; if (k >= N) return result("safe", right, N, restart, inRound); open = false; tools([]);
    try {
      const bad = Math.random() < 0.5; let p, fen, u, reply;
      for (let i = 0; i < 12; i++) { p = await nextPuzzle(Math.max(500, Math.min(2300, S.skill("defensiveMove").r)), { avoid: used, spread: 120 }); used.add(p.id); const c = new Chess(p.fen); if (bad) { fen = p.fen; u = p.moves[0]; reply = p.moves[1]; if (c.moves().length < 6) continue; } else { c.move(split(p.moves[0])); fen = c.fen(); u = p.moves[1]; reply = p.moves[2]; } break; }
      if (dead || my !== seq) return; const c = new Chess(fen), m = c.move(split(u)); q = { fen, m, reply, bad, p };
    } catch { return noNet(ask); }
    board.setFlip(q.m.color === "b"); board.set(q.fen, { animate: false }); board.setBadges([]); board.setArrows([{ from: q.m.from, to: q.m.to, color: "#4a86e0" }]); dots(marks, k, N);
    ask(tr("Is {m} safe?", { m: `<bdi dir="ltr">${q.m.san}</bdi>` }), tr("Look for your opponent's best answer first."), "", pieceImg(q.m.piece, q.m.color)); tools([["yes", "check", "Safe"], ["no", "close", "Not safe"]]); open = true;
  }
  function answer(saysBad) {
    if (!open) return; open = false; const ok = saysBad === q.bad, my = seq; marks[k] = ok ? "ok" : "no"; if (ok) right++; k++; S.solved({ rating: q.p.rating, themes: ["defensiveMove"] }, ok); store.saveProfile(); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error"); dots(marks, k - 1, N);
    const c = new Chess(q.fen); c.move(q.m.san); board.set(c.fen(), { last: [q.m.from, q.m.to] }); board.setArrows([]); let r = null; if (q.reply) { try { r = c.move(split(q.reply)); } catch {} }
    board.setBadges([{ sq: q.m.to, q: q.bad ? "blunder" : "best" }]); ask(tr(ok ? "Correct" : "Look again"), q.bad ? tr("{m} is the answer that hurts.", { m: `<bdi dir="ltr">${r?.san || ""}</bdi>` }) : tr("This is the best move here."), ok ? "ok" : "no");
    if (q.bad && r) setTimeout(() => { if (dead || my !== seq) return; board.set(c.fen(), { last: [r.from, r.to] }); board.setBadges([]); moveSound(r, false); }, 900); tools([["look", "search", "Analyse"], ["next", "right", k >= N ? "Finish" : "Next", 1]]);
  }
  const restart = () => { k = right = 0; marks = []; next(); };
  next(); acts(root, { back: () => back(), yes: () => answer(false), no: () => answer(true), next, look: () => go("review", { fen: q.fen, flip: q.m.color === "b" }, false, true) }); return { destroy() { dead = true; seq++; } };
}

/* ---------- Find the squares ---------- */
export function squares(root, { train: inRound } = {}) {
  const LIMIT = 30, { board, ask, tools, count } = frame(root, tr("Find the squares"), { can: () => false }); let n = 0, slips = 0, want = "", t0 = 0, timer = 0, flip = false, over = true;
  const F = "abcdefgh", pickOne = () => { let s; do s = F[(Math.random() * 8) | 0] + (1 + ((Math.random() * 8) | 0)); while (s === want); want = s; ask(`<span class="target" dir="ltr">${want}</span>`, tr("Tap this square on the board.")); };
  const skin = () => { board.setFlip(flip); board.el.style.backgroundImage = boardCSS(store.settings.board, false, flip); };
  const idle = () => { over = true; clearInterval(timer); want = ""; ask(tr("Know the board by heart"), tr("Thirty seconds. Tap each square as its name appears."), "", icon("target")); tools([["flip", "flip", "Flip"], ["start", "play", "Start", 1]]); count(""); skin(); };
  function start() { over = false; n = slips = 0; t0 = performance.now(); tools([["stop", "close", "Stop"]]); pickOne(); timer = setInterval(() => { const left = LIMIT * 1000 - (performance.now() - t0); count(clock(left)); if (left <= 0) { clearInterval(timer); over = true; board.setMarks([]); result("squares", n, 0, idle, inRound, slips ? `<p class="soft num">${tr("Slips: {n}", { n: slips })}</p>` : ""); } }, 100); }
  board.set("8/8/8/8/8/8/8/8 w - - 0 1", { animate: false }); board.el.addEventListener("pointerdown", (e) => { if (over) return; const s = board.at(e); if (!s) return; const ok = s === want; board.setMarks([[s, ok ? "right" : "wrong"]]); tg.haptic(ok ? "light" : "error"); if (ok) { n++; play("move"); pickOne(); } else { slips++; play("wrong"); } });
  idle(); acts(root, { back: () => back(), flip: () => { flip = !flip; skin(); }, start, stop: idle }); return { destroy() { clearInterval(timer); } };
}

/* ---------- Knight trips ---------- */
const hops = (s) => { const x = s.charCodeAt(0) - 97, y = +s[1] - 1; return [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && a < 8 && b >= 0 && b < 8).map(([a, b]) => "abcdefgh"[a] + (b + 1)); };
export const knightPath = (a, b) => { let edge = [[a]], seen = new Set([a]); for (;;) { const n = []; for (const p of edge) { if (p.at(-1) === b) return p; for (const h of hops(p.at(-1))) if (!seen.has(h)) { seen.add(h); n.push([...p, h]); } } edge = n; } };
export function knight(root, { train: inRound } = {}) {
  const N = 8, { board, ask, tools, dots } = frame(root, tr("Knight trips"), { can: () => false }); let k = 0, right = 0, marks = [], at = "", goal = "", need = 0, used = 0, dead = false, wait = false; const F = "abcdefgh", rnd = () => F[(Math.random() * 8) | 0] + (1 + ((Math.random() * 8) | 0));
  const fen = (s) => Array.from({ length: 8 }, (_, r) => { let o = "", e = 0; for (let c = 0; c < 8; c++) { if (F[c] + (8 - r) === s) { o += (e || "") + "N"; e = 0; } else e++; } return o + (e || ""); }).join("/") + " w - - 0 1", show = (last = []) => { board.set(fen(at), { last }); board.setMarks([[goal, "hint"]]); };
  function next() { if (k >= N) return result("knight", right, N, () => { k = right = 0; marks = []; next(); }, inRound); do { at = rnd(); goal = rnd(); need = knightPath(at, goal).length - 1; } while (need < 2 || need > Math.min(4, 2 + (k >> 1))); used = 0; wait = false; show(); dots(marks, k, N); ask(tr("Bring the knight to the blue square"), tr("Shortest way: {n} moves.", { n: need }), "", pieceImg("n", "w")); tools([["show", "target", "Solution"]]); }
  function done(ok) { wait = true; marks[k] = ok ? "ok" : "no"; if (ok) right++; k++; dots(marks, k - 1, N); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error"); ask(tr(ok ? "Correct" : "There is a shorter way"), ok ? tr("Shortest way: {n} moves.", { n: need }) : tr("You needed {a} moves, {b} are enough.", { a: used, b: need }), ok ? "ok" : "no"); tools([["next", "right", k >= N ? "Finish" : "Next", 1]]); }
  board.el.addEventListener("pointerdown", (e) => { if (wait) return; const s = board.at(e); if (!s || s === at) return; if (!hops(at).includes(s)) { tg.haptic("error"); board.setMarks([[goal, "hint"], [s, "wrong"]]); return; } const from = at; at = s; used++; play("move"); tg.haptic("light"); show([from, s]); if (at === goal) done(used === need); else if (used > need + 4) done(false); });
  next(); acts(root, { back: () => back(), next, show: () => { if (wait) return; const p = knightPath(at, goal); used = 99; board.setArrows(p.slice(1).map((s, i) => ({ from: p[i], to: s, color: "#4fae62" }))); wait = true; marks[k++] = "no"; dots(marks, k - 1, N); ask(tr("Solution"), `<bdi dir="ltr">${p.slice(1).map((s) => "N" + s).join(" ")}</bdi>`); tools([["next", "right", k >= N ? "Finish" : "Next", 1]]); } }); return { destroy() { dead = true; void dead; } };
}

/* ---------- Check-up: twelve puzzles across all areas, one try each ---------- */
export function checkup(root, { train: inRound }) {
  const N = 12, { board, ask, tools, dots } = frame(root, tr("Check-up"), { can: (c) => !s.locked && c === s.side && !over, onMove: (m) => s.move(m) }); let k = 0, marks = [], got = {}, p, group, over = false, dead = false; const used = new Set(), order = Array.from({ length: N }, (_, i) => S.GROUPS[i % 4][0]);
  const settle = (ok) => { if (over) return; over = true; marks[k] = ok ? "ok" : "no"; (got[group] ||= [0, 0])[1]++; if (ok) got[group][0]++; S.solved(p, ok); S.remember(p.id, ok); log.add("puzzle"); if (ok) log.add("right"); store.profile.puzzleDone++; if (ok) store.profile.puzzleRight++; store.saveProfile(); k++; dots(marks, k - 1, N); ask(tr(ok ? "Correct" : "Not that one"), tr(themeName(theme)), ok ? "ok" : "no"); tools([["next", "right", k >= N ? "Finish" : "Next", 1]]); };
  let theme = ""; const s = solver(board, { ready: (side) => { over = false; ask(tr(side === "w" ? "White to move" : "Black to move"), tr("One try. Take your time."), "", pieceImg("k", side)); tools([["skip", "right", "Skip"]]); }, step: () => ask(tr("That's it"), tr("Keep going.")), wrong: () => { settle(false); s.stop(); }, solved: () => settle(true) }, true);
  async function next() {
    if (k >= N) return end(); group = order[k]; const open = new Set(S.open()), l = S.SKILLS.filter((x) => x[1] === group && open.has(x[0])).map((x) => x[0]).sort((a, b) => S.skill(a).n - S.skill(b).n + (Math.random() - 0.5) * 4); theme = l[0] || "hangingPiece"; dots(marks, k, N); tools([]);
    try { p = await nextPuzzle(S.base(), { theme, avoid: used, spread: 80 }); used.add(p.id); if (!dead) s.load(p); } catch { noNet(ask); }
  }
  function end() {
    const all = store.read("checks", []), last = all.at(-1), n = marks.filter((x) => x === "ok").length; store.write("checks", [...all, { at: Date.now(), n, got }].slice(-30));
    result("check", n, N, () => go("checkup", {}, true), inRound, `<table class="qt"><tbody>${S.GROUPS.map(([g, name]) => `<tr><td>${tr(name)}</td><td dir="ltr">${got[g]?.[0] ?? 0}/${got[g]?.[1] ?? 0}</td><td>${last?.got?.[g] ? `<span class="soft" dir="ltr">${last.got[g][0]}/${last.got[g][1]}</span>` : ""}</td></tr>`).join("")}</tbody></table>${last ? `<p class="soft" style="font-size:13.5px">${tr("On the right: your last check-up.")}</p>` : ""}`);
  }
  next(); acts(root, { back: () => back(), next, skip: () => { settle(false); s.stop(); } }); return { destroy() { dead = true; s.stop(); } };
}

/* ---------- Famous games: guess the winner's moves ---------- */
export function classic(root, { id, train: inRound }) {
  const o = CLASSICS.find((x) => x.id === id) || CLASSICS[0], c = new Chess(), sans = o.moves.split(" "), lan = sans.map((x) => c.move(x).lan), end = Math.min(o.to || sans.length, sans.length), hero = o[o.side === "w" ? "white" : "black"], total = Array.from({ length: end - o.from }, (_, i) => o.from + i).filter((i) => (i % 2 === 0) === (o.side === "w")).length;
  let ply = 0, pts = 0, asked = 0, tries = 0, seq = 0, dead = false, mine = false; c.reset();
  const { board, ask, tools, count } = frame(root, `<bdi>${esc(tr(o.name))}</bdi>`, { can: (x) => mine && x === o.side, onMove: (m) => guess(m) }); board.setFlip(o.side === "b"); $(".dots", root).remove();
  const show = (m) => { board.set(c.fen(), { last: m ? [m.from, m.to] : [] }); board.setMoves(c.moves({ verbose: true })); board.setMarks([]); board.setArrows([]); count(`${pts}/${total * 2}`); }, step = () => { const m = c.move(split(lan[ply++])); show(m); moveSound(m, c.isCheck()); return m; };
  function intro() { seq++; mine = false; c.reset(); ply = pts = asked = tries = 0; show(); ask(`<bdi>${esc(o.white)} – ${esc(o.black)}</bdi>`, `<bdi>${esc(o.where)}</bdi>`, "", pieceImg("k", o.side)); tools([["watch", "review", "Watch"], ["begin", "play", "Guess the moves", 1]]); }
  async function begin() { const my = ++seq, go_ = () => !dead && my === seq; c.reset(); ply = pts = asked = 0; show(); tools([["stop", "close", "Stop"]]); ask(tr("The opening"), tr("Watch how the game starts.")); while (ply < o.from) { await wait(ply < 2 ? 650 : 420); if (!go_()) return; step(); } turn(my); }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function turn(my) { if (dead || my !== seq) return; if (ply < end && (ply % 2 === 0) !== (o.side === "w")) { await wait(650); if (dead || my !== seq) return; step(); } if (ply >= end) return finish(my); tries = 0; mine = true; asked++; ask(tr("What did {x} play?", { x: `<bdi>${esc(hero)}</bdi>` }), tr("Move {n}", { n: (ply >> 1) + 1 }), "", pieceImg("k", o.side)); tools([["show", "target", "Show me"], ["stop", "close", "Stop"]]); }
  function guess(m) {
    const right = split(lan[ply]), my = seq; if (m.from === right.from && m.to === right.to) { pts += tries ? 1 : 2; mine = false; const x = step(); board.setBadges([{ sq: x.to, q: "best" }]); play("right"); tg.haptic("success"); ask(tr("That is the move"), `<bdi dir="ltr">${sans[ply - 1]}</bdi>`, "ok"); setTimeout(() => { board.setBadges([]); turn(my); }, 1000); return; }
    tries++; board.shake(); tg.haptic("error"); play("wrong"); show(); if (tries > 1) return reveal(); ask(tr("Something else was played"), tr("One more try. The piece is marked."), "no"); board.setMarks([[right.from, "hint"]]);
  }
  function reveal() { const my = seq, r = split(lan[ply]); mine = false; board.setMarks([]); board.setArrows([{ from: r.from, to: r.to, color: "#4fae62" }]); ask(`<bdi dir="ltr">${sans[ply]}</bdi>`, tr("This is what {x} saw.", { x: `<bdi>${esc(hero)}</bdi>` })); setTimeout(() => { if (dead || my !== seq) return; step(); turn(my); }, 1500); }
  function finish(my) { setTimeout(() => { if (!dead && my === seq) { result("c-" + o.id, pts, total * 2, begin, inRound, `<p>${tr(o.idea)}</p>`); } }, 900); }
  intro(); acts(root, { back: () => back(), begin, stop: intro, show: () => mine && reveal(), watch: () => go("review", { classic: asGame(o, lan.join(" ")), watch: true }, false, true) }); return { destroy() { dead = true; seq++; } };
}

/* ---------- Who is better? Judging a position before thinking about moves ---------- */
export function judge(root, { train: inRound } = {}) {
  const N = 8, { board, ask, tools, dots } = frame(root, tr("Who is better?"), { can: () => false }), used = new Set(); let k = 0, right = 0, marks = [], q = null, dead = false, seq = 0, open = false, coming = null;
  /* Quiet positions before a puzzle's mistake are often level, the ones after it are not. The engine has the last word, and
   * positions close to the line between "better" and "level" are left out. */
  async function make() {
    for (let i = 0; i < 14; i++) {
      const p = await nextPuzzle(Math.max(500, Math.min(2300, S.base())), { avoid: used, spread: 160 }); used.add(p.id); if (p.themes.some((x) => /^mateIn[123]$/.test(x))) continue; const early = Math.random() < 0.6, fen = early ? p.fen : setup(p).fen, c = new Chess(fen); if (c.inCheck()) continue;
      const e = await engine.go({ fen, nodes: 90000 }); if (dead) return null; const l = e?.lines[0]; if (!l) continue; const v = c.turn() === "w" ? l : flipLine(l), cp = v.mate != null ? (v.mate > 0 ? 2000 : -2000) : v.cp; if (Math.abs(cp) > 60 && Math.abs(cp) < 140) continue;
      const a = cp >= 140 ? "w" : cp <= -140 ? "b" : "e"; if (i < 6 && q?.a === a && Math.random() < 0.6) continue; return { fen, a, v, best: l.pv[0], turn: c.turn() };
    }
    throw Error("none");
  }
  const ahead = () => { const p = make(); p.catch(() => {}); return p; };
  async function next() {
    if (k >= N) return result("judge", right, N, restart, inRound); const my = ++seq; open = false; tools([]); board.setArrows([]); board.setBadges([]); ask(tr("Who is better?"), tr("Looking for a position…"), "", icon("chart"));
    try { const x = await (coming || ahead()); coming = null; if (dead || my !== seq || !x) return; q = x; } catch { coming = null; return dead ? 0 : noNet(ask); }
    if (k + 1 < N) coming = ahead(); board.setFlip(false); board.set(q.fen, { animate: false }); dots(marks, k, N); ask(tr(q.turn === "w" ? "White to move" : "Black to move"), tr("Count the pieces, look at the kings, then decide."), "", pieceImg("k", q.turn)); $(".tools", root).innerHTML = [["w", pieceImg("k", "w"), "White"], ["e", icon("handshake"), "Level"], ["b", pieceImg("k", "b"), "Black"]].map(([a, i, x]) => `<button data-a="${a}">${i}${tr(x)}</button>`).join(""); open = true;
  }
  function answer(a) {
    if (!open) return; open = false; const ok = a === q.a; marks[k] = ok ? "ok" : "no"; if (ok) right++; k++; dots(marks, k - 1, N); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error"); board.setArrows([{ from: q.best.slice(0, 2), to: q.best.slice(2, 4), color: "#4fae62" }]);
    ask(tr(ok ? "Correct" : "Look again"), `${tr(q.a === "w" ? "White is better." : q.a === "b" ? "Black is better." : "The position is level.")} <bdi dir="ltr" class="num">${evalText(q.v)}</bdi>`, ok ? "ok" : "no"); tools([["look", "search", "Analyse"], ["next", "right", k >= N ? "Finish" : "Next", 1]]);
  }
  const restart = () => { k = right = 0; marks = []; next(); }; next();
  acts(root, { back: () => back(), w: () => answer("w"), b: () => answer("b"), e: () => answer("e"), next, look: () => go("review", { fen: q.fen }, false, true) }); return { destroy() { dead = true; seq++; } };
}
