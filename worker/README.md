# The online part

One free Cloudflare Worker, `brilliant-chess`, at `https://brilliant-chess.thobilobar.workers.dev`. Chess itself never needs it: without it, or offline, these extras simply do not appear.

| What | How it works |
| --- | --- |
| Picture sharing | Photo messages with buttons for chats, groups, channels and stories. Pictures are deleted after three days |
| Weekly puzzle rush board | Players join by choice. Kept in the D1 database `brilliant-chess`; old weeks are cleared every Monday |
| Daily puzzle numbers | "63% of players solved it first time", shown once 10 people have played that day |
| The bot | Welcomes people who press Start, in 13 languages, answers /help, and offers cards when someone types the bot's name in a chat |
| Ads | Confirms rewards. See below |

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

Three networks share the work: **AdsGram, Monetag and RichAds**. `docs/js/mediation.js` picks the next one, `docs/js/networks.js` talks to them, `docs/js/ads.js` decides when an ad may appear.

- **Turns:** two views from one network, then the next, counted per player. The order carries over to the next day, so a player who sees one or two ads a day still meets all three.
- **A full round ends automatic ads:** once every network has had its turn with a player (six views at most), no automatic ad appears until the next day. Ads the player asks for go on, always from the network seen least that day.
- **Price:** if Monetag reports a price well below the day's best, its turn ends early.
- **Backup:** nothing to show, no answer or a script that fails to load moves on to the next network. The failing one rests for 1, 4, 15, then 45 minutes. An ad the player closes is never followed by another.
- **RichAds runs apart:** its script answers every tap on its page with more ads, so it only ever runs in `docs/adframe.html`, a layer that exists while one ad is up and is deleted afterwards.
- **No ad anywhere:** the player gets the reward anyway, up to 5 times a day.

Try every placement with pretend ads: run `Start preview.cmd`, then open <http://localhost:8080/?ads=demo>. Add `&fail=adsgram` to see the backup take over. Real ads never load on localhost.

**On your phone:** open `https://t.me/BrilliantChessGameBot?startapp=adcheck`. It tries each network with test ads where they exist and reports what happened.

## Where ads appear

| Placement | Kind | When |
| --- | --- | --- |
| Hints | Rewarded | 5 free a day, then one ad gives 5 more |
| Puzzle rush | Rewarded | 5 free a day, then one ad gives 3 more |
| Keep a rush run alive | Rewarded | After the third strike, once per run |
| Restore a daily streak | Rewarded | After one missed day, at most once a week |
| Double the daily chest | Rewarded | Once a day, after all three quests |
| One more heart in The Climb | Rewarded | Once per climb |
| Another quest | Rewarded | Twice a day |
| 40 coins in the shop | Rewarded | Four times a day |
| Break between games | Automatic | After 2 finished games (20 puzzles count as 2) |
| Review loading | Automatic | Every third review, at most 2 a day. The analysis goes on underneath. Reviews themselves are free and unlimited |

Every automatic ad also needs: 7 minutes since the last one, fewer than 6 automatic ads today, a round of the three networks that is not complete yet, no rewarded ad in the last hour, 4 minutes since the app was opened, at least 3 games played, 24 hours since the player first came, and no two losses in a row. A player who leaves within a minute of an automatic ad and stays away gets fewer of them and further apart (`docs/js/pacing.js`); so does one who already chooses to watch ads. None appears on launch or during play.

All of this is set in `docs/js/config.js`. `ads.enabled: false` switches everything off, `breaks.enabled: false` and `loading.enabled: false` the automatic ones. If you change a `grant`, change `KINDS` in `src/ledger.mjs` too.

## Settings of this Worker

`ADSGRAM_ENABLED`, `MONETAG_ENABLED`, `RICHADS_ENABLED`, `MONETAG_ZONE_ID`, `DAILY_LIMIT` (rewarded ads per player and day), `CLIENT_ONLY_DAILY` (how many of them may come from RichAds), `COOLDOWN_SECONDS`. The two callback codes are secrets: `ADSGRAM_CALLBACK_SECRET` and `MONETAG_CALLBACK_SECRET`. <https://brilliant-chess.thobilobar.workers.dev/health> lists the live networks. `ALLOWED_ORIGIN` holds the two addresses of the game, `APP_URL` the main one; `/setup` also points the bot's menu button at it.

Callback addresses, to be treated like passwords:
- AdsGram Reward block: `https://<worker>/adsgram/reward/<code>?user_id=[userId]`
- Monetag postback: `https://<worker>/monetag/reward/<code>?ymid={ymid}&zone_id={zone_id}&event_type={event_type}&reward_event_type={reward_event_type}&telegram_id={telegram_id}`

## What it protects

A reward needs a signed Telegram identity and a finished ad. AdsGram and Monetag also confirm it from their own servers. If that is late, the app gives the reward at once, up to 4 times a day, and does not count it twice later. RichAds has no such confirmation, so it is limited to 4 rewards per player and day. Each attempt pays once.

The free allowance is counted on the phone, so a determined player can reset it. That is acceptable for hints and reviews; do not build anything worth money on it.
