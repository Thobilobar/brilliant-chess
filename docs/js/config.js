/* Everything you may want to change without touching code. No secrets belong here:
 * this file is public. SPDX-License-Identifier: GPL-3.0-or-later */
export const CONFIG = {
  version: "1.11.0",
  name: "Brilliant Chess",
  /* Fill these in after creating the bot in @BotFather. They only affect share links. */
  botUsername: "BrilliantChessGameBot", // e.g. "BrilliantChessBot" (no @)
  appShortName: "", // the Mini App short name, if you made one with /newapp
  /* GPL-3.0 requires a link to this app's source. Put your repository URL here. */
  supportUrl: "", // where "Report a problem" goes, e.g. "https://t.me/your_support_chat". Empty: a GitHub issue
  sourceUrl: "https://github.com/thobilobar/brilliant-chess",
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
    /* Starting order. After that the app learns: `turn` views from one network, then the next (js/mediation.js). */
    order: ["adsgram", "monetag", "richads"], autoOrder: ["adsgram", "richads", "monetag"], turn: 3,
    /* Free allowance per day once ads are on. A rewarded ad adds `grant` more. */
    placements: {
      review: { free: 3, grant: 2, title: "Game review" },
      hint: { free: 5, grant: 5, title: "Hints" },
      rush: { free: 3, grant: 2, title: "Puzzle rush" },
      revive: { free: 0, grant: 1 }, // take back the last strike, once per rush run
      streak: { free: 0, grant: 1 }, // repair one missed day, at most once a week
    },
    /* The automatic ad between games. All conditions must hold. enabled: false leaves rewarded ads only. */
    breaks: { enabled: true, everyGames: 2, minMinutes: 6, perDay: 5, newcomerHours: 24, quietHoursAfterReward: 1 },
    /* While a finished game is being analysed. The analysis goes on underneath. Every line of `breaks` holds here too, perDay included. */
    loading: { enabled: true, everyReviews: 3, perDay: 2 },
  },
};
