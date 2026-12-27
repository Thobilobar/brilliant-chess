/* The first minutes. Three short questions at most, then something that feels like chess: a move that wins. Everything can be
 * skipped, nothing has to be read, and whoever has played before gets their progress back instead of questions.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, esc, burst } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t, LANGS, lang } from "../i18n.js"; import { go, toTab } from "../nav.js"; import { Board } from "../board.js"; import { play, moveSound } from "../sound.js"; import { run } from "./train.js"; import { languageSheet } from "./you.js"; import { offline } from "../offline.js"; import * as cloud from "../cloud.js"; import { BOTS } from "../bots.js";
export const LEVELS = [["zero", 250, "I don't know the rules yet", "Learn how the pieces move, it takes five minutes"], ["new", 400, "New to chess", "I know the rules, more or less"], ["casual", 800, "Casual", "I play now and then"], ["club", 1200, "Regular", "I know some openings and tactics"], ["strong", 1700, "Strong", "I play in tournaments or online a lot"], ["master", 2200, "Master", "I hold a title or play at that level"]];
export const GOALS = [["better", "train", "Get better", "A path made for you, step by step"], ["fun", "duo", "Play for fun", "Opponents who fit you, no homework"], ["puzzles", "puzzle", "Solve puzzles", "Short brain teasers whenever you have a minute"], ["learn", "letter", "Understand chess", "Openings, endings and why moves are good"]];
/* The move that wins, by level. Checked by tests/start.test.mjs. */
export const FIRST = { easy: ["6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", ["d1d8"]], mid: ["r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", ["h5f7"]], hard: ["3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1", ["e2e8", "d8e8", "e1e8"]] };
const which = (l) => (l === "new" || l === "zero" ? "easy" : l === "casual" ? "mid" : "hard");
export function start(root, { at = 0 } = {}) {
  let step = at, dead = false, timer = 0; const p = store.profile, dots = (n) => `<div class="startdots">${[0, 1, 2].map((i) => `<i class="${i === n ? "on" : i < n ? "done" : ""}"></i>`).join("")}</div>`;
  const top = (n) => `<header class="starttop">${n ? `<button class="ib" data-a="prev" aria-label="${t("Back")}">${icon("left")}</button>` : '<span class="ib"></span>'}${dots(n)}<button class="langpill" data-a="lang">${icon("globe")}<span>${LANGS[lang]}</span></button></header>`;
  const row = (a, v, h, s, art = "") => `<button class="item" data-a="${a}" data-v="${v}">${art}<span class="grow"><b>${t(h)}</b><small>${t(s)}</small></span>${icon("right", "soft")}</button>`;
  const late = () => tg.inside && cloud.status() !== "ok" ? `<p class="soft tiny">${t("Played before? Your progress comes back as soon as Telegram's storage answers.")}</p>` : "";
  function draw() {
    if (dead) return; clearTimeout(timer); root.className = "screen start";
    if (step === 0) root.innerHTML = `${top(0)}<div class="scroll"><div class="starthero">${pic("welcome", "hero")}<h1>${tg.known() ? t("Welcome, {name}", { name: `<bdi>${esc(tg.firstName())}</bdi>` }) : t("Welcome")}</h1><p class="soft">${t("Play, train and review your games. Also without internet.")}</p></div><h2>${t("How well do you play?")}</h2><div class="list">${LEVELS.map(([k, , a, d]) => row("lv", k, a, d)).join("")}</div><p class="soft tiny">${t("Only a first guess. The app finds your real level while you play.")}</p>${late()}</div>`;
    else if (step === 1) root.innerHTML = `${top(1)}<div class="scroll"><h1 class="askh">${t("What do you want most?")}</h1><p class="soft">${t("It decides what the app suggests first. You can change it any time.")}</p><div class="goals">${GOALS.map(([k, art, h, s]) => `<button data-a="goal" data-v="${k}">${pic(art, "md")}<b>${t(h)}</b><small>${t(s)}</small></button>`).join("")}</div><button class="btn plain" data-a="goal" data-v="better">${t("Skip")}</button></div>`;
    else puzzle();
  }
  function puzzle() {
    const [fen, line] = FIRST[which(p.level)], c = new Chess(fen); let i = 0, slips = 0, open = true;
    root.innerHTML = `${top(2)}<div class="scroll warm"><h1 class="askh">${t(line.length > 1 ? "Win in two moves" : "Win in one move")}</h1><p class="soft" id="say">${t("You are White. Find checkmate.")}</p><div id="bd"></div><div id="way"><button class="btn plain" data-a="skip">${t("Skip")}</button></div></div>`;
    const say = (x) => { const e = $("#say", root); if (e) e.textContent = x; }, legal = () => board.setMoves(c.moves({ verbose: true }));
    const board = new Board($("#bd", root), { can: (s) => open && s === "w", onMove: ({ from, to, promotion, dropped }) => {
      const m = c.move({ from, to, promotion }); board.setArrows([]); board.set(c.fen(), { last: [from, to], dropped, check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null }); moveSound(m, c.inCheck());
      if (from + to !== line[i] && !c.isCheckmate()) { open = false; slips++; say(t("Not yet. Try another move.")); return void setTimeout(() => { if (dead || step !== 2) return; c.undo(); board.set(c.fen()); legal(); open = true; if (slips > 1) board.setArrows([{ from: line[i].slice(0, 2), to: line[i].slice(2, 4) }]); }, 650); }
      i++; if (c.isCheckmate()) return won(); open = false; setTimeout(() => { if (dead || step !== 2) return; const r = c.move({ from: line[i].slice(0, 2), to: line[i].slice(2, 4) }); board.set(c.fen(), { last: [r.from, r.to] }); moveSound(r, false); i++; legal(); open = true; say(t("Good. One more.")); }, 500);
    } }); board.set(fen, { animate: false }); legal();
    function won() { open = false; board.setMoves([]); play("win"); tg.haptic("success"); burst(board.el, 34); say(t("Checkmate! You have won your first position.")); $("#way", root).innerHTML = ready(); }
  }
  const ready = () => `<button class="btn gold big" data-a="play">${t("Play the first game")}</button><button class="btn plain" data-a="home">${t("Look around first")}</button>`;
  /* What the first game needs is fetched while the questions are being answered. */
  const warm = () => { const bot = BOTS.reduce((a, b) => (Math.abs(b.rating - p.bot) < Math.abs(a.rating - p.bot) ? b : a)); offline.near(new RegExp(`^(vendor/stockfish|data/puzzles\\.json|nets/maia-${bot.net || 1100})`)); };
  draw(); acts(root, {
    prev: () => { step--; draw(); }, lang: languageSheet,
    lv: (v) => { const [, r] = LEVELS.find((x) => x[0] === v); Object.assign(p, { level: v, bot: r, puzzle: Math.max(400, Math.min(r, 2000)), puzzleBest: Math.max(400, Math.min(r, 2000)) }); store.saveProfile(); tg.haptic("light"); warm(); if (v === "zero") { p.goal = "learn"; store.saveProfile(); toTab("home"); return go("basics", { first: true }); } step = 1; draw(); },
    goal: (v) => { p.goal = v; store.saveProfile(); tg.haptic("light"); step = 2; draw(); }, skip: () => { $("#way", root).innerHTML = ready(); }, play: () => { store.write("trainhelp", 1); toTab("home"); run(); }, home: () => { tg.haptic("light"); toTab("home"); },
  });
  return { state: () => ({ at: step }), back: () => { if (step) { step--; draw(); return false; } }, destroy() { dead = true; clearTimeout(timer); } };
}
/** Later, under You: another wish. */
export const goalPick = (on) => `<div class="goals small">${GOALS.map(([k, art, h]) => `<button data-a="goal" data-v="${k}" aria-pressed="${k === on}">${pic(art, "md")}<b>${t(h)}</b></button>`).join("")}</div>`;
