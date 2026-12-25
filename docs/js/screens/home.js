/* Home tab and the finished-games list. SPDX-License-Identifier: GPL-3.0-or-later */
import { esc, acts, icon, pic, botFace, myFace, ago, streakBadge, sheet, closeSheet, toast } from "../ui.js";
import * as store from "../store.js"; import * as tg from "../tg.js"; import { t, botName, botBio } from "../i18n.js"; import * as ads from "../ads.js";
import { go, toTab, refresh } from "../nav.js"; import { CONFIG } from "../config.js"; import { miniBoard } from "../board.js"; import { BOTS, botById } from "../bots.js";
import { dailyPuzzle, setup } from "../puzzles.js"; import { replay } from "../review.js"; import { pieceImg } from "../ui.js"; import { rank } from "./stats.js"; import { connectSheet } from "./games.js"; import { due } from "../drills.js"; import { connected } from "../imports.js";

const mine = (g) => (g.result === "*" ? "" : g.result === "1/2-1/2" ? "d" : (g.result === "1-0") === (g.color === "w") ? "w" : "l");
export function gameRow(g) {
  const r = mine(g), foe = g.color === "w" ? g.black : g.white, rv = g.acc ? `<b class="num">${Math.round(g.acc[g.color])}%</b><small>${t("accuracy")}</small>` : `<span style="color:var(--blue);font-weight:700">${t("Review")}</span>`;
  return `<button class="item" data-a="game" data-v="${esc(g.id)}">${g.bot ? botFace(g.bot, "sm") : `<span class="face sm letter ${g.site || ""}">${esc([...foe.name][0]?.toUpperCase() || "?")}</span>`}<span class="grow"><b class="cut">${esc(g.bot ? botName(botById(g.bot)) : foe.name)} <span class="soft num">${foe.rating || ""}</span></b><small class="cut">${ago(g.ts)}${g.opening ? `, <bdi>${esc(g.opening)}</bdi>` : ""}</small></span>${r ? `<span class="res ${r}" aria-label="${t({ w: "Won", l: "Lost", d: "Drawn" }[r])}">${{ w: "+", l: "−", d: "=" }[r]}</span>` : ""}<span style="text-align:end;min-width:62px">${rv}</span></button>`;
}
export const nextBot = () => BOTS.find((b) => b.rating >= store.profile.bot - 150 && !store.profile.beaten[b.id]) || BOTS[BOTS.length - 1];

export function home(root) {
  const p = store.profile, cur = store.current(), done = p.daily.last === store.dayKey(), n = nextBot(), bot = cur && botById(cur.bot);
  store.checkStreak(); const lost = store.lostStreak(), fix = due().length;
  root.innerHTML = `<div class="scroll stack">
    <div class="hello"><button data-a="you" aria-label="${t("You")}">${myFace()}</button><div class="grow"><h1 class="cut" style="font-size:21px">${esc(tg.known() ? tg.fullName() : CONFIG.name)}</h1><span class="soft num">${t("Rating {n}", { n: p.bot })}</span></div><button class="ib" data-a="stats" aria-label="${t("Statistics")}">${icon("chart")}</button>${streakBadge()}</div>
    ${cur ? `<div class="list"><button class="item" data-a="resume">${botFace(cur.bot)}<span class="grow"><b>${t("Your game with {bot}", { bot: esc(botName(bot)) })}</b><small>${cur.moves ? t("Move {n}", { n: Math.floor(cur.moves.split(" ").length / 2) + 1 }) : t("Just started")}</small></span><span class="pill gold" style="margin:0">${t("Continue")}</span></button></div>` : ""}
    ${lost ? `<div class="list"><button class="item" data-a="fix">${pic("streak_flame", "md")}<span class="grow"><b>${t("You missed a day")}</b><small>${t("Keep your streak of {d}", { d: t("{n} days", { n: lost }) })}</small></span><span class="pill gold" style="margin:0">${ads.enabled() ? icon("ad") : ""}${t("Restore")}</span></button></div>` : ""}
    <button class="daily" data-a="daily"><span id="dm"><span class="mini" style="display:block;background:var(--card2)"></span></span><span class="dayside">${pic("daily")}<h2>${t("Daily puzzle")}</h2><span class="soft" id="dt">${done ? t("Solved. A new one arrives tomorrow.") : t("Same puzzle for everyone today.")}</span><br><span class="pill ${done ? "" : "gold"}">${done ? icon("check") + t("Solved") : t("Solve it")}</span></span></button>
    <button class="playcard" data-a="play"><span class="grow"><b>${t("Play")}</b><small>${t("{n} opponents, from beginner to engine", { n: BOTS.length })}</small></span><span class="trio">${pieceImg("n", "w")}${pieceImg("q", "w")}${pieceImg("r", "w")}</span></button>
    <div class="list"><button class="item" data-a="bot" data-v="${n.id}">${botFace(n.id)}<span class="grow"><b>${esc(botName(n))} <span class="soft num">${n.rating}</span></b><small class="cut">${esc(botBio(n))}</small></span>${icon("right", "soft")}</button></div>
    <div class="duo"><button class="tile" data-a="rated">${pic("puzzle", "art")}<b>${t("Puzzles")}</b><span class="num">${t(rank(p.puzzle).name)}, ${p.puzzle}</span></button><button class="tile" data-a="rush">${pic("rush", "art")}<b>${t("Puzzle rush")}</b><span class="num">${p.rush["3"] ? t("Best {n}", { n: p.rush["3"] }) : t("Three strikes, three minutes")}</span></button></div>
    ${fix || !connected().length ? `<div class="list">${fix ? `<button class="item" data-a="drill">${pic("drill", "md")}<span class="grow"><b>${t("Fix your mistakes")}</b><small>${t("Positions from your own games: {n}", { n: fix })}</small></span>${icon("right", "soft")}</button>` : ""}${connected().length ? "" : `<button class="item" data-a="bring">${pic("import", "md")}<span class="grow"><b>${t("Review your online games")}</b><small>${t("From Chess.com or Lichess, by username")}</small></span>${icon("right", "soft")}</button>`}</div>` : ""}
    ${ads.enabled() ? `<div class="list"><button class="item" data-a="extras">${pic("gift", "md")}<span class="grow"><b>${t("Free extras")}</b><small>${t("Top up reviews, hints and rush runs")}</small></span>${icon("right", "soft")}</button></div>` : ""}
    <div class="head"><h2>${t("Recent games")}</h2>${store.games.length > 4 ? `<button data-a="all">${t("See all")}</button>` : ""}</div>
    ${store.games.length ? `<div class="list">${store.games.slice(0, 4).map(gameRow).join("")}</div>` : `<p class="soft" style="padding:0 2px">${t("Games you finish show up here, ready to review.")}</p>`}
  </div>`;
  dailyPuzzle().then((d) => { const s = setup(d), el = root.querySelector("#dm"); if (el) { el.innerHTML = miniBoard(s.fen, s.side === "b"); if (!done) root.querySelector("#dt").textContent = t(s.side === "w" ? "White to move" : "Black to move"); } }).catch(() => {});
  acts(root, { drill: () => go("drill"), bring: () => connectSheet(), extras: () => ads.extras(), fix: async (_, b) => { if (await ads.reward("streak", b.querySelector(".pill"))) { store.repairStreak(); tg.haptic("success"); refresh(); toast(t("Your streak is back")); } }, you: () => toTab("you"), stats: () => go("stats"), resume: () => go("game", { resume: true }), daily: () => go("puzzle", { mode: "daily" }), play: () => toTab("bots"), bot: (v) => go("setup", { bot: v }), rated: () => go("puzzle", { mode: "rated" }), rush: () => toTab("puzzles"), all: () => toTab("games"), game: (v) => go("review", { id: v }) });
}

export function pgn(g) {
  const { chess } = replay(g.moves, g.startFen), d = new Date(g.ts), H = { Event: g.bot ? CONFIG.name + " game" : "Imported game", Site: CONFIG.name, Date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, White: g.white.name, Black: g.black.name, Result: g.result, WhiteElo: String(g.white.rating || "?"), BlackElo: String(g.black.rating || "?") };
  for (const [k, v] of Object.entries(H)) chess.setHeader(k, v); return chess.pgn({ maxWidth: 80 });
}
