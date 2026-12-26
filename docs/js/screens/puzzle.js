/* Puzzles: rated, by theme, daily and rush. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js";
import { due } from "../drills.js"; import { acts, esc, $, icon, pic, bar, sheet, closeSheet, pieceImg, streakBadge, toast, clock, confirmSheet, sheetOpen, lead } from "../ui.js";
import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr } from "../i18n.js"; import * as ads from "../ads.js"; import { hit } from "../quests.js"; import { go, back, toTab } from "../nav.js"; import * as S from "../skills.js"; import { lesson, finishRound } from "./train.js"; import { GOAL, past as before, solvedOne, starsOf } from "../train.js"; import * as log from "../log.js";
import { Board } from "../board.js"; import * as online from "../online.js"; import { CONFIG } from "../config.js"; import { play, moveSound } from "../sound.js"; import { nextPuzzle, puzzleById, dailyPuzzle, setup, THEMES, themeName } from "../puzzles.js"; import { split } from "../review.js"; import { sharePuzzle, shareRush, shareStreak } from "../share.js"; import { rank, RANKS } from "./stats.js";

export function puzzles(root) {
  const fix = due().length, p = store.profile, pct = p.puzzleDone ? Math.round((p.puzzleRight / p.puzzleDone) * 100) + "%" : "–", R = [["3", tr("{n} minutes", { n: 3 })], ["5", tr("{n} minutes", { n: 5 })], ["s", tr("No clock")]];
  root.innerHTML = `<div class="scroll stack"><div class="row"><h1 class="grow">${tr("Puzzles")}</h1>${streakBadge()}</div>
    <div class="rankcard">${pieceImg(rank(p.puzzle).piece, "w", "art")}<div class="grow"><div class="row"><b class="grow" style="font-size:19px">${tr(rank(p.puzzle).name)}</b><span class="rate num">${p.puzzle}</span></div><div class="prog"><i style="transform:scaleX(${rank(p.puzzle).part})"></i></div><p class="soft num" style="font-size:14px;margin-top:6px">${rank(p.puzzle).next ? tr("Next rank at {n}", { n: rank(p.puzzle).next }) : tr("Highest rank")}</p></div></div><div class="ladder">${RANKS.map(([k, , r]) => `<span class="${p.puzzle >= r ? "got" : ""}">${pieceImg(k, "w")}</span>`).join("")}</div><div class="soft num" style="text-align:center">${p.puzzleDone ? `${tr("{n} solved, {p} first try", { n: p.puzzleRight, p: pct })}<br>${tr("Best run {n}", { n: p.runBest })}` : tr("Your first ten puzzles find your level")}</div>
    <button class="btn gold big" data-a="rated">${tr("Solve puzzles")}</button>${S.known() > 11 ? `<p class="soft" style="text-align:center;font-size:14.5px">${tr("Chosen for you, mostly: {x}", { x: S.weakest(2).map((k) => tr(themeName(k))).join(", ") })}</p>` : ""}
    <button class="btn" data-a="daily">${pic("daily")}${p.daily.last === store.dayKey() ? tr("Replay today's puzzle") : tr("Daily puzzle")}</button>
    <div class="row" style="margin-top:26px">${pic("rush", "md")}<div class="grow"><h2>${tr("Puzzle rush")}</h2><p class="soft" style="margin-top:2px">${tr("They get harder as you go. Three misses and it ends.")}</p></div></div>
    <div class="list">${R.map(([k, l]) => `<button class="item" data-a="rush" data-v="${k}">${icon(k === "s" ? "target" : "clock")}<b class="grow">${l}</b><span class="soft num">${p.rush[k] ? tr("Best {n}", { n: p.rush[k] }) : tr("Not played")}</span></button>`).join("")}</div>${online.can("board") ? `<div class="list" style="margin-top:12px"><button class="item" data-a="ranks">${pic("trophy", "md")}<span class="grow"><b>${tr("This week's best")}</b><small>${tr("See who solved the most")}</small></span>${icon("right", "soft")}</button></div>` : ""}
    ${`<div class="list" style="margin-top:26px"><button class="item" data-a="drill">${pic("drill", "md")}<span class="grow"><b>${tr("Fix your mistakes")}</b><small>${fix ? tr("Positions from your own games: {n}", { n: fix }) : tr("Review a game and its mistakes come here to practise.")}</small></span>${icon("right", "soft")}</button></div>`}<h2 style="margin-top:26px">${tr("Practise a theme")}</h2><div class="themes">${THEMES.map(([k, l]) => `<button data-a="theme" data-v="${k}">${tr(l)}</button>`).join("")}</div></div>`;
  acts(root, { drill: () => (fix ? go("drill") : toTab("games")), ranks: () => online.board(), rated: () => go("puzzle", { mode: "rated" }), daily: () => go("puzzle", { mode: "daily" }), theme: (v) => go("puzzle", { mode: "theme", theme: v }), rush: async (v) => { if (await ads.gate("rush")) go("rush", { kind: v }); } });
}

/* Plays one puzzle on a board. on: {ready(side), step(), wrong(), solved()} */
export function solver(board, on, quick = false) {
  let p, chess, i, side, locked = true, id = 0; const later = (ms, f) => { const my = id; setTimeout(() => my === id && f(), ms); };
  const paint = (m, o = {}) => { board.set(chess.fen(), { last: m ? [m.from, m.to] : [], check: chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : null, ...o }); board.setMoves(locked ? [] : chess.moves({ verbose: true })); };
  const reply = () => { const m = chess.move(split(p.moves[i++])); moveSound(m, false); locked = false; paint(m); };
  const api = {
    get side() { return side; }, get chess() { return chess; }, get locked() { return locked; }, get next() { return p?.moves[i]; },
    load(q) { id++; p = q; const s = setup(q); side = s.side; chess = new Chess(q.fen); i = 0; locked = true; board.setFlip(side === "b"); board.setArrows([]); board.setBadges([]); board.setMarks([]); paint(null, { animate: false }); on.ready?.(side); later(quick ? 260 : 550, reply); },
    again() { api.load(p); },
    move({ from, to, promotion, dropped }) {
      const want = split(p.moves[i]), m = chess.move({ from, to, promotion }), right = (from === want.from && to === want.to && (promotion || undefined) === want.promotion) || chess.isCheckmate(); board.setArrows([]);
      locked = true;
      if (!right) { chess.undo(); board.set(m.after, { last: [from, to], dropped }); board.setMoves([]); board.setMarks([[to, "wrong"]]); board.setBadges([{ sq: to, q: "wrong" }]); play("wrong"); tg.haptic("error"); on.wrong?.(); if (!quick) later(850, () => { locked = false; board.setMarks([]); board.setBadges([]); const h = i ? split(p.moves[i - 1]) : null; paint(h); }); return; }
      i++; moveSound(m); tg.haptic("light"); paint(m, { dropped }); board.setMarks([[to, "right"]]); board.setBadges([{ sq: to, q: "right" }]);
      if (chess.isCheckmate() || i >= p.moves.length) { later(quick ? 60 : 200, () => { play("right"); tg.haptic("success"); on.solved?.(); }); return; }
      on.step?.(); later(quick ? 240 : 520, () => { board.setMarks([]); board.setBadges([]); reply(); });
    },
    reveal() { const step = () => { if (i >= p.moves.length) return on.solved?.(); const m = chess.move(split(p.moves[i++])); moveSound(m); paint(m); if (i >= p.moves.length) later(500, () => on.solved?.()); else later(800, step); }; locked = true; step(); },
    stop() { id++; },
  };
  return api;
}

export function puzzle(root, { mode, theme, id, mix, list: queue }) {
  const want = mode === "train" ? mix?.length || GOAL : 0, themeNow = () => mix?.[Math.min(past.length, want - 1)] || theme;
  let day = store.dayKey(), loading = false, p, pick = null, failed, helped, finished = false, hint = 0, dead = false, delta = 0; const P = store.profile;
  root.classList.add("play");
  root.innerHTML = `${bar(tr(mode === "daily" ? "Daily puzzle" : mode === "theme" || mode === "train" ? themeName(theme) : mode === "list" ? "Missed puzzles" : "Puzzles"), '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="rt"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="trail"></div></div><div class="tools"></div>`;
  const panel = $(".panel", root), tools = $(".tools", root);
  const board = new Board($("#bd", root), { can: (c) => !s.locked && !finished && c === s.side, onMove: (m) => { hint = 0; s.move(m); } });
  const ask = (h, t, c = "", pic = "") => { h = tr(h); t = tr(t); panel.className = "panel " + c; panel.innerHTML = `<div class="ask">${pic || pieceImg("k", s.side || "w")}<div class="grow"><h2>${h}</h2><span class="soft">${t}</span></div></div>`; };
  const buttons = (l) => { tools.innerHTML = l.map(([a, i, t, hot]) => `<button data-a="${a}" class="${hot ? "hot" : ""}">${icon(i)}${tr(t)}</button>`).join(""); };
  const live = () => buttons([["hint", "hint", "Hint"], ["show", "target", "Solution"], ["skip", "right", mode === "daily" ? "Leave" : "Skip"]]);
  const rate = () => { $("#rt", root).textContent = mode === "daily" ? "" : P.puzzle; };
  /* Under the board: how this sitting is going, and the climb to the next rank. */
  const past = mode === "train" ? before().slice(0, want).map((won) => ({ won, d: 0 })) : [], used = new Set(), trail = () => { const r = rank(P.puzzle); $(".trail", root).innerHTML = `<div class="runs">${(mode === "train" ? [] : past).slice(-8).map((x) => `<span class="${x.won ? "up" : "dn"}">${icon(x.won ? "check" : "close")}<b class="num">${x.d > 0 ? "+" + x.d : x.d < 0 ? "−" + -x.d : ""}</b></span>`).join("")}${mode === "daily" || mode === "train" ? "" : "<span></span>".repeat(Math.max(0, 8 - past.length))}</div>${mode === "train" ? `<div class="dots">${Array.from({ length: want }, (_, i) => `<i class="${past[i] ? (past[i].won ? "ok" : "no") : i === past.length ? "on" : ""}"></i>`).join("")}</div>` : mode === "rated" || mode === "theme" ? `<div class="climb">${pieceImg(r.piece, "w")}<div class="grow"><p class="row"><b class="grow">${tr(r.name)}</b><span class="soft num">${r.next ? tr("Next rank at {n}", { n: r.next }) : tr("Highest rank")}</span></p><div class="prog"><i style="transform:scaleX(${r.part})"></i></div></div></div>` : ""}`; };
  const score = (won) => {
    store.markSeen(p.id); P.puzzleDone++; if (won) P.puzzleRight++; log.add("puzzle"); if (won) log.add("right");
    S.remember(p.id, won); S.solved(p, won);
    if (mode === "rated" || mode === "theme" || mode === "train") { delta = store.elo(P.puzzle, p.rating, won ? 1 : 0, P.puzzleDone < 20 ? 48 : 20); if (won) delta = Math.max(1, delta); else delta = Math.min(-1, delta); P.puzzle = Math.max(100, P.puzzle + delta); P.puzzleBest = Math.max(P.puzzleBest, P.puzzle); P.run = won ? P.run + 1 : 0; P.runBest = Math.max(P.runBest, P.run); P.days[store.dayKey()] = P.puzzle; }
    past.push({ won, d: delta }); if (mode === "train") solvedOne(won); store.saveProfile(); rate(); trail();
  };
  /* Why this puzzle: said after the answer, so the reason gives nothing away. */
  const because = () => (mode !== "rated" || !pick ? "" : pick.why === "again" ? tr("You missed this one before.") : pick.why === "new" ? tr("Getting to know you: {x}.", { x: tr(themeName(pick.k)) }) : pick.why === "weak" ? tr("Picked for you: {x}.", { x: tr(themeName(pick.k)) }) : "");
  const finishStep = () => finishRound(starsOf(past.filter((x) => x.won).length, want));
  const s = solver(board, {
    ready: (side) => { finished = false; failed = helped = false; trail(); delta = 0; hint = 0; ask(side === "w" ? "White to move" : "Black to move", "Find the best move."); live(); },
    step: () => ask("That's it", "Keep going."),
    wrong: () => { ask("Not that one", "Look again, or see the solution.", "no"); if (!failed && !helped && !finished) { failed = true; if (mode !== "list" && mode !== "single") score(false); } },
    solved: () => {
      finished = true; const clean = !failed && !helped; if (mode === "train" && helped && !failed) { past.push({ won: false, d: 0 }); solvedOne(false); S.remember(p.id, false); trail(); } if (clean && mode !== "list" && mode !== "single") score(true);
      let extra = "";
      if (mode === "daily" && P.daily.last < day) { P.daily.streak = P.daily.last === store.dayBack(1, Date.parse(day + "T12:00")) ? P.daily.streak + 1 : 1; P.daily.best = Math.max(P.daily.best, P.daily.streak); P.daily.last = day; store.saveProfile(); online.daily(day, clean).then((x) => { const e = $("#pct", root); if (x != null && e && !dead) e.textContent = tr("{p} of players solved it first time", { p: x + "%" }); }); }
      if (mode === "daily") extra = tr("Daily streak: {d}", { d: tr("{n} days", { n: P.daily.streak }) });
      const d = delta ? `<span class="delta num ${delta > 0 ? "up" : "dn"}">${delta > 0 ? "+" + delta : "−" + -delta}</span>` : "";
      panel.className = "panel " + (clean ? "ok" : ""); panel.innerHTML = `<div class="ask"><div class="grow"><h2>${tr(clean ? "Correct" : "Solution")} ${d}</h2>${mode === "daily" ? '<span class="soft num" id="pct" style="display:block"></span>' : ""}<span class="soft num">${extra || tr("Puzzle rating {n}", { n: p.rating })}${mode === "rated" && P.run > 2 && clean ? `, ${tr("{n} in a row", { n: P.run })}` : ""}${because() ? `<br>${because()}` : ""}</span></div></div><div class="tags">${p.themes.map(themeName).filter(Boolean).slice(0, 4).map((x) => `<span>${tr(x)}</span>`).join("")}</div>`;
      buttons([["again", "undo", "Retry"], ["look", "search", "Analyse"], ["share", "share", "Share"], mode === "train" && past.length >= want ? ["round", "check", "Finish step", 1] : mode === "daily" || mode === "single" ? ["more", "puzzle", "More", 1] : ["skip", "right", "Next", 1]]); if (mode === "train") lead($(".tools .hot", root), clean ? 2.4 : 5.5);
    },
  });
  async function load() {
    if (loading) return; loading = true; day = store.dayKey();
    try { p = mode === "daily" ? await dailyPuzzle(day) : mode === "single" ? (await puzzleById(id)) || (await nextPuzzle(P.puzzle)) : mode === "list" ? await puzzleById(queue.shift()) : (pick = await S.choose({ theme: mode === "train" ? themeNow() : theme, avoid: used })).p; used.add(p.id); if (!dead) { if (mode === "train") $(".bar h2", root).textContent = tr(themeName(themeNow())); s.load(p); } }
    catch { if (!dead) { ask("Puzzles are not downloaded yet", "Connect once and they stay on your phone.", "no", icon("cloud")); buttons([...(mode === "train" ? [["round", "check", "Finish step"]] : []), ["skip", "undo", "Try again", 1]]); } }
    finally { loading = false; }
  }
  rate(); trail(); if (mode === "train" && past.length >= want) setTimeout(() => !dead && finishStep()); else if (mode === "train" && store.read("met", {})[theme] !== 1) { store.write("met", { ...store.read("met", {}), [theme]: 1 }); lesson(theme, () => !dead && load()); } else load();
  acts(root, { round: () => finishStep(), back: () => back(), skip: async () => { if (finished && (mode === "rated" || mode === "theme")) { await ads.pause("puzzle"); if (dead) return; } if (mode === "daily" && !finished && p) return back(); if (mode === "list" && !queue.length) return back(); if (mode === "train" && past.length >= want) return finishStep(); if (p && !finished && !failed && !helped) store.markSeen(p.id); s.stop(); load(); }, more: () => go("puzzle", { mode: "rated" }, true),
    again: () => { finished = false; s.again(); failed = true; }, look: () => go("review", { fen: setup(p).fen, flip: s.side === "b" }, false, true), share: () => (mode === "daily" ? shareStreak(Math.max(1, P.daily.streak)) : sharePuzzle(p, setup(p), finished && !failed && !helped)),
    hint: async () => { if (s.locked || finished) return; if (hint) { board.setArrows([{ from: s.next.slice(0, 2), to: s.next.slice(2, 4), color: "#4a86e0" }]); return; } if (!(await ads.gate("hint"))) return; hint = 1; helped = true; board.setMarks([[s.next.slice(0, 2), "hint"]]); ask("Move this piece", "Tap Hint again to see where. This one won't change your rating."); },
    show: () => { if (s.locked || finished) return; if (!failed && !helped) { failed = true; if (mode !== "list" && mode !== "single") score(false); } ask("Solution", "Watch the line."); s.reveal(); } });
  return { destroy() { dead = true; s.stop(); } };
}

export function rush(root, { kind, beat }) {
  const limit = { 3: 180, 5: 300, s: 0 }[kind], used = new Set(), missed = []; let run = Promise.resolve(null), gone = false, moving = false, revived = false, n = 0, bad = 0, t0 = 0, over = false, p, combo = 0, bonus = 0;
  root.classList.add("play");
  root.innerHTML = `${bar(tr("Puzzle rush"))}<div class="rushbar"><span class="t num" id="tm" dir="ltr"></span><div class="strikes">${icon("close").repeat(3)}</div><span class="t num" id="sc">0</span></div><div class="mid"><div id="bd"></div><div class="panel"><div class="ask"></div></div></div>`;
  const board = new Board($("#bd", root), { can: (c) => !over && !s.locked && c === s.side, onMove: (m) => s.move(m) }), left = () => limit * 1000 - (t0 ? performance.now() - t0 : 0);
  let paused = false; const draw = () => { if (paused) return; $("#tm", root).textContent = limit ? clock(left()) : tr("No clock"); if (limit && t0 && !paused && left() <= 0) finish("Time's up"); };
  const s = solver(board, {
    ready: (side) => { $(".ask", root).innerHTML = `${pieceImg("k", side)}<h2>${tr(side === "w" ? "White to move" : "Black to move")}</h2>`; },
    wrong: () => { missed.push(p.id); S.solved(p, false); S.remember(p.id, false); combo = 0; root.querySelectorAll(".strikes .i")[bad++].classList.add("hit"); if (bad > 2) setTimeout(() => (ads.enabled() && !revived && n > 2 && !over ? revive() : finish("Three strikes")), 700); else setTimeout(next, 650); },
    solved: () => { n++; combo++; S.solved(p, true); bonus = Math.max(bonus, combo); $("#sc", root).textContent = n; setTimeout(next, 260); },
  }, true);
  async function next() { if (over) return; const want = n < 25 ? 450 + n * 55 : 1825 + (n - 25) * 35; try { p = await nextPuzzle(Math.min(2900, want), { avoid: used, spread: 50 }); } catch { toast(tr("Puzzles need one online visit to download.")); return back(true); } if (over) return; used.add(p.id); store.markSeen(p.id); s.load(p); if (!t0) { t0 = performance.now(); run = online.beginRun(kind); } }
  /* Once per run, a third strike can be taken back for an ad. The clock waits. */
  function revive() {
    revived = true; const at = performance.now(); paused = true; let ok = false;
    sheet(`<h1>${tr("Keep this run alive?")}</h1><p class="rate num" style="font-size:60px;margin:10px 0">${n}</p><p class="soft">${tr("Watch a short ad to take back your last strike.")}</p><button class="btn gold big" data-a="yes">${icon("ad")}${tr("Watch ad")}</button><button class="btn plain" data-a="close">${tr("End the run")}</button>`,
      { yes: async (_, b) => { if (await ads.reward("revive", b)) { ok = true; closeSheet(); } } }, { cls: "over", still: true, onClose: () => { paused = false; if (over) return; if (!ok) return finish("Three strikes"); if (t0) t0 += performance.now() - at; root.querySelectorAll(".strikes .i")[--bad].classList.remove("hit"); next(); } });
  }
  function finish(why) {
    if (over) return; if (n) hit("rush"); over = true; ads.warm(); s.stop(); clearInterval(timer); tg.guardClose(false); const P = store.profile, best = P.rush[kind] || 0, rec = n > best; if (rec) P.rush[kind] = n; P.puzzleDone += n + bad; P.puzzleRight += n; log.add("puzzle", n + bad); log.add("right", n); store.saveProfile(); play(rec ? "win" : "draw"); tg.haptic(rec ? "success" : "warning");
    sheet(`${pic(rec ? "trophy" : "rush", "big")}<h1>${tr(why)}</h1><p class="rate num" style="font-size:66px;margin:4px 0">${n}</p>${beat ? `<p class="duel">${icon(n > beat.score ? "check" : "target")}<span>${n > beat.score ? tr("You did better than {name}!", { name: esc(beat.name || tr("A friend")) }) : tr("To beat: {name}, {n}", { name: esc(beat.name || tr("A friend")), n: beat.score })}</span></p>` : ""}<p class="soft num">${rec ? tr("New personal best") : tr("Your best is {n}", { n: best })}${bonus > 2 ? `<br>${tr("Longest run {n}", { n: bonus })}` : ""}</p><div id="wk"></div><button class="btn gold big" data-a="again">${tr("Play again")}</button>${missed.length ? `<button class="btn" data-a="miss">${tr("Go over the {n} you missed", { n: missed.length })}</button>` : ""}<button class="btn plain" data-a="share">${icon("share")}${tr("Challenge a friend")}</button>`,
      { join: () => { store.settings.weekly = "on"; store.saveSettings(); post(); }, ranks: () => { moving = true; online.board(kind); }, again: async () => { if (await ads.gate("rush")) { moving = true; closeSheet(); await ads.pause("rush"); if (gone) return; go("rush", { kind, beat }, true); } }, miss: () => { closeSheet(); go("puzzle", { mode: "list", list: missed }, true); }, share: () => { moving = true; shareRush(kind, n, () => !gone && back(true)); } }, { cls: "over", still: true, onClose: () => setTimeout(() => !gone && !moving && !sheetOpen() && back(true)) });
    const wk = () => document.querySelector("#wk"), post = async () => { const e = wk(), id = await run; if (!e) return; if (!id) { e.innerHTML = ""; return; } e.innerHTML = `<p class="soft">${tr("Sending your score…")}</p>`; try { const d = await online.sendScore(id, n); e.innerHTML = d.me ? `<button class="duel" style="width:100%" data-a="ranks">${icon("crown")}<span class="num">${tr("Number {n} this week", { n: d.me.rank })}</span></button>` : ""; } catch { e.innerHTML = ""; } };
    if (n > 0 && store.settings.weekly !== "off") run.then((id) => { if (!id || !wk()) return; if (store.settings.weekly === "on") post(); else wk().innerHTML = `<button class="btn" data-a="join">${icon("crown")}${tr("Put me on the weekly board")}</button><p class="soft" style="font-size:13.5px;margin-top:6px">${tr("Everyone will see your first name and score.")}</p>`; });
  }
  const timer = setInterval(draw, 100); draw(); tg.guardClose(true); next(); acts(root, { back: () => back() });
  return { back() { if (over || !t0) return true; confirmSheet(tr("End this run?"), tr("Your score so far will be kept."), tr("End the run"), () => finish("Run ended")); return false; }, destroy() { gone = true; over = true; s.stop(); clearInterval(timer); tg.guardClose(false); } };
}
