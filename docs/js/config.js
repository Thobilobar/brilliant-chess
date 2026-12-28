/* Everything you may want to change without touching code. No secrets belong here:
 * this file is public. SPDX-License-Identifier: GPL-3.0-or-later */
export const CONFIG = {
  version: "3.4.1",
  mustUpdate: false, // true: this release replaces the old one without asking, between two games. For repairs that cannot wait.
  name: "Brilliant Chess",
  /* Fill these in after creating the bot in @BotFather. They only affect share links. */
  botUsername: "BrilliantChessGameBot", // e.g. "BrilliantChessBot" (no @)
  appShortName: "", // the Mini App short name, if you made one with /newapp
  /* GPL-3.0 requires a link to this app's source. Put your repository URL here. */
  supportUrl: "", // where "Report a problem" goes, e.g. "https://t.me/your_support_chat". Empty: a GitHub issue
  sourceUrl: "https://github.com/thobilobar/brilliant-chess",
  /* Where the game lives: the main address (Cloudflare, the one set in @BotFather) and the spare (GitHub Pages), used only where Cloudflare is held back. */
  home: "https://brilliant-chess-game.thobilobar.workers.dev/",
  spare: "https://thobilobar.github.io/brilliant-chess/",
  /* Your Cloudflare Worker, e.g. "https://brilliant-chess.<you>.workers.dev". Used by picture sharing, the weekly board and ads. */
  apiBase: "https://brilliant-chess.thobilobar.workers.dev",
  /* true: shares go out as a photo message with buttons. Starts by itself once the Worker has its BOT_TOKEN secret.
   * false: shares use Telegram's normal chat picker with a text and a link. */
  richShare: true,
  ads: {
    /* Master switch. While false nothing is locked, no ad script is ever loaded,
     * and every feature is unlimited. */
    enabled: true,
    /* Public IDs only. AdsGram: rewarded, break between games, review loading. The other two use one ID for all places. */
    adsgram: { blockId: "67992", breakBlockId: "int-67993", loadingBlockId: "int-67994" },
    monetag: { zoneId: "12569317" },
    richads: { pubId: "980952", appId: "9894" },
    /* Starting order. After that: `turn` views from one network, then the next (js/mediation.js). Once all three have had their turn
     * with a player, automatic ads stop for the day; the ones a player asks for go on. */
    order: ["adsgram", "monetag", "richads"], autoOrder: ["adsgram", "richads", "monetag"], turn: 2,
    /* Free allowance per day once ads are on. A rewarded ad adds `grant` more. */
    placements: {
      hint: { free: 5, grant: 5, title: "Hints" },
      rush: { free: 5, grant: 3, title: "Puzzle rush" },
      revive: { free: 0, grant: 1 }, // take back the last strike, once per rush run
      streak: { free: 0, grant: 1 }, // repair one missed day, at most once a week
      chest: { free: 0, grant: 1 }, // double the daily chest
      heart: { free: 0, grant: 1 }, // one more heart in The Climb, once per run
      swap: { free: 0, grant: 1, perDay: 2 }, // another quest instead of this one
      coins: { free: 0, grant: 1, perDay: 4, pay: 40 }, // coins for the shop
    },
    /* The automatic ad between games. All conditions must hold. enabled: false leaves rewarded ads only. */
    breaks: { enabled: true, everyGames: 2, minMinutes: 7, perDay: 6, newcomerHours: 24, firstGames: 3, calmMinutes: 4, quietHoursAfterReward: 1 },
    /* While a finished game is being analysed. The analysis goes on underneath. Every line of `breaks` holds here too, perDay included. */
    loading: { enabled: true, everyReviews: 3, perDay: 2 },
  },
};
