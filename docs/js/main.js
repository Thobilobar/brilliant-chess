/* Brilliant Chess. Copyright (C) 2026 the Brilliant Chess authors.
 * This program is free software: you can redistribute it and/or modify it under the terms of the
 * GNU General Public License as published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as tg from "./tg.js"; import * as nav from "./nav.js"; import * as ads from "./ads.js";
import { applyTheme } from "./theme.js"; import { startOffline } from "./offline.js"; import { BOTS } from "./bots.js"; import { t } from "./i18n.js"; import { damagedCount } from "./vault.js"; import { toast } from "./ui.js"; import { loadPieces, loadBoard } from "./art.js";
import { home, games } from "./screens/home.js"; import { bots, setup, game } from "./screens/game.js"; import { puzzles, puzzle, rush } from "./screens/puzzle.js"; import { review } from "./screens/review.js"; import { stats } from "./screens/stats.js"; import { you, about, welcome, useLanguage } from "./screens/you.js";

await store.load(tg.user?.id); await Promise.all([useLanguage(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)].map((p) => p.catch(() => {}))); applyTheme();
store.checkStreak(); nav.register({ home, games, bots, setup, game, puzzles, puzzle, rush, review, you, about, stats });
nav.mount(document.getElementById("app")); nav.toTab("home");
const s = tg.startParam; // shared links: ?startapp=daily | p_<puzzle> | bot_<name> | rush
if (s === "daily") nav.go("puzzle", { mode: "daily" }); else if (/^p_[\w-]{4,8}$/.test(s)) nav.go("puzzle", { mode: "single", id: s.slice(2) }); else if (s === "rush") nav.toTab("puzzles"); else if (s.startsWith("bot_") && BOTS.some((b) => b.id === s.slice(4))) nav.go("setup", { bot: s.slice(4) }); else if (!store.profile.level) welcome();
const idle = () => ["home", "games", "you", "puzzles"].includes(nav.current()) && !document.querySelector(".veil");
addEventListener("open-settings", () => { if (nav.current() !== "game") nav.toTab("you"); });
addEventListener("settings-merged", async () => { await Promise.all([useLanguage(), loadPieces(store.settings.pieces), loadBoard(store.settings.board)]); applyTheme(); if (idle()) nav.refresh(); });
addEventListener("cloud-merged", () => { if (store.profile.level && (idle() || document.querySelector('.veil [data-a="lv"]'))) nav.refresh(); });
addEventListener("error", (e) => { if (e.target?.matches?.(".face img")) e.target.remove(); }, true);
if (damagedCount()) toast(t("A damaged save was found and discarded."));
tg.load(); ads.refresh(); startOffline();
