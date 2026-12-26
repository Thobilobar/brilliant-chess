/* The Review tab: every finished game, wherever it was played. SPDX-License-Identifier: GPL-3.0-or-later */
import { esc, acts, $, icon, pic, ago, sheet, closeSheet, confirmSheet, toast, seg } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t, botName } from "../i18n.js"; import { botById } from "../bots.js";
import { go, toTab, current } from "../nav.js"; import { Chess } from "../../vendor/chess.js"; import { gameRow, progress } from "./home.js"; import * as Q from "../queue.js"; import * as im from "../imports.js"; import { due } from "../drills.js"; import { trust } from "../rating.js";
let filter = "all", shown = 25;
const WHY = { NOBODY: "No player with that name was found there. Check the spelling.", BUSY: "That site is busy. Wait a minute and try again.", OFFLINE: "You are offline. Connect to fetch your games.", DOWN: "The site did not answer. Try again in a moment." };
const say = (e) => t(WHY[e?.code] || WHY.DOWN);
/** Opens a game for review, keeping it with the player's other games from then on. */
export function openGame(id) {
  if (!store.games.some((g) => g.id === id)) { const g = im.connected().flatMap((s) => im.feed(s)?.games || []).find((x) => x.id === id); if (!g) return; store.saveGame(g); }
  go("review", { id });
}
export function games(root) {
  let dead = false;
  /* The line of reviews that are being worked out unseen, with a way to add the latest games to it. */
  const nameOf = (id) => { const g = store.games.find((x) => x.id === id), foe = g && (g.color === "w" ? g.black : g.white); return g?.bot ? botName(botById(g.bot)) : g?.two ? t("Two players") : foe?.name || ""; };
  const waiting = () => [...store.games].sort((a, b) => b.ts - a.ts).filter((g) => !g.acc && g.result !== "*" && g.moves.split(" ").length > 9 && !Q.status(g.id)).slice(0, 5);
  const line = () => { const l = Q.list(), on = l.find((id) => Q.status(id)?.at === "run") || l[0], s = on && Q.status(on), w = waiting(); return (s ? `<div class="item">${icon("bolt", "hot")}<span class="grow"><b class="cut">${t("Reviewing: {x}", { x: `<bdi>${esc(nameOf(on))}</bdi>` })}</b><span class="prog"><i style="transform:scaleX(${s.share})"></i></span><small>${s.rest ? t("Paused until your game is over") : l.length > 1 ? t("In line after this: {n}", { n: l.length - 1 }) : t("You can do other things meanwhile")}</small></span><button class="ib" data-a="halt" aria-label="${t("Stop")}">${icon("close")}</button></div>` : "") + (w.length > 1 && l.length < 5 ? `<button class="item" data-a="queue">${icon("review")}<span class="grow"><b>${t("Review your latest games")}</b><small>${t("In the background, one after another: {n}", { n: w.length })}</small></span>${icon("right", "soft")}</button>` : ""); };
  const paint = () => { const e = $("#line", root); if (!e) return; const h = line(); e.innerHTML = h; e.hidden = !h; };
  const draw = () => {
    const y = $(".scroll", root)?.scrollTop || 0, on = im.connected(), have = new Set(store.games.map((g) => g.id)), all = [...store.games, ...on.flatMap((s) => im.feed(s)?.games || []).filter((g) => !have.has(g.id))].sort((a, b) => b.ts - a.ts);
    if (filter !== "all" && filter !== "bots" && !on.includes(filter)) filter = "all";
    const l = all.filter((g) => filter === "all" || (filter === "bots" ? g.bot : g.site === filter)), n = due().length, opts = [["all", t("All")], ...(store.games.some((g) => g.bot) ? [["bots", t("Bots")]] : []), ...on.map((s) => [s, im.SITES[s]])];
    root.innerHTML = `<div class="scroll stack"><div class="row"><h1 class="grow">${t("Game review")}</h1><button class="ib" data-a="add" aria-label="${t("Import a game")}">${icon("plus")}</button></div>
      ${on.length ? `<div class="list">${on.map((s) => { const f = im.feed(s), b = im.loading(s); return `<div class="item"><span class="face sm letter ${s}">${esc(store.settings[s][0].toUpperCase())}</span><button class="grow" data-a="who" data-v="${s}" style="text-align:start;min-width:0"><b class="cut"><bdi>${esc(store.settings[s])}</bdi></b><small class="cut">${im.SITES[s]}, ${b ? t("fetching games…") : f ? ago(f.at) : t("not fetched yet")}</small></button><button class="ib ${b ? "spin" : ""}" data-a="sync" data-v="${s}" aria-label="${t("Fetch new games")}" ${b ? "disabled" : ""}>${icon("refresh")}</button></div>`; }).join("")}</div>`
        : `<div class="invite">${pic("import", "big")}<div class="grow"><h2>${t("Review your online games")}</h2><p class="soft">${t("Type your Chess.com or Lichess username. Your latest games appear here, ready to review. No password needed.")}</p><button class="btn gold" data-a="connect">${t("Add my username")}</button></div></div>`}
      ${n ? `<div class="list"><button class="item" data-a="drill">${pic("drill", "md")}<span class="grow"><b>${t("Fix your mistakes")}</b><small>${t("Positions from your own games: {n}", { n })}</small></span>${icon("right", "soft")}</button></div>` : ""}
      <div class="list" id="line" ${line() ? "" : "hidden"}>${line()}</div>
      ${opts.length > 2 ? seg("f", opts, filter) : ""}
      ${l.length ? `<div class="list">${l.slice(0, shown).map(gameRow).join("")}</div>${l.length > shown ? `<button class="btn" data-a="more">${t("Show more")}</button>` : ""}` : on.length || filter !== "all" ? `<p class="soft" style="text-align:center;padding:18px">${t(on.some(im.loading) ? "Fetching your games…" : "No finished games here yet.")}</p>` : `<div class="empty">${pic("review", "big")}<p>${t("Play a game, or bring one from somewhere else.")}</p><button class="btn" data-a="play">${t("Play a bot")}</button><button class="btn" data-a="add">${t("Paste a game")}</button></div>`}</div>`;
    $(".scroll", root).scrollTop = y;
  };
  const sync = async (s, loud) => { const p = im.refresh(s); draw(); try { const r = await p; if (dead) return; if (loud || r.fresh) toast(r.fresh ? t("New games: {n}", { n: r.fresh }) : t("You are up to date")); } catch (e) { if (!dead && loud) toast(say(e)); } if (!dead) draw(); };
  const un = Q.watch((e) => { if (dead) return; if (e.done || e.start || e.share === undefined) { if (!document.querySelector(".veil")) draw(); return; } paint(); const c = $(`.tail[data-g="${CSS.escape(e.id)}"]`, root); if (c) c.innerHTML = progress(e.id) || c.innerHTML; });
  draw(); for (const s of im.connected()) if (im.stale(s) && navigator.onLine !== false) sync(s);
  acts(root, { queue: () => { tg.haptic("light"); waiting().forEach((g) => Q.add(g.id)); }, halt: () => { const on = Q.list().find((id) => Q.status(id)?.at === "run") || Q.list()[0]; if (Q.list().length > 1) confirmSheet(t("Stop the reviews?"), t("What is done so far is kept."), t("Stop all"), () => { Q.list().forEach(Q.cancel); draw(); }); else { Q.cancel(on); draw(); } }, game: openGame, play: () => toTab("bots"), add: () => addSheet(), connect: () => connectSheet(), drill: () => go("drill"), f: (v) => { filter = v; shown = 25; tg.haptic("select"); draw(); }, more: () => { shown += 40; draw(); }, sync: (s) => sync(s, true),
    who: (s) => sheet(`<h1><bdi>${esc(store.settings[s])}</bdi></h1><p class="soft">${im.SITES[s]}</p><div class="list"><button class="item" data-a="open">${icon("globe")}<b>${t("Open profile")}</b></button><button class="item" data-a="swap">${icon("user")}<b>${t("Use another username")}</b></button><button class="item" data-a="off" style="color:var(--bad)">${icon("close")}<b>${t("Disconnect")}</b></button></div>`, {
      open: () => { closeSheet(); tg.openLink((s === "lichess" ? "https://lichess.org/@/" : "https://www.chess.com/member/") + encodeURIComponent(store.settings[s])); }, swap: () => connectSheet(s), off: () => { im.disconnect(s); closeSheet(); draw(); } }) });
  return { destroy() { dead = true; un(); } };
}
const addSheet = () => sheet(`<h1>${t("Import a game")}</h1><div class="list"><button class="item" data-a="name">${icon("user")}<span class="grow"><b>${t("By username")}</b><small>${t("Your latest games from Chess.com or Lichess")}</small></span>${icon("right", "soft")}</button><button class="item" data-a="paste">${icon("copy")}<span class="grow"><b>${t("Paste a game")}</b><small>${t("PGN or FEN from anywhere")}</small></span>${icon("right", "soft")}</button></div>`, { name: () => connectSheet(), paste: () => importSheet() });
/** Asks for a username and brings in that player's latest games. */
export function connectSheet(site = im.connected().includes("chesscom") ? "lichess" : "chesscom") {
  let gone = false;
  const s = sheet(`<div class="topper">${pic("import", "big")}<h1>${t("Review your online games")}</h1></div><div id="st">${seg("site", Object.entries(im.SITES), site)}</div><label class="field"><span>${t("Username")}</span><input type="text" dir="ltr" id="nm" maxlength="80" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" value="${esc(store.settings[site])}"></label><p class="err" id="e" role="alert"></p><button class="btn gold big" data-a="ok">${t("Get my games")}</button><p class="soft" style="font-size:14px">${t("Only public games are read, straight from the site to your phone. Never type a password here.")}</p>`, {
    site: (v) => { site = v; mark(); err(""); tg.haptic("select"); }, ok: () => run(),
  }, { onClose: () => { gone = true; } });
  const box = $("#nm", s.el), err = (m) => { $("#e", s.el).textContent = m; }, mark = () => s.el.querySelectorAll('[data-a="site"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === site));
  box.addEventListener("keydown", (e) => e.key === "Enter" && run()); box.addEventListener("input", () => { const w = im.whoIs(box.value); if (w.site && w.site !== site) { site = w.site; mark(); } });
  let busy = false;
  async function run() {
    if (busy) return; const w = im.whoIs(box.value); if (w.site) site = w.site; if (!w.name) return err(t("Type your username first.")); if (!im.valid(site, w.name)) return err(t("That does not look like a username."));
    const b = $('[data-a="ok"]', s.el), old = b.innerHTML; busy = true; b.disabled = true; b.textContent = t("Fetching your games…"); err(""); box.blur();
    try {
      const { games: got } = await im.connect(site, w.name); if (gone) return void (current() === "games" && toTab("games")); tg.haptic("success"); filter = "all"; closeSheet(); if (current() !== "game") toTab("games");
      if (!suggest(got)) toast(got.length ? t("Games ready to review: {n}", { n: got.length }) : t("Connected. No finished games there yet."));
    } catch (e) { busy = false; if (gone) return; b.disabled = false; b.innerHTML = old; err(say(e)); tg.haptic("error"); }
  }
}
/* New here, but already rated elsewhere: offer to start the bots at that level. */
function suggest(got) {
  const p = store.profile, r = got.map((g) => g[g.color === "w" ? "white" : "black"].rating).filter((x) => x > 100).slice(0, 10).sort((a, b) => a - b), n = Math.min(2600, Math.round((r[r.length >> 1] || 0) / 50) * 50);
  if (p.botGames || p.w + p.l + p.d || r.length < 3 || Math.abs(n - p.bot) < 150) return false;
  confirmSheet(t("Start at your own level?"), t("You are around {n} there. Bots and puzzles can start at that level too.", { n }), t("Start at {n}", { n }), () => { trust(p, n); if (!p.puzzleDone) p.puzzle = p.puzzleBest = n; store.saveProfile(); toast(t("Done")); }, "gold"); return true;
}
export function importSheet() {
  const s = sheet(`<h1>${t("Import a game")}</h1><p class="soft">${t("Paste a PGN from any chess site, or a FEN to analyse one position.")}</p><textarea dir="ltr" maxlength="60000" rows="7" id="pgn" placeholder="1. e4 e5 2. Nf3 …" spellcheck="false"></textarea><p class="err" id="e" role="alert"></p><button class="btn gold" data-a="ok">${t("Import")}</button>`, {
    ok: () => {
      const raw = s.el.querySelector("#pgn").value.trim(), err = (m) => { s.el.querySelector("#e").textContent = t(m); };
      if (!raw) return err("Paste a game first.");
      if (/^([rnbqkpRNBQKP1-8]+\/){7}\S+ [wb]\b/.test(raw)) { try { const f = raw.split(/\s+/); while (f.length < 6) f.push(["", "", "-", "-", "0", "1"][f.length]); const c = new Chess(f.join(" ")); closeSheet(); return go("review", { fen: c.fen() }); } catch { return err("That FEN is not a legal position."); } }
      const c = new Chess(); try { c.loadPgn(raw); } catch { return err("That does not read as a PGN. Copy the whole game, including the move numbers."); }
      const h = c.getHeaders(), mv = c.history({ verbose: true }); if (mv.length < 2) return err("There are no moves in that game.");
      const nm = (x) => (h[x] && h[x] !== "?" ? h[x].slice(0, 40) : x), me = tg.user?.username?.toLowerCase();
      const g = { id: Date.now().toString(36), ts: Date.now(), mode: "import", color: me && nm("Black").toLowerCase() === me ? "b" : "w", moves: mv.map((m) => m.lan).join(" "), result: ["1-0", "0-1", "1/2-1/2"].includes(h.Result) ? h.Result : "*", reason: "", white: { name: nm("White"), rating: +h.WhiteElo || 0 }, black: { name: nm("Black"), rating: +h.BlackElo || 0 } };
      if (h.FEN) g.startFen = h.FEN;
      store.saveGame(g); closeSheet(); go("review", { id: g.id });
    },
  });
}
