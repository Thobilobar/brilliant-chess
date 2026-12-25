/* Home tab and the finished-games list. SPDX-License-Identifier: GPL-3.0-or-later */
import { esc, acts, icon, pic, botFace, myFace, ago, streakBadge, sheet, closeSheet, toast, burst } from "../ui.js"; import { play } from "../sound.js"; import * as log from "../log.js";
import * as store from "../store.js"; import * as tg from "../tg.js"; import { t, botName, botBio } from "../i18n.js"; import * as ads from "../ads.js";
import { go, toTab, refresh } from "../nav.js"; import { CONFIG } from "../config.js"; import { miniBoard } from "../board.js"; import { BOTS, botById } from "../bots.js";
import { dailyPuzzle, setup } from "../puzzles.js"; import { replay } from "../review.js"; import { pieceImg } from "../ui.js"; import { rank } from "./stats.js"; import { headline, ratingText } from "./train.js"; import { STEPS, finding } from "../train.js"; import { connectSheet } from "./games.js"; import { due } from "../drills.js"; import { connected } from "../imports.js";

const mine = (g) => (g.result === "*" ? "" : g.result === "1/2-1/2" ? "d" : (g.result === "1-0") === (g.color === "w") ? "w" : "l");
export function gameRow(g) {
  const r = mine(g), foe = g.color === "w" ? g.black : g.white, rv = g.acc ? `<b class="num">${Math.round(g.acc[g.color])}%</b><small>${t("accuracy")}</small>` : `<span style="color:var(--blue);font-weight:700">${t("Review")}</span>`;
  return `<button class="item" data-a="game" data-v="${esc(g.id)}">${g.bot ? botFace(g.bot, "sm") : `<span class="face sm letter ${g.site || ""}">${esc([...foe.name][0]?.toUpperCase() || "?")}</span>`}<span class="grow"><b class="cut">${esc(g.bot ? botName(botById(g.bot)) : foe.name)} <span class="soft num">${foe.rating || ""}</span></b><small class="cut">${ago(g.ts)}${g.opening ? `, <bdi>${esc(g.opening)}</bdi>` : ""}</small></span>${r ? `<span class="res ${r}" aria-label="${t({ w: "Won", l: "Lost", d: "Drawn" }[r])}">${{ w: "+", l: "−", d: "=" }[r]}</span>` : ""}<span style="text-align:end;min-width:62px">${rv}</span></button>`;
}
export const nextBot = () => BOTS.find((b) => b.rating >= store.profile.bot - 150 && !store.profile.beaten[b.id]) || BOTS[BOTS.length - 1];

/* Once today's puzzle is solved its place goes to the most useful thing left. Each one leaves when it is done. */
function useful() {
  const p = store.profile, k = store.read("homecard", {}), day = log.on(store.dayKey()), last = store.games.find((g) => !g.acc && g.result !== "*" && g.moves.split(" ").length > 9 && Date.now() - g.ts < 3 * 864e5), n = due().length, best = p.rush["3"] || 0;
  if (["missed", "unknown"].includes(tg.shortcut) && !(k.later > Date.now())) return { k: "add", art: "shortcut", h: t("Add to home screen"), s: t("Open the game with one tap, like any other app."), go: t("Add") };
  if (last) return { k: "game", v: last.id, art: "review", h: t("Review your last game"), s: esc(last.bot ? botName(botById(last.bot)) : (last.color === "w" ? last.black : last.white).name), go: t("Review") };
  if (n) return { k: "drill", art: "drill", h: t("Fix your mistakes"), s: t("Positions from your own games: {n}", { n }), go: t("Practise") };
  if (!connected().length) return { k: "bring", art: "import", h: t("Review your online games"), s: t("From Chess.com or Lichess, by username"), go: t("Connect") };
  if (day[1] < 10) return { k: "rated", art: "puzzle", h: t("Ten puzzles"), s: `<b class="num" dir="ltr">${day[1]}/10</b>`, bar: day[1] / 10, go: t("Solve puzzles") };
  return { k: "rush", art: "rush", h: t("Puzzle rush"), s: best ? t("Best {n}", { n: best }) : t("Three strikes, three minutes"), go: t("Play") };
}
const card = (u) => (u.k === "add" ? `<div class="daily slot" data-k="add">${pic(u.art, "big")}<div class="dayside"><h2>${u.h}</h2><span class="soft">${u.s}</span><div class="row"><button class="pill gold" data-a="pin">${u.go}</button><button class="later" data-a="later">${t("Not now")}</button></div></div></div>`
  : `<button class="daily slot" data-k="${u.k}" data-a="${u.k}" data-v="${esc(u.v || "")}">${pic(u.art, "big")}<span class="dayside"><h2>${u.h}</h2><span class="soft cut" style="display:block">${u.s}</span>${u.bar != null ? `<span class="prog" style="display:block;margin-top:8px"><i style="transform:scaleX(${u.bar})"></i></span>` : ""}<span class="pill gold">${u.go}</span></span></button>`);

export function home(root) {
  let dead = false, asked = 0, timer = 0; const born = store.dayKey();
  const p = store.profile, cur = store.current(), done = p.daily.last === store.dayKey(), n = nextBot(), bot = cur && botById(cur.bot);
  store.checkStreak(); const lost = store.lostStreak(), plan = headline(), slot = done ? useful() : null, fix = slot?.k === "drill" ? 0 : due().length, online = connected().length || slot?.k === "bring";
  root.innerHTML = `<div class="scroll stack">
    <div class="hello"><button data-a="you" aria-label="${t("You")}">${myFace()}</button><div class="grow"><h1 class="cut" style="font-size:21px">${esc(tg.known() ? tg.fullName() : CONFIG.name)}</h1><span class="soft num">${t("Rating {n}", { n: ratingText() })}</span></div><button class="ib" data-a="stats" aria-label="${t("Statistics")}">${icon("chart")}</button>${streakBadge()}</div>
    ${cur ? `<div class="list"><button class="item" data-a="resume">${botFace(cur.bot)}<span class="grow"><b>${t("Your game with {bot}", { bot: esc(botName(bot)) })}</b><small>${cur.moves ? t("Move {n}", { n: Math.floor(cur.moves.split(" ").length / 2) + 1 }) : t("Just started")}</small></span><span class="pill gold" style="margin:0">${t("Continue")}</span></button></div>` : ""}
    ${lost ? `<div class="list"><button class="item" data-a="fix">${pic("streak_flame", "md")}<span class="grow"><b>${t("You missed a day")}</b><small>${t("Keep your streak of {d}", { d: t("{n} days", { n: lost }) })}</small></span><span class="pill gold" style="margin:0">${ads.enabled() ? icon("ad") : ""}${t("Restore")}</span></button></div>` : ""}
    ${slot ? card(slot) : `<button class="daily" data-a="daily"><span id="dm"><span class="mini" style="display:block;background:var(--card2)"></span></span><span class="dayside">${pic("daily")}<h2>${t("Daily puzzle")}</h2><span class="soft" id="dt">${t("Same puzzle for everyone today.")}</span><br><span class="pill gold">${t("Solve it")}</span></span></button>`}
    <button class="playcard plancard" data-a="train"><span class="row"><span class="grow"><b>${t("Training")}</b><small>${esc(plan.go)}</small></span>${pic("train", "hero")}</span><span class="pips">${STEPS.map((k, i) => `<i class="${i < STEPS.indexOf(plan.s.step) ? "done" : i === STEPS.indexOf(plan.s.step) ? "on" : ""}"></i>`).join("")}<em>${finding() ? t("Finding your level") : t("Round {n}", { n: p.rounds + 1 })}</em></span></button>
    <div class="list"><button class="item" data-a="bot" data-v="${n.id}">${botFace(n.id)}<span class="grow"><b>${esc(botName(n))} <span class="soft num">${n.rating}</span></b><small class="cut">${esc(botBio(n))}</small></span>${icon("right", "soft")}</button></div>
    <div class="duo"><button class="tile" data-a="rated">${pic("puzzle", "art")}<b>${t("Puzzles")}</b><span class="num">${t(rank(p.puzzle).name)}, ${p.puzzle}</span></button><button class="tile" data-a="rush">${pic("rush", "art")}<b>${t("Puzzle rush")}</b><span class="num">${p.rush["3"] ? t("Best {n}", { n: p.rush["3"] }) : t("Three strikes, three minutes")}</span></button></div>
    ${fix || !online ? `<div class="list">${fix ? `<button class="item" data-a="drill">${pic("drill", "md")}<span class="grow"><b>${t("Fix your mistakes")}</b><small>${t("Positions from your own games: {n}", { n: fix })}</small></span>${icon("right", "soft")}</button>` : ""}${online ? "" : `<button class="item" data-a="bring">${pic("import", "md")}<span class="grow"><b>${t("Review your online games")}</b><small>${t("From Chess.com or Lichess, by username")}</small></span>${icon("right", "soft")}</button>`}</div>` : ""}
    ${ads.enabled() ? `<div class="list"><button class="item" data-a="extras">${pic("gift", "md")}<span class="grow"><b>${t("Free extras")}</b><small>${t("Top up reviews, hints and rush runs")}</small></span>${icon("right", "soft")}</button></div>` : ""}
    <div class="head"><h2>${t("Recent games")}</h2>${store.games.length > 4 ? `<button data-a="all">${t("See all")}</button>` : ""}</div>
    ${store.games.length ? `<div class="list">${store.games.slice(0, 4).map(gameRow).join("")}</div>` : `<p class="soft" style="padding:0 2px">${t("Games you finish show up here, ready to review.")}</p>`}
  </div>`;
  if (!done) dailyPuzzle().then((d) => { const s = setup(d), el = root.querySelector("#dm"); if (el) { el.innerHTML = miniBoard(s.fen, s.side === "b"); if (!done) root.querySelector("#dt").textContent = t(s.side === "w" ? "White to move" : "Black to move"); } }).catch(() => { const e = root.querySelector("#dt"); if (e && !done) e.textContent = t("Connect once to download the puzzles."); });
  /* Adding the shortcut: Telegram shows the phone's own question over the app. The answer comes back as an event, or shows
   * up when the status is asked again; phones that report neither are asked in words. */
  const box = () => root.querySelector(".slot[data-k=add]"), swap = () => { if (dead) return; const old = root.querySelector(".slot"); if (!old) return; const d = document.createElement("div"); d.innerHTML = card(useful()); d.firstChild.classList.add("fresh"); old.replaceWith(d.firstChild); };
  const leave = () => { const e = box(); if (!e) return; e.style.height = e.offsetHeight + "px"; e.classList.add("gone"); setTimeout(swap, 380); };
  function added() {
    clearInterval(timer); const e = box(); if (!e || e.classList.contains("yes")) return; e.classList.add("yes"); play("win"); tg.haptic("success");
    e.innerHTML = `${pic("shortcut", "big")}<div class="dayside"><h2>${t("Added")}</h2><span class="soft">${t("You will find the game on your home screen.")}</span></div><i class="tickoff">${icon("check")}</i>`; burst(e.querySelector(".pic")); setTimeout(() => !dead && leave(), 2400);
  }
  function pin(_, b) {
    if (asked && Date.now() - asked < 1500) return; asked = Date.now(); b.textContent = t("Waiting for your phone…"); b.nextElementSibling?.remove(); tg.addToHome(); clearInterval(timer);
    timer = setInterval(async () => { if (dead) return clearInterval(timer); if (document.hidden) return; await tg.checkHome(); if (dead) return; if (tg.shortcut === "added") return added(); if (Date.now() - asked > 12000) { clearInterval(timer); const e = box(); if (e) e.querySelector(".dayside").innerHTML = `<h2>${t("Is it there?")}</h2><span class="soft">${t("Your phone did not say whether it worked.")}</span><div class="row"><button class="pill gold" data-a="yes">${t("Yes, it is there")}</button><button class="later" data-a="pin">${t("Try again")}</button></div>`; } }, 1000);
  }
  const later = (days) => store.write("homecard", { later: Date.now() + days * 864e5 }), checked = () => { if (!dead && done && !asked && !document.querySelector(".veil") && (tg.shortcut === "missed" || tg.shortcut === "unknown") !== !!box()) swap(); }, wake = () => { if (!dead && !document.hidden && store.dayKey() !== born) refresh(); };
  addEventListener("home-added", added); addEventListener("home-checked", checked); document.addEventListener("visibilitychange", wake);
  acts(root, { pin, yes: () => { later(3650); added(); }, later: () => { later(14); leave(); }, drill: () => go("drill"), bring: () => connectSheet(), extras: () => ads.extras(), fix: async (_, b) => { if (await ads.reward("streak", b.querySelector(".pill"))) { store.repairStreak(); tg.haptic("success"); refresh(); toast(t("Your streak is back")); } }, you: () => toTab("you"), stats: () => go("stats"), resume: () => go("game", { resume: true }), daily: () => go("puzzle", { mode: "daily" }), train: () => go("train"), play: () => toTab("bots"), bot: (v) => go("setup", { bot: v }), rated: () => go("puzzle", { mode: "rated" }), rush: () => toTab("puzzles"), all: () => toTab("games"), game: (v) => go("review", { id: v }) });
  return { destroy() { dead = true; clearInterval(timer); removeEventListener("home-added", added); removeEventListener("home-checked", checked); document.removeEventListener("visibilitychange", wake); } };
}

export function pgn(g) {
  const { chess } = replay(g.moves, g.startFen), d = new Date(g.ts), H = { Event: g.bot ? CONFIG.name + " game" : "Imported game", Site: CONFIG.name, Date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, White: g.white.name, Black: g.black.name, Result: g.result, WhiteElo: String(g.white.rating || "?"), BlackElo: String(g.black.rating || "?") };
  for (const [k, v] of Object.entries(H)) chess.setHeader(k, v); return chess.pgn({ maxWidth: 80 });
}
