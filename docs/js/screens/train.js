/* The training page and its exercises: openings to learn, endings to play out. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, bar, esc, botFace, pieceImg, sheet, closeSheet, confirmSheet, toast, sheetOpen, lead, burst } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr, botName } from "../i18n.js"; import { back, go, into, refresh, current } from "../nav.js";
import * as T from "../train.js"; import * as R from "../rating.js"; import * as S from "../skills.js"; import * as scan from "../scan.js"; import { themeName, themeCounts, nextPuzzle, setup } from "../puzzles.js"; import { LESSONS, OPENINGS, ENDINGS } from "../lessons.js"; import { botById } from "../bots.js"; import { Board } from "../board.js"; import { engine, winPct } from "../engine.js"; import { split } from "../review.js"; import { play, moveSound } from "../sound.js"; import { miniBoard } from "../board.js"; import { newGame } from "./game.js"; import { connected } from "../imports.js"; import * as log from "../log.js"; import * as C from "../course.js"; import * as Y from "../titles.js"; import { titlePanel, ceremony } from "./titles.js"; import { PATTERNS, IDEAS, GUIDE, MARKS, WORDS } from "../lessons.js"; import { CLASSICS } from "../classics.js"; import { line as chart } from "./stats.js"; import { date, comma } from "../i18n.js"; import { seg } from "../ui.js"; import { QUALITY, badgeSVG } from "../art.js"; import { due as mistakes } from "../drills.js"; import * as ads from "../ads.js"; import { questPanel, questActs, reportPanel } from "./more.js";
const NAMES = { game: "Game", puzzles: "Puzzles", mistakes: "Fix your mistakes", opening: "Opening", ending: "Ending", safe: "Safe or not?", checkup: "Chapter test", classic: "Famous game", convert: "Win a won position", judge: "Who is better?", squares: "Find the squares", knight: "Knight trips" }, ICONS = { game: "play", puzzles: "puzzle", mistakes: "undo", opening: "board", ending: "target", safe: "search", checkup: "crown", classic: "star", convert: "flag", judge: "chart", squares: "board", knight: "go" };
export const ratingText = () => "\u200e" + store.profile.bot + (R.shaky(store.profile) ? "?\u200e" : "");
export const stars = (n = 0, cls = "") => `<span class="stars ${cls}" aria-label="${n}/3">${[1, 2, 3].map((i) => icon("star", i <= n ? "on" : "")).join("")}</span>`;
const book = (x) => (x.k === "opening" ? OPENINGS : x.k === "ending" ? ENDINGS : CLASSICS).find((y) => y.id === x.id);
/** One step in words: { go: what the button says, why: the line under it, sub: the short form for the list } */
function words(x) {
  const p = store.profile, b = x.k === "game" || x.k === "convert" ? T.foe() : null; switch (x.k) {
    case "game": return { go: T.finding() ? tr("Play placement game {n}", { n: Math.min(R.MOST, p.pg + 1) }) : tr("Play the next game"), why: T.finding() ? tr("A few games against different bots show your real level.") : tr("{bot}, {r}. A good match for you now.", { bot: botName(b), r: b.rating }), bot: b, sub: "" };
    case "puzzles": return { go: tr("Practise: {x}", { x: tr(themeName(x.id)) }), why: tr("Puzzles on what you need most: {n}", { n: Math.max(1, (x.mix?.length || T.GOAL) - (x.s ? 0 : x.past?.length || 0)) }), sub: [...new Set(x.mix || [x.id])].map((k) => tr(themeName(k))).join(", ") };
    case "mistakes": return { go: tr("Fix your mistakes"), why: tr("Find the better move in your own positions."), sub: tr("From your own games") };
    case "opening": return { go: tr("Learn an opening"), why: `${book(x)?.name || ""}, ${book(x)?.lines[x.line]?.[0] || ""}`, sub: `<bdi>${book(x)?.name || ""}</bdi>` };
    case "ending": return { go: tr("Play out an ending"), why: tr(book(x)?.name || ""), sub: tr(book(x)?.name || "") };
    case "classic": return { go: tr("Guess the moves"), why: tr(book(x)?.name || ""), sub: tr(book(x)?.name || "") };
    case "safe": return { go: tr("Safe or not?"), why: tr("Ten moves. Which ones can be played, which ones lose something?"), sub: "" };
    case "checkup": return { go: tr("Chapter test"), why: tr("Twelve puzzles from all areas, to see what has improved."), sub: "" };
    case "convert": return { go: tr("Win a won position"), why: tr("You are ahead. Finish the job against {bot}.", { bot: botName(b) }), bot: b, sub: "" };
    case "judge": return { go: tr("Who is better?"), why: tr("Look at a position and judge it, before any move is made."), sub: "" };
    case "squares": return { go: tr("Find the squares"), why: tr("Learn the names of the squares"), sub: "" };
    default: return { go: tr("Knight trips"), why: tr("Find the shortest way for the knight"), sub: "" };
  }
}
/** What the big button says and what the line under it says, for the page and for Home. */
export function headline() {
  const s = T.now();
  if (s.resume) { const b = botById(s.bot); return { s, go: tr("Continue your game"), why: tr("Your game with {bot}", { bot: botName(b) }), bot: b }; }
  if (s.at === "review") return { s, go: tr(s.rev.ready ? "Continue the review" : "See what the game taught you"), why: tr("The Professor goes through your last game.") };
  if (s.lesson) { const g = store.games.find((x) => x.id === s.lesson); return { s, go: tr("Look at a game you skipped"), why: tr("Your loss to {bot} still has something to teach you.", { bot: botName(botById(g?.bot)) }), bot: g?.bot && botById(g.bot) }; }
  return { s, ...words(s.step) };
}
/** Opens whatever comes next on the path, in place of the finished screen. i: one certain step of this chapter. */
let busy = false;
export async function run(i) { if (busy) return; busy = true; try { await onwards(i); } finally { busy = false; } }
async function onwards(i) {
  scan.stop(); if (T.state().sum) return into("train", null); const s = T.now(), p = store.profile, one = Number.isInteger(i);
  if (!one) { if (s.resume) return into("train", "game", { resume: true }); if (s.at === "review") return into("train", "review", { id: s.rev.gid, train: true }); if (s.lesson) { T.recall(s.lesson); return into("train", "review", { id: s.lesson, train: true }); } }
  const x = T.begin(one ? i : undefined), open = (name, o = {}) => into("train", name, { ...o, train: true });
  if (x.k === "game" || x.k === "convert") {
    const b = T.foe(); let o = { color: T.side(), tc: x.k === "game" ? store.read("traintc", "") : "", assist: p.level === "zero" && store.games.filter((g) => g.bot).length < 3 ? "2" : "0" }, more = {}; /* somebody who has just learned the moves plays with the coach first */ if (x.k === "convert") { const q = await wonPosition(); if (!q) { T.replace(T.PLAIN()); return onwards(i); } o.color = q.color; more = { startFen: q.fen, task: "convert" }; }
    const start = () => { store.drop("current"); T.started(b.id); open("game", { game: { ...newGame(b, o), train: true, ...more } }); }; if (p.steps || p.pg) await ads.pause("game");
    return store.current()?.moves ? confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), start) : start();
  }
  if (x.k === "puzzles") return open("puzzle", { mode: "train", theme: x.id, mix: x.mix }); if (x.k === "mistakes") return open("drill"); open(x.k, { id: x.id, line: x.line });
}
/** A position in which the player is clearly ahead but has not won yet: the end of a puzzle, checked by the engine. */
async function wonPosition() {
  const s = sheet(`<h1>${tr("Win a won position")}</h1><p class="soft">${tr("Looking for a position…")}</p>`, {}, { locked: true }); const used = new Set(); let left = false;
  try {
    for (let k = 0; k < 12; k++) {
      const p = await nextPuzzle(Math.max(500, Math.min(2200, S.base() - 100)), { avoid: used, spread: 150 }); used.add(p.id); if (p.themes.some((x) => /^mate/.test(x))) continue; const c = new Chess(p.fen); for (const u of p.moves) c.move(split(u)); if (c.isGameOver()) continue;
      const e = await engine.go({ fen: c.fen(), nodes: 50000 }), l = e?.lines[0]; if (!l || l.mate != null || -l.cp < 220 || -l.cp > 1100) continue; return { fen: c.fen(), color: c.turn() === "w" ? "b" : "w" };
    }
  } catch {} finally { left = true; s.close(); void left; } return null;
}
/** The end of a step: stars, and what comes next. */
export function finishRound(n = 1) {
  const r = T.finish(n); into("train", null); if (!r || r.chapter) return; const h = headline(); tg.haptic("success");
  bridge(tr(r.stars > 2 ? "Perfect" : r.stars > 1 ? "Well done" : "Step done"), `${stars(r.stars, "big")}<span class="next">${tr("Next")}: <b>${h.go}</b><br>${esc(h.why)}</span>`, h.go, () => run(), tr("Done for now"));
}
const pips = () => { const s = T.state(); return `<span class="pips steps7">${s.steps.map((x, i) => `<i class="${x.s ? "done" : i === s.i ? "on" : ""}"></i>`).join("")}</span>`; };
/** Between two steps: where the chapter stands and what comes next. It moves on by itself unless the player touches it. */
export function bridge(title, text, label, onGo, other, onOther) {
  const s = sheet(`${pips()}<h1>${title}</h1><div class="soft bridge">${text}</div><button class="btn gold big" data-a="next">${label}</button><button class="btn plain" data-a="other">${other}</button>`, { next: () => { closeSheet(); onGo(); }, other: () => { closeSheet(); onOther?.(); } }, { cls: "over", still: true }); lead($("[data-a=next]", s.el), 6);
}
const delta = (n) => `<span class="delta ${n >= 0 ? "up" : "dn"}">${n >= 0 ? "+" + n : "−" + -n}</span>`;
function chapterDone(r, after) {
  play("win"); tg.haptic("success"); const n = T.tomorrow();
  const box = sheet(`${pic("trophy", "big")}<h1>${tr("Chapter {n} done", { n: r.n })}</h1><p class="rate num starsum" dir="ltr">${icon("star", "on")}${r.stars}<small>/${r.of}</small></p><div class="facts num"><div><small>${tr("Rating")}</small><b>${ratingText()} ${delta(r.bot)}</b></div><div><small>${tr("Puzzles")}</small><b>${store.profile.puzzle} ${delta(r.puzzle)}</b></div><div><small>${tr("Next title")}</small><b>${Math.round(Y.part() * 100)}%</b></div></div><p class="paid num">${pic("coin")}+${r.coins}</p>${n ? `<p class="soft">${tr("Comes back tomorrow for repetition: {n}", { n })}</p>` : ""}<button class="btn gold big" data-a="next">${tr("Next chapter")}</button><button class="btn plain" data-a="close">${tr("Done for now")}</button>`, { next: () => { on = true; closeSheet(); } }, { cls: "over", still: true, onClose: () => { if (!after() && on) run(); } }); let on = false; setTimeout(() => { const e = $(".pic", box.el); if (e) burst(e, 30); }, 200);
}
/** One skill: what it is, how the player is doing, and a way to practise it. */
export async function lesson(k, onGo) {
  const s = S.skill(k), box = sheet(`<h1>${tr(themeName(k))}</h1><div class="lessonpic"><span class="mini" style="display:block;background:var(--card2)"></span></div><p style="font-weight:600">${tr(LESSONS[k])}</p>${s.n ? `<div class="facts num"><div><small>${tr("Your level here")}</small><b>${s.r}</b></div><div><small>${tr("Found in games")}</small><b>${s.found}</b></div><div><small>${tr("Missed lately")}</small><b>${s.miss}</b></div></div>` : ""}<button class="btn gold big" data-a="go">${tr(onGo ? "Got it" : "Practise this")}</button>`, { go: () => { closeSheet(); if (!onGo) go("puzzle", { mode: "theme", theme: k }); } }, { onClose: () => onGo?.() });
  try { const p = await nextPuzzle(Math.min(900, S.base()), { theme: k, spread: 200 }), q = setup(p), e = $(".lessonpic", box.el); if (e) { const c = new Chess(q.fen), m = c.move(split(p.moves[1])); e.innerHTML = miniBoard(m.after, q.side === "b"); mark($(".mini", e), m, q.side === "b"); } } catch {}
}
const mark = (el, m, flip) => { for (const s of [m.from, m.to]) { const x = s.charCodeAt(0) - 97, y = +s[1] - 1, i = document.createElement("i"); i.className = "hit"; i.style.cssText = `left:${(flip ? 7 - x : x) * 12.5}%;top:${(flip ? y : 7 - y) * 12.5}%`; el.prepend(i); } };

/* ---------- the page: plan, skills, library, progress ---------- */
const STATE = (k) => { const s = S.skill(k); return !s.n ? "New" : s.n < 8 ? "Learning" : s.r < S.base() - 60 ? "Needs work" : s.n >= 20 && s.r > S.base() + 90 ? "Strong" : "Solid"; };
const row = (a, v, i, title, sub, end = icon("right", "soft"), off = "") => `<button class="item" data-a="${a}" data-v="${v}" ${off}>${i}<span class="grow"><b class="cut">${title}</b>${sub ? `<small>${sub}</small>` : ""}</span>${end}</button>`;
let tab = "plan";
export function train(root, { open: want } = {}) {
  if (want) tab = want; const p = store.profile, lvl = Math.max(p.bot, p.puzzle); let dead = false, un = () => {};
  const pages = { plan, skills, library, progress };
  root.innerHTML = `${bar(tr("Training"), `<button class="ib" data-a="help" aria-label="${tr("How it works")}">${icon("info")}</button>`)}<div class="tabline">${seg("tab", [["plan", tr("Plan")], ["skills", tr("Skills")], ["library", tr("Library")], ["progress", tr("Progress")]], tab)}</div><div class="scroll stack" style="padding-top:4px"></div>`;
  const box = $(".scroll", root), draw = () => { box.innerHTML = pages[tab](); box.scrollTop = 0; paint(); if (tab === "library") fill(); };

  function plan() {
    const h = headline(), find = T.finding(), tc = store.read("traintc", ""), due = log.due(), fix = mistakes().length, P = T.state();
    return `<div class="plan"><div class="row">${h.bot ? botFace(h.bot.id, "xl") : h.s.at === "review" || h.s.lesson ? botFace("okoro", "xl") : `<span class="stepface">${icon(ICONS[h.s.step.k])}</span>`}<div class="grow"><h2>${h.go}</h2><p class="soft"><bdi>${esc(h.why)}</bdi></p></div></div><button class="btn gold big" data-a="run">${tr(h.s.resume || (h.s.at === "review" && h.s.rev.ready) ? "Continue" : "Start")}</button>${h.s.resume ? "" : `<button class="btn plain" data-a="skip">${tr(h.s.at === "review" || h.s.lesson ? "Next step instead" : "Skip this step")}</button>`}</div>
      <div class="panelbox"><div class="row"><h2 class="grow">${tr("Chapter {n}", { n: T.chapter() })}</h2><b class="num starsum" dir="ltr">${icon("star", "on")}${P.steps.reduce((a, x) => a + (x.s || 0), 0)}<small>/${T.LONG * 3}</small></b></div><ol class="path">${P.steps.map((x, i) => { const sub = words(x).sub; return `<li class="${x.s ? "done" : i === P.i ? "on" : x.skip ? "skip" : ""}"><button data-a="step" data-v="${i}"><span class="nd">${icon(x.s ? "check" : ICONS[x.k])}</span><span class="grow"><b>${tr(NAMES[x.k])}</b>${sub ? `<small class="cut">${sub}</small>` : ""}</span>${x.s ? stars(x.s) : i === P.i ? "" : icon("right", "soft")}</button></li>`; }).join("")}</ol><p class="soft" style="font-size:14px">${tr("Any order is fine. Repeat a step to collect all its stars.")}</p></div>
      ${titlePanel()}
      ${find ? `<div class="panelbox"><div class="row"><b class="grow">${tr("Placement games")}</b><b class="num" dir="ltr">${p.pg} / ${Math.max(R.NEED, Math.min(R.MOST, p.pg + (p.pg >= R.NEED ? 1 : 0)))}</b></div><div class="prog" style="background:var(--card2);margin:8px 0"><i style="transform:scaleX(${Math.min(1, p.pg / R.NEED)})"></i></div><p class="soft" style="font-size:14.5px">${tr("Win and the next bot is stronger, lose and it is weaker, until the match is even. A question mark means we are not sure yet.")}</p></div>` : ""}
      <div id="scan"></div>
      ${questPanel()}
      ${fix || due.lines.length || due.endings.length ? `<div class="head"><h2>${tr("Time to repeat")}</h2></div><div class="list">${fix ? row("drill", "", pic("drill", "md"), tr("Fix your mistakes"), tr("Positions from your own games: {n}", { n: fix })) : ""}${due.lines.slice(0, 3).map((x) => row("line", x.k, icon("board"), `<bdi>${x.o.name}</bdi>`, `<bdi>${x.name}</bdi>`)).join("")}${due.endings.slice(0, 2).map((x) => row("ending", x.id, icon("target"), tr(x.name), "")).join("")}</div>` : ""}
      <p class="label" style="margin-top:22px">${tr("Clock in training games")}</p><div class="grid3">${[["", tr("No clock")], ["900+10", "15 | 10"], ["600+0", tr("{n} min", { n: 10 })]].map(([v, l]) => `<button class="num" data-a="tc" data-v="${v}" aria-pressed="${v === tc}"><bdi>${l}</bdi></button>`).join("")}</div>`;
  }
  function skills() {
    const ok = new Set(S.open()), weak = new Set(S.known() > 11 ? S.weakest(2) : []), level = (r) => Math.max(0.04, Math.min(1, (r - 300) / 2200));
    return `<p class="soft">${tr("Each skill has its own rating, from your puzzles and your games. Tap one to learn and practise it.")}</p>${S.GROUPS.map(([g, name]) => `<div class="panelbox skills"><h2>${tr(name)}</h2>${S.SKILLS.filter((s) => s[1] === g).map(([k, , gate]) => { const s = S.skill(k), lock = !ok.has(k); return `<button data-a="skill" data-v="${k}" ${lock ? "disabled" : ""}><span class="grow cut">${tr(themeName(k))}<small>${lock ? tr("Opens at {n}", { n: gate - 100 }) : weak.has(k) ? `<i class="hot">${tr("Work on this")}</i>` : tr(STATE(k))}</small></span>${lock ? icon("lock", "soft") : `<span class="meter"><i style="transform:scaleX(${s.n ? level(s.r) : 0})" class="${s.n && s.r < S.base() - 60 ? "low" : ""}"></i></span><b class="num">${s.n ? s.r : "–"}</b>`}</button>`; }).join("")}</div>`).join("")}`;
  }
  function library() {
    const mine = new Set(store.games.map((g) => g.opening).filter(Boolean)), lock = (x) => x.from > lvl + 300, stars = (n) => (n ? `<span class="soft num" dir="ltr">${"●".repeat(Math.min(5, n))}${"○".repeat(Math.max(0, 5 - n))}</span>` : icon("right", "soft"));
    const ops = (side) => OPENINGS.filter((o) => o.side === side).map((o) => { const n = o.lines.filter((_, i) => log.level(`${o.id}:${i}`)).length; return row("opening", o.id, pieceImg("k", side), `<bdi>${o.name}</bdi>`, `${tr("Lines known: {a} of {b}", { a: n, b: o.lines.length })}${mine.has(o.name) ? `${comma()}${tr("you play this")}` : lock(o) ? `${comma()}${tr("from about {n}", { n: o.from })}` : ""}`, n === o.lines.length ? icon("check", "ok") : icon("right", "soft")); }).join("");
    return `<div class="list">${row("guide", "", icon("info"), tr("Chess guide"), tr("Rules, marks and how everything here works"))}</div><div class="head"><h2>${tr("Exercises")}</h2></div><div class="list">${row("ex", "safe", icon("search"), tr("Safe or not?"), tr("Spot the moves that lose something"), `<b class="num">${log.best("safe") ? log.best("safe") + "/10" : ""}</b>`)}${row("ex", "judge", icon("chart"), tr("Who is better?"), tr("Look at a position and judge it, before any move is made."), `<b class="num">${log.best("judge") ? log.best("judge") + "/8" : ""}</b>`)}${row("ex", "squares", icon("board"), tr("Find the squares"), tr("Learn the names of the squares"), `<b class="num">${log.best("squares") || ""}</b>`)}${row("ex", "knight", pieceImg("n", "w"), tr("Knight trips"), tr("Find the shortest way for the knight"), `<b class="num">${log.best("knight") ? log.best("knight") + "/8" : ""}</b>`)}${row("ex", "checkup", icon("chart"), tr("Check-up"), tr("Twelve puzzles from all areas, to see what has improved."), `<b class="num">${log.best("check") ? log.best("check") + "/12" : ""}</b>`)}</div>
      <div class="head"><h2>${tr("Openings for White")}</h2></div><div class="list books">${ops("w")}</div><div class="head"><h2>${tr("Openings for Black")}</h2></div><div class="list books">${ops("b")}</div>
      <div class="head"><h2>${tr("Endings to master")}</h2></div><div class="list">${ENDINGS.map((x) => row("ending", x.id, icon(log.level(x.id) ? "check" : "target", log.level(x.id) ? "ok" : "soft"), tr(x.name), `${tr(x.goal === "win" ? "Win it against the engine" : "Hold the draw against the engine")}${lock(x) ? `${comma()}${tr("from about {n}", { n: x.from })}` : ""}`, stars(log.level(x.id)))).join("")}</div>
      <div class="head"><h2>${tr("Famous games")}</h2></div><div class="list">${CLASSICS.map((x) => row("classic", x.id, pieceImg("k", x.side), tr(x.name), `<bdi>${x.white} – ${x.black}, ${x.where}</bdi>`, log.best("c-" + x.id) ? `<b class="num">${log.best("c-" + x.id)}</b>` : icon("right", "soft"))).join("")}</div><div class="head"><h2>${tr("Checkmate patterns")}</h2></div><div class="themes">${PATTERNS.map(([k, n]) => `<button data-a="theme" data-v="${k}">${tr(n)}<small class="num soft" data-n="${k}"></small></button>`).join("")}</div><div class="head"><h2>${tr("More ideas")}</h2></div><div class="themes">${IDEAS.map(([k, n]) => `<button data-a="theme" data-v="${k}">${tr(n)}<small class="num soft" data-n="${k}"></small></button>`).join("")}</div>`;
  }
  const fill = () => themeCounts().then((c) => { if (!dead) root.querySelectorAll("[data-n]").forEach((e) => { e.textContent = c[e.dataset.n] || ""; }); }).catch(() => {});
  function progress() {
    const a = log.week(0), b = log.week(1), all = log.days(), pts = Object.entries(all).filter(([, d]) => d[4]).map(([k, d]) => [date(Date.parse(k + "T12:00")), d[4]]), pct = a.puzzle ? Math.round((a.right / a.puzzle) * 100) : 0, diff = (x, y) => (x === y ? "" : ` <span dir="ltr" class="delta ${x > y ? "up" : "dn"}">${x > y ? "+" : "−"}${Math.abs(x - y)}</span>`), move = a.last && a.first ? a.last - a.first : 0, checks = store.read("checks", []).slice(-6).reverse();
    const NAMES2 = { games: "Games played", puzzles: "Puzzles solved", steps: "Training steps", chapters: "Chapters", lines: "Opening lines", ends: "Endings", run: "Puzzles in a row", bots: "Bots beaten", streak: "Day streak", classics: "Famous games" }, top = S.known() > 11 ? S.open().filter((k) => S.skill(k).n > 5).sort((x, y) => S.skill(y).r - S.skill(x).r) : [];
    const cells = Array.from({ length: 84 }, (_, i) => { return store.dayBack(83 - i); });
    return `<div id="rep">${reportPanel()}</div><div class="panelbox"><h2>${tr("This week")}</h2><div class="facts num" style="background:var(--card2);margin-top:10px;text-align:center"><div><small>${tr("Games")}</small><b>${a.game}${diff(a.game, b.game)}</b></div><div><small>${tr("Puzzles")}</small><b>${a.puzzle}${diff(a.puzzle, b.puzzle)}</b></div><div><small>${tr("First try")}</small><b>${a.puzzle ? pct + "%" : "–"}</b></div></div><p class="soft" style="margin-top:10px">${a.active ? `${tr("Active days: {n} of 7.", { n: a.active })} ${move ? tr(move > 0 ? "Your rating went up by {n}." : "Your rating went down by {n}. That happens, keep going.", { n: Math.abs(move) }) : ""}` : tr("Nothing yet this week. One game is a good start.")}</p>${top.length > 1 ? `<p style="margin-top:6px">${tr("Strongest: {x}. Weakest: {y}.", { x: tr(themeName(top[0])), y: tr(themeName(top.at(-1))) })}</p>` : ""}</div>
      <div class="panelbox"><div class="row"><h2 class="grow">${tr("Rating")}</h2><b class="num big">${ratingText()}</b></div>${pts.length > 1 ? chart(pts) : `<p class="soft">${tr("Play on two different days to see your line.")}</p>`}</div>
      <div class="panelbox"><h2>${tr("Last twelve weeks")}</h2><div class="heat" dir="ltr">${cells.map((k) => { const d = all[k], n = d ? d[0] * 6 + d[1] + d[3] * 4 : 0; return `<i class="h${!n ? 0 : n < 8 ? 1 : n < 20 ? 2 : n < 45 ? 3 : 4}"></i>`; }).join("")}</div><p class="soft" style="font-size:14px">${tr("Every square is a day. The brighter, the more you did.")}</p></div>
      <div class="panelbox miles"><h2>${tr("Milestones")}</h2>${C.milestones().map((m) => `<div><div class="row"><b class="grow">${tr(NAMES2[m.k])}</b><span class="num" dir="ltr">${m.have}${m.next ? " / " + m.next : ""}</span></div><div class="prog" style="background:var(--card2)"><i style="transform:scaleX(${m.next ? Math.max(0.02, (m.have - m.from) / (m.next - m.from)) : 1})"></i></div><small class="soft">${tr("Level {a} of {b}", { a: m.got, b: m.of })}</small></div>`).join("")}</div>
      ${checks.length ? `<div class="panelbox"><h2>${tr("Check-ups")}</h2>${checks.map((c) => `<p class="row" style="padding:7px 0"><span class="grow soft">${date(c.at)}</span><b class="num" dir="ltr">${c.n}/12</b></p>`).join("")}</div>` : ""}<button class="btn" data-a="stats">${icon("chart")}${tr("Statistics")}</button>`;
  }
  const paint = () => { const e = $("#scan", root), n = scan.todo().length, all = scan.total(); if (dead || !e) return; e.innerHTML = connected().length && n && scan.running() ? `<div class="panelbox"><div class="row"><span class="ib spin" style="width:28px">${icon("refresh")}</span><b class="grow">${tr("Learning from your online games")}</b><b class="num" dir="ltr">${all - n} / ${all}</b></div><div class="prog" style="background:var(--card2);margin-top:8px"><i style="transform:scaleX(${(all - n) / Math.max(1, all)})"></i></div></div>` : ""; };
  let seen = scan.todo().length; un = scan.watch(() => { const n = scan.todo().length; if (!n && seen && !dead && !sheetOpen()) { seen = 0; const y = box.scrollTop; draw(); box.scrollTop = y; } else { seen = n; paint(); } });
  draw(); if (seen) { scan.run(); paint(); }
  questActs(root, () => { if (tab === "plan") { const y = box.scrollTop; draw(); box.scrollTop = y; } });
  acts(root, { back: () => back(), run: () => run(), skip: () => { T.skip(); if (T.state().sum) return greet(); draw(); }, step: (v) => { const x = T.state().steps[+v]; if (!x.s) return run(+v); sheet(`<h1>${tr(NAMES[x.k])}</h1>${stars(x.s, "big")}<button class="btn gold big" data-a="go">${tr("Play it again")}</button><button class="btn plain" data-a="close">${tr("Not now")}</button>`, { go: () => { closeSheet(); run(+v); } }); }, titles: () => go("titles"), tab: (v) => { tab = v; tg.haptic("select"); root.querySelectorAll('[data-a="tab"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v)); draw(); }, skill: (k) => lesson(k), drill: () => go("drill"), line: (v) => { const [id, i] = v.split(":"); go("opening", { id, line: +i }); }, opening: bookSheet, ending: (id) => go("ending", { id }), classic: (id) => go("classic", { id }), ex: (v) => go(v), theme: (k) => go("puzzle", { mode: "theme", theme: k }), guide: () => go("guide"), stats: () => go("stats"),
    tc: (v, b) => { store.write("traintc", v); tg.haptic("select"); b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }, help });
  /* A finished chapter is celebrated first, then a new title, one after the other. */
  function greet() { if (dead) return; const r = T.summary(); if (!r) return void ceremony(() => !dead && draw()); chapterDone(r, () => ceremony(() => !dead && draw())); if (tab === "plan") draw(); }
  if (!store.read("trainhelp")) { store.write("trainhelp", 2); help(); } else setTimeout(greet, T.state().sum ? 0 : 350);
  return { state: () => ({ open: tab }), destroy() { dead = true; un(); scan.stop(); } };
}
/** One opening: the idea, a picture of the main position, and its lines. */
function bookSheet(id) {
  const o = OPENINGS.find((x) => x.id === id), c = new Chess(); o.lines[0][1].split(" ").slice(0, 8).forEach((m) => c.move(m));
  sheet(`<h1><bdi>${o.name}</bdi></h1><div class="lessonpic">${miniBoard(c.fen(), o.side === "b")}</div><p style="font-weight:600">${tr(o.idea)}</p><div class="list">${o.lines.map(([n], i) => { const l = log.level(`${o.id}:${i}`); return row("go", i, icon(l ? "check" : "board", l ? "ok" : "soft"), n === "Main line" ? tr(n) : `<bdi>${n}</bdi>`, l ? tr("Known, level {a} of {b}", { a: l, b: 6 }) : tr("Not learned yet")); }).join("")}</div>`, { go: (i) => { closeSheet(); go("opening", { id, line: +i }); } });
}
/** Rules, marks and how the app works, in plain words. */
export function guide(root) {
  const G = [["rules", "The rules"], ["review", "Game review"], ["training", "Training and ratings"], ["app", "Using the app"]];
  root.innerHTML = `${bar(tr("Chess guide"))}<div class="scroll stack" style="padding-top:4px">${G.map(([k, n]) => `<div class="head"><h2>${tr(n)}</h2></div><div class="list qa">${GUIDE.filter((x) => x[0] === k).map(([, q, a]) => `<details><summary>${tr(q)}${icon("right", "soft")}</summary>${a ? `<p>${tr(a)}</p>` : `<div class="marks">${Object.entries(MARKS).map(([m, x]) => `<p>${badgeSVG(m)}<span><b>${tr(QUALITY[m].label)}.</b> ${tr(x)}</span></p>`).join("")}</div>`}</details>`).join("")}</div>`).join("")}<div class="head"><h2>${tr("Chess words")}</h2></div><div class="panelbox words">${WORDS.map(([w, x]) => `<p><b>${tr(w)}</b> ${tr(x)}</p>`).join("")}</div></div>`;
  acts(root, { back: () => back() }); return {};
}
const help = () => sheet(`<div class="topper">${pic("train", "big")}<h1>${tr("How training works")}</h1></div><div class="how">${[["play", "Follow the path: games, puzzles, openings, endings. Every chapter is made for you."], ["review", "After a game you may look at it. Then you simply go on."], ["undo", "Your mistakes come back later as a step of their own."], ["star", "Up to three stars for every step, and a test at the end."], ["crown", "Rating and training together earn titles, up to Super Grandmaster."]].map(([i, x]) => `<p>${icon(i)}<span>${tr(x)}</span></p>`).join("")}</div><p class="soft">${tr("The path never ends. It follows how you play.")}</p><button class="btn gold big" data-a="close">${tr("Let's go")}</button>`, {}, {});

/* ---------- shared by both exercises ---------- */
function stageFor(root, title, onMove, can) {
  root.classList.add("play"); root.innerHTML = `${bar(title, '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="ct" dir="ltr"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="dots"></div></div><div class="tools"></div>`;
  const board = new Board($("#bd", root), { can, onMove }), ask = (h, s, c = "", art = "") => { const p = $(".panel", root); p.className = "panel " + c; p.innerHTML = `<div class="ask">${art}<div class="grow"><h2>${h}</h2><span class="soft">${s}</span></div></div>`; };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, x, hot]) => `<button data-a="${a}" class="${hot ? "hot" : ""}">${icon(i)}${tr(x)}</button>`).join(""); };
  const place = (c, m, o = {}) => { board.set(c.fen(), { last: m ? [m.from, m.to] : [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, ...o }); board.setBadges([]); board.setArrows([]); board.setMarks([]); };
  return { board, ask, tools, place };
}
const movesOf = (line) => { const c = new Chess(); return line.slice(0, 10).map((x) => c.move(x).lan).join(" "); };
/** Learning an opening: the player makes one side's moves from memory, the app plays the other side. */
export function opening(root, { id, line: at = 0, train: inRound }) {
  const o = OPENINGS.find((x) => x.id === id) || OPENINGS[0], n0 = o.lines[at] ? +at : 0, line = o.lines[n0][1].split(" "), key = `${o.id}:${n0}`; let c, i, locked = true, dead = false, seq = 0, slips = 0, round = log.level(key) ? 1 : 0, hinted = 0;
  const { board, ask, tools, place } = stageFor(root, `<bdi>${o.lines[n0][0] === "Main line" ? o.name : o.lines[n0][0]}</bdi>`, move, (x) => !locked && x === o.side); board.setFlip(o.side === "b");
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
    const clean = !slips; log.know(key, clean); log.add("exercise"); ask(clean ? tr("You know this line") : tr("Nearly there"), clean ? tr("It comes back for repetition, so it stays with you.") : tr("Try again soon, until no slip is left."), clean ? "ok" : "", face()); tools([["again2", "undo", "Again"], ["bot", "play", "Play it"], ["out", "right", inRound ? "Finish step" : "Done", 1]]); if (inRound) lead($("[data-a=out]", root), 5);
  }
  start(); acts(root, { back: () => back(), hint, again: () => start(), again2: () => { round = 1; start(); }, memory: () => { round = 1; start(); }, bot: () => { const b = T.foe(), run = () => go("game", { game: { ...newGame(b, { color: o.side, tc: "", assist: "0" }), moves: new Chess().moves().length ? movesOf(line) : "" } }); if (store.current()?.moves) confirmSheet(tr("Replace your current game?"), tr("You have an unfinished game. Starting a new one discards it."), tr("Start new game"), run); else run(); }, out: () => (inRound ? finishRound(slips ? 2 : 3) : back(true)) });
  return { destroy() { dead = true; seq++; } };
}
/** An ending against the engine. A win needs mate or a safe new queen; a draw means still standing after fifteen moves. */
export function ending(root, { id, train: inRound }) {
  const o = ENDINGS.find((x) => x.id === id) || ENDINGS[0], LIMIT = o.goal === "win" ? 60 : 15; let result = 1, c, dead = false, seq = 0, over = false, locked = false, moves = 0, hinted = 0, helped = false, start0 = !/[Q]/.test(o.fen);
  const { board, ask, tools, place } = stageFor(root, tr(o.name), move, (x) => !locked && !over && x === "w"), goal = () => tr(o.goal === "win" ? "Win this ending" : "Hold the draw"), face = pieceImg("k", "w");
  const live = () => tools([["hint", "hint", "Hint"], ["again", "undo", "Restart"]]), ready = () => { locked = false; board.setMoves(c.moves({ verbose: true })); };
  function start() { seq++; over = helped = false; moves = 0; hinted = 0; c = new Chess(o.fen); place(c, null, { animate: false }); ask(goal(), tr(o.tip), "", face); live(); ready(); $("#ct", root).textContent = ""; }
  async function judge(last) { // returns true when it is decided
    if (c.isCheckmate()) return finish(c.turn() === "b"); if (c.isGameOver()) return finish(o.goal === "draw", c.isStalemate() ? "Stalemate. Leave the king one square until you give mate." : "That is a draw.");
    if (last?.color === "w" && o.goal === "win" && last.promotion && start0) { const my = seq, e = await engine.go({ fen: c.fen(), nodes: 60000 }).catch(() => null); if (dead || my !== seq) return true; if (e && winPct(e.lines[0]) < 6) return finish(true, "A safe new queen. The rest you know."); }
    if (moves >= LIMIT) return finish(o.goal === "draw", o.goal === "draw" ? "You held it. That is worth half a point every time." : "Too many moves. A quicker way exists."); return false;
  }
  async function move(mv) {
    let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; } locked = true; moves++; hinted = 0; const my = seq; moveSound(m); tg.haptic("light"); place(c, m, { dropped: mv.dropped }); board.setMoves([]); $("#ct", root).textContent = moves;
    if (await judge(m)) return; let e; try { e = await engine.go({ fen: c.fen(), nodes: 70000 }); } catch { ask(tr("Engine unavailable"), tr("Connect once to download it."), "no", face); return; } if (dead || my !== seq || !e) return;
    const w = 100 - winPct(e.lines[0]), lost = o.pure && c.fen().split(" ")[0].replace(/[^QRBN]/g, "").length < o.fen.split(" ")[0].replace(/[^QRBN]/g, "").length; if (o.goal === "win" ? (o.pure ? lost : w < 58) : w < 12) { return finish(false, o.goal === "win" ? "The win has slipped away with that move." : "Now the pawn gets through."); }
    await new Promise((ok) => setTimeout(ok, 380)); if (dead || my !== seq) return; const r = c.move(split(e.best)); moveSound(r, false); place(c, r); if (await judge(r)) return; ready();
  }
  function finish(ok, text) { result = ok ? (helped ? 2 : 3) : 1; over = true; locked = true; board.setMoves([]); play(ok ? "win" : "wrong"); tg.haptic(ok ? "success" : "error"); log.know(o.id, ok && !helped); if (ok) log.add("exercise"); if (o.k) { S.solved({ rating: 900 + o.from / 2, themes: [o.k] }, ok && !helped); store.saveProfile(); } ask(ok ? tr("Well done") : tr("Not yet"), text ? tr(text) : tr(ok ? "Checkmate. Nothing beats that." : o.tip), ok ? "ok" : "no", face); tools(ok ? [["again", "undo", "Again"], ["out", "right", inRound ? "Finish step" : "Done", 1]] : [["again", "undo", "Try again", 1], ["out", "right", inRound ? "Finish step" : "Done"]]); if (ok && inRound) lead($("[data-a=out]", root), 5); return true; }
  async function hint() { if (locked || over) return; const my = seq, f = c.fen(); helped = true; if (hinted && hinted !== 1) return board.setArrows([{ from: hinted.slice(0, 2), to: hinted.slice(2, 4), color: "#4a86e0" }]); hinted = 1; try { const e = await engine.go({ fen: f, nodes: 150000 }); if (dead || my !== seq || c.fen() !== f || !e) return; hinted = e.best; board.setMarks([[e.best.slice(0, 2), "hint"]]); } catch { hinted = 0; } }
  start(); acts(root, { back: () => back(), hint, again: () => start(), out: () => (inRound ? finishRound(result) : back(true)) });
  return { destroy() { dead = true; seq++; } };
}
