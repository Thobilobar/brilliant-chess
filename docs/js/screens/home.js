/* Home tab and the finished-games list. SPDX-License-Identifier: GPL-3.0-or-later */
import { esc, acts, icon, botFace, myFace, ago, streakBadge, sheet, closeSheet, toast } from "../ui.js";
import * as store from "../store.js"; import * as tg from "../tg.js"; import { t, botName, botBio } from "../i18n.js"; import * as ads from "../ads.js";
import { go, toTab, refresh } from "../nav.js"; import { CONFIG } from "../config.js"; import { miniBoard } from "../board.js"; import { BOTS, botById } from "../bots.js";
import { dailyPuzzle, setup } from "../puzzles.js"; import { Chess } from "../../vendor/chess.js"; import { replay } from "../review.js"; import { pieceImg } from "../ui.js"; import { rank } from "./stats.js";

const mine = (g) => (g.result === "*" ? "" : g.result === "1/2-1/2" ? "d" : (g.result === "1-0") === (g.color === "w") ? "w" : "l");
export function gameRow(g) {
  const r = mine(g), foe = g.color === "w" ? g.black : g.white, rv = g.acc ? `<b class="num">${Math.round(g.acc[g.color])}%</b><small>${t("accuracy")}</small>` : `<span style="color:var(--blue);font-weight:700">${t("Review")}</span>`;
  return `<button class="item" data-a="game" data-v="${esc(g.id)}">${g.bot ? botFace(g.bot, "sm") : `<span class="face sm">${icon("board")}</span>`}<span class="grow"><b class="cut">${esc(g.bot ? botName(botById(g.bot)) : foe.name)} <span class="soft num">${foe.rating || ""}</span></b><small class="cut">${ago(g.ts)}${g.opening ? `, <bdi>${esc(g.opening)}</bdi>` : ""}</small></span>${r ? `<span class="res ${r}" aria-label="${t({ w: "Won", l: "Lost", d: "Drawn" }[r])}">${{ w: "+", l: "−", d: "=" }[r]}</span>` : ""}<span style="text-align:end;min-width:62px">${rv}</span></button>`;
}
export const nextBot = () => BOTS.find((b) => b.rating >= store.profile.bot - 150 && !store.profile.beaten[b.id]) || BOTS[BOTS.length - 1];

export function home(root) {
  const p = store.profile, cur = store.current(), done = p.daily.last === store.dayKey(), n = nextBot(), bot = cur && botById(cur.bot);
  store.checkStreak(); const lost = store.lostStreak();
  root.innerHTML = `<div class="scroll stack">
    <div class="hello"><button data-a="you" aria-label="${t("You")}">${myFace()}</button><div class="grow"><h1 class="cut" style="font-size:21px">${esc(tg.known() ? tg.fullName() : CONFIG.name)}</h1><span class="soft num">${t("Rating {n}", { n: p.bot })}</span></div><button class="ib" data-a="stats" aria-label="${t("Statistics")}">${icon("chart")}</button>${streakBadge()}</div>
    ${cur ? `<div class="list"><button class="item" data-a="resume">${botFace(cur.bot)}<span class="grow"><b>${t("Your game with {bot}", { bot: esc(botName(bot)) })}</b><small>${cur.moves ? t("Move {n}", { n: Math.floor(cur.moves.split(" ").length / 2) + 1 }) : t("Just started")}</small></span><span class="pill gold" style="margin:0">${t("Continue")}</span></button></div>` : ""}
    ${lost ? `<div class="list"><button class="item" data-a="fix"><span class="chip flame">${icon("flame")}</span><span class="grow"><b>${t("You missed a day")}</b><small>${t("Keep your streak of {d}", { d: t("{n} days", { n: lost }) })}</small></span><span class="pill gold" style="margin:0">${ads.enabled() ? icon("ad") : ""}${t("Restore")}</span></button></div>` : ""}
    <button class="daily" data-a="daily"><span id="dm"><span class="mini" style="display:block;background:var(--card2)"></span></span><span><h2>${t("Daily puzzle")}</h2><span class="soft" id="dt">${done ? t("Solved. A new one arrives tomorrow.") : t("Same puzzle for everyone today.")}</span><br><span class="pill ${done ? "" : "gold"}">${done ? icon("check") + t("Solved") : t("Solve it")}</span></span></button>
    <button class="playcard" data-a="play"><span class="grow"><b>${t("Play")}</b><small>${t("{n} opponents, from beginner to engine", { n: BOTS.length })}</small></span><span class="trio">${pieceImg("n", "w")}${pieceImg("q", "w")}${pieceImg("r", "w")}</span></button>
    <div class="list"><button class="item" data-a="bot" data-v="${n.id}">${botFace(n.id)}<span class="grow"><b>${esc(botName(n))} <span class="soft num">${n.rating}</span></b><small class="cut">${esc(botBio(n))}</small></span>${icon("right", "soft")}</button></div>
    <div class="duo"><button class="tile" data-a="rated">${pieceImg(rank(p.puzzle).piece, "w", "art")}<b>${t("Puzzles")}</b><span class="num">${t(rank(p.puzzle).name)}, ${p.puzzle}</span></button><button class="tile" data-a="rush">${icon("bolt", "art")}<b>${t("Puzzle rush")}</b><span class="num">${p.rush["3"] ? t("Best {n}", { n: p.rush["3"] }) : t("Three strikes, three minutes")}</span></button></div>
    ${ads.enabled() ? `<div class="list"><button class="item" data-a="extras"><span class="chip">${icon("gift")}</span><span class="grow"><b>${t("Free extras")}</b><small>${t("Top up reviews, hints and rush runs")}</small></span>${icon("right", "soft")}</button></div>` : ""}
    <div class="head"><h2>${t("Recent games")}</h2>${store.games.length > 4 ? `<button data-a="all">${t("See all")}</button>` : ""}</div>
    ${store.games.length ? `<div class="list">${store.games.slice(0, 4).map(gameRow).join("")}</div>` : `<p class="soft" style="padding:0 2px">${t("Games you finish show up here, ready to review.")}</p>`}
  </div>`;
  dailyPuzzle().then((d) => { const s = setup(d), el = root.querySelector("#dm"); if (el) { el.innerHTML = miniBoard(s.fen, s.side === "b"); if (!done) root.querySelector("#dt").textContent = t(s.side === "w" ? "White to move" : "Black to move"); } }).catch(() => {});
  acts(root, { extras: () => ads.extras(), fix: async (_, b) => { if (await ads.reward("streak", b.querySelector(".pill"))) { store.repairStreak(); tg.haptic("success"); refresh(); toast(t("Your streak is back")); } }, you: () => toTab("you"), stats: () => go("stats"), resume: () => go("game", { resume: true }), daily: () => go("puzzle", { mode: "daily" }), play: () => toTab("bots"), bot: (v) => go("setup", { bot: v }), rated: () => go("puzzle", { mode: "rated" }), rush: () => toTab("puzzles"), all: () => toTab("games"), game: (v) => go("review", { id: v }) });
}

export function games(root) {
  const l = store.games;
  root.innerHTML = `<div class="scroll"><div class="row"><h1 class="grow">${t("Game review")}</h1><button class="ib" data-a="add" aria-label="${t("Import a game")}">${icon("plus")}</button></div>
    <p class="soft" style="margin:6px 0 16px">${t("See where a game turned, move by move. Works offline.")}</p>
    ${l.length ? `<div class="list">${l.map(gameRow).join("")}</div>` : `<div class="empty">${icon("review").replace('class="i ', 'style="margin:0 auto 10px;width:44px;height:44px" class="i ')}<p>${t("Play a game, or bring one from somewhere else.")}</p><button class="btn gold" data-a="play">${t("Play a bot")}</button><button class="btn" data-a="add">${t("Paste a game")}</button></div>`}</div>`;
  acts(root, { game: (v) => go("review", { id: v }), play: () => toTab("bots"), add: importSheet });
}
function importSheet() {
  const s = sheet(`<h1>${t("Import a game")}</h1><p class="soft">${t("Paste a PGN from any chess site, or a FEN to analyse one position.")}</p><textarea dir="ltr" maxlength="60000" rows="7" id="pgn" placeholder="1. e4 e5 2. Nf3 …" spellcheck="false"></textarea><p class="err" id="e" role="alert"></p><button class="btn gold" data-a="ok">${t("Import")}</button>`, {
    ok: () => {
      const raw = s.el.querySelector("#pgn").value.trim(), err = (m) => { s.el.querySelector("#e").textContent = t(m); };
      if (!raw) return err("Paste a game first.");
      if (/^([rnbqkpRNBQKP1-8]+\/){7}\S+ [wb]\b/.test(raw)) { try { const f = raw.split(/\s+/); while (f.length < 6) f.push(["", "", "-", "-", "0", "1"][f.length]); const c = new Chess(f.join(" ")); closeSheet(); return go("review", { fen: c.fen() }); } catch { return err("That FEN is not a legal position."); } }
      const c = new Chess(); try { c.loadPgn(raw); } catch { return err("That does not read as a PGN. Copy the whole game, including the move numbers."); }
      const h = c.getHeaders(), mv = c.history({ verbose: true }); if (mv.length < 2) return err("There are no moves in that game.");
      const nm = (x) => (h[x] && h[x] !== "?" ? h[x].slice(0, 40) : x), me = tg.user?.username?.toLowerCase();
      const g = { id: Date.now().toString(36), ts: Date.now(), mode: "import", color: me && nm("Black").toLowerCase() === me ? "b" : "w", moves: mv.map((m) => m.lan).join(" "), result: ["1-0", "0-1", "1/2-1/2"].includes(h.Result) ? h.Result : "*", reason: "", white: { name: nm("White"), rating: +h.WhiteElo || 0 }, black: { name: nm("Black"), rating: +h.BlackElo || 0 } };
      if (h.FEN) g.startFen = h.FEN;
      store.saveGame(g); closeSheet(); go("review", { id: g.id });
    },
  });
}
export function pgn(g) {
  const { chess } = replay(g.moves, g.startFen), d = new Date(g.ts), H = { Event: g.bot ? CONFIG.name + " game" : "Imported game", Site: CONFIG.name, Date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, White: g.white.name, Black: g.black.name, Result: g.result, WhiteElo: String(g.white.rating || "?"), BlackElo: String(g.black.rating || "?") };
  for (const [k, v] of Object.entries(H)) chess.setHeader(k, v); return chess.pgn({ maxWidth: 80 });
}
