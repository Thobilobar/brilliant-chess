/* Brilliant Chess. Copyright (C) 2026 the Brilliant Chess authors.
 * This program is free software: you can redistribute it and/or modify it under the terms of the
 * GNU General Public License as published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as tg from "./tg.js"; import { shop, climb, report, questNews } from "./screens/more.js"; import { titles } from "./screens/titles.js"; import { duo, board } from "./screens/duo.js"; import * as nav from "./nav.js"; import * as ads from "./ads.js";
import * as online from "./online.js"; import { arrive } from "./share.js"; import { applyTheme } from "./theme.js"; import { startOffline } from "./offline.js"; import { t } from "./i18n.js"; import { damagedCount } from "./vault.js"; import { toast } from "./ui.js"; import { watch, note } from "./notice.js"; import { loadArt, loadPieces, loadBoard } from "./art.js";
import * as Q from "./queue.js"; import { engine } from "./engine.js"; import { home } from "./screens/home.js"; import { games } from "./screens/games.js"; import { drill } from "./screens/drill.js"; import { train, opening, ending, guide } from "./screens/train.js"; import { safe, squares, knight, checkup, classic, judge } from "./screens/exercise.js"; import { bots, setup, game } from "./screens/game.js"; import { puzzles, puzzle, rush } from "./screens/puzzle.js"; import { review } from "./screens/review.js"; import { stats } from "./screens/stats.js"; import { you, about, welcome, useLanguage } from "./screens/you.js";

await store.load(tg.user?.id); await Promise.all([useLanguage(), loadArt(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)].map((p) => p.catch(() => {}))); applyTheme();
store.checkStreak(); nav.register({ home, games, bots, setup, game, puzzles, puzzle, rush, review, you, about, stats, drill, train, opening, ending, guide, safe, squares, knight, checkup, classic, judge, titles, shop, climb, report, duo, board }); questNews();
nav.mount(document.getElementById("app")); document.addEventListener("visibilitychange", () => document.hidden && nav.mark()); addEventListener("pagehide", nav.mark);
/* A shared link opens its challenge, puzzle or game. One link greets once, not on every reload. */
const s = tg.startParam, fresh = s && store.read("arrived") !== s + tg.launchStamp; if (fresh) store.write("arrived", s + tg.launchStamp);
if (fresh || !store.profile.level || !nav.restore()) nav.toTab("home"); // a link says where to go; otherwise pick up where the last visit ended
const check = s === "adcheck"; if (check) import("./adcheck.js").then((m) => m.adcheck()); const known = fresh && (check || arrive(s)); if (!known && !store.profile.level) welcome(); else if (fresh && !known) toast(t("This link could not be read. It may be cut off or too old."));
const idle = () => ["home", "games", "you", "puzzles", "bots"].includes(nav.current()) && !document.querySelector(".veil");
addEventListener("open-settings", () => { if (nav.current() !== "game") nav.toTab("you"); });
addEventListener("settings-merged", async () => { await Promise.all([useLanguage(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)]); applyTheme(); if (idle()) nav.refresh(); });
addEventListener("cloud-merged", () => { if (store.profile.level && (idle() || document.querySelector('.veil [data-a="lv"]'))) nav.refresh(); });
addEventListener("error", (e) => { if (e.target?.matches?.(".face img")) e.target.remove(); }, true);
if (damagedCount()) toast(t("A damaged save was found and discarded."));
/* A review that was finished unseen says so, but never in the middle of a game, a puzzle or a card. */
let told = 0; const announce = () => { const l = Q.ready(); if (l.length <= told) { told = l.length; return; } if (!idle() && !["train", "titles", "stats", "climb"].includes(nav.current())) return; if (document.querySelector(".veil")) return; told = l.length; const one = l.length === 1; note("ready:" + l.join(), one ? t("Your review is ready.") : t("Reviews ready: {n}", { n: l.length }), t("Open"), () => (one ? nav.go("review", { id: l[0] }) : nav.toTab("games")), 12); };
nav.dots.games = () => Q.ready().length > 0; Q.watch((e) => { if (e.done && e.bg) { announce(); if (idle() && nav.current() !== "games") nav.dot(); } }); addEventListener("screen", () => setTimeout(announce, 400));
watch(idle); navigator.storage?.persist?.().catch(() => {});
tg.load(); ads.refresh(); ads.presence(); ads.greet(); online.start(); startOffline(); { let nap = 0; document.addEventListener("visibilitychange", () => { clearTimeout(nap); if (document.hidden) nap = setTimeout(() => engine.sleep(), 60000); }); } // a phone closes the hungriest apps first
setTimeout(Q.resume, 4000); // the start itself comes first
