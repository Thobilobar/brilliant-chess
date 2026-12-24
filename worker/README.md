# Rewarded ads

Ads are **off**. The app never loads an ad script and nothing is limited until you turn them on. This Worker is separate from Skybound's; do not reuse its secrets.

When ads are on, each player gets a free daily allowance (`placements` in `docs/js/config.js`: 1 game review, 5 hints, 2 rush runs) and can watch an ad for more. Playing bots, rated puzzles and the daily puzzle are never limited.

## Turning them on

1. Create a placement for this app with each network you want: an Adsgram **Reward** block, a Monetag rewarded interstitial zone, an OnClickA TMA rewarded spot.
2. Edit `wrangler.jsonc`: `BOT_ID` (the digits before `:` in the bot token, never the token), `ALLOWED_ORIGIN` (already set to `https://thobilobar.github.io`), `MONETAG_ZONE_ID`, and set the `*_ENABLED` flags to `"true"`.
3. Make one secret per network and deploy:
   ```powershell
   npm install
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npx wrangler deploy
   npx wrangler secret put ADSGRAM_CALLBACK_SECRET
   npx wrangler secret put MONETAG_CALLBACK_SECRET
   ```
4. Give the networks their callback addresses. Treat these like passwords:
   - Adsgram: `https://<worker>/adsgram/reward/<ADSGRAM secret>?user_id=[userId]`
   - Monetag: `https://<worker>/monetag/reward/<MONETAG secret>?ymid={ymid}&zone_id={zone_id}&event_type={event_type}&reward_event_type={reward_event_type}&telegram_id={telegram_id}`
5. In `docs/js/config.js` set `apiBase`, the block, zone and spot IDs, and `enabled: true`. Run `node tools/build.mjs` and push.

Check `https://<worker>/health`: it lists the networks that are live.

## What it protects

A reward needs a signed Telegram identity, a finished ad, and the network's own server callback. Each attempt pays once, late Monetag callbacks still count for 48 hours, and there is a daily limit and cooldown. OnClickA offers no server callback, so it is limited to one reward per player per day.

The free allowance is counted on the phone, so a determined player can reset it. That is acceptable for hints and reviews; do not build anything worth money on it.
