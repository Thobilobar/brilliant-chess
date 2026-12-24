/* Everything you may want to change without touching code. No secrets belong here:
 * this file is public. SPDX-License-Identifier: GPL-3.0-or-later */
export const CONFIG = {
  version: "1.2.0",
  name: "Brilliant Chess",
  /* Fill these in after creating the bot in @BotFather. They only affect share links. */
  botUsername: "BrilliantChessGameBot", // e.g. "BrilliantChessBot" (no @)
  appShortName: "", // the Mini App short name, if you made one with /newapp
  /* GPL-3.0 requires a link to this app's source. Put your repository URL here. */
  sourceUrl: "https://github.com/thobilobar/brilliant-chess",
  ads: {
    /* Master switch. While false nothing is locked, no ad script is ever loaded,
     * and every feature is unlimited. */
    enabled: false,
    apiBase: "", // your Worker origin, e.g. https://brilliant-chess-rewards.<you>.workers.dev
    adsgram: { blockId: "" },
    monetag: { zoneId: "" },
    onclicka: { spotId: "" },
    /* Free allowance per day once ads are on. A rewarded ad adds `grant` more. */
    placements: {
      review: { free: 1, grant: 1, title: "Game review" },
      hint: { free: 5, grant: 5, title: "Hints" },
      rush: { free: 2, grant: 1, title: "Puzzle rush" },
    },
  },
};
