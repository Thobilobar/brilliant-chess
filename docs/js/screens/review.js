/* Game review and free analysis. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js";
import { esc, acts, $, icon, bar, botFace, sheet, closeSheet, confirmSheet, toast, stripHTML, centerStrip, moveTable, seg, pieceImg } from "../ui.js";
import { QUALITY, badgeSVG } from "../art.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr, botName, worded } from "../i18n.js"; import * as ads from "../ads.js"; import { back, go } from "../nav.js"; import { botById } from "../bots.js";
import { Board } from "../board.js"; import { play, moveSound } from "../sound.js"; import { Engine, engine, winPct, evalText, flipLine } from "../engine.js"; import { loadOpenings, openingOf } from "../openings.js";
import { reviewGame, replay, split, pvSan, DEPTHS, level, phases, insights, annotated } from "../review.js"; import * as drills from "../drills.js"; import { original, SITES } from "../imports.js"; import { miniBoard } from "../board.js"; import { newGame } from "./game.js"; import { nextBot } from "./home.js"; import { BOTS } from "../bots.js"; import { pgn } from "./home.js"; import { shareGame, shareReview } from "../share.js";
const ROWS = ["brilliant", "great", "best", "excellent", "good", "book", "inaccuracy", "mistake", "miss", "blunder"], KEY = new Set(["brilliant", "great", "inaccuracy", "mistake", "miss", "blunder"]), BADQ = new Set(["inaccuracy", "mistake", "miss", "blunder"]);

function graph(rv, h = 84) {
  const n = rv.evals.length - 1 || 1, X = (i) => (i / n) * 360, Y = (w) => h - (w / 100) * h, pts = rv.evals.map((e, i) => `${X(i).toFixed(1)} ${Y(e.w).toFixed(1)}`);
  const dots = rv.moves.map((m, i) => (["brilliant", "great", "mistake", "miss", "blunder"].includes(m.q) ? `<circle cx="${X(i + 1)}" cy="${Math.max(5, Math.min(h - 5, Y(rv.evals[i + 1].w)))}" r="4" fill="${QUALITY[m.q].color}" stroke="#fff" stroke-width="1"/>` : "")).join("");
  return `<svg class="graph" data-a="seek" viewBox="0 0 360 ${h}" preserveAspectRatio="none" style="height:${h}px" role="img" aria-label="${tr("Evaluation through the game")}"><path d="M0 ${h}L${pts.join("L")}L360 ${h}Z" fill="#fbf7ec"/><path d="M0 ${h / 2}H360" stroke="#8a93a6" stroke-width="1" stroke-dasharray="4 4"/>${dots}<path id="cur" d="M0 0V${h}" stroke="#ffb938" stroke-width="3"/></svg>`;
}

const validReview = (r, n) => r?.v === 2 && Array.isArray(r.moves) && r.moves.length === n && r.evals?.length === n + 1 && r.moves.every((m) => QUALITY[m.q] && Array.isArray(m.t));
/* Phones with cores to spare check both halves of a game at once. */
let spare; const second = () => ((navigator.hardwareConcurrency || 1) >= 4 && (navigator.deviceMemory || 4) >= 3 ? (spare ||= new Engine()) : null);

export function review(root, { id, fen, flip, watch, at }) {
  const g = id ? store.games.find((x) => x.id === id) : { moves: "", startFen: fen, color: flip ? "b" : "w", white: { name: "White" }, black: { name: "Black" }, result: "*", ts: Date.now() };
  if (!g) { setTimeout(() => back(true)); return; }
  const { fens, list } = replay(g.moves, g.startFen), abort = new AbortController(); let rv = null, dead = false, stage = "";
  let ply = 0, branch = null, board, live = null, retry = null, shown = false, tips = null, playing = 0; const n = list.length, sans = list.map((m) => m.san);
  loadOpenings().catch(() => {});
  const nameOf = (c) => (g.bot && c !== g.color ? botName(botById(g.bot)) : g.bot ? tg.firstName() : g[c === "w" ? "white" : "black"].name);

  /* 1. running the engine */
  async function analyse() {
    stage = "run"; const d = DEPTHS[store.settings.depth] || DEPTHS.standard, two = second();
    root.classList.add("play"); root.innerHTML = `${bar(tr("Game review"))}<div class="mid"><div class="evb"><i></i></div><div id="bd"></div><div class="panel" style="padding-top:20px"><div class="row"><h2 class="grow">${tr("Analysing your game")}</h2><b class="num" id="pc">0%</b></div><div class="prog" style="margin:12px 0"><i style="transform:scaleX(0)"></i></div><span class="soft">${tr("Stockfish is checking every move on your phone.")}</span></div></div>`;
    const b = new Board($("#bd", root), { flip: g.color === "b" }); b.set(fens[0], { animate: false });
    try {
      await loadOpenings().catch(() => {});
      const r = await reviewGame(g, engine, { nodes: d.nodes, helper: two, signal: abort.signal, onProgress: (i, t, w, f, m) => { if (dead) return; if (f) b.set(f, { last: m ? [m.from, m.to] : [] }); if (f) $(".evb i", root).style.transform = `scaleX(${w / 100})`; $(".prog i", root).style.transform = `scaleX(${(i + 1) / (t + 1)})`; $("#pc", root).textContent = Math.round(((i + 1) / (t + 1)) * 100) + "%"; } });
      if (!r || dead) return; rv = r; store.setReview(id, r); drills.add(drills.fromReview(g, fens, list, r)); g.acc = r.acc; if (r.opening) g.opening = r.opening.name.split(":")[0]; store.saveGame(g); play("right"); tg.haptic("success"); summary();
    } catch { if (!dead) $(".panel", root).innerHTML = `<h2>${tr("The review engine is not downloaded yet")}</h2><p class="soft" style="margin:6px 0 12px">${tr("Connect once and reviews work offline from then on.")}</p><button class="btn gold" data-a="redo">${tr("Try again")}</button>`; }
  }
  /* 2. the overview */
  const learn = () => insights(g, fens, list, rv), took = (s) => (s >= 60 ? tr("{m} min {s} s", { m: Math.floor(s / 60), s: Math.round(s % 60) }) : tr("{s} s", { s: s < 10 ? Math.round(s * 10) / 10 : Math.round(s) }));
  function summary() {
    stopPlay(); tips ||= learn();
    stage = "sum"; branch = null; live?.abort(); root.classList.remove("play"); const cnt = (c, q) => rv.moves.filter((m, i) => m.q === q && list[i].color === c).length, me = g.color, mine = rv.moves.filter((_, i) => list[i].color === me), bad = mine.filter((m) => m.q === "blunder" || m.q === "miss").length, good = mine.find((m) => m.q === "brilliant") ? "brilliant" : mine.find((m) => m.q === "great") ? "great" : "";
    const won = g.result === "1/2-1/2" || g.result === "*" ? null : (g.result === "1-0") === (me === "w");
    const cell = (c, q) => { const k = cnt(c, q); return `<td style="color:${QUALITY[q].color}">${k ? `<button data-a="find" data-v="${c}${q}" aria-label="${tr(QUALITY[q].label)}: ${k}">${k}</button>` : 0}</td>`; };
    const line = good === "brilliant" ? tr("You found a brilliant move in this one. Let's see it again.") : won && !bad ? tr("A clean win. Let's look at how you did it.") : won ? tr("You won, but there were chances to finish sooner.") : won === false && bad ? tr("{n} moves decided this game. Let's find them.", { n: bad }) : tr("A close game. Small moments made the difference.");
    const est = { w: level(rv.str?.w), b: level(rv.str?.b) }, av = (c) => `<div>${esc(nameOf(c))}<strong class="num">${rv.acc[c] ?? "–"}</strong><small class="num">${tr("accuracy")}${est[c] ? `<br>${tr(est[c])}` : ""}</small></div>`;
    root.innerHTML = `${bar(tr("Game review"), `<button class="ib" data-a="more" aria-label="${tr("More")}">${icon("more")}</button>`)}<div class="scroll stack" style="padding-top:4px"><div class="coach" style="padding:0;height:auto">${botFace("okoro")}<div class="say" style="min-height:0">${line}</div></div>
      ${graph(rv)}<div class="acc">${av("w")}${av("b")}</div>${rv.opening ? `<p class="soft">${icon("board", "").replace('class="i ', 'style="display:inline;width:18px;height:18px;vertical-align:-3px" class="i ')} <bdi>${esc(rv.opening.name)}</bdi></p>` : ""}
      ${tips.moments.length ? `<div class="head" style="margin-top:8px!important"><h2>${tr("Key moments")}</h2></div><div class="moments">${tips.moments.map((i) => `<button data-a="ply" data-v="${i + 1}">${miniBoard(fens[i + 1], g.color === "b")}<span class="row">${badgeSVG(rv.moves[i].q)}<b class="cut"><bdi dir="ltr">${fens[i].split(" ")[5]}${list[i].color === "w" ? "." : "…"} ${list[i].san}</bdi></b></span></button>`).join("")}</div>` : ""}
      <div class="panelbox tips"><h2>${tr("What to work on")}</h2>${tips.tips.map((x) => `<p>${icon("target")}<span>${worded(x)}</span></p>`).join("")}${tips.errors.length ? `<button class="btn gold" data-a="learn">${tr("Learn from your mistakes")}<span class="num">${tips.errors.length}</span></button>` : ""}</div>
      <table class="qt"><tbody>${ROWS.map((q) => `<tr><td>${tr(QUALITY[q].label)}</td>${cell("w", q)}<td>${badgeSVG(q)}</td>${cell("b", q)}</tr>`).join("")}</tbody></table><table class="qt ph"><tbody>${phases(fens, list, rv.evals).map((x) => `<tr><td>${tr(x.name)}</td>${["w", "b"].map((c) => `<td>${x[c] ? badgeSVG(x[c]) : "–"}</td>`).join("<td></td>")}</tr>`).join("")}</tbody></table>${clocks()}</div><div class="foot row"><button class="btn gold big" data-a="walk">${tr("Start review")}</button>${g.bot || rv.acc[g.color] != null ? `<button class="btn big square" data-a="share" aria-label="${tr("Share")}">${icon("share")}</button>` : ""}</div>`;
    $("#cur", root)?.remove();
  }
  /* How each side used the clock, one bar per move. */
  function clocks() {
    const T = tips.time; if (!T || T.filter((x) => x != null).length < 8) return ""; const top = Math.max(...T.map((x) => x || 0), 1), W = 360 / n, avg = (c) => { const l = T.filter((x, i) => x != null && list[i].color === c); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
    return `<div class="panelbox"><h2>${tr("Time per move")}</h2><svg class="times" dir="ltr" viewBox="0 0 360 96" preserveAspectRatio="none" data-a="seek" role="img" aria-label="${tr("Time per move")}">${T.map((s, i) => { if (s == null) return ""; const h = Math.max(1.5, Math.sqrt(s / top) * 44), up = list[i].color === "w", bad = BADQ.has(rv.moves[i].q) && rv.moves[i].q !== "inaccuracy"; return `<rect x="${(i * W).toFixed(2)}" y="${up ? 47 - h : 49}" width="${Math.max(1, W * 1.6).toFixed(2)}" height="${h.toFixed(1)}" fill="${bad ? QUALITY[rv.moves[i].q].color : up ? "var(--text)" : "var(--soft)"}"/>`; }).join("")}<path d="M0 48H360" stroke="var(--line)" stroke-width="2"/></svg><p class="soft num row" style="justify-content:space-between;font-size:14px"><span>${esc(nameOf("w"))}: ${tr("{t} on average", { t: took(avg("w")) })}</span><span>${esc(nameOf("b"))}: ${tr("{t} on average", { t: took(avg("b")) })}</span></p></div>`;
  }
  /* 3. move by move */
  function walk(at = 0) {
    stage = "walk"; root.classList.add("play", "walk"); root.classList.toggle("tall", !!n && root.clientHeight - Math.min(root.clientWidth, 520) > 48 + 62 + 20 + 44 + 100 + 120);
    root.innerHTML = `${bar(rv?.opening ? `<bdi>${esc(rv.opening.name)}</bdi>` : tr(id ? "Review" : "Analysis"), `<button class="ib" data-a="more" aria-label="${tr("More")}">${icon("more")}</button>`)}<div class="mid"><div class="coach"></div><div class="evb"><i></i><b></b></div><div id="bd"></div>${rv ? graph(rv, 44) : ""}${n ? '<div class="strip" dir="ltr"></div><div class="deck"></div>' : ""}</div><div class="tools"></div>`;
    board = new Board($("#bd", root), { flip: g.color === "b", can: (c) => c === (branch ? branch.chess.turn() : fens[ply].split(" ")[1]), onMove: tryMove }); show(at, false);
  }
  const bubble = (h, t, ln = "", ev = "", line = false) => { $(".coach", root).innerHTML = `${botFace("okoro")}<div class="say"><h3>${h}${ev ? `<span class="num" dir="ltr">${ev}</span>` : ""}</h3>${line ? `<bdi dir="ltr">${t}</bdi>` : t}${ln ? `<div class="ln">${line ? `<bdi dir="ltr">${ln}</bdi>` : ln}</div>` : ""}</div>`; };
  const setBar = (w, t) => { const e = $(".evb", root); e.firstChild.style.transform = `scaleX(${w / 100})`; e.lastChild.textContent = t; e.classList.toggle("neg", w < 50); };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, t, hot, off]) => `<button data-a="${a}" class="${hot ? "hot" : ""}" ${off ? "disabled" : ""}>${icon(i)}${tr(t)}</button>`).join(""); };
  function place(f, m, o = {}) { const c = new Chess(f); board.set(f, { last: m ? [m.from, m.to] : [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, ...o }); board.setMoves(c.moves({ verbose: true })); }
  function show(p, sound = true, o = {}) {
    const fwd = p === ply + 1; ply = p; branch = null; retry = null; shown = false; live?.abort(); const m = list[p - 1], r = rv?.moves[p - 1];
    place(fens[p], m, o); if (sound && fwd && m) moveSound(m, m.color === g.color);
    if (n) { const st = $(".strip", root); st.innerHTML = stripHTML(sans, p, (i) => (rv && KEY.has(rv.moves[i].q) ? badgeSVG(rv.moves[i].q) : "")); centerStrip(st); if (root.classList.contains("tall")) moveTable($(".deck", root), list, p, (i) => (rv && rv.moves[i].q !== "forced" ? badgeSVG(rv.moves[i].q) : "")); }
    if (!rv) return liveEval(fens[p]);
    const e = rv.evals[p]; setBar(e.w, evalText(e)); $("#cur", root).setAttribute("d", `M${(p / n) * 360} 0V44`);
    board.setBadges(r && r.q !== "forced" ? [{ sq: m.to, q: r.q }] : []); { const hit = r && ["mistake", "blunder"].includes(r.q) && r.t[1]?.reply && rv.moves[p]?.best; board.setArrows(r && BADQ.has(r.q) ? [{ from: r.best.slice(0, 2), to: r.best.slice(2, 4), color: "#4fae62" }, ...(hit ? [{ from: hit.slice(0, 2), to: hit.slice(2, 4), color: "#d8553f" }] : [])] : []); }
    if (!r) bubble(tr("The starting position"), tr("Step forward, or move a piece to explore on your own."));
    else bubble(`${badgeSVG(r.q)}<span style="color:${dim(QUALITY[r.q].color)}">${phrase(r.q, m.san)}</span>`, worded(r.t), tips?.time?.[p - 1] != null ? tr("Took {t}", { t: took(tips.time[p - 1]) }) : "", evalText(e));
    const keyN = rv.moves.findIndex((x, i) => i >= p && KEY.has(x.q) && (list[i].color === g.color || !g.bot));
    tools([["best", "target", "Best line", 0, !r || r.q === "best"], ["retry", "undo", "Retry", 0, !r || !BADQ.has(r.q)], ["key", "bolt", "Key move", 0, keyN < 0], ["prev", "left", "Back", 0, !p], ["next", "right", "Next", 1, p >= n]]);
  }
  const phrase = (q, m) => tr({ brilliant: "{m} is brilliant", great: "{m} is a great move", best: "{m} is the best move", excellent: "{m} is excellent", good: "{m} is good", book: "{m} is a book move", forced: "{m} is forced", inaccuracy: "{m} is an inaccuracy", mistake: "{m} is a mistake", miss: "{m} is a missed chance", blunder: "{m} is a blunder" }[q], { m });
  const dim = (c) => `color-mix(in srgb, ${c} 78%, #000)`;
  /* free exploration: any move on the board starts a side line */
  async function liveEval(f) {
    live?.abort(); const a = (live = new AbortController()), c = new Chess(f), white = c.turn() === "w"; board.setBadges([]); board.setArrows([]);
    tools(branch || !id ? [["flipb", "flip", "Flip"], ["prev", "undo", "Undo", 0, !branch], ...(id ? [["ret", "close", "Back to game", 1]] : [])] : [["flipb", "flip", "Flip"], ["prev", "left", "Back", 0, !ply], ["next", "right", "Next", 1, ply >= n]]);
    if (c.isGameOver()) { const t = tr(c.isCheckmate() ? "Checkmate" : "Draw"); setBar(c.isCheckmate() ? (white ? 0 : 100) : 50, t); return bubble(t, tr(c.isCheckmate() ? (white ? "Black wins in this line." : "White wins in this line.") : "Neither side can win from here.")); }
    bubble(tr("Exploring"), tr("Reading the position…")); let last = 0;
    const paint = (lines) => { if (dead || a.signal.aborted || !lines[0]) return; const l = white ? lines[0] : flipLine(lines[0]); setBar(winPct(l), evalText(l)); const b = lines[0].pv[0]; board.setArrows([{ from: b.slice(0, 2), to: b.slice(2, 4), color: "#4a86e0" }]); bubble(tr("Best is {m}", { m: pvSan(f, lines[0].pv, 1)[0] }), esc(pvSan(f, lines[0].pv, 7).join(" ")), lines[1] ? `${evalText(white ? lines[1] : flipLine(lines[1]))}  ${esc(pvSan(f, lines[1].pv, 5).join(" "))}` : "", evalText(l), true); };
    try { const r = await engine.go({ fen: f, nodes: 700000, multipv: 2, signal: a.signal, info: (l) => { const t = performance.now(); if (t - last > 350 && l[0]?.depth > 7) { last = t; paint(l); } } }); if (r) paint(r.lines); } catch { if (!dead) bubble(tr("Engine unavailable"), tr("Connect once to download it.")); }
  }
  async function tryMove(mv) {
    const f = branch ? branch.chess.fen() : fens[ply], c = new Chess(f); let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; }
    if (retry) return judge(m, mv, f);
    if (!branch && list[ply] && list[ply].lan === m.lan) return show(ply + 1, true, { dropped: mv.dropped });
    branch ||= { chess: new Chess(f), at: ply }; branch.chess.move(m.san); moveSound(m); tg.haptic("light"); place(m.after, m, { dropped: mv.dropped }); liveEval(m.after);
  }
  /* Hands-free: the game plays itself, lingering on the moves that mattered. */
  function stopPlay() { clearTimeout(playing); playing = 0; }
  function autoplay() { closeSheet(); if (ply >= n) show(0, false); const step = () => { if (dead || stage !== "walk" || branch || retry || ply >= n) return stopPlay(); show(ply + 1); playing = setTimeout(step, rv && KEY.has(rv.moves[ply - 1].q) ? 3200 : 1100); }; stopPlay(); playing = setTimeout(step, 500); }
  /* Take over from this position against a bot. The moves so far come along, so the game can still be reviewed. */
  function playHere() {
    const now = branch ? branch.chess.fen() : fens[ply], moves = [...list.slice(0, branch ? branch.at : ply).map((m) => m.lan), ...(branch ? branch.chess.history({ verbose: true }).map((m) => m.lan) : [])], level = nextBot(), near = [...new Set([g.bot && botById(g.bot), level, BOTS.at(-1)].filter(Boolean))]; let color = now.split(" ")[1]; void level;
    const s = sheet(`<h1>${tr("Play from here")}</h1><div id="sd">${seg("side", [["w", pieceImg("k", "w") + tr("White")], ["b", pieceImg("k", "b") + tr("Black")]], color)}</div><p class="soft" style="font-size:14.5px">${tr("Pick who plays the other side. Your rating stays put.")}</p><div class="list">${near.map((b) => `<button class="item" data-a="vs" data-v="${b.id}">${botFace(b.id)}<b class="grow">${esc(botName(b))} <span class="soft num">${b.rating}</span></b>${icon("right", "soft")}</button>`).join("")}</div>`, {
      side: (v) => { color = v; s.el.querySelectorAll('[data-a="side"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v)); },
      vs: (v) => { const run = () => { closeSheet(); go("game", { game: { ...newGame(botById(v), { color, tc: "", assist: "1" }), moves: moves.join(" ") } }); }; if (store.current()) confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), run); else run(); } });
  }
  const canPlay = () => id && !g.startFen && !new Chess(branch ? branch.chess.fen() : fens[ply]).isGameOver();
  function startRetry() { const p = ply, c = list[p - 1].color; retry = { p }; place(fens[p - 1], list[p - 2]); board.setBadges([]); board.setArrows([]); setBar(rv.evals[p - 1].w, evalText(rv.evals[p - 1])); bubble(tr("Your turn"), tr(c === "w" ? "Find something better than {m} for White." : "Find something better than {m} for Black.", { m: list[p - 1].san })); tools([["ret", "close", "Give up"], ["rhint", "hint", "Hint"]]); }
  async function judge(m, mv, f) {
    const p = retry.p, r = rv.moves[p - 1], bestW = m.color === "w" ? rv.evals[p - 1].w : 100 - rv.evals[p - 1].w; place(m.after, m, { dropped: mv.dropped }); board.setMoves([]); moveSound(m); let ok = m.lan === r.best || m.san.includes("#");
    if (!ok) { bubble(tr("Checking"), tr("One moment…")); const c = new Chess(m.after); try { const e = c.isGameOver() ? null : await engine.go({ fen: m.after, nodes: rv.nodes }); if (dead || retry?.p !== p) return; ok = !!e && 100 - winPct(e.lines[0]) > bestW - 3; } catch { ok = false; } }
    board.setBadges([{ sq: m.to, q: ok ? "right" : "wrong" }]); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error");
    if (ok) { bubble(`${badgeSVG("right")}${tr("{m} is right", { m: m.san })}`, tr(m.lan === r.best ? "That was the best move." : "Good enough to keep your chances.")); tools([["ret", "undo", "Review"], ["next", "right", "Next", 1, p >= n]]); }
    else { bubble(`${badgeSVG("wrong")}${tr("Not {m}", { m: m.san })}`, tr("Have another look.")); setTimeout(() => { if (!dead && retry?.p === p) { place(f, list[p - 2]); board.setBadges([]); } }, 900); }
  }
  function bestLine() { if (shown) return show(ply, false); shown = true; const r = rv.moves[ply - 1], f = fens[ply - 1]; place(f, list[ply - 2]); board.setBadges([]); board.setArrows([{ from: r.best.slice(0, 2), to: r.best.slice(2, 4), color: "#4fae62" }]); bubble(`${badgeSVG("best")}${tr("{m} was best", { m: pvSan(f, r.pv, 1)[0] })}`, `<bdi dir="ltr">${esc(pvSan(f, r.pv, 8).join(" "))}</bdi>`, tr("Tap Best line again to go back.")); }
  const undoB = () => { const u = branch.chess.undo(); void u; const h = branch.chess.history({ verbose: true }); if (!h.length) { const at = branch.at; branch = null; return show(at, false); } const m = h[h.length - 1]; place(branch.chess.fen(), m); liveEval(branch.chess.fen()); };
  const keys = (e) => { if (stage !== "walk" || document.querySelector(".veil")) return; if (e.key === "ArrowRight") { stopPlay(); if (!branch && ply < n) show(ply + 1); } else if (e.key === "ArrowLeft") { stopPlay(); if (branch) undoB(); else if (ply) show(ply - 1, false); } };
  addEventListener("keydown", keys); root.addEventListener("pointerdown", () => playing && stopPlay(), true);
  acts(root, { share: () => (g.bot ? shareGame(g) : shareReview(g, rv, fens, list)), learn: () => go("drill", { gid: id }), find: (v) => { const i = rv.moves.findIndex((m, k) => m.q === v.slice(1) && list[k].color === v[0]); if (i >= 0) walk(i + 1); }, back: () => (stage === "walk" && rv ? summary() : back()), redo: analyse, walk: () => walk(0), ply: (v) => (stage === "sum" ? walk(+v) : show(+v, false)), next: () => ply < n && show(ply + 1), prev: () => (branch ? undoB() : ply && show(ply - 1, false)), best: bestLine, retry: startRetry, ret: () => show(branch ? branch.at : retry ? retry.p : ply, false), rhint: () => { const b = rv.moves[retry.p - 1].best; board.setMarks([[b.slice(0, 2), "hint"]]); },
    key: () => { const i = rv.moves.findIndex((x, k) => k >= ply && KEY.has(x.q) && (list[k].color === g.color || !g.bot)); if (i >= 0) show(i + 1); }, seek: (_, el, e) => { const r = el.getBoundingClientRect(), p = Math.round(((e.clientX - r.left) / r.width) * n); if (stage === "sum") walk(p); else show(p, false); }, flipb: () => board.setFlip(!board.flip),
    more: () => sheet(`<h1>${tr(stage === "walk" ? "Options" : "This game")}</h1><div class="list">${stage === "walk" ? `<button class="item" data-a="flip">${icon("flip")}<b>${tr("Flip board")}</b></button>${n && !branch ? `<button class="item" data-a="auto">${icon("play")}<b>${tr("Play through the game")}</b></button>` : ""}${canPlay() ? `<button class="item" data-a="here">${icon("rematch")}<span><b>${tr("Play from here")}</b><small>${tr("Take over against a bot")}</small></span></button>` : ""}${id ? `<button class="item" data-a="fen">${icon("copy")}<b>${tr("Copy FEN")}</b></button>` : ""}` : ""}${g.site ? `<button class="item" data-a="orig">${icon("globe")}<b>${tr("Open on {site}", { site: SITES[g.site] })}</b></button>` : ""}<button class="item" data-a="${id ? "pgn" : "fen"}">${icon("copy")}<span><b>${tr(id ? "Copy PGN" : "Copy FEN")}</b>${rv && id ? `<small>${tr("With the review written in")}</small>` : ""}</span></button>${id ? `<button class="item" data-a="deep">${icon("search")}<span><b>${tr("Analyse again, deeper")}</b><small>${tr("Takes about four times as long")}</small></span></button><button class="item red" style="color:var(--bad)" data-a="del">${icon("trash")}<b>${tr("Delete game")}</b></button>` : ""}</div>`, { auto: autoplay, here: playHere, orig: () => { closeSheet(); tg.openLink(original(g)); }, flip: () => { closeSheet(); board.setFlip(!board.flip); }, pgn: () => { closeSheet(); tg.copy(rv && !branch ? annotated(g, pgn(g).split("\n\n")[0], fens, list, rv) : pgn(g)).then((k) => toast(k ? tr("PGN copied") : tr("Copying is blocked here"))); }, fen: () => { closeSheet(); tg.copy(branch ? branch.chess.fen() : fens[ply]).then((k) => toast(k ? tr("FEN copied") : tr("Copying is blocked here"))); }, deep: () => { closeSheet(); const d = store.settings.depth; store.settings.depth = "deep"; analyse(); store.settings.depth = d; }, del: () => confirmSheet(tr("Delete this game?"), tr("The game and its review are removed from this account."), tr("Delete game"), () => { store.deleteGame(id); drills.forget(id); back(true); }) }) });
  if (!id) walk(0); else if (n < 1) { toast(tr("There are no moves to review.")); setTimeout(() => back(true)); }
  else if (watch) walk(0); else store.getReview(id).then((r) => { if (dead) return; if (validReview(r, n)) { rv = r; tips = learn(); if (!g.acc) { g.acc = r.acc; store.saveGame(g); } return at ? walk(at) : summary(); } return ads.gate("review").then((ok) => { if (dead) return; if (ok) analyse(); else walk(0); }); });
  return { destroy() { dead = true; stopPlay(); removeEventListener("keydown", keys); abort.abort(); live?.abort(); }, back: () => { if (stage === "walk" && rv && id) { summary(); return false; } } };
}
