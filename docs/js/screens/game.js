/* Choosing an opponent and playing against it. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js";
import { esc, acts, $, icon, pic, botFace, myFace, sheet, closeSheet, confirmSheet, toast, seg, clock, bar, pieceImg, reason, stripHTML, centerStrip, moveTable, captured, lead, burst, feel } from "../ui.js"; import { loadMoods } from "../art.js";
import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr, botName, botBio, botHi, worded } from "../i18n.js"; import * as ads from "../ads.js"; import { go, back, toTab, into } from "../nav.js";
import { Board } from "../board.js"; import { CONFIG } from "../config.js"; import { play, moveSound } from "../sound.js"; import { BOTS, TIERS, botById, chooseMove, thinkTime, standIn, say, maia } from "../bots.js";
import { engine, winPct, evalText, flipLine } from "../engine.js"; import { loadOpenings, openingOf, inBook } from "../openings.js"; import { split, assess } from "../review.js"; import { badgeSVG, QUALITY } from "../art.js"; import { nextBot, pgn } from "./home.js"; import { look } from "./you.js"; import * as M from "../me.js"; import * as Q from "../queue.js"; import { rate, placed } from "../rating.js"; import * as T from "../train.js"; import * as log from "../log.js"; import { run as onward, ratingText, stars } from "./train.js"; import { record } from "../titles.js"; import { shareGame, shareBot } from "../share.js"; import * as climb from "../climb.js"; import { hit } from "../quests.js"; import { playFloor, twist, hearts as heartsOf } from "./more.js";

/* ---------- opponent picker ---------- */
/* Three crowns for a rated win, two with help, one with the coach. */
export const crowns = (n = 0) => `<em class="crowns" aria-label="${n}/3">${[1, 2, 3].map((i) => icon("crown", i <= n ? "on" : "")).join("")}</em>`;
export function bots(root) {
  let id = BOTS.find((b) => b.id === store.read("lastBot"))?.id || nextBot().id;
  root.innerHTML = `<div class="hero" style="padding-top:16px"></div><div class="scroll" style="padding-top:0">${TIERS.map((t) => `<p class="tier">${tr(t)} <span>${{ Beginner: tr("{a} to {b}", { a: 400, b: 1000 }), Intermediate: tr("{a} to {b}", { a: 1100, b: 1500 }), Advanced: tr("{a} to {b}", { a: 1600, b: 2000 }), Master: tr("{a} to {b}", { a: 2200, b: 2600 }), Engine: "3200" }[t]}</span></p><div class="cast">${BOTS.filter((b) => b.tier === t).map((b) => `<button data-a="pick" data-v="${b.id}" aria-label="${botName(b)}, ${b.rating}">${botFace(b.id)}<span class="num">${b.rating}</span>${crowns(store.profile.crowns[b.id])}</button>`).join("")}</div>`).join("")}</div><div class="foot"><button class="btn gold" data-a="go"></button></div>`;
  const show = () => { const b = botById(id); $(".hero", root).innerHTML = `${botFace(id, "lg")}<div class="grow"><h1 style="font-size:23px">${esc(botName(b))} <span class="soft num" style="font-weight:600">${b.rating}</span></h1><div class="say" style="margin-top:8px">${esc(botBio(b))}</div></div>`; $(".foot .btn", root).textContent = tr("Choose {bot}", { bot: botName(b) }); root.querySelectorAll(".cast button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.v === id)); };
  show(); $(`[data-v="${id}"]`, root)?.scrollIntoView({ block: "nearest" });
  acts(root, { pick: (v) => { id = v; tg.haptic("select"); show(); }, go: () => { store.write("lastBot", id); go("setup", { bot: id }); } });
}
export const TIMES = [["", "No clock"], ["1800+0", "30 min"], ["900+10", "15 | 10"], ["600+0", "10 min"], ["300+3", "5 | 3"], ["180+0", "3 min"]];
export function setup(root, { bot }) {
  const b = botById(bot), o = { color: "r", tc: "", assist: "0", ...store.read("setup", {}) };
  const draw = () => {
    root.innerHTML = `${bar(esc(botName(b)), `<button class="ib" data-a="share" aria-label="${tr("Share")}">${icon("share")}</button>`)}<div class="hero">${botFace(b.id, "lg")}<div class="grow"><div class="say">${esc(botHi(b))}</div></div></div><div class="scroll" style="padding-top:0">
      <p class="label" style="margin-top:4px">${tr("I play as")}</p>${seg("color", [["w", pieceImg("k", "w") + tr("White")], ["r", tr("Random")], ["b", pieceImg("k", "b") + tr("Black")]], o.color)}
      <p class="label">${tr("Time")}</p><div class="grid3">${TIMES.map(([v, l]) => `<button class="num" data-a="tc" data-v="${v}" aria-pressed="${v === o.tc}">${/^\d+ min$/.test(l) ? tr("{n} min", { n: parseInt(l) }) : l === "No clock" ? tr(l) : `<bdi dir="ltr">${l}</bdi>`}</button>`).join("")}</div>
      <p class="label">${tr("Mode")}</p>${seg("assist", [["0", tr("Rated")], ["1", tr("With help")], ["2", tr("Coached")]], o.assist)}<p class="soft" style="margin:8px 4px 0;font-size:15px">${tr({ 0: "Just you and the board. The result moves your rating.", 1: "Hints, take-backs and the evaluation bar. Your rating stays put.", 2: "The Professor comments on every move you make. Your rating stays put." }[o.assist])}</p><p class="row" style="margin:12px 4px 0;gap:8px;font-weight:700">${crowns({ 0: 3, 1: 2, 2: 1 }[o.assist])}${tr("for a win")}</p></div>
      <div class="foot"><button class="btn gold big" data-a="start">${tr("Play")}</button></div>`;
  };
  draw(); if (!b.engine) maia(b.net, [new Chess().fen()], null).catch(() => {}); // load the network while options are picked
  const set = (k) => (v) => { o[k] = v; tg.haptic("select"); store.write("setup", o); draw(); };
  acts(root, { share: () => shareBot(b.id), back: () => back(), color: set("color"), tc: set("tc"), assist: set("assist"), start: () => {
    const run = () => go("game", { game: newGame(b, o) }, true);
    if (store.current()?.moves) confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), run); else run();
  } });
}
export function newGame(b, o) {
  const color = o.color === "r" ? (Math.random() < 0.5 ? "w" : "b") : o.color, t = o.tc ? o.tc.split("+").map(Number) : null, me = { name: tg.firstName(), rating: store.profile.bot }, it = { name: b.name, rating: b.rating };
  return { id: Date.now().toString(36), ts: Date.now(), mode: "bot", bot: b.id, color, tc: t && { base: t[0], inc: t[1] }, left: t && { w: t[0] * 1000, b: t[0] * 1000 }, assist: o.assist !== "0", coach: o.assist === "2", opts: { ...o }, moves: "", result: "*", reason: "", white: color === "w" ? me : it, black: color === "w" ? it : me };
}

/* ---------- the game ---------- */
export function game(root, { game: fresh, resume }) {
  const g = fresh || (resume && store.current()); if (!g?.bot || (g.result && g.result !== "*")) { setTimeout(() => toTab("home")); return; } // a finished game is never played on
  if (!botById(g.bot).engine) loadMoods(g.bot).catch(() => {});
  const bot = botById(g.bot), foe = g.color === "w" ? "b" : "w", chess = new Chess(g.startFen || undefined), fens = [chess.fen()], list = [];
  try {
  for (const u of g.moves.split(" ").filter(Boolean)) { list.push(chess.move(split(u))); fens.push(chess.fen()); }
  } catch { store.drop("current"); setTimeout(() => toTab("home")); return; }
  let stuck = false, view = list.length, over = false, dead = false, token = 0, tick = performance.now(), hint = null, bubble = 0, evalSeq = 0, tapped = false, line = "", lastEval = null, outcome = null, note = null; const stage = () => $(".stage", root), deck = () => $(".deck", root), tall = () => root.classList.contains("tall");
  const hints = () => (ads.enabled() ? `<sup class="num">${ads.left("hint")}</sup>` : "");
  const opts = () => over ? `<button data-a="result">${icon("crown")}${tr("Result")}</button><button data-a="review" class="hot">${icon("review")}${tr("Review")}</button>${g.climb ? `<button data-a="tower">${icon("flag")}${tr("The Climb")}</button>` : `<button data-a="again">${icon("rematch")}${tr("Rematch")}</button>`}` : g.assist
    ? `<button data-a="menu">${icon("more")}${tr("Options")}</button><button data-a="hint">${icon("hint")}${tr("Hint")}${hints()}</button><button data-a="undo">${icon("undo")}${tr("Undo")}</button>`
    : `<button data-a="menu">${icon("more")}${tr("Options")}</button><button data-a="draw">${icon("handshake")}${tr("Draw")}</button><button data-a="resign">${icon("flag")}${tr("Resign")}</button>`;
  root.classList.add("play");
  root.classList.toggle("lesson", !!g.coach); root.innerHTML = `${bar("", `<button class="ib" data-a="flip" aria-label="${tr("Flip board")}">${icon("flip")}</button>`)}<div class="strip" dir="ltr"></div><div class="mid"><div class="stage"></div><div class="pl" id="top"></div>${g.assist ? '<div class="evb"><i style="transform:scaleX(.5)"></i><b>0.0</b></div>' : ""}<div id="bd"></div><div class="pl" id="bot"></div><div class="deck"></div></div><div class="tools"></div>`;
  const tools = () => { $(".tools", root).innerHTML = `${opts()}<button data-a="prev" ${view ? "" : "disabled"}>${icon("left")}${tr("Back")}</button><button data-a="next" ${view < list.length ? "" : "disabled"}>${icon("right")}${tr("Forward")}</button>`; }; tools();
  const board = new Board($("#bd", root), { flip: g.color === "b", premove: true, can: (c) => !over && c === g.color && view === list.length, onMove: mine, onPremove: () => { play("premove"); tg.haptic("light"); }, onTouch: () => { tapped = true; if (stuck) { stuck = false; reply(); } if (view !== list.length) show(list.length); } });
  const player = (el, c) => {
    const isBot = c === foe, p = c === "w" ? g.white : g.black;
    el.innerHTML = `${isBot ? (tall() ? "" : botFace(g.bot, "sm", glum)) : myFace("sm")}<span class="grow"><span class="name"><b class="cut">${esc(isBot ? botName(bot) : tg.known() ? tg.firstName() : tr("You"))}</b><span class="num">${p.rating}</span></span><span class="caps"></span></span>${g.tc ? '<span class="clk"></span>' : ""}`; el.dataset.c = c;
  };
  const seats = () => { const t = board.flip ? "w" : "b"; player($("#top", root), t); player($("#bot", root), t === "w" ? "b" : "w"); caps(); clocks(); };
  const caps = () => { const x = captured(fens[view]); root.querySelectorAll(".pl").forEach((e) => { $(".caps", e).innerHTML = x[e.dataset.c]; }); };
  const clocks = () => { if (g.tc) root.querySelectorAll(".pl").forEach((e) => { const c = e.dataset.c, k = $(".clk", e); k.textContent = clock(g.left[c]); k.className = `clk ${!over && chess.turn() === c ? "on" : ""} ${g.left[c] < 20000 ? "low" : ""}`; }); };
  /* On a tall phone the opponent gets a stage with a standing speech bubble, and the space under the board
     holds the coach or the full move table. On a short one both fold away and the slim strip returns. */
  function layout() {
    const spare = root.clientHeight - board.el.offsetWidth - 48 - 112 - $(".tools", root).offsetHeight - (g.assist ? 20 : 0), was = tall(); root.classList.toggle("tall", spare >= 128); if (was !== tall()) seats(); dress();
  }
  function dress() {
    if (!tall() && !g.coach) return; const s = stage();
    if (tall()) { if (!s.firstChild) s.innerHTML = `${botFace(g.bot, "", glum)}<div class="say"></div>`; s.lastChild.textContent = line || (over ? "" : botHi(bot)); s.lastChild.hidden = !s.lastChild.textContent; }
    const d = deck(); if (g.coach) { d.className = "deck coached"; d.innerHTML = `${botFace("okoro")}<div class="say">${note ? `<h3>${badgeSVG(note.q)}<span style="color:color-mix(in srgb, ${QUALITY[note.q].color} 78%, #000)">${tr(QUALITY[note.q].label)}</span></h3>${worded(note.t)}` : tr(list.length < 2 ? "Play your move. I will tell you what I think of it." : "Your move.")}</div>`; return; }
    moveTable(d, list, view);
  }
  function talk(t, ms = 2600) {
    if (tall()) { clearTimeout(bubble); line = store.settings.speech || !ms ? t : ""; if (line) dress(); return; }
    const el = root.querySelector(`.pl[data-c="${foe}"]`); if (!el || (!store.settings.speech && ms)) return; el.querySelector(".say")?.remove(); clearTimeout(bubble); if (!t) return; const s = document.createElement("div"); s.className = "say"; s.textContent = t; el.append(s); if (ms) bubble = setTimeout(() => s.remove(), ms); }
  function show(n, { dropped, animate = true } = {}) {
    view = n; const m = list[n - 1], c = n === list.length ? chess : new Chess(fens[n]);
    board.set(fens[n], { last: m ? [m.from, m.to] : [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, dropped, animate });
    board.setMoves(n === list.length && !over ? chess.moves({ verbose: true }) : []); board.setArrows([]); hint = null; board.setMarks([]);
    const st = $(".strip", root); st.innerHTML = stripHTML(list.map((x) => x.san), n) + (over ? `<em>${g.result.replace("1/2-1/2", "½–½")}</em>` : ""); centerStrip(st); caps();
    $('[data-a="prev"]', root).disabled = !n; $('[data-a="next"]', root).disabled = n === list.length; const u = $('[data-a="undo"]', root); if (u) u.disabled = over || !list.some((x) => x.color === g.color);
    const op = openingOf(fens.slice(0, list.length + 1)); if (op) { g.opening = op.name.split(":")[0]; $(".bar h2", root).textContent = op.name; $(".bar h2", root).dir = "ltr"; } else { $(".bar h2", root).textContent = g.climb ? tr("Floor {n}", { n: g.climb }) : tr("vs {bot}", { bot: botName(bot) }); $(".bar h2", root).removeAttribute("dir"); }
    if (note && n === list.length && list.length === note.at) board.setBadges([{ sq: note.to, q: note.q }]); else board.setBadges([]); dress();
  }
  let tempo = 0, turn = performance.now(), busy = 0; /* tempo: how long the player has been taking lately; busy: when the bot began to work out its move */
  const persist = () => { if (!over) store.write("current", g); };
  function push(m, dropped) {
    list.push(m); fens.push(chess.fen()); g.moves = list.map((x) => x.lan).join(" ");
    if (g.tc) g.left[m.color] += g.tc.inc * 1000; if (m.color === g.color) { const s = performance.now() - turn; if (s < 9e4) tempo = tempo ? tempo * 0.7 + s * 0.3 : s; } else turn = performance.now();
    tick = performance.now(); moveSound(m, m.color === g.color); show(list.length, { dropped }); persist(); clocks(); evaluate();
    const end = ending(); if (end) finish(...end); return !!end;
  }
  function ending() {
    return chess.isCheckmate() ? [chess.turn() === "b" ? "1-0" : "0-1", "mate"] : chess.isStalemate() ? ["1/2-1/2", "stalemate"] : chess.isInsufficientMaterial() ? ["1/2-1/2", "material"] : chess.isThreefoldRepetition() ? ["1/2-1/2", "repetition"] : chess.isDrawByFiftyMoves() ? ["1/2-1/2", "fifty"] : null;
  }
  function mine(mv) {
    if (over || chess.turn() !== g.color) return;
    let m; try { m = chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { board.shake(); play("illegal"); return show(list.length); }
    tg.haptic(m.captured ? "medium" : "light"); tg.guardClose(true); const pre = lastEval?.fen === m.before ? lastEval.r : null, prev = list[list.length - 1]; note = null;
    const done = push(m, mv.dropped); if (g.coach) judge(m, pre, prev); if (!done) { if (m.captured && "nbrq".includes(m.captured) && Math.random() < 0.35) { talk(say("lostPiece", g.bot)); react("lose"); } else if (/\+/.test(m.san) && Math.random() < 0.3) talk(say("checked", g.bot)); reply(); }
  }
  async function reply() {
    stuck = false; const my = ++token, moves = chess.moves({ verbose: true }), t0 = (busy = performance.now()), last = list[list.length - 1]; let u, mind;
    try { u = await chooseMove(bot, fens, moves, { policy: maia, engine, winPct, left: g.tc && g.left[foe], note: (x) => { mind = x; } }); }
    catch { try { u = await standIn(bot, chess.fen(), moves, { engine, winPct }); } catch { busy = 0; if (my === token && !dead) stuck = true; if (stuck) sheet(`<h1>${tr("{bot} is not downloaded yet", { bot: esc(botName(bot)) })}</h1><p class="soft">${tr("Connect to the internet once and this opponent stays on your phone for good. Your game is saved.")}</p><button class="btn gold" data-a="again">${tr("Try again")}</button>`, { again: () => { closeSheet(); if (stuck) { stuck = false; reply(); } } }); return; } }
    if (my !== token || dead || over) return; busy = 0;
    const wait = thinkTime(bot, { ply: g.startFen ? 20 + list.length : list.length, moves, last, mind, tempo, clock: g.tc && { left: g.left[foe] + performance.now() - t0, theirs: g.left[g.color], inc: g.tc.inc * 1000 }, men: (chess.fen().split(" ")[0].match(/[a-z]/gi) || []).length, shock: !!last && "nbrq".includes(last.captured || "-") && !moves.some((m) => m.to === last.to) }) - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (my !== token || dead || over) return;
    const m = chess.move(split(u)); tg.haptic("light"); if (push(m)) return;
    if (m.captured && "nbrq".includes(m.captured) && Math.random() < 0.3) { talk(say("capture", g.bot)); react("win"); } else if (/\+/.test(m.san) && Math.random() < 0.25) talk(say("check", g.bot));
    const p = board.takePremove(); if (p) { const ok = chess.moves({ verbose: true }).find((x) => x.from === p.from && x.to === p.to); if (ok) setTimeout(() => !dead && !over && mine({ from: p.from, to: p.to, promotion: ok.promotion ? "q" : undefined }), 90); }
  }
  /* Coach: compare the position before the move (already analysed while the player was thinking) with the one after. */
  async function judge(m, before, prev) {
    const at = list.length; try { const book = inBook(m.after), b = before || (await engine.go({ fen: m.before, nodes: 45000, multipv: 2 })), a = new Chess(m.after).isGameOver() ? { lines: [null] } : await engine.go({ fen: m.after, nodes: 45000 }); if (dead || list[at - 1] !== m || !b || !a) return;
      note = { ...assess(m, m.before, b.lines, a.lines[0], prev, book), at, to: m.to }; if (list.length === at && view === at) board.setBadges([{ sq: m.to, q: note.q }]); dress(); } catch {}
  }
  async function evaluate() {
    if (!g.assist || over) return; const s = ++evalSeq, fen = chess.fen(); if (chess.isGameOver()) return;
    try { const r = await engine.go({ fen, nodes: g.coach ? 45000 : 25000, multipv: g.coach ? 2 : 1 }); if (r) lastEval = { fen, r }; if (dead || s !== evalSeq || !r) return; const l = fen.split(" ")[1] === "w" ? r.lines[0] : flipLine(r.lines[0]), e = $(".evb", root); e.firstChild.style.transform = `scaleX(${winPct(l) / 100})`; e.lastChild.textContent = evalText(l); e.classList.toggle("neg", winPct(l) < 50); } catch {}
  }
  /* The opponent's face shows what just happened, for a moment or, at the end, for good. */
  let mood = 0, glum = ""; function react(m, stay) { clearTimeout(mood); glum = m; feel(root, g.bot, m); if (!stay) mood = setTimeout(() => { if (!over) { glum = ""; feel(root, g.bot, ""); } }, 3200); }
  function finish(result, reason) {
    if (over) return; over = true; token++; evalSeq++; g.result = result; g.reason = reason; tg.guardClose(false); store.drop("current"); board.clearPremove(); board.cancel(); talk("");
    const p = store.profile, s = result === "1/2-1/2" ? 0.5 : (result === "1-0") === (g.color === "w") ? 1 : 0; let d = 0;
    if (!g.assist && !g.climb && !g.task) { d = rate(p, bot.rating, s); norm = record(bot.rating, s); p.botGames++; if (s === 1) p.beaten[g.bot] = (p.beaten[g.bot] || 0) + 1; p[s === 1 ? "w" : s ? "d" : "l"]++; g.after = p.bot; }
    const won = s === 1 && !g.climb && !g.task ? (g.coach ? 1 : g.assist ? 2 : 3) : 0; if (won > (p.crowns[g.bot] || 0)) p.crowns[g.bot] = won; store.saveProfile();
    const { left, opts: o, ...keep } = g; void left; store.saveGame(keep); log.add("game"); if (g.train) step = T.played(g.id, d, list.length, s, g.task); if (s === 1) hit("win"); if (g.climb) floor = climb.result(g.climb, s); clocks(); tools(); show(list.length);
    const e = $(".evb", root); if (e) { e.firstChild.style.transform = `scaleX(${result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5})`; e.lastChild.textContent = result.replace("1/2-1/2", "½–½"); e.classList.toggle("neg", result === "0-1"); }
    const k = s === 1 ? "win" : s ? "draw" : "lose"; setTimeout(() => { play(k); tg.haptic(k === "win" ? "success" : k === "lose" ? "error" : "warning"); }, 250);
    talk(say(k === "win" ? "lose" : k === "lose" ? "win" : "draw", g.bot), 0); if (s !== 0.5) react(s ? "lose" : "win", true);
    outcome = [s, d, o]; ads.warm(); if (g.tc) Q.hush(false); if (list.length > 9) Q.warm(g.id); setTimeout(() => !dead && ended(s, d, o), 1000);
  }
  let led = false, floor = null, step = null, norm = 0; const toReview = () => { closeSheet(); if (g.train) { T.look(g.id); return into("train", "review", { id: g.id, train: true }); } go("review", { id: g.id, start: true }, true); };
  const nextGame = async () => { closeSheet(); if (T.goOn() || T.state().sum) return into("train", null); await ads.pause("game"); if (!dead) onward(); };
  const rematch = async () => { closeSheet(); if (g.train) { T.goOn(); T.again(); } await ads.pause("game"); if (g.train && !dead) T.started(g.bot); if (!dead) go("game", { game: { ...newGame(bot, { ...(outcome?.[2] || {}), color: g.vs || g.task ? g.color : g.color === "w" ? "b" : "w" }), ...(g.vs ? { vs: g.vs } : {}), ...(g.train ? { train: true } : {}), ...(g.task ? { task: g.task, startFen: g.startFen } : {}) } }, true); };
  const better = (s) => { const v = g.vs, score = { w: 1, d: 0.5, l: 0 }[v.result]; return s > score || (s === 1 && score === 1 && Math.ceil(list.length / 2) < v.moves); };
  /* The result card. A stray tap cannot dismiss it, and the Result button under the board brings it back. */
  function ended(s, d) {
    if (floor) return floorEnded(); const short = list.length < 10;
    const hard = s === 0 && !g.vs && M.run() <= -3, soft = hard && !g.train ? T.foe() : null, me = s === 1, up = nextBot(), climb = me && !g.assist && !g.task && up.id !== g.bot && up.rating > bot.rating, duel = !g.vs ? "" : `<p class="duel">${icon(better(s) ? "check" : "target")}<span>${better(s) ? tr("You did better than {name}!", { name: esc(g.vs.name || tr("A friend")) }) : g.vs.result === "w" ? tr("To beat: {name}, {n} moves", { name: esc(g.vs.name || tr("A friend")), n: g.vs.moves }) : tr("Not this time. Try again?")}</span></p>`;
    const box = sheet(`<div class="band ${me ? "win" : s ? "tie" : "loss"}"><h1>${me ? tr("You won") : s ? tr("Draw") : tr("{bot} won", { bot: esc(botName(bot)) })}</h1><p>${reason(g.reason)}</p></div>
      <div class="vs"><div>${me ? pic("crown", "worn") : ""}${myFace(me ? "champ" : "")}<span class="cut">${esc(tg.firstName())}</span></div><b class="num score" dir="ltr">${(g.color === "w" ? g.result : g.result.split("-").reverse().join("-")).replace("1/2-1/2", "½–½").replace("-", "–")}</b><div>${s === 0 ? pic("crown", "worn") : ""}${botFace(g.bot, s === 0 ? "champ" : "", s === 1 ? "lose" : s ? "" : "win")}<span class="cut">${esc(botName(bot))}</span></div></div>
      ${step ? stars(step.best, "big") : ""}<div class="facts num">${g.assist || g.task ? "" : `<div><small>${tr("Rating")}</small><b>${placed(store.profile) ? g.after : ratingText()} <span class="delta ${d >= 0 ? "up" : "dn"}">${d >= 0 ? "+" + d : "−" + -d}</span></b></div>`}<div><small>${tr("Moves")}</small><b>${Math.ceil(list.length / 2)}</b></div>${me && !g.task ? `<div><small>${tr("Crowns")}</small>${crowns(g.coach ? 1 : g.assist ? 2 : 3)}</div>` : ""}</div>
      ${norm ? `<p class="duel">${icon("crown")}<span>${tr("A norm! Five games played like {r}.", { r: norm })}</span></p>` : ""}${hard ? `<p class="duel">${icon("heart")}<span>${tr(g.train ? "A hard run happens to everyone. Your next opponent is easier." : "A hard run happens to everyone. Try an easier opponent, or come back fresh later.")}</span></p>` : ""}${duel}${g.train && short ? "" : `<button class="btn gold big" data-a="review">${icon("review")}${tr(g.train && !s ? "See what it taught you" : "Game review")}</button>`}
      ${g.train ? `<div class="duo"><button class="btn ${short ? "gold" : ""}" data-a="onward">${tr("Next step")}</button><button class="btn" data-a="again">${tr(g.task ? "Try again" : "Rematch")}</button></div>` : `<div class="duo"><button class="btn" data-a="again">${tr("Rematch")}</button>${climb ? `<button class="btn" data-a="up">${botFace(up.id, "xs")}<span class="cut">${tr("Play {bot}", { bot: esc(botName(up)) })}</span></button>` : soft && soft.id !== g.bot && soft.rating < bot.rating ? `<button class="btn" data-a="soft">${botFace(soft.id, "xs")}<span class="cut">${tr("Play {bot}", { bot: esc(botName(soft)) })}</span></button>` : `<button class="btn" data-a="new">${tr("New opponent")}</button>`}</div>`}
      <button class="btn plain" data-a="share">${icon("share")}${tr(me ? "Challenge a friend" : "Share result")}</button>`, {
      review: toReview, onward: nextGame, again: rematch, soft: async () => { closeSheet(); await ads.pause("game"); if (!dead) go("setup", { bot: soft.id }, true); }, new: async () => { closeSheet(); await ads.pause("game"); if (!dead) { back(true); toTab("bots"); } }, up: async () => { closeSheet(); await ads.pause("game"); if (!dead) go("setup", { bot: up.id }, true); },
      share: () => shareGame(store.games.find((x) => x.id === g.id) || g),
    }, { cls: "over", still: true }); if (g.train && !s && !short && !g.task && !led) { led = true; lead($("[data-a=review]", box.el), 9); } if (me && !cheered) { cheered = true; burst($(".vs", box.el), 30); }
  }
  let cheered = false;
  /* The Climb has a card of its own: what happened to the hearts, and the way on. */
  function floorEnded() {
    const f = floor, box = sheet(`<div class="band ${f.won ? "win" : f.over ? "loss" : "tie"}"><h1>${f.won ? tr("Floor {n} cleared", { n: f.n }) : f.over ? tr("The climb ends here") : f.tie ? tr("Not enough yet") : tr("{bot} won", { bot: esc(botName(bot)) })}</h1><p>${reason(g.reason)}</p></div>
      <div class="vs climbend">${pic("climb", "big")}<div>${heartsOf(f.hearts)}${f.won ? `<p class="paid num">${pic("coin")}+${f.coins}</p>` : `<p class="soft">${f.over ? tr("You reached floor {n}.", { n: f.n }) : tr("The same floor waits for you.")}</p>`}</div></div>
      ${f.won ? `<button class="btn gold big" data-a="on">${tr("Next floor")}</button>` : f.over ? (f.again ? `<button class="btn gold big" data-a="heart">${ads.enabled() ? icon("ad") : icon("heart")}${tr("One more heart")}</button>` : "") : `<button class="btn gold big" data-a="on">${tr("Try again")}</button>`}
      <div class="duo"><button class="btn" data-a="tower">${tr("The Climb")}</button><button class="btn" data-a="review">${tr("Game review")}</button></div>`, { on: async () => { closeSheet(); await ads.pause("game"); if (!dead) playFloor(true); }, tower: () => { closeSheet(); go("climb", null, true); }, review: toReview, heart: async (_, b) => { if (await ads.reward("heart", b)) { climb.revive(); closeSheet(); if (!dead) playFloor(true); } } }, { cls: "over", still: true });
    if (f.won && !cheered) { cheered = true; burst($(".vs", box.el), 30); }
  }
  const resign = () => { if (over) return; if (list.length < 2) return confirmSheet(tr("Leave this game?"), tr("Nothing has been played yet, so it will not count."), tr("Leave game"), () => { over = true; token++; store.drop("current"); tg.guardClose(false); back(true); }); confirmSheet(tr("Resign this game?"), tr("{bot} gets the win.", { bot: esc(botName(bot)) }), tr("Resign"), () => finish(g.color === "w" ? "0-1" : "1-0", "resign")); };
  async function offer() {
    if (over || chess.turn() !== g.color) return toast(tr("Offer a draw on your turn.")); if (list.length < 20) return talk(say("declineDraw", g.bot));
    talk(tr("Let me think…"), 0); try { const r = await engine.go({ fen: chess.fen(), nodes: 60000 }); if (dead || over) return; if (winPct(r.lines[0]) > 47) finish("1/2-1/2", "agreed"); else talk(say("declineDraw", g.bot)); } catch { talk(say("declineDraw", g.bot)); }
  }
  async function getHint() {
    if (over || chess.turn() !== g.color) return; if (view !== list.length) show(list.length);
    if (hint) { board.setArrows([{ from: hint.slice(0, 2), to: hint.slice(2, 4), color: "#4a86e0" }]); return; }
    if (!(await ads.gate("hint"))) return; const s = token, n = list.length;
    try { const r = await engine.go({ fen: chess.fen(), nodes: 90000 }); if (dead || s !== token || n !== list.length) return; hint = r.best; board.setMarks([[hint.slice(0, 2), "hint"]]); toast(tr("Tap Hint again to see the move")); tools(); } catch { toast(tr("Hints need one online visit to download.")); }
  }
  function undo() { if (over || !list.length) return; token++; note = null; do { chess.undo(); list.pop(); fens.pop(); } while (list.length && chess.turn() !== g.color); board.clearPremove(); g.moves = list.map((x) => x.lan).join(" "); play("reply"); show(list.length); persist(); clocks(); evaluate(); if (chess.turn() !== g.color) reply(); }
  acts(root, { tower: () => go("climb", null, true), result: () => outcome && ended(...outcome), review: toReview, again: rematch, back: () => back(), flip: () => { board.setFlip(!board.flip); seats(); }, ply: (v) => show(+v), prev: () => view && show(view - 1), next: () => { if (view < list.length) { show(view + 1); moveSound(list[view - 1]); } }, hint: getHint, undo, resign, draw: offer,
    menu: () => sheet(`<h1>${tr("Options")}</h1><div class="list">${over ? "" : `<button class="item" data-a="draw">${icon("handshake")}<b>${tr("Offer a draw")}</b></button><button class="item" data-a="resign">${icon("flag")}<b>${tr("Resign")}</b></button>`}${over ? "" : `<button class="item" data-a="look">${icon("board")}<b>${tr("Board and pieces")}</b></button>`}<button class="item" data-a="pgn">${icon("copy")}<b>${tr("Copy PGN")}</b></button><button class="item" data-a="snd">${icon("bolt")}<b>${tr(store.settings.sound ? "Sound off" : "Sound on")}</b></button><button class="item" data-a="leave">${icon("home")}<span><b>${tr("Save and leave")}</b><small>${tr("Carry on from Home whenever you like")}</small></span></button></div>`, { look: () => look(), draw: () => { closeSheet(); offer(); }, resign: () => { closeSheet(); resign(); }, pgn: () => { closeSheet(); tg.copy(pgn(g)).then((ok) => toast(ok ? tr("PGN copied") : tr("Copying is blocked here"))); }, snd: () => { store.settings.sound = !store.settings.sound; store.saveSettings(); closeSheet(); }, leave: () => { closeSheet(); back(true); } }) });
  const timer = setInterval(() => {
    const now = performance.now(), dt = now - tick; tick = now; if (!g.tc || over || stuck || document.hidden || document.documentElement.dataset.ad === "on") return; const c = chess.turn(), was = g.left[c];
    if (c === foe && busy && (now - busy > 7000 || was - dt < 300)) return; // a slow phone or a first download is not the opponent's fault
    g.left[c] -= dt; clocks();
    if (c === g.color && was > 20000 && g.left[c] <= 20000) { play("low"); tg.haptic("warning"); }
    if (g.left[c] <= 0) { g.left[c] = 0; if (c === g.color && !list.some((m) => m.color === c)) return noShow(); const bare = !/[^kK\d/]/.test(chess.fen().split(" ")[0].replace(c === "w" ? /[A-Z]/g : /[a-z]/g, "")); finish(bare ? "1/2-1/2" : c === "w" ? "0-1" : "1-0", bare ? "material" : "time"); }
  }, 100);
  /* The clock ran out before the player made a single move: that is not a lost game, just one that never began. */
  function noShow() {
    over = true; token++; store.drop("current"); tg.guardClose(false); board.setMoves([]); tools(); clocks(); play("low");
    sheet(`<h1>${tr("The game was called off")}</h1><p class="soft">${tr("The time ran out before your first move, so it does not count.")}</p><button class="btn gold big" data-a="again">${tr("Play again")}</button><button class="btn plain" data-a="out">${tr("Leave")}</button>`, { again: () => { closeSheet(); const { startFen, vs, climb: c, train, task } = g; go("game", { game: { ...newGame(bot, { ...g.opts, color: g.color, tc: `${g.tc.base}+${g.tc.inc}` }), ...(startFen ? { startFen } : {}), ...(vs ? { vs } : {}), ...(c ? { climb: c } : {}), ...(train ? { train } : {}), ...(task ? { task } : {}) } }, true); }, out: () => back(true) }, { cls: "over", still: true, locked: true });
  }
  const hide = () => { tick = performance.now(); persist(); }; document.addEventListener("visibilitychange", hide);
  seats(); show(list.length, { animate: false }); layout(); const ro = new ResizeObserver(layout); ro.observe(root); evaluate(); loadOpenings().then(() => !dead && !tapped && show(view), () => {});
  if (g.tc) Q.hush(true); if (ending()) finish(...ending()); // the app was closed on the final move
  if (!list.length) { play("start"); talk(g.climb ? twist(climb.floor(climb.run() || climb.begin(), g.climb)) : g.task ? tr("You are ahead here. Finish the job.") : botHi(bot), g.climb || g.task ? 5200 : 3200); } else tg.guardClose(!over); persist();
  if (over) void 0; else if (chess.turn() !== g.color) reply(); else if (!bot.engine) maia(bot.net, fens, null).catch(() => {}); // warm the network while the player thinks
  /* The phone's own back button is easy to hit by accident, so a running game asks first. Nothing is lost either way. */
  return { back() {
    if (over || !list.length) return true;
    sheet(`<h1>${tr("Leave the board?")}</h1><p class="soft">${tr("Your game is saved. Carry on from Home whenever you like.")}</p><button class="btn gold" data-a="close">${tr("Keep playing")}</button><button class="btn" data-a="out">${tr("Save and leave")}</button>`, { out: () => { closeSheet(); back(true); } }); return false;
  }, destroy() { dead = true; if (g.tc) Q.hush(false); Q.cool(g.id); ro.disconnect(); token++; clearInterval(timer); clearTimeout(bubble); document.removeEventListener("visibilitychange", hide); tg.guardClose(false); persist(); } };
}
