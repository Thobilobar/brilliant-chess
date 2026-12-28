# Brilliant Chess

A chess Mini App for Telegram: play bots that make human mistakes, solve 13,000 puzzles, and review your games. It runs entirely on the player's phone, works offline, and speaks 13 languages: English, Russian, Ukrainian, Brazilian Portuguese, Spanish, Indonesian, Hindi, Filipino, Turkish, Arabic, Persian, Urdu and Vietnamese. Any other Telegram language gets English.

No framework, no bundler. `docs/` is the whole app. A small free Cloudflare Worker (`worker/`) adds picture sharing, a weekly board and the bot's replies; chess works without it.

## Try it on your computer

Double-click **`Start preview.cmd`** (needs [Node.js](https://nodejs.org) 22 or newer) and open <http://localhost:8080>. To see every ad placement with pretend ads, open <http://localhost:8080/?ads=demo>. In the browser's dev tools, switch to a phone size.

## First time: put it on GitHub

1. On <https://github.com/new> create a **public** repository called `brilliant-chess`. Do not add a README, licence or .gitignore; they are already here.
2. In this folder, open PowerShell and run:
   ```powershell
   git init -b main
   git add -A
   git commit -m "Brilliant Chess 3.4.0"
   git remote add origin https://github.com/thobilobar/brilliant-chess.git
   git push -u origin main
   ```
3. In the repository: **Settings, Pages, Deploy from a branch**, branch `main`, folder **`/docs`**, Save.
4. After a minute or two the app is at `https://thobilobar.github.io/brilliant-chess/`.

If you choose another name or account, change `sourceUrl` in `docs/js/config.js` too.

## Then: put it on Telegram

1. In [@BotFather](https://t.me/BotFather) send `/newbot`, then a name and a username ending in `bot`. Keep the token private: it must never go into this repository. Only optional picture sharing uses it, as a Cloudflare secret (`worker/README.md`).
2. `/mybots`, your bot, **Bot Settings, Configure Mini App, Enable Mini App**, and send the main address, `https://brilliant-chess-game.thobilobar.workers.dev/`.
3. **Bot Settings, Menu Button**, send the same address and a label such as `Play`.
4. Set the picture (`docs/assets/icon-512.png`), description and privacy policy (`https://brilliant-chess-game.thobilobar.workers.dev/privacy`) in the bot's settings.
5. Put the bot's username (no @) in `botUsername` in `docs/js/config.js`, then run `Publish.cmd`. Share links now open the app: `https://t.me/<bot>?startapp`.

Links can point somewhere: `?startapp=daily`, `?startapp=rush`, `?startapp=bot_kofi`. Shared challenges and whole games travel inside the link itself (`docs/js/link.js`).

## Where it is hosted

- **Main address:** `https://brilliant-chess-game.thobilobar.workers.dev/` on Cloudflare (project `brilliant-chess-game`, plain files only, so requests are free and unlimited). The bot opens this one.
- **Spare:** `https://thobilobar.github.io/brilliant-chess/` on GitHub Pages. Keep it switched on.
- Since July 2026 Telegram answers a Mini App only on the address its bot opens. So the app never moves a player between the two while it works. Progress follows through Telegram's own copy (`docs/js/cloud.js`).
- `tools/door.js` (inline in the page) is the one exception: where a provider lets only the first 16 KB of Cloudflare through, a new player is sent to the spare. Chess works there, Telegram's extras may not.
- Cloudflare is updated after GitHub, through the Cloudflare connection in the Claude chat: the helper `brilliant-chess-publish` (`tools/cloudflare-publish.js`, no public address, no keys, timer off when idle) copies `docs` from this repository.

## Every update after that

Double-click **`Publish.cmd`**. It fetches newer updates from GitHub, builds, tests, commits and pushes. If anything fails, nothing is published. Players get the update the second time they open the app.

If you push by hand, run `node tools/build.mjs` first. Phones check every file against its published hash, so an edit without a build is ignored by phones that already have the app.

## What is where

| Path | What it is |
| --- | --- |
| `docs/js/config.js` | Name, bot links, ad settings |
| `docs/js/bots.js` | The 18 opponents and how they choose moves |
| `docs/js/maia-net.js` | Runs the Maia human-play networks in plain JavaScript |
| `docs/js/review.js`, `queue.js` | Move grading, accuracy, explanations; the line of reviews that runs in the background |
| `docs/js/nav.js` | Screens, the back button, and finding the way back to where the player was |
| `docs/js/tg.js` | Everything Telegram: name, photo, theme, haptics, back button, stories |
| `docs/js/cloud.js`, `pack.js` | The copy in Telegram's storage: small packed pieces, retries, what happens when it is full, emptied or damaged; the backup code |
| `docs/js/sound.js`, `soundbank.js` | The sounds: calculated from how wood, bells and a marimba ring, so there are no audio files |
| `docs/js/only.js` | One open window at a time, so two windows never save over each other |
| `docs/js/me.js` | What the app knows about the player: how settled, days away, runs of wins and losses, what they skip |
| `docs/js/screens/start.js`, `basics.js` | The first minutes, and the twelve first steps for people who do not know the rules |
| `docs/js/share.js`, `card.js`, `link.js` | Share sheet, the drawn pictures, and what a link carries |
| `docs/js/vault.js`, `store.js` | Encrypted saves, and the checks applied to everything read back |
| `docs/js/i18n.js`, `tools/lang/*.txt` | Languages, one file each. Edit the .txt files, then build. `node tools/check-lang.mjs --all` lists anything missing |
| `docs/js/board.js` | The board |
| `docs/js/art.js` | Loads the pictures; draws the flat pieces, icons and badges in code |
| `docs/js/train.js`, `rating.js`, `skills.js`, `tactics.js`, `scan.js`, `lessons.js` | The endless training path (chapters of seven steps, chosen from what the player needs), placement and rating, skill tracking, naming tactics, learning from online games, lesson texts |
| `docs/js/titles.js`, `docs/js/screens/titles.js` | The title ladder: what each title asks for, norms, badges, the ladder screen |
| `docs/js/course.js`, `log.js`, `classics.js`, `screens/exercise.js` | Stages and milestones, the daily log and repetition dates, famous games, the short exercises |
| `docs/js/notice.js`, `boot.js`, `docs/404.html` | Everything that explains a problem: faults, no connection, new version, full phone, old browser, wrong address |
| `docs/js/quests.js`, `wallet.js`, `climb.js`, `insights.js`, `screens/more.js` | Daily quests and chests, coins and the shop, The Climb, the coach's report |
| `docs/js/screens/duo.js` | Two players on one phone, and the analysis board |
| `docs/js/pacing.js`, `mediation.js`, `networks.js`, `ads.js` | When an automatic ad may appear, which network shows it, and the rewards |
| `docs/js/imports.js` | Fetches public games from Chess.com and Lichess by username, directly from the phone |
| `docs/js/drills.js`, `docs/js/screens/drill.js` | The practice deck made from the player's own mistakes |
| `tools/art/`, `tools/add-items.py` | Drawn pictures added to the menu pictures (run after `import_art.py`) |
| `docs/js/art/`, `docs/js/brand.js`, `docs/js/pieces/classic.js` | Portraits, menu and result pictures, wallpapers, logo and the Classic pieces. `python3 tools/import_art.py <folder>` rebuilds them and the three textured boards from the full-size artwork |
| `docs/js/pieces/`, `docs/js/boards/` | The 3D piece sets and textured boards, ready-made pictures |
| `tools/pieces3d/` | The source of the Tournament, Boxwood, Marble and Metal pieces: 3D models and the renderer. `python3 tools/pieces3d/make.py` rebuilds them (needs gcc, numpy, scipy, Pillow). Not needed to run or publish the app |
| `docs/js/online.js`, `worker/` | Weekly board, daily puzzle numbers, picture sharing, the bot. See `worker/README.md` |
| `docs/js/ads.js`, `mediation.js`, `networks.js`, `adcheck.js` | Ads: when they appear, which network is next, the networks themselves, and the owner's check. See `worker/README.md` |
| `tools/` | Preview, build, data and network converters, bot ladder |

## How the opponents think

Bots up to 1900 use [Maia](https://github.com/CSSLab/maia-chess), networks trained on millions of human games to predict what a player of a given rating would do. They blunder where people blunder. From 2000 to 2600, Maia proposes human-looking moves and Stockfish picks among them. The last opponent is Stockfish alone. Ratings are this app's own estimates: the order is tested (`tools/calibrate.mjs`), the exact numbers are not comparable to any other site.

## Security

- **Saves** are sealed with AES-256-GCM. The key is created on the phone and cannot be exported; an edited or damaged record is rejected.
- **Backups and links** are treated as hostile: every field is rebuilt from an allowlist.
- **App files** are checked against SHA-256 hashes before they are stored, and only changed files are downloaded again.
- **Content Security Policy** is written by the build. With ads on, scripts and pictures may come from any https address, because ad networks change theirs. With ads off, only from the app itself and Telegram.
- **What this cannot do:** a player who controls their own phone can still alter their own scores. Keep prizes and money out of local ratings.

## More puzzles

Download `lichess_db_puzzle.csv.zst` from <https://database.lichess.org/#puzzles>, unpack it, then:

```powershell
node tools/pack-puzzles.mjs lichess_db_puzzle.csv --per 6000
node tools/build.mjs
```

## Tests

`npm test` checks the engine, puzzles, review and reward logic.

## Licence

GPL-3.0-or-later, because Stockfish and Maia are. In practice: anyone may copy and modify this app, you may earn money from it, and the source of whatever you publish must stay public under the same licence. Keep `LICENSE`, `docs/LICENSE.txt` and `docs/NOTICE.txt`. Credits for every component are in `docs/NOTICE.txt`.
