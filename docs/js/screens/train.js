/* The training page and its exercises: openings to learn, endings to play out. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, bar, esc, botFace, pieceImg, sheet, closeSheet, confirmSheet, toast, sheetOpen } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr, botName } from "../i18n.js"; import { back, go, into, refresh, current } from "../nav.js";
import * as T from "../train.js"; import * as R from "../rating.js"; import * as S from "../skills.js"; import * as scan from "../scan.js"; import { themeName, nextPuzzle, setup } from "../puzzles.js"; import { LESSONS, OPENINGS, ENDINGS } from "../lessons.js"; import { botById } from "../bots.js"; import { Board } from "../board.js"; import { engine, winPct } from "../engine.js"; import { split } from "../review.js"; import { play, moveSound } from "../sound.js"; import { miniBoard } from "../board.js"; import { newGame } from "./game.js"; import { connected } from "../imports.js"; import * as ads from "../ads.js";
const NAMES = { play: "Play", review: "Review", fix: "Fix", work: "Practise" }, ICONS = { play: "play", review: "review", fix: "undo", work: "target" };
export const ratingText = () => "\u200e" + store.profile.bot + (R.shaky(store.profile) ? "?\u200e" : "");
const item = (w) => (w.kind === "opening" ? OPENINGS : ENDINGS).find((x) => x.id === w.id);
/** What the big button says and what the line under it says, for the page and for Home. */
export function headline() {
  const s = T.now(), p = store.profile, b = s.resume ? botById(s.bot) : T.foe();
  if (s.step === "play") return { s, go: tr(s.resume ? "Continue your game" : T.finding() ? "Play placement game {n}" : "Play the next game", { n: Math.min(R.MOST, p.pg + 1) }), why: s.resume ? tr("Your game with {bot}", { bot: botName(b) }) : T.finding() ? tr("A few games against different bots show your real level.") : tr("{bot}, {r}. A good match for you now.", { bot: botName(b), r: b.rating }), bot: b };
  if (s.step === "review") return { s, go: tr("See what the game taught you"), why: tr("The Professor goes through your last game.") };
  if (s.step === "fix") return { s, go: tr("Fix your mistakes"), why: tr("Find the better move in your own positions.") };
  const w = s.work || T.plan(); return { s, go: w.kind === "puzzles" ? tr("Practise: {x}", { x: tr(themeName(w.id)) }) : w.kind === "opening" ? tr("Learn an opening") : tr("Play out an ending"), why: w.kind === "puzzles" ? tr("Five puzzles on what this round needs most.") : w.kind === "opening" ? item(w).name : tr(item(w).name) };
}
/** Opens whatever comes next in the round, in place of the finished screen. */
export async function run() {
  const s = T.now(), p = store.profile; scan.stop();
  if (s.step === "play") {
    if (s.resume) return into("train", "game", { resume: true });
    const b = T.foe(), start = () => { store.drop("current"); T.started(b.id); into("train", "game", { game: { ...newGame(b, { color: T.side(), tc: store.read("traintc", ""), assist: "0" }), train: true } }); };
    if (p.rounds || p.pg) await ads.pause("game"); return store.current() ? confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), start) : start();
  }
  if (s.step === "review") return into("train", "review", { id: s.gid, train: true });
  if (s.step === "fix") return into("train", "drill", { gid: s.gid, train: true });
  const w = s.work || T.plan(); into("train", w.kind === "puzzles" ? "puzzle" : w.kind, w.kind === "puzzles" ? { mode: "train", theme: w.id, train: true } : { id: w.id, train: true });
}
/** Called when the round's last exercise ends. */
export function finishRound() { const r = T.complete(); into("train", null); if (r) cheer(r); }
function cheer(r) {
  const p = store.profile, w = r.work, gain = w?.kind === "puzzles" ? r.now - w.was : 0; tg.haptic("success"); play("win");
  sheet(`${pic("train", "big")}<h1>${tr("Round {n} done", { n: r.round })}</h1><div class="facts num"><div><small>${tr("Rating")}</small><b>${ratingText()} <span class="delta ${r.change >= 0 ? "up" : "dn"}">${r.change >= 0 ? "+" + r.change : "−" + -r.change}</span></b></div>${w?.kind === "puzzles" ? `<div><small>${tr(themeName(w.id))}</small><b>${r.now} <span class="delta ${gain >= 0 ? "up" : "dn"}">${gain >= 0 ? "+" + gain : "−" + -gain}</span></b></div>` : ""}<div><small>${tr("Mistakes fixed")}</small><b>${r.errors}</b></div></div>
    <p class="soft">${T.finding() ? tr("Still finding your level: game {a} of about {b}.", { a: p.pg, b: Math.max(R.NEED, p.pg + 1) }) : tr("Play, look, fix, practise. Every round makes the next game easier.")}</p><button class="btn gold big" data-a="next">${tr("Next game")}</button><button class="btn plain" data-a="close">${tr("Done for now")}</button>`, { next: () => { closeSheet(); run(); } }, { cls: "over", still: true });
}
/** One skill: what it is, how the player is doing, and a way to practise it. */
export async function lesson(k, onGo) {
  const s = S.skill(k), box = sheet(`<h1>${tr(themeName(k))}</h1><div class="lessonpic"><span class="mini" style="display:block;background:var(--card2)"></span></div><p style="font-weight:600">${tr(LESSONS[k])}</p>${s.n ? `<div class="facts num"><div><small>${tr("Your level here")}</small><b>${s.r}</b></div><div><small>${tr("Found in games")}</small><b>${s.found}</b></div><div><small>${tr("Missed lately")}</small><b>${s.miss}</b></div></div>` : ""}<button class="btn gold big" data-a="go">${tr(onGo ? "Got it" : "Practise this")}</button>`, { go: () => { closeSheet(); if (!onGo) go("puzzle", { mode: "theme", theme: k }); } }, { onClose: () => onGo?.() });
  try { const p = await nextPuzzle(Math.min(900, S.base()), { theme: k, spread: 200 }), q = setup(p), e = $(".lessonpic", box.el); if (e) { const c = new Chess(q.fen), m = c.move(split(p.moves[1])); e.innerHTML = miniBoard(m.after, q.side === "b"); mark($(".mini", e), m, q.side === "b"); } } catch {}
}
const mark = (el, m, flip) => { for (const s of [m.from, m.to]) { const x = s.charCodeAt(0) - 97, y = +s[1] - 1, i = document.createElement("i"); i.className = "hit"; i.style.cssText = `left:${(flip ? 7 - x : x) * 12.5}%;top:${(flip ? y : 7 - y) * 12.5}%`; el.prepend(i); } };

/* ---------- the page ---------- */
export function train(root) {
  const p = store.profile, h = headline(), at = T.STEPS.indexOf(h.s.step), find = T.finding(), done = store.read("practised", {}), lvl = Math.max(p.bot, p.puzzle), ok = new Set(S.open()), tc = store.read("traintc", "");
  const level = (r) => Math.max(0.04, Math.min(1, (r - 300) / 2200)), weak = new Set(S.known() > 11 ? S.weakest(2) : []);
  const list = (l, kind) => `<div class="list">${l.map((x) => { const lock = x.from > lvl + 100; return `<button class="item" data-a="${kind}" data-v="${x.id}" ${lock ? "disabled" : ""}>${icon(lock ? "lock" : done[x.id] ? "check" : kind === "opening" ? "board" : "target", done[x.id] ? "ok" : "soft")}<span class="grow"><b class="cut"><bdi>${kind === "opening" ? x.name : tr(x.name)}</bdi></b><small>${lock ? tr("Opens at {n}", { n: x.from - 100 }) : kind === "opening" ? tr(x.side === "w" ? "For White" : "For Black") : tr(x.goal === "win" ? "Win it against the engine" : "Hold the draw against the engine")}</small></span>${done[x.id] ? `<span class="soft num">${done[x.id]}×</span>` : ""}</button>`; }).join("")}</div>`;
  root.innerHTML = `${bar(tr("Training"), `<button class="ib" data-a="help" aria-label="${tr("How it works")}">${icon("info")}</button>`)}<div class="scroll stack" style="padding-top:4px">
    <div class="plan"><div class="row">${h.bot ? botFace(h.bot.id, "xl") : botFace("okoro", "xl")}<div class="grow"><h2>${tr(find ? "Finding your level" : "Round {n}", { n: p.rounds + 1 })}</h2><p class="soft">${esc(h.why)}</p></div></div>
      <ol class="steps">${T.STEPS.map((k, i) => `<li class="${i < at ? "done" : i === at ? "on" : ""}"><span>${icon(i < at ? "check" : ICONS[k])}</span>${tr(NAMES[k])}</li>`).join("")}</ol><button class="btn gold big" data-a="run">${h.go}</button></div>
    <div class="facts num"><div><small>${tr("Your rating")}</small><b>${ratingText()}</b></div><div><small>${tr("Puzzle rating")}</small><b>${p.puzzle}</b></div><div><small>${tr("Rounds")}</small><b>${p.rounds}</b></div></div>
    ${find ? `<div class="panelbox"><div class="row"><b class="grow">${tr("Placement games")}</b><b class="num" dir="ltr">${p.pg} / ${Math.max(R.NEED, Math.min(R.MOST, p.pg + (p.pg >= R.NEED ? 1 : 0)))}</b></div><div class="prog" style="background:var(--card2);margin:8px 0"><i style="transform:scaleX(${Math.min(1, p.pg / R.NEED)})"></i></div><p class="soft" style="font-size:14.5px">${tr("Win and the next bot is stronger, lose and it is weaker, until the match is even. A question mark means we are not sure yet.")}</p></div>` : ""}
    <div id="scan"></div>
    ${S.GROUPS.map(([g, name]) => { const l = S.SKILLS.filter((s) => s[1] === g); return `<div class="panelbox skills"><h2>${tr(name)}</h2>${l.map(([k, , gate]) => { const s = S.skill(k), lock = !ok.has(k); return `<button data-a="skill" data-v="${k}" ${lock ? "disabled" : ""}><span class="grow cut">${tr(themeName(k))}</span>${weak.has(k) ? `<em>${tr("Work on this")}</em>` : ""}${lock ? icon("lock", "soft") : `<span class="meter"><i style="transform:scaleX(${s.n ? level(s.r) : 0})" class="${s.n && s.r < S.base() - 60 ? "low" : ""}"></i></span><b class="num">${s.n ? s.r : "–"}</b>`}</button>`; }).join("")}</div>`; }).join("")}
    <div class="head"><h2>${tr("Openings to learn")}</h2></div>${list(OPENINGS, "opening")}<div class="head"><h2>${tr("Endings to master")}</h2></div>${list(ENDINGS, "ending")}
    <p class="label" style="margin-top:22px">${tr("Clock in training games")}</p><div class="grid3">${[["", tr("No clock")], ["900+10", "15 | 10"], ["600+0", tr("{n} min", { n: 10 })]].map(([v, l]) => `<button class="num" data-a="tc" data-v="${v}" aria-pressed="${v === tc}"><bdi>${l}</bdi></button>`).join("")}</div></div>`;
  let dead = false; const paint = () => { const e = $("#scan", root), n = scan.todo().length, all = scan.total(); if (dead || !e) return; e.innerHTML = !connected().length ? "" : n && scan.running() ? `<div class="panelbox"><div class="row"><span class="ib spin" style="width:28px">${icon("refresh")}</span><b class="grow">${tr("Learning from your online games")}</b><b class="num" dir="ltr">${all - n} / ${all}</b></div><div class="prog" style="background:var(--card2);margin-top:8px"><i style="transform:scaleX(${(all - n) / Math.max(1, all)})"></i></div></div>` : ""; };
  let seen = scan.todo().length; const un = scan.watch(() => { const n = scan.todo().length; if (n && n !== seen) { seen = n; paint(); } else if (!n && seen && !dead && !sheetOpen() && current() === "train") { seen = 0; const y = $(".scroll", root).scrollTop; refresh(); const s = document.querySelector(".scroll"); if (s) s.scrollTop = y; } else paint(); });
  if (seen) { scan.run(); paint(); }
  acts(root, { back: () => back(), run: () => run(), skill: (k) => lesson(k), opening: (id) => go("opening", { id }), ending: (id) => go("ending", { id }), tc: (v, b) => { store.write("traintc", v); tg.haptic("select"); b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }, help });
  if (!store.read("trainhelp")) { store.write("trainhelp", 1); help(); }
  return { destroy() { dead = true; un(); scan.stop(); } };
}
const help = () => sheet(`<div class="topper">${pic("train", "big")}<h1>${tr("How training works")}</h1></div><div class="how">${[["play", "Play one game against a bot near your level."], ["review", "See the moments that decided it."], ["fix", "Go back to your own mistakes and find the better move."], ["target", "Practise the one skill you need most."]].map(([i, x]) => `<p>${icon(i === "fix" ? "undo" : i)}<span>${tr(x)}</span></p>`).join("")}</div><p class="soft">${tr("Then again, with everything adjusted to how you did. Your games decide which puzzles you get.")}</p><button class="btn gold big" data-a="close">${tr("Let's go")}</button>`, {}, {});

/* ---------- shared by both exercises ---------- */
function stageFor(root, title, onMove, can) {
  root.classList.add("play"); root.innerHTML = `${bar(title, '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="ct" dir="ltr"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="dots"></div></div><div class="tools"></div>`;
  const board = new Board($("#bd", root), { can, onMove }), ask = (h, s, c = "", art = "") => { const p = $(".panel", root); p.className = "panel " + c; p.innerHTML = `<div class="ask">${art}<div class="grow"><h2>${h}</h2><span class="soft">${s}</span></div></div>`; };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, x, hot]) => `<button data-a="${a}" class="${hot ? "hot" : ""}">${icon(i)}${tr(x)}</button>`).join(""); };
  const place = (c, m, o = {}) => { board.set(c.fen(), { last: m ? [m.from, m.to] : [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, ...o }); board.setBadges([]); board.setArrows([]); board.setMarks([]); };
  return { board, ask, tools, place };
}
/** Learning an opening: the player makes one side's moves from memory, the app plays the other side. */
export function opening(root, { id, train: inRound }) {
  const o = OPENINGS.find((x) => x.id === id) || OPENINGS[0], line = o.moves.split(" "); let c, i, locked = true, dead = false, seq = 0, slips = 0, round = 0, hinted = 0;
  const { board, ask, tools, place } = stageFor(root, `<bdi>${o.name}</bdi>`, move, (x) => !locked && x === o.side); board.setFlip(o.side === "b");
  const mine = () => c.turn() === o.side, face = () => pieceImg("k", o.side), count = () => { $("#ct", root).textContent = `${Math.min(line.length, i)}/${line.length}`; };
  const live = () => tools([["hint", "hint", "Hint"], ["again", "undo", "Restart"]]);
  function start() { seq++; c = new Chess(); i = 0; slips = 0; hinted = 0; place(c, null, { animate: false }); ask(round ? tr("Now from memory") : tr(o.side === "w" ? "You play White" : "You play Black"), tr(o.idea), "", face()); live(); turn(); }
  function turn() {
    count(); if (i >= line.length) return end(); const my = seq; if (mine()) { locked = false; board.setMoves(c.moves({ verbose: true })); if (!round) { const m = new Chess(c.fen()).move(line[i]); board.setArrows([{ from: m.from, to: m.to, color: "#4fae62" }]); } return; }
    locked = true; board.setMoves([]); setTimeout(() => { if (dead || my !== seq) return; const m = c.move(line[i++]); moveSound(m, false); place(c, m); turn(); }, i ? 520 : 700);
  }
  function move(mv) {
    let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; } locked = true; const my = seq;
    if (m.san === line[i]) { i++; hinted = 0; moveSound(m); tg.haptic("light"); place(c, m, { dropped: mv.dropped }); board.setBadges([{ sq: m.to, q: "right" }]); if (round) ask(tr("That's it"), tr("Keep going."), "", face()); return turn(); }
    slips++; place(c, m, { dropped: mv.dropped }); board.setBadges([{ sq: m.to, q: "wrong" }]); play("wrong"); tg.haptic("error"); ask(tr("Not in this line"), tr("There may be nothing wrong with it, but here another move comes first."), "no", face());
    setTimeout(() => { if (dead || my !== seq) return; c.undo(); const h = c.history({ verbose: true }).at(-1); place(c, h); locked = false; board.setMoves(c.moves({ verbose: true })); if (slips > 1) hint(); }, 950);
  }
  function hint() { if (locked) return; const m = new Chess(c.fen()).move(line[i]); if (hinted++) board.setArrows([{ from: m.from, to: m.to, color: "#4a86e0" }]); else board.setMarks([[m.from, "hint"]]); slips ||= 1; }
  function end() {
    locked = true; board.setMoves([]); play("right"); tg.haptic("success"); if (!round) { ask(tr("Good. Once more without arrows"), tr(o.idea), "ok", face()); return tools([["memory", "right", "From memory", 1]]); }
    const clean = !slips; T.practised(o.id); ask(clean ? tr("You know this line") : tr("Nearly there"), clean ? tr("Use it in your next game with this colour.") : tr("Try again soon, until no slip is left."), clean ? "ok" : "", face()); tools([["again2", "undo", "Again"], ["out", "right", inRound ? "Finish round" : "Done", 1]]);
  }
  start(); acts(root, { back: () => back(), hint, again: () => start(), again2: () => { round = 1; start(); }, memory: () => { round = 1; start(); }, out: () => (inRound ? finishRound() : back(true)) });
  return { destroy() { dead = true; seq++; } };
}
/** An ending against the engine. A win needs mate or a safe new queen; a draw means still standing after fifteen moves. */
export function ending(root, { id, train: inRound }) {
  const o = ENDINGS.find((x) => x.id === id) || ENDINGS[0], LIMIT = o.goal === "win" ? 60 : 15; let c, dead = false, seq = 0, over = false, locked = false, moves = 0, hinted = 0, start0 = !/[Q]/.test(o.fen);
  const { board, ask, tools, place } = stageFor(root, tr(o.name), move, (x) => !locked && !over && x === "w"), goal = () => tr(o.goal === "win" ? "Win this ending" : "Hold the draw"), face = pieceImg("k", "w");
  const live = () => tools([["hint", "hint", "Hint"], ["again", "undo", "Restart"]]), ready = () => { locked = false; board.setMoves(c.moves({ verbose: true })); };
  function start() { seq++; over = false; moves = 0; hinted = 0; c = new Chess(o.fen); place(c, null, { animate: false }); ask(goal(), tr(o.tip), "", face); live(); ready(); $("#ct", root).textContent = ""; }
  async function judge(last) { // returns true when it is decided
    if (c.isCheckmate()) return finish(c.turn() === "b"); if (c.isGameOver()) return finish(o.goal === "draw", c.isStalemate() ? "Stalemate. Leave the king one square until you give mate." : "That is a draw.");
    if (last?.color === "w" && o.goal === "win" && last.promotion && start0) { const e = await engine.go({ fen: c.fen(), nodes: 60000 }); if (dead) return true; if (e && winPct(e.lines[0]) < 6) return finish(true, "A safe new queen. The rest you know."); }
    if (moves >= LIMIT) return finish(o.goal === "draw", o.goal === "draw" ? "You held it. That is worth half a point every time." : "Too many moves. A quicker way exists."); return false;
  }
  async function move(mv) {
    let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; } locked = true; moves++; hinted = 0; const my = seq; moveSound(m); tg.haptic("light"); place(c, m, { dropped: mv.dropped }); board.setMoves([]); $("#ct", root).textContent = moves;
    if (await judge(m)) return; let e; try { e = await engine.go({ fen: c.fen(), nodes: 70000 }); } catch { ask(tr("Engine unavailable"), tr("Connect once to download it."), "no", face); return; } if (dead || my !== seq || !e) return;
    const w = 100 - winPct(e.lines[0]); if (o.goal === "win" ? w < 62 : w < 12) { return finish(false, o.goal === "win" ? "The win has slipped away with that move." : "Now the pawn gets through."); }
    await new Promise((ok) => setTimeout(ok, 380)); if (dead || my !== seq) return; const r = c.move(split(e.best)); moveSound(r, false); place(c, r); if (await judge(r)) return; ready();
  }
  function finish(ok, text) { over = true; locked = true; board.setMoves([]); play(ok ? "win" : "wrong"); tg.haptic(ok ? "success" : "error"); if (ok) { T.practised(o.id); S.solved({ rating: 900 + o.from / 2, themes: [/pawn|opposition|hold|outside/i.test(o.id) ? "pawnEndgame" : "rookEndgame"] }, true); store.saveProfile(); } ask(ok ? tr("Well done") : tr("Not yet"), text ? tr(text) : tr(ok ? "Checkmate. Nothing beats that." : o.tip), ok ? "ok" : "no", face); tools(ok ? [["again", "undo", "Again"], ["out", "right", inRound ? "Finish round" : "Done", 1]] : [["again", "undo", "Try again", 1], ["out", "right", inRound ? "Finish round" : "Done"]]); return true; }
  async function hint() { if (locked || over) return; const my = seq, f = c.fen(); if (hinted && hinted !== 1) return board.setArrows([{ from: hinted.slice(0, 2), to: hinted.slice(2, 4), color: "#4a86e0" }]); hinted = 1; try { const e = await engine.go({ fen: f, nodes: 150000 }); if (dead || my !== seq || c.fen() !== f || !e) return; hinted = e.best; board.setMarks([[e.best.slice(0, 2), "hint"]]); } catch { hinted = 0; } }
  start(); acts(root, { back: () => back(), hint, again: () => start(), out: () => (inRound ? finishRound() : back(true)) });
  return { destroy() { dead = true; seq++; } };
}
