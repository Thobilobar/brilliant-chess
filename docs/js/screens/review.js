/* Game review and free analysis. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js";
import { esc, acts, $, icon, pic, lead, bar, botFace, sheet, closeSheet, confirmSheet, toast, stripHTML, centerStrip, moveTable, seg, pieceImg, captured, clock } from "../ui.js";
import { QUALITY, badgeSVG } from "../art.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr, botName, worded } from "../i18n.js"; import * as ads from "../ads.js"; import { back, go } from "../nav.js"; import { botById } from "../bots.js";
import { Board } from "../board.js"; import { play, moveSound } from "../sound.js"; import { Engine, engine, winPct, evalText, flipLine } from "../engine.js"; import { loadOpenings, openingOf, inBook } from "../openings.js";
import { assess, reviewGame, replay, split, pvSan, DEPTHS, level, phases, insights, annotated } from "../review.js"; import * as drills from "../drills.js"; import { original, SITES } from "../imports.js"; import { miniBoard } from "../board.js"; import { newGame } from "./game.js"; import { nextBot } from "./home.js"; import { BOTS } from "../bots.js"; import * as skills from "../skills.js"; import * as T from "../train.js"; import { hit } from "../quests.js"; import { hear } from "../rating.js"; import { run as onward, headline, bridge } from "./train.js"; import { themeName } from "../puzzles.js"; import { pgn } from "./home.js"; import { shareGame, shareReview } from "../share.js";
const ROWS = ["brilliant", "great", "best", "excellent", "good", "book", "inaccuracy", "mistake", "miss", "blunder"], KEY = new Set(["brilliant", "great", "inaccuracy", "mistake", "miss", "blunder"]), BADQ = new Set(["inaccuracy", "mistake", "miss", "blunder"]);

function graph(rv, h = 84) {
  const n = rv.evals.length - 1 || 1, X = (i) => (i / n) * 360, Y = (w) => h - (w / 100) * h, pts = rv.evals.map((e, i) => `${X(i).toFixed(1)} ${Y(e.w).toFixed(1)}`);
  const dots = rv.moves.map((m, i) => (["brilliant", "great", "mistake", "miss", "blunder"].includes(m.q) ? `<circle cx="${X(i + 1)}" cy="${Math.max(5, Math.min(h - 5, Y(rv.evals[i + 1].w)))}" r="4" fill="${QUALITY[m.q].color}" stroke="#fff" stroke-width="1"/>` : "")).join("");
  return `<svg class="graph" data-a="seek" viewBox="0 0 360 ${h}" preserveAspectRatio="none" style="height:${h}px" role="img" aria-label="${tr("Evaluation through the game")}"><path d="M0 ${h}L${pts.join("L")}L360 ${h}Z" fill="#fbf7ec"/><path d="M0 ${h / 2}H360" stroke="#8a93a6" stroke-width="1" stroke-dasharray="4 4"/>${dots}<path id="cur" d="M0 0V${h}" stroke="#ffb938" stroke-width="3"/></svg>`;
}

const validReview = (r, n) => r?.v === 2 && Array.isArray(r.moves) && r.moves.length === n && r.evals?.length === n + 1 && r.moves.every((m) => QUALITY[m.q] && Array.isArray(m.t));
/* Phones with cores to spare check both halves of a game at once. */
let spare; const second = () => ((navigator.hardwareConcurrency || 1) >= 4 && (navigator.deviceMemory || 4) >= 3 ? (spare ||= new Engine()) : null);

export function review(root, { id, fen, flip, watch, at, train, classic }) {
  const g = classic || (id ? store.games.find((x) => x.id === id) : { moves: "", startFen: fen, color: flip ? "b" : "w", white: { name: "White" }, black: { name: "Black" }, result: "*", ts: Date.now() });
  const own = id || classic; if (!g) { setTimeout(() => back(true)); return; }
  const { fens, list } = replay(g.moves, g.startFen), abort = new AbortController(); let rv = null, dead = false, stage = "";
  let ply = 0, branch = null, board, live = null, retry = null, shown = false, tips = null, playing = 0, running = false, demo = false, led = false, weak = null; const lines = [], known = new Map(), grades = new Map(); /* lines: the player's own side lines; known: engine answers by position */ const n = list.length, sans = list.map((m) => m.san);
  loadOpenings().catch(() => {});
  const nameOf = (c) => (g.bot && c !== g.color ? botName(botById(g.bot)) : g.bot ? tg.firstName() : g[c === "w" ? "white" : "black"].name);

  const here = () => (branch ? (branch.cur ? branch.line.moves[branch.cur - 1].after : fens[branch.line.at]) : fens[ply]);
  /* Every reviewed game teaches the training plan something, once. */
  function absorb() { if (weak || !rv || !id) return; if (g.two) return void (weak = []); weak = skills.learn(g, fens, list, rv); if (train) { hear(store.profile, rv.str?.[g.color]); store.saveProfile(); T.reviewed(id, weak, Math.min(5, drills.fromReview(g, fens, list, rv).length)); } }
  /* 1. running the engine */
  async function analyse() {
    stage = "run"; let share = 0; const d = DEPTHS[store.settings.depth] || DEPTHS.standard, two = second();
    root.classList.add("play"); root.innerHTML = `${bar(tr("Game review"))}<div class="mid"><div class="evb"><i></i></div><div id="bd"></div><div class="panel" style="padding-top:20px"><div class="row"><h2 class="grow">${tr("Analysing your game")}</h2><b class="num" id="pc">0%</b></div><div class="prog" style="margin:12px 0"><i style="transform:scaleX(0)"></i></div><span class="soft">${tr("Stockfish is checking every move on your phone.")}</span></div></div>`;
    const b = new Board($("#bd", root), { flip: g.color === "b" }); b.set(fens[0], { animate: false });
    try {
      await loadOpenings().catch(() => {});
      ads.during(() => !dead && stage === "run" && !rv && share < 0.45); const r = await reviewGame(g, engine, { nodes: d.nodes, helper: two, signal: abort.signal, onProgress: (i, t, w, f, m) => { if (dead) return; share = i / t; if (f) b.set(f, { last: m ? [m.from, m.to] : [] }); if (f) $(".evb i", root).style.transform = `scaleX(${w / 100})`; $(".prog i", root).style.transform = `scaleX(${(i + 1) / (t + 1)})`; $("#pc", root).textContent = Math.round(((i + 1) / (t + 1)) * 100) + "%"; } });
      if (!r || dead) return; rv = r; tips = null; store.setReview(id, r); hit("review"); if (!g.two) drills.add(drills.fromReview(g, fens, list, r)); g.acc = r.acc; if (r.opening) g.opening = r.opening.name.split(":")[0]; store.saveGame(g); play("right"); tg.haptic("success"); summary();
    } catch { if (!dead) $(".panel", root).innerHTML = `<h2>${tr("The review engine is not downloaded yet")}</h2><p class="soft" style="margin:6px 0 12px">${tr("Connect once and reviews work offline from then on.")}</p><button class="btn gold" data-a="redo">${tr("Try again")}</button>${train ? `<button class="btn plain" data-a="pass">${tr("Skip this step")}</button>` : ""}`; }
  }
  /* 2. the overview */
  const learn = () => insights(g, fens, list, rv), took = (s) => (s >= 60 ? tr("{m} min {s} s", { m: Math.floor(s / 60), s: Math.round(s % 60) }) : tr("{s} s", { s: s < 10 ? Math.round(s * 10) / 10 : Math.round(s) }));
  function summary() {
    stopPlay(); root.classList.remove("alt"); tips ||= learn(); absorb();
    stage = "sum"; branch = null; live?.abort(); root.classList.remove("play"); const cnt = (c, q) => rv.moves.filter((m, i) => m.q === q && list[i].color === c).length, me = g.color, mine = rv.moves.filter((_, i) => list[i].color === me), bad = mine.filter((m) => m.q === "blunder" || m.q === "miss").length, good = mine.find((m) => m.q === "brilliant") ? "brilliant" : mine.find((m) => m.q === "great") ? "great" : "";
    const won = g.result === "1/2-1/2" || g.result === "*" ? null : (g.result === "1-0") === (me === "w");
    const cell = (c, q) => { const k = cnt(c, q); return `<td class="${k ? "" : "none"}" style="--q:${QUALITY[q].color}">${k ? `<button data-a="find" data-v="${c}${q}" aria-label="${tr(QUALITY[q].label)}: ${k}">${k}</button>` : 0}</td>`; };
    const line = good === "brilliant" ? tr("You found a brilliant move in this one. Let's see it again.") : won && !bad ? tr("A clean win. Let's look at how you did it.") : won ? tr("You won, but there were chances to finish sooner.") : won === false && bad ? tr("{n} moves decided this game. Let's find them.", { n: bad }) : tr("A close game. Small moments made the difference.");
    const est = { w: level(rv.str?.w), b: level(rv.str?.b) }, av = (c) => `<div><span class="side">${pieceImg("k", c)}<span class="cut">${esc(nameOf(c))}</span></span><strong class="num">${rv.acc[c] ?? "–"}</strong><small class="num">${tr("accuracy")}${est[c] ? `<br>${tr(est[c])}` : ""}</small></div>`;
    root.innerHTML = `${bar(tr("Game review"), `<button class="ib" data-a="more" aria-label="${tr("More")}">${icon("more")}</button>`)}<div class="scroll stack" style="padding-top:4px"><div class="coach" style="padding:0;height:auto">${botFace("okoro")}<div class="say" style="min-height:0">${line}</div></div>
      ${graph(rv)}<div class="acc">${av("w")}${av("b")}</div>${rv.opening ? `<p class="soft">${icon("board", "").replace('class="i ', 'style="display:inline;width:18px;height:18px;vertical-align:-3px" class="i ')} <bdi>${esc(rv.opening.name)}</bdi></p>` : ""}
      ${tips.moments.length ? `<div class="head" style="margin-top:8px!important"><h2>${tr("Key moments")}</h2></div><div class="moments">${tips.moments.map((i) => `<button data-a="ply" data-v="${i + 1}">${miniBoard(fens[i + 1], g.color === "b")}<span class="row">${badgeSVG(rv.moves[i].q)}<b class="cut"><bdi dir="ltr">${fens[i].split(" ")[5]}${list[i].color === "w" ? "." : "…"} ${list[i].san}</bdi></b></span></button>`).join("")}</div>` : ""}
      <div class="panelbox tips"><h2>${tr("What to work on")}</h2>${tips.tips.map((x) => `<p>${icon("target")}<span>${worded(x)}</span></p>`).join("")}${weak?.length ? `<p class="added">${icon("bolt")}<span>${tr("Added to your training: {x}", { x: weak.slice(0, 3).map((k) => tr(themeName(k))).join(", ") })}</span></p>` : ""}${tips.errors.length && !train && !g.two ? `<button class="btn gold" data-a="learn">${tr("Learn from your mistakes")}<span class="num">${tips.errors.length}</span></button>` : ""}</div>
      <table class="qt"><tbody><tr class="who2"><td></td><td>${pieceImg("k", "w")}</td><td></td><td>${pieceImg("k", "b")}</td></tr>${ROWS.map((q) => `<tr><td>${tr(QUALITY[q].label)}</td>${cell("w", q)}<td>${badgeSVG(q)}</td>${cell("b", q)}</tr>`).join("")}</tbody></table><table class="qt ph"><tbody>${phases(fens, list, rv.evals).map((x) => `<tr><td>${tr(x.name)}</td>${["w", "b"].map((c) => `<td>${x[c] ? badgeSVG(x[c]) : "–"}</td>`).join("<td></td>")}</tr>`).join("")}</tbody></table>${clocks()}</div><div class="foot ${train ? "stack" : "row"}">${inRound() ? `<button class="btn gold big" data-a="lead">${icon("go")}${tr(T.state().at ? "Continue the review" : "Go through the game")}</button><button class="btn plain" data-a="pass">${tr(tips.errors.length ? "Skip to your mistakes" : "Skip to the puzzles")}</button>` : train ? `<button class="btn gold big" data-a="onward">${headline().go}</button><button class="btn plain" data-a="walk">${tr("Look at the game again")}</button>` : `<button class="btn gold big" data-a="walk">${tr("Start review")}</button>`}${!train && (g.bot || rv.acc[g.color] != null) ? `<button class="btn big square" data-a="share" aria-label="${tr("Share")}">${icon("share")}</button>` : ""}</div>`;
    $("#cur", root)?.remove(); if (inRound() && !led) { led = true; lead($("[data-a=lead]", root), 8); }
  }
  /* How each side used the clock, one bar per move. */
  function clocks() {
    const T = tips.time; if (!T || T.filter((x) => x != null).length < 8) return ""; const top = Math.max(...T.map((x) => x || 0), 1), W = 360 / n, avg = (c) => { const l = T.filter((x, i) => x != null && list[i].color === c); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
    return `<div class="panelbox"><h2>${tr("Time per move")}</h2><svg class="times" dir="ltr" viewBox="0 0 360 96" preserveAspectRatio="none" data-a="seek" role="img" aria-label="${tr("Time per move")}">${T.map((s, i) => { if (s == null) return ""; const h = Math.max(1.5, Math.sqrt(s / top) * 44), up = list[i].color === "w", bad = BADQ.has(rv.moves[i].q) && rv.moves[i].q !== "inaccuracy"; return `<rect x="${(i * W).toFixed(2)}" y="${up ? 47 - h : 49}" width="${Math.max(1, W * 1.6).toFixed(2)}" height="${h.toFixed(1)}" fill="${bad ? QUALITY[rv.moves[i].q].color : up ? "var(--text)" : "var(--soft)"}"/>`; }).join("")}<path d="M0 48H360" stroke="var(--line)" stroke-width="2"/></svg><p class="soft num row" style="justify-content:space-between;font-size:14px"><span>${esc(nameOf("w"))}: ${tr("{t} on average", { t: took(avg("w")) })}</span><span>${esc(nameOf("b"))}: ${tr("{t} on average", { t: took(avg("b")) })}</span></p></div>`;
  }
  /* 3. move by move */
  function walk(at = 0) {
    stage = "walk"; root.classList.add("play", "walk");
    root.innerHTML = `${bar(rv?.opening ? `<bdi>${esc(rv.opening.name)}</bdi>` : tr(classic ? "Famous games" : id ? "Review" : "Analysis"), `<button class="ib" data-a="more" aria-label="${tr("More")}">${icon("more")}</button>`)}<div class="mid"><div class="coach"></div><div class="who" id="wt"></div><div class="evb"><i></i><b></b></div><div id="bd"></div><div class="who" id="wb"></div>${rv ? graph(rv, 36) : ""}<div class="strip" dir="ltr"></div>${n ? '<div class="deck"></div>' : ""}</div><div class="tools"></div>`; root.classList.toggle("tall", !!n && root.clientHeight - Math.min(root.clientWidth, 520) - (parseFloat(getComputedStyle($(".tools", root)).paddingBottom) - 4) > 48 + 62 + 20 + 36 + 60 + 100 + 76);
    running = demo = false; board = new Board($("#bd", root), { flip: g.color === "b", can: (c) => c === here().split(" ")[1], onMove: tryMove }); show(at, false);
  }
  const bubble = (h, t, ln = "", ev = "", line = false) => { $(".coach", root).innerHTML = `${botFace("okoro")}<div class="say"><h3>${h}${ev ? `<span class="num" dir="ltr">${ev}</span>` : ""}</h3>${line ? `<bdi dir="ltr">${t}</bdi>` : t}${ln ? `<div class="ln">${line ? `<bdi dir="ltr">${ln}</bdi>` : ln}</div>` : ""}</div>`; };
  const setBar = (w, t) => { const e = $(".evb", root); e.firstChild.style.transform = `scaleX(${w / 100})`; e.lastChild.textContent = t; e.classList.toggle("neg", w < 50); };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, t, hot, off]) => `<button data-a="${a}" class="${hot ? "hot" : ""}" ${off ? "disabled" : ""}>${icon(i)}${tr(t)}</button>`).join(""); };
  /* Who sits where: colour, name, what they have taken, and who is ahead. */
  function seats() {
    const x = captured(here()), put = (el, c) => { const k = c === "w" ? "white" : "black", t = g.clk && !branch ? g.clk.slice(0, ply).filter((_, i) => list[i].color === c).at(-1) ?? (g.tc ? g.tc.base * 10 : null) : null, turn = here().split(" ")[1] === c; el.className = `who ${turn ? "turn" : ""}`; el.innerHTML = `${pieceImg("k", c)}<b class="cut"><bdi>${esc(own ? nameOf(c) : tr(c === "w" ? "White" : "Black"))}</bdi></b><span class="num soft">${g[k]?.rating || ""}</span><span class="caps">${x[c]}</span>${t != null ? `<span class="num tm">${clock(t * 100)}</span>` : ""}`; };
    put($("#wt", root), board.flip ? "w" : "b"); put($("#wb", root), board.flip ? "b" : "w");
  }
  const flipIt = () => { board.setFlip(!board.flip); seats(); };
  function place(f, m, o = {}) { const c = new Chess(f); board.set(f, { last: m ? [m.from, m.to] : [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, ...o }); board.setMoves(c.moves({ verbose: true })); seats(); }
  function show(p, sound = true, o = {}) {
    const fwd = p === ply + 1; ply = p; branch = null; retry = null; shown = false; root.classList.remove("alt"); live?.abort(); const m = list[p - 1], r = rv?.moves[p - 1]; if (inRound() && p % 4 === 0) T.at(id, p);
    place(fens[p], m, o); if (sound && fwd && m) moveSound(m, m.color === g.color);
    { const st = $(".strip", root); st.className = "strip"; st.innerHTML = stripHTML(sans, p, (i) => (rv && KEY.has(rv.moves[i].q) ? badgeSVG(rv.moves[i].q) : "")); centerStrip(st); if (n && root.classList.contains("tall")) moveTable($(".deck", root), list, p, (i) => (rv && rv.moves[i].q !== "forced" ? badgeSVG(rv.moves[i].q) : "")); }
    if (!rv) return liveEval(fens[p]);
    const e = rv.evals[p]; setBar(e.w, evalText(e)); $("#cur", root).setAttribute("d", `M${(p / n) * 360} 0V36`);
    board.setBadges(r && r.q !== "forced" ? [{ sq: m.to, q: r.q }] : []); { const hit = r && ["mistake", "blunder"].includes(r.q) && r.t[1]?.reply && rv.moves[p]?.best; board.setArrows(r && BADQ.has(r.q) ? [{ from: r.best.slice(0, 2), to: r.best.slice(2, 4), color: "#4fae62" }, ...(hit ? [{ from: hit.slice(0, 2), to: hit.slice(2, 4), color: "#d8553f" }] : [])] : []); }
    if (!r) bubble(tr("The starting position"), tr("Step forward, or move a piece to explore on your own."));
    else bubble(`${badgeSVG(r.q)}<span style="color:${dim(QUALITY[r.q].color)}">${phrase(r.q, m.san)}</span>`, worded(r.t), mineAt(p) || (tips?.time?.[p - 1] != null ? tr("Took {t}", { t: took(tips.time[p - 1]) }) : ""), evalText(e));
    drawTools();
  }
  function drawTools() {
    if (!rv || branch || retry || stage !== "walk") return; const p = ply, r = rv.moves[p - 1];
    if (running) return tools([["prev", "left", "Back", 0, !p], ["pause", "pause", "Pause", 1], ["next", "right", "Next", 0, p >= n], ["toend", "last", "Skip"]]);
    const last = p >= n ? ["after", "check", "Next step", 1] : ["next", "right", "Next", 1]; if (train) return tools([["best", "target", "Best line", 0, !r || r.q === "best"], ["prev", "left", "Back", 0, !p], ["auto", "go", "Continue", p < n, p >= n], p < n ? ["next", "right", "Next"] : last]);
    const keyN = rv.moves.findIndex((x, i) => i >= p && KEY.has(x.q) && (list[i].color === g.color || !g.bot));
    tools([p ? ["best", "target", "Best line", 0, !r || r.q === "best"] : ["auto", "go", "Play"], ["retry", "undo", "Retry", 0, !r || !BADQ.has(r.q)], ["key", "bolt", "Key move", 0, keyN < 0], ["prev", "left", "Back", 0, !p], last]);
  }
  const phrase = (q, m) => tr({ brilliant: "{m} is brilliant", great: "{m} is a great move", best: "{m} is the best move", excellent: "{m} is excellent", good: "{m} is good", book: "{m} is a book move", forced: "{m} is forced", inaccuracy: "{m} is an inaccuracy", mistake: "{m} is a mistake", miss: "{m} is a missed chance", blunder: "{m} is a blunder" }[q], { m });
  const dim = (c) => `color-mix(in srgb, ${c} 78%, #000)`;
  /* ---------- alternate lines ----------
   * Any move that is not the game's own opens a side line. It has its own strip under the board, every move in it is
   * judged like the game's moves, the bar follows, and it stays available until the review is closed. */
  const mineAt = (p) => { const l = lines.filter((x) => x.at === p).at(-1); return l ? `<button class="mine" data-a="reopen"><bdi dir="ltr">${icon("link")}${l.moves.slice(0, 4).map((m) => m.san).join(" ")}</bdi></button>` : ""; };
  const varTools = () => tools([...(own ? [["ret", "close", "Back to game", 1]] : []), ["flipb", "flip", "Flip"], ["first", "first", "First", 0, !branch.cur], ["prev", "left", "Back", 0, !branch.cur && !id], ["next", "right", "Next", 0, branch.cur >= branch.line.moves.length]]);
  function varStrip() {
    const st = $(".strip", root), l = branch.line; st.className = "strip side"; st.innerHTML = `<em>${tr(own ? "Alternate line" : "Your moves")}</em>` + l.moves.map((m, i) => { const [, turn, , , , no] = m.before.split(" "), q = grades.get(m.after + m.lan)?.q; return `${turn === "w" ? `<span class="num">${no}.</span>` : i ? "" : `<span class="num">${no}…</span>`}<button data-a="vply" data-v="${i + 1}" class="${i + 1 === branch.cur ? "on" : ""}">${q ? badgeSVG(q) : ""}${m.san}</button>`; }).join(""); centerStrip(st);
  }
  function enter(line, cur, o = {}) {
    stopPlay(); retry = null; branch = { line, cur, from: branch?.from ?? ply }; root.classList.toggle("alt", !!own); const m = line.moves[cur - 1]; if (m && o.sound !== false) moveSound(m, true);
    place(here(), m || list[line.at - 1], { dropped: o.dropped }); varStrip(); varTools(); liveEval(here(), m);
  }
  async function liveEval(f, m) {
    live?.abort(); const a = (live = new AbortController()), c = new Chess(f), white = c.turn() === "w", e = $(".evb", root); board.setBadges([]); board.setArrows([]);
    if (!branch) tools([["flipb", "flip", "Flip"], ["prev", "left", "Back", 0, !ply], ["next", "right", "Next", 1, ply >= n]]);
    const view = (l) => (white ? l : flipLine(l)), key = m && m.after + m.lan;
    const say = (l, done) => {
      const gr = m && grades.get(key), next = pvSan(f, l[0].pv, 6), v = view(l[0]); if (gr) { board.setBadges([{ sq: m.to, q: gr.q }]); bubble(`${badgeSVG(gr.q)}<span style="color:${dim(QUALITY[gr.q].color)}">${phrase(gr.q, m.san)}</span>`, worded(gr.t), `<bdi dir="ltr">${esc(next.slice(0, 5).join(" "))}</bdi>`, evalText(v)); return; }
      bubble(m ? `<bdi dir="ltr">${m.san}</bdi>` : tr("Best is {m}", { m: next[0] }), esc(next.join(" ")), l[1] && !m ? `${evalText(view(l[1]))}  ${esc(pvSan(f, l[1].pv, 5).join(" "))}` : "", evalText(v), true); void done;
    };
    const arrow = (l) => { const b = l[0].pv[0]; board.setArrows([{ from: b.slice(0, 2), to: b.slice(2, 4), color: "#4a86e0" }]); };
    const judgeIt = async (lines) => { // the same marks as in the game, once both sides of the move are known
      if (!m || grades.has(key)) return; let was = known.get(m.before); if (!was) { const r = await engine.go({ fen: m.before, nodes: 250000, multipv: 2, signal: a.signal }); if (!r || dead || a.signal.aborted) return; known.set(m.before, (was = r.lines)); }
      const i = branch ? branch.cur - 2 : -1, prev = i >= 0 ? branch.line.moves[i] : list[(branch ? branch.line.at : ply) - 1]; grades.set(key, assess(m, m.before, was, lines?.[0], prev, inBook(m.after))); if (branch) varStrip(); if (lines) say(lines, true);
    };
    if (c.isGameOver()) { const mate = c.isCheckmate(), x = tr(mate ? "Checkmate" : "Draw"); setBar(mate ? (white ? 0 : 100) : 50, mate ? (white ? "0–1" : "1–0") : "½–½"); if (m) board.setBadges([{ sq: m.to, q: mate ? "best" : "good" }]); return bubble(x, tr(mate ? (white ? "Black wins in this line." : "White wins in this line.") : "Neither side can win from here.")); }
    const kept = known.get(f); if (kept) { setBar(winPct(view(kept[0])), evalText(view(kept[0]))); arrow(kept); say(kept); try { await judgeIt(kept); } catch {} return; }
    if (!m) bubble(tr("Exploring"), tr("Reading the position…")); else bubble(`<bdi dir="ltr">${m.san}</bdi>`, tr("Reading the position…")); e.classList.add("busy"); let slow = 0, quick = 0;
    try {
      const r = await engine.go({ fen: f, nodes: 600000, multipv: 2, signal: a.signal, info: (l) => { if (dead || a.signal.aborted || !l[0]) return; const t = performance.now(), d = l[0].depth; if (d > 4 && t - quick > 90) { quick = t; setBar(winPct(view(l[0])), evalText(view(l[0]))); } if (d > 9 && t - slow > 380) { slow = t; arrow(l); say(l); } } });
      if (!r || dead || a.signal.aborted) return; e.classList.remove("busy"); known.set(f, r.lines); if (known.size > 400) known.delete(known.keys().next().value); setBar(winPct(view(r.lines[0])), evalText(view(r.lines[0]))); arrow(r.lines); say(r.lines); await judgeIt(r.lines);
    } catch { if (!dead && !a.signal.aborted) { e.classList.remove("busy"); bubble(tr("Engine unavailable"), tr("Connect once to download it.")); } }
  }
  async function tryMove(mv) {
    const f = here(), c = new Chess(f); let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; }
    if (retry) return judge(m, mv, f); const o = { dropped: mv.dropped }; tg.haptic("light");
    if (!branch) {
      if (list[ply]?.lan === m.lan) return show(ply + 1, true, o); const old = lines.find((l) => l.at === ply && l.moves[0]?.lan === m.lan); if (old) return enter(old, 1, o);
      const l = { at: ply, moves: [m] }; lines.push(l); return enter(l, 1, o);
    }
    const { line, cur } = branch; if (line.moves[cur]?.lan === m.lan) return enter(line, cur + 1, o);
    if (cur < line.moves.length && cur) { const l = { at: line.at, moves: [...line.moves.slice(0, cur), m] }; lines.push(l); return enter(l, cur + 1, o); } // a side line of the side line starts its own
    line.moves = [...line.moves.slice(0, cur), m]; enter(line, cur + 1, o);
  }
  const stepBack = () => { if (running) pause(); if (!branch) return ply && show(ply - 1, false); if (branch.cur > (own ? 1 : 0)) return enter(branch.line, branch.cur - 1, { sound: false }); if (own) show(branch.line.at, false); };
  const stepOn = () => { if (running) { if (demo) { demo = false; show(ply, false); } clearTimeout(playing); return advance(); } if (!branch) return ply < n && show(ply + 1); if (branch.cur < branch.line.moves.length) enter(branch.line, branch.cur + 1); };
  /* The guided walk: the game plays itself, quickly through what was fine, slowly where it mattered. After a mistake of the
   * player's own the better move is shown on the board, because that is what the next step asks for. Touching anything but
   * the controls stops it, and Continue picks it up again. */
  const PACE = { slow: 1.5, normal: 1, fast: 0.6 }, pace = () => PACE[store.settings.pace] || 1, ownMove = (i) => g.two || (!g.bot && !g.color) ? true : list[i].color === g.color;
  function hold(ms, f) { clearTimeout(playing); const bubbleEl = $(".coach .say", root); if (ms > 1900 && bubbleEl) { bubbleEl.style.setProperty("--t", ms + "ms"); bubbleEl.classList.add("held"); } playing = setTimeout(function wait() { if (dead) return; if (document.hidden || document.documentElement.dataset.ad === "on" || document.querySelector(".veil")) { playing = setTimeout(wait, 600); return; } f(); }, ms); }
  function stopPlay() { clearTimeout(playing); playing = 0; running = false; }
  const reading = () => Math.max(2400, Math.min(6200, 1300 + ($(".coach .say", root)?.textContent.length || 0) * 38)) * pace();
  function advance() {
    if (dead || stage !== "walk" || branch || retry) return stopPlay(); if (ply >= n) { stopPlay(); return walkEnd(); }
    show(ply + 1); const r = rv?.moves[ply - 1], q = r?.q; if (!r) return hold(1000 * pace(), advance);
    const wrong = ownMove(ply - 1) && ["mistake", "miss", "blunder"].includes(q), quick = Math.max(480, Math.min(950, 42000 / n)) * pace();
    if (wrong) { flash(QUALITY[q].color); tg.haptic("warning"); return hold(reading(), better); }
    hold(KEY.has(q) ? reading() * 0.75 : ply >= n ? 1500 : q === "book" ? quick * 0.75 : quick, advance);
  }
  function better() {
    const p = ply, r = rv.moves[p - 1]; let m; try { m = new Chess(fens[p - 1]).move(split(r.best)); } catch { return advance(); }
    demo = true; board.setBadges([]); board.setArrows([]); place(fens[p - 1], list[p - 2]); setBar(rv.evals[p - 1].w, evalText(rv.evals[p - 1]));
    hold(650 * pace(), () => { place(m.after, m); moveSound(m, true); board.setBadges([{ sq: m.to, q: "best" }]); flash(QUALITY.best.color); bubble(`${badgeSVG("best")}<span style="color:${dim(QUALITY.best.color)}">${tr("Better was {m}", { m: m.san })}</span>`, `<bdi dir="ltr">${esc(pvSan(fens[p - 1], r.pv || [r.best], 5).join(" "))}</bdi>`, tr("Remember this one. You will be asked for it."), evalText(rv.evals[p - 1])); hold(2900 * pace(), () => { demo = false; show(p, false); hold(420, advance); }); });
  }
  const flash = (c) => { const e = $("#bd", root); e.style.setProperty("--fl", c); e.classList.remove("flash"); void e.offsetWidth; e.classList.add("flash"); };
  function guide() { closeSheet(); if (branch || retry) show(branch ? branch.from : retry.p, false); if (ply >= n) show(0, false); running = true; drawTools(); hold(ply ? 350 : 1100, advance); }
  function pause() { if (!running) return; stopPlay(); $(".coach .say", root)?.classList.remove("held"); if (demo) { demo = false; show(ply, false); } else drawTools(); }
  const inRound = () => !!(train && id && T.walking(id));
  /* The walk is over: in training the round goes on, elsewhere the most useful next thing is offered. */
  function walkEnd() {
    stopPlay(); drawTools(); if (inRound()) { T.walked(id); drawTools(); const s = T.state(), h = headline(); return bridge(tr(s.step === "fix" ? "Now find them yourself" : "Nothing big to fix"), s.step === "fix" ? tr("The same positions again. This time you make the better move.") : `<b>${h.go}</b><br>${esc(h.why)}`, h.go, () => onward(), tr("Stay on this game")); }
    after();
  }
  function after() {
    if (train) return onward(); const miss = g.two ? 0 : tips?.errors.length || 0, k = weak?.[0]; if (!id) return;
    sheet(`${pic(miss ? "drill" : "puzzle", "big")}<h1>${tr("That was the game")}</h1><p class="soft">${miss ? tr("Moves to put right while they are fresh: {n}", { n: miss }) : tr("Nothing big to fix")}</p>${miss ? `<button class="btn gold big" data-a="fixit">${tr("Learn from your mistakes")}</button>` : ""}${k ? `<button class="btn ${miss ? "" : "gold big"}" data-a="work">${tr("Practise: {x}", { x: tr(themeName(k)) })}</button>` : !miss ? `<button class="btn gold big" data-a="work">${tr("Solve puzzles")}</button>` : ""}<button class="btn plain" data-a="close">${tr("Stay on this game")}</button>`, { fixit: () => { closeSheet(); go("drill", { gid: id }); }, work: () => { closeSheet(); go("puzzle", k ? { mode: "theme", theme: k } : { mode: "rated" }); } }, { cls: "over", still: true });
  }
  /* Take over from this position against a bot. The moves so far come along, so the game can still be reviewed. */
  function playHere() {
    const now = here(), moves = [...list.slice(0, branch ? branch.line.at : ply), ...(branch ? branch.line.moves.slice(0, branch.cur) : [])].map((m) => m.lan), level = nextBot(), near = [...new Set([g.bot && botById(g.bot), level, BOTS.at(-1)].filter(Boolean))]; let color = now.split(" ")[1]; void level;
    const s = sheet(`<h1>${tr("Play from here")}</h1><div id="sd">${seg("side", [["w", pieceImg("k", "w") + tr("White")], ["b", pieceImg("k", "b") + tr("Black")]], color)}</div><p class="soft" style="font-size:14.5px">${tr("Pick who plays the other side. Your rating stays put.")}</p><div class="list">${near.map((b) => `<button class="item" data-a="vs" data-v="${b.id}">${botFace(b.id)}<b class="grow">${esc(botName(b))} <span class="soft num">${b.rating}</span></b>${icon("right", "soft")}</button>`).join("")}</div>`, {
      side: (v) => { color = v; s.el.querySelectorAll('[data-a="side"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v)); },
      vs: (v) => { const run = () => { closeSheet(); go("game", { game: { ...newGame(botById(v), { color, tc: "", assist: "1" }), moves: moves.join(" ") } }); }; if (store.current()?.moves) confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), run); else run(); } });
  }
  const canPlay = () => id && !g.startFen && !new Chess(here()).isGameOver();
  function startRetry() { const p = ply, c = list[p - 1].color; retry = { p }; place(fens[p - 1], list[p - 2]); board.setBadges([]); board.setArrows([]); setBar(rv.evals[p - 1].w, evalText(rv.evals[p - 1])); bubble(tr("Your turn"), tr(c === "w" ? "Find something better than {m} for White." : "Find something better than {m} for Black.", { m: list[p - 1].san })); tools([["ret", "close", "Give up"], ["rhint", "hint", "Hint"]]); }
  async function judge(m, mv, f) {
    const p = retry.p, r = rv.moves[p - 1], bestW = m.color === "w" ? rv.evals[p - 1].w : 100 - rv.evals[p - 1].w; place(m.after, m, { dropped: mv.dropped }); board.setMoves([]); moveSound(m); let ok = m.lan === r.best || m.san.includes("#");
    if (!ok) { bubble(tr("Checking"), tr("One moment…")); const c = new Chess(m.after); try { const e = c.isGameOver() ? null : await engine.go({ fen: m.after, nodes: rv.nodes }); if (dead || retry?.p !== p) return; if (e) { const v = m.color === "w" ? flipLine(e.lines[0]) : e.lines[0]; setBar(winPct(v), evalText(v)); } ok = !!e && 100 - winPct(e.lines[0]) > bestW - 3; } catch { ok = false; } }
    board.setBadges([{ sq: m.to, q: ok ? "right" : "wrong" }]); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error");
    if (ok) { bubble(`${badgeSVG("right")}${tr("{m} is right", { m: m.san })}`, tr(m.lan === r.best ? "That was the best move." : "Good enough to keep your chances.")); tools([["ret", "undo", "Review"], ["next", "right", "Next", 1, p >= n]]); }
    else { bubble(`${badgeSVG("wrong")}${tr("Not {m}", { m: m.san })}`, tr("Have another look.")); setTimeout(() => { if (!dead && retry?.p === p) { place(f, list[p - 2]); board.setBadges([]); } }, 900); }
  }
  /* The better line opens as a side line of its own, so it can be stepped through and played on. */
  function bestLine() { const r = rv.moves[ply - 1], c = new Chess(fens[ply - 1]), moves = []; for (const u of r.pv.slice(0, 8)) { try { moves.push(c.move(split(u))); } catch { break; } } if (!moves.length) return; const old = lines.find((l) => l.at === ply - 1 && l.moves[0].lan === moves[0].lan), l = old || { at: ply - 1, moves }; if (!old) lines.push(l); enter(l, 1); }
  const keys = (e) => { if (stage !== "walk" || document.querySelector(".veil")) return; if (e.key === "ArrowRight") stepOn(); else if (e.key === "ArrowLeft") stepBack(); };
  addEventListener("keydown", keys); root.addEventListener("pointerdown", (e) => { if (running && !e.target.closest(".tools")) pause(); }, true);
  acts(root, { share: () => (g.bot ? shareGame(g) : shareReview(g, rv, fens, list)), learn: () => go("drill", { gid: id }), find: (v) => { const i = rv.moves.findIndex((m, k) => m.q === v.slice(1) && list[k].color === v[0]); if (i >= 0) walk(i + 1); }, back: () => (stage === "walk" && rv ? summary() : back()), redo: analyse, walk: () => walk(0), ply: (v) => (stage === "sum" ? walk(+v) : show(+v, false)), next: stepOn, prev: stepBack, first: () => enter(branch.line, 0, { sound: false }), vply: (v) => enter(branch.line, +v, { sound: false }), reopen: () => { const l = lines.filter((x) => x.at === ply).at(-1); if (l) enter(l, 1); }, onward: () => onward(), lead: () => { walk(T.state().at < n ? T.state().at : 0); if (store.settings.guide) guide(); }, pass: () => { abort.abort(); if (!T.state().ready && !T.state().won) T.putOff(id); T.walked(id); onward(); }, auto: guide, pause, toend: () => { stopPlay(); demo = false; show(n, false); walkEnd(); }, after: () => (inRound() ? walkEnd() : after()), best: bestLine, retry: startRetry, ret: () => show(branch ? branch.from : retry ? retry.p : ply, false), rhint: () => { const b = rv.moves[retry.p - 1].best; board.setMarks([[b.slice(0, 2), "hint"]]); },
    key: () => { const i = rv.moves.findIndex((x, k) => k >= ply && KEY.has(x.q) && (list[k].color === g.color || !g.bot)); if (i >= 0) show(i + 1); }, seek: (_, el, e) => { const r = el.getBoundingClientRect(), p = Math.round(((e.clientX - r.left) / r.width) * n); if (stage === "sum") walk(p); else show(p, false); }, flipb: flipIt,
    more: () => sheet(`<h1>${tr(stage === "walk" ? "Options" : "This game")}</h1>${stage === "walk" && rv ? `<p class="label">${tr("Speed when it plays by itself")}</p>${seg("pace", [["slow", tr("Slow")], ["normal", tr("Normal")], ["fast", tr("Fast")]], store.settings.pace)}` : ""}<div class="list">${stage === "walk" ? `<button class="item" data-a="flip">${icon("flip")}<b>${tr("Flip board")}</b></button>${n && !branch ? `<button class="item" data-a="auto">${icon("go")}<b>${tr("Play through the game")}</b></button>` : ""}${canPlay() ? `<button class="item" data-a="here">${icon("rematch")}<span><b>${tr("Play from here")}</b><small>${tr("Take over against a bot")}</small></span></button>` : ""}${id ? `<button class="item" data-a="fen">${icon("copy")}<b>${tr("Copy FEN")}</b></button>` : ""}` : ""}${g.site ? `<button class="item" data-a="orig">${icon("globe")}<b>${tr("Open on {site}", { site: SITES[g.site] })}</b></button>` : ""}<button class="item" data-a="${id ? "pgn" : "fen"}">${icon("copy")}<span><b>${tr(id ? "Copy PGN" : "Copy FEN")}</b>${rv && id ? `<small>${tr("With the review written in")}</small>` : ""}</span></button>${id ? `<button class="item" data-a="deep">${icon("search")}<span><b>${tr("Analyse again, deeper")}</b><small>${tr("Takes about four times as long")}</small></span></button><button class="item red" style="color:var(--bad)" data-a="del">${icon("trash")}<b>${tr("Delete game")}</b></button>` : ""}</div>`, { auto: guide, pace: (v, b) => { store.settings.pace = v; store.saveSettings(); b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }, here: playHere, orig: () => { closeSheet(); tg.openLink(original(g)); }, flip: () => { closeSheet(); flipIt(); }, pgn: () => { closeSheet(); tg.copy(rv && !branch ? annotated(g, pgn(g).split("\n\n")[0], fens, list, rv) : pgn(g)).then((k) => toast(k ? tr("PGN copied") : tr("Copying is blocked here"))); }, fen: () => { closeSheet(); tg.copy(here()).then((k) => toast(k ? tr("FEN copied") : tr("Copying is blocked here"))); }, deep: () => { closeSheet(); const d = store.settings.depth; store.settings.depth = "deep"; analyse(); store.settings.depth = d; }, del: () => confirmSheet(tr("Delete this game?"), tr("The game and its review are removed from this account."), tr("Delete game"), () => { store.deleteGame(id); drills.forget(id); back(true); }) }) });
  if (!id) { walk(0); } else if (n < 1) { toast(tr("There are no moves to review.")); setTimeout(() => back(true)); }
  else if (watch) walk(0); else store.getReview(id).then((r) => { if (dead) return; if (validReview(r, n)) { rv = r; tips = learn(); if (!g.acc) { g.acc = r.acc; store.saveGame(g); } return at ? walk(at) : summary(); } return analyse(); });
  return { destroy() { if (stage === "walk" && inRound() && ply < n) T.at(id, ply); dead = true; stopPlay(); removeEventListener("keydown", keys); abort.abort(); live?.abort(); }, back: () => { if (stage === "walk" && rv && id) { summary(); return false; } } };
}
