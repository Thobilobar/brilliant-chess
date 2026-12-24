# The Worker: picture sharing and ads

Two separate, optional features share this Worker. Both are off until you switch them on.

## Picture sharing

Without it, sharing sends a text and a link through Telegram's chat picker. With it, a share is a photo message with buttons ("Take the challenge", "Watch the game") that works in chats, groups and channels, and stories use the player's own result.

1. In `wrangler.jsonc` fill in `BOT_ID` (the digits before `:` in the bot token) and check `BOT_USERNAME`.
2. In PowerShell:
   ```powershell
   cd C:\TMA\Chess_App\worker
   npm install
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put BOT_TOKEN
   ```
   Paste the bot token only when the last command asks for it. It is stored encrypted by Cloudflare. Never write it in a file.
3. In `docs/js/config.js` set `apiBase` to the address `wrangler deploy` printed, and `richShare: true`. Run `Publish.cmd`.
4. If shares still go out as plain links, send `/setinline` to @BotFather, choose the bot and give any placeholder text, then try again.

Limits: 40 shares per player per day, pictures up to 700 KB, deleted after three days. Links and handles are removed from captions, because the message carries your bot's name.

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
2. Edit `wrangler.jsonc`: `BOT_ID` (the digits before `:` in the bot token, never the token itself) and `ADSGRAM_ENABLED: "true"`. For Monetag also `MONETAG_ENABLED: "true"` and `MONETAG_ZONE_ID` (the rewarded zone).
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
