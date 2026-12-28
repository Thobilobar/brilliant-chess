/* Brilliant Chess. Copyright (C) 2026 the Brilliant Chess authors.
 * This program is free software: you can redistribute it and/or modify it under the terms of the
 * GNU General Public License as published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as tg from "./tg.js"; import { shop, climb, report, questNews } from "./screens/more.js"; import { titles } from "./screens/titles.js"; import { duo, board } from "./screens/duo.js"; import * as nav from "./nav.js"; import * as ads from "./ads.js";
import * as online from "./online.js"; import { arrive } from "./share.js"; import { applyTheme } from "./theme.js"; import { startOffline } from "./offline.js"; import { t } from "./i18n.js"; import { damagedCount } from "./vault.js"; import { toast, sheet, pic } from "./ui.js"; import { watch, note } from "./notice.js"; import { loadArt, loadPieces, loadBoard } from "./art.js";
import * as Q from "./queue.js"; import { engine } from "./engine.js"; import { home } from "./screens/home.js"; import { games } from "./screens/games.js"; import { drill } from "./screens/drill.js"; import { train, opening, ending, guide } from "./screens/train.js"; import { safe, squares, knight, checkup, classic, judge } from "./screens/exercise.js"; import { bots, setup, game } from "./screens/game.js"; import { puzzles, puzzle, rush } from "./screens/puzzle.js"; import { review } from "./screens/review.js"; import { stats } from "./screens/stats.js"; import { you, about, useLanguage } from "./screens/you.js"; import { start } from "./screens/start.js"; import { basics } from "./screens/basics.js"; import * as cloud from "./cloud.js"; import * as me from "./me.js"; import * as only from "./only.js"; import { rest } from "./rating.js"; import { help } from "./vault.js"; import { offline } from "./offline.js";

globalThis.brilliantUp = true; try { localStorage.removeItem("brilliant:out"); } catch {} /* the files arrive here: tools/door.js may rest */
await globalThis.brilliantReady; // boot.js: a new version that was waiting takes over first
await store.load(tg.user?.id); only.watch(); await Promise.all([useLanguage(), loadArt(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)].map((p) => p.catch(() => {}))); applyTheme();
{ const gone = me.arrive(); if (rest(store.profile, gone)) store.saveProfile(true); } help.relief = () => offline.trim();
store.checkStreak(); nav.register({ home, games, bots, setup, game, puzzles, puzzle, rush, review, you, about, stats, drill, train, opening, ending, guide, safe, squares, knight, checkup, classic, judge, titles, start, basics, shop, climb, report, duo, board }); questNews();
nav.mount(document.getElementById("app")); document.addEventListener("visibilitychange", () => document.hidden && nav.mark()); addEventListener("pagehide", nav.mark);
/* A shared link opens its challenge, puzzle or game. One link greets once, not on every reload. */
const s = tg.startParam, fresh = s && store.read("arrived") !== s + tg.launchStamp; if (fresh) store.write("arrived", s + tg.launchStamp);
let found = false; const dress = async () => { await Promise.all([useLanguage(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)].map((p) => p.catch(() => {}))); applyTheme(); };
const careful = globalThis.brilliantSafe === true; // the last starts went wrong: begin with as little as possible
if (!store.profile.level && tg.inside && navigator.onLine && !fresh) { tg.load(); cloud.start(() => idle()); await cloud.first(3500); if (store.profile.level) { found = true; await dress(); } } // nothing here yet: perhaps Telegram has this player's progress
if (!store.profile.level && !fresh) nav.only("start"); else if (fresh || careful || !nav.restore()) nav.toTab("home"); // a link says where to go; otherwise pick up where the last visit ended
const check = s === "adcheck"; if (check) import("./adcheck.js").then((m) => m.adcheck()); const known = fresh && (check || arrive(s)); if (fresh && !known) toast(t("This link could not be read. It may be cut off or too old."));
const idle = () => ["home", "games", "you", "puzzles", "bots"].includes(nav.current()) && !document.querySelector(".veil");
addEventListener("open-settings", () => { if (nav.current() !== "game") nav.toTab("you"); });
addEventListener("settings-merged", async () => { await dress(); if (idle()) nav.refresh(); });
/* Progress that came from Telegram's copy. On a new phone, or after the data here was cleared, the player is told. */
const came = (e) => { if (!store.profile.level) return; if (nav.current() === "start") nav.toTab("home"); else if (idle()) nav.refresh(); if (e.detail?.back) back(); };
const back = () => { const p = store.profile; sheet(`<div class="topper">${pic("trophy", "big")}<h1>${t("Your progress is back")}</h1></div><p>${t("Rating {r}, {n} games. Telegram kept it for you.", { r: p.bot, n: p.botGames })}</p><button class="btn gold big" data-a="close">${t("Continue")}</button>`, {}); };
addEventListener("cloud-merged", came); if (found) setTimeout(back, 500);
addEventListener("error", (e) => { if (e.target?.matches?.(".face img")) e.target.remove(); }, true);
if (damagedCount()) toast(t("A damaged save was found and discarded."));
/* A review that was finished unseen says so, but never in the middle of a game, a puzzle or a card. */
let told = 0; const announce = () => { const l = Q.ready(); if (l.length <= told) { told = l.length; return; } if (!idle() && !["train", "titles", "stats", "climb"].includes(nav.current())) return; if (document.querySelector(".veil")) return; told = l.length; const one = l.length === 1; note("ready:" + l.join(), one ? t("Your review is ready.") : t("Reviews ready: {n}", { n: l.length }), t("Open"), () => (one ? nav.go("review", { id: l[0] }) : nav.toTab("games")), 12); };
nav.dots.games = () => Q.ready().length > 0; Q.watch((e) => { if (e.done && e.bg) { announce(); if (idle() && nav.current() !== "games") nav.dot(); } }); addEventListener("screen", () => setTimeout(announce, 400));
watch(idle); navigator.storage?.persist?.().catch(() => {});
if (!tg.app && !document.querySelector('script[src*="telegram-web-app"]')) { cloud.start(() => idle()); tg.load(); } ads.refresh(); ads.presence(); ads.greet(); online.start(); startOffline(); { let nap = 0; document.addEventListener("visibilitychange", () => { clearTimeout(nap); if (document.hidden) nap = setTimeout(() => engine.sleep(), 60000); }); } // a phone closes the hungriest apps first
setTimeout(() => { try { localStorage.removeItem("brilliant:faults"); localStorage.removeItem("brilliant:swap"); } catch {} }, 5000); // this start was fine
if (!careful) setTimeout(Q.resume, 4000); // the start itself comes first
