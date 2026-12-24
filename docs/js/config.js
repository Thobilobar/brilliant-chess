/* Everything you may want to change without touching code. No secrets belong here:
 * this file is public. SPDX-License-Identifier: GPL-3.0-or-later */
export const CONFIG = {
  version: "1.4.0",
  name: "Brilliant Chess",
  /* Fill these in after creating the bot in @BotFather. They only affect share links. */
  botUsername: "BrilliantChessGameBot", // e.g. "BrilliantChessBot" (no @)
  appShortName: "", // the Mini App short name, if you made one with /newapp
  /* GPL-3.0 requires a link to this app's source. Put your repository URL here. */
  sourceUrl: "https://github.com/thobilobar/brilliant-chess",
  /* Your Cloudflare Worker, e.g. "https://brilliant-chess-rewards.<you>.workers.dev". Used by ads and by picture sharing. */
  apiBase: "",
  /* true: shares go out as a photo message with buttons. Needs the Worker and its BOT_TOKEN secret; see worker/README.md.
   * false: shares use Telegram's normal chat picker with a text and a link. */
  richShare: false,
  ads: {
    /* Master switch. While false nothing is locked, no ad script is ever loaded,
     * and every feature is unlimited. */
    enabled: false,
    /* blockId / zoneId: rewarded ads. breakBlockId ("int-…") / breakZoneId: the rare automatic break. */
    adsgram: { blockId: "", breakBlockId: "" },
    monetag: { zoneId: "", breakZoneId: "" },
    onclicka: { spotId: "" },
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
  },
};
