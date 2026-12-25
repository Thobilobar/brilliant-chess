# The online part

One free Cloudflare Worker, `brilliant-chess`, at `https://brilliant-chess.thobilobar.workers.dev`. Chess itself never needs it: without it, or offline, these extras simply do not appear.

| What | How it works |
| --- | --- |
| Picture sharing | Photo messages with buttons for chats, groups, channels and stories. Pictures are deleted after three days |
| Weekly puzzle rush board | Players join by choice. Kept in the D1 database `brilliant-chess`; old weeks are cleared every Monday |
| Daily puzzle numbers | "63% of players solved it first time", shown once 10 people have played that day |
| The bot | Welcomes people who press Start, in 13 languages, answers /help, and offers cards when someone types the bot's name in a chat |
| Ads | Off. See below |

## Switching it on

Everything is deployed. Only the bot token is missing, and only you should handle it.

1. In the Cloudflare dashboard open **Workers & Pages, brilliant-chess, Settings, Variables and Secrets, Add**. Type **Secret**, name `BOT_TOKEN`, value: the token from @BotFather. Deploy.
2. Open <https://brilliant-chess.thobilobar.workers.dev/setup> once. It should say "Ready".

Never write the token in a file. If it ever leaks, send `/revoke` to @BotFather, put the new one in the same place and open `/setup` again.

## Changing the Worker

```powershell
cd C:\TMA\Chess_App\worker
npm install
npx wrangler login
npx wrangler deploy
```

The secret stays in place. `schema.sql` holds the database tables, which already exist.

## Scores are checked, not proven

A score needs a signed Telegram identity, a run announced at its start, and a believable speed. Someone determined could still cheat, so do not attach prizes.

# Ads

Ads are **off**. The app loads no ad script and limits nothing until you turn them on. This Worker is separate from Skybound's: do not reuse its secrets, blocks or zones.

Try every placement first with pretend ads: run `Start preview.cmd`, then open <http://localhost:8080/?ads=demo>.

## Where ads appear

| Placement | Kind | When |
| --- | --- | --- |
| Game review | Rewarded | 3 free a day, then one ad gives 2 more |
| Hints | Rewarded | 5 free a day, then one ad gives 5 more |
| Puzzle rush | Rewarded | 3 free a day, then one ad gives 2 more |
| Keep a rush run alive | Rewarded | After the third strike, once per run |
| Restore a daily streak | Rewarded | After one missed day, at most once a week |
| Free extras (Home) | Rewarded | Top up any of the above early |
| Break between games | Automatic | See below |

The break can appear only when the player leaves a finished game, starts another rush run, or presses Next in puzzles. It needs all of: 2 finished games (20 puzzles count as 2) since the last one, 6 minutes since the last one, fewer than 5 today, no rewarded ad in the last hour, at least 3 games played, and 24 hours since the player first opened the app. It never appears on launch, during play, or before a result or review.

Playing, rated puzzles and the daily puzzle are never limited. If the player is offline or no ad is available, the reward is given anyway, up to 5 times a day.

Everything above is set in `docs/js/config.js` (`placements` and `breaks`). `breaks.enabled: false` keeps rewarded ads only. If you change a `grant`, change `KINDS` in `src/ledger.mjs` to match.

## Turning them on

1. **Adsgram** (<https://partner.adsgram.ai>): add the app as a platform, then create a **Reward** block and an **Interstitial** block (`int-…`). Ask their support to switch off gambling and adult advertisers for your app.
   **Monetag** (optional, used when Adsgram has nothing): create one zone for rewarded ads and a second, separate zone for breaks.
2. Edit `wrangler.jsonc`: `ADSGRAM_ENABLED: "true"`. For Monetag also `MONETAG_ENABLED: "true"` and `MONETAG_ZONE_ID` (the rewarded zone).
3. In PowerShell:
   ```powershell
   cd C:\TMA\Chess_App\worker
   npm install
   npx wrangler login
   npx wrangler deploy
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npx wrangler secret put ADSGRAM_CALLBACK_SECRET
   ```
   Paste the long code from the `node` line when the last command asks. Make a different code for `MONETAG_CALLBACK_SECRET` if you use Monetag.
4. Give each network its callback address. Treat these like passwords:
   - Adsgram Reward block, Reward URL: `https://<worker>/adsgram/reward/<ADSGRAM secret>?user_id=[userId]`
   - Monetag rewarded zone, postback: `https://<worker>/monetag/reward/<MONETAG secret>?ymid={ymid}&zone_id={zone_id}&event_type={event_type}&reward_event_type={reward_event_type}&telegram_id={telegram_id}`
5. In `docs/js/config.js` set `apiBase` (near the top) to the Worker address, fill in `adsgram.blockId` and `adsgram.breakBlockId` (and the Monetag zones), and set `ads.enabled: true`. Then run `Publish.cmd`.

Check `https://<worker>/health`: it lists the networks that are live.

## What it protects

A reward needs a signed Telegram identity, a finished ad, and the network's own server callback. Each attempt pays once, late Monetag callbacks still count for 48 hours, and there is a daily limit and cooldown. OnClickA offers no server callback, so it is limited to one reward per player per day.

The free allowance is counted on the phone, so a determined player can reset it. That is acceptable for hints and reviews; do not build anything worth money on it.
