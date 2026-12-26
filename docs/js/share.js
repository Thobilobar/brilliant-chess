/* The share sheet, and what greets the friend who opens the link.
 * Plain sharing needs no server: Telegram's own chat picker, a short message and a link that carries the challenge.
 * With CONFIG.richShare on, the Worker turns the same thing into a photo message with buttons.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { can } from "./online.js"; import { CONFIG } from "./config.js"; import * as store from "./store.js"; import * as tg from "./tg.js"; import * as ads from "./ads.js"; import * as nav from "./nav.js"; import { t, botName } from "./i18n.js";
import { sheet, closeSheet, confirmSheet, toast, icon, esc, botFace, seg, $, reason } from "./ui.js"; import { drawCard, jpeg } from "./card.js"; import { pack, unpack } from "./link.js"; import { botById } from "./bots.js"; import { miniBoard } from "./board.js"; import { replay } from "./review.js"; import { newGame } from "./screens/game.js"; import { rank } from "./screens/stats.js";
const me = () => (store.settings.shareName && tg.known() ? tg.firstName() : "");
const mine = () => ({ letter: me() ? [...me()][0].toUpperCase() : "♟", name: me() || t("Me"), note: String(store.profile.bot) });
const rich = () => CONFIG.richShare && can("share") && tg.canSendCard();

/* ---------- what can be shared ---------- */
export function shareGame(g) {
  const b = botById(g.bot), { fens, list } = replay(g.moves, g.startFen), won = g.result === "1/2-1/2" ? null : (g.result === "1-0") === (g.color === "w"), n = Math.ceil(list.length / 2), last = list.at(-1), v = { bot: botName(b), r: b.rating, n, app: CONFIG.name }, acc = g.acc?.[g.color];
  const watch = () => pack.game(g, me());
  open({
    text: () => (won ? "🏆 " + t("I beat {bot} ({r}) in {n} moves on {app}. Your turn?", v) : "♟️ " + t("I'm taking on {bot} ({r}) on {app}. Can you beat them?", v)),
    modes: watch() ? [["go", t("Challenge")], ["watch", t("Full game")]] : null, note: { go: t("Your friend gets the same opponent and tries to beat your result."), watch: t("Your friend can replay every move of this game.") },
    param: (m) => (m === "watch" && watch()) || pack.challenge(g, me()), alt: (m) => (m === "watch" ? "♟️ " + t("Watch my game against {bot} ({r}).", v) : null),
    buttons: () => [[t("Take the challenge"), pack.challenge(g, me())], ...(watch() ? [[t("Watch the game"), watch()]] : [])],
    card: () => ({ tone: won ? "win" : won === null ? "tie" : "loss", title: won ? t("I beat {bot}!", v) : won === null ? t("A draw with {bot}", v) : t("{bot} got me", v), sub: won ? t("Can you do it in fewer than {n} moves?", v) : t("Can you do better?"), fen: fens.at(-1), flip: g.color === "b", last: last && [last.from, last.to], people: [{ ...mine(), crown: won === true }, { bot: g.bot, name: botName(b), note: String(b.rating), crown: won === false }], facts: [[t("Moves"), n], ...(acc != null ? [[t("accuracy"), Math.round(acc) + "%"]] : [])] }),
  });
}
/** A reviewed game from anywhere: the final position, both accuracies, and the way in. */
export function shareReview(g, rv, fens, list) {
  const me_ = g.color, a = Math.round(rv.acc[me_]), foe = g[me_ === "w" ? "black" : "white"], won = g.result === "1/2-1/2" || g.result === "*" ? null : (g.result === "1-0") === (me_ === "w"), last = list.at(-1);
  open({ text: () => "📈 " + t("I played with {n} accuracy. See how well you play on {app}.", { n: a + "%", app: CONFIG.name }), param: () => "", buttons: () => [[t("Play"), ""]],
    card: () => ({ tone: won ? "win" : won === null ? "tie" : "loss", title: t("{n} accuracy", { n: a + "%" }), sub: t("How well do you play?"), fen: fens.at(-1), flip: me_ === "b", last: last && [last.from, last.to], people: [{ ...mine(), note: String(g[me_ === "w" ? "white" : "black"].rating || ""), crown: won === true }, { letter: [...foe.name][0]?.toUpperCase() || "?", name: foe.name, note: String(foe.rating || ""), crown: won === false }], facts: [[t("Moves"), Math.ceil(list.length / 2)]] }) });
}
export const shareBot = (id) => { const b = botById(id), v = { bot: botName(b), r: b.rating, app: CONFIG.name }; open({ text: () => "♟️ " + t("I'm taking on {bot} ({r}) on {app}. Can you beat them?", v), param: () => "bot_" + id, buttons: () => [[t("Play {bot}", v), "bot_" + id]], card: () => ({ tone: "tie", title: t("Can you beat {bot}?", v), sub: CONFIG.name, fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", people: [{ bot: id, name: botName(b), note: String(b.rating) }] }) }); };
export const sharePuzzle = (p, pos, solved) => open({
  text: () => "🧩 " + t(pos.side === "w" ? "Can you solve this one? White to move, rated {n}." : "Can you solve this one? Black to move, rated {n}.", { n: p.rating }), param: () => pack.puzzle(p.id, me()), buttons: () => [[t("Solve it"), pack.puzzle(p.id, me())]],
  card: () => ({ tone: "puzzle", title: t(pos.side === "w" ? "White to move" : "Black to move"), sub: t(solved ? "I found it. Can you?" : "Can you find the best move?"), fen: pos.fen, flip: pos.side === "b", last: [pos.first.from, pos.first.to], people: [mine()], facts: [[t("Rating"), p.rating]] }),
});
export const shareRush = (kind, n, onClose) => { const k = pack.rush(kind, n, me()), label = kind === "s" ? t("No clock") : t("{n} minutes", { n: +kind }); open({ onClose, text: () => "⚡ " + t("I solved {n} in Puzzle rush on {app}. Beat that!", { n, app: CONFIG.name }), param: () => pack.rush(kind, n, me()), buttons: () => [[t("Beat my score"), k]], card: () => ({ tone: "gold", title: t("Puzzle rush"), sub: t("Beat that!"), big: { value: n, label: t("puzzles solved") }, pieces: ["n", "r", "q"], people: [mine()], facts: [[t("Time"), label]] }) }); };
export const shareStreak = (n) => open({ text: () => "🔥 " + t("Daily puzzle streak: {d}. Join me?", { d: t("{n} days", { n }) }), param: () => "daily", buttons: () => [[t("Solve today's puzzle"), "daily"]], card: () => ({ tone: "gold", title: t("Daily puzzle"), sub: t("One puzzle a day, the same for everyone."), big: { value: n, label: t("Daily puzzle streak") }, pieces: ["p", "n", "b"], people: [mine()], facts: [[t("Best"), store.profile.daily.best]] }) });
export const shareTitle = (i, name) => { const v = { x: name, app: CONFIG.name }; open({ text: () => "🏅 " + t("I earned the title {x} on {app}. Can you catch up?", v), param: () => "", buttons: () => [[t("Play"), ""]], card: () => ({ tone: "gold", title: name, sub: t("New title"), big: { value: store.profile.bot, label: t("Rating") }, pieces: i > 9 ? ["k", "q", "r"] : ["n", "b", "r"], people: [mine()], facts: [[t("Training steps"), store.profile.steps], [t("Puzzles"), store.profile.puzzle]] }) }); };
export const shareProfile = () => { const p = store.profile, r = rank(p.puzzle), kings = Object.keys(p.crowns).length; open({ text: () => "♟️ " + t("Play chess against bots that make human mistakes, solve puzzles and review your games."), param: () => "", buttons: () => [[t("Play"), ""]], card: () => ({ tone: "tie", title: me() ? t("{name} plays chess", { name: me() }) : CONFIG.name, sub: t("Come and play."), big: { value: p.bot, label: t("Rating") }, pieces: [r.piece, "q", "r"], people: [mine()], facts: [[t("Puzzles"), p.puzzle], [t("Beaten so far"), kings], [t("Best streak"), p.daily.best]] }) }); };

/* ---------- the sheet ---------- */
function open(it) {
  let mode = it.modes?.[0][0] || "", art = null, seq = 0; const text = () => it.alt?.(mode) || it.text(), param = () => it.param(mode), canFile = (() => { try { return !!navigator.canShare?.({ files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] }); } catch { return false; } })(), save = canFile || !tg.inside || rich(), pic = save; // a picture is shown only when it can really be sent or kept
  const s = sheet(`<h1>${t("Share")}</h1>${pic ? '<div class="shot"><img alt=""></div>' : '<div class="bubble"><p></p><b class="cut" dir="ltr"></b></div>'}${it.modes ? `<div id="mode">${seg("mode", it.modes, mode)}</div><p class="soft" id="note" style="font-size:14.5px;margin-top:8px">${it.note[mode]}</p>` : ""}
    <button class="btn gold big" data-a="send">${icon("send")}${t("Send in Telegram")}</button><div class="${tg.canStory() && save ? "trio3" : "duo"}">${tg.canStory() ? `<button class="btn" data-a="story">${icon("story")}<span>${t("Story")}</span></button>` : ""}<button class="btn" data-a="copy">${icon("copy")}<span>${t("Copy link")}</span></button>${save ? `<button class="btn" data-a="save">${icon("download")}<span>${t("Picture")}</span></button>` : ""}</div>
    ${tg.known() ? `<button class="namer" role="switch" aria-checked="${store.settings.shareName}" data-a="name"><span class="grow">${t("Show my first name")}</span><span class="sw"></span></button>` : ""}`, {
    mode: (v) => { mode = v; s.el.querySelectorAll('[data-a="mode"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v)); $("#note", s.el).textContent = it.note[v]; tg.haptic("select"); if (!pic) paint(); },
    name: (_, b) => { store.settings.shareName = !store.settings.shareName; store.saveSettings(); b.setAttribute("aria-checked", store.settings.shareName); tg.haptic("select"); paint(); },
    copy: () => tg.copy(tg.appLink(param())).then((ok) => { toast(t(ok ? "Link copied" : "Copying is blocked here")); if (ok) tg.haptic("success"); }),
    send: async (_, b) => {
      if (rich()) { const h = b.innerHTML; b.disabled = true; b.textContent = t("Preparing…"); try { const r = await upload(await jpeg(await art), { caption: text(), buttons: it.buttons() }); b.disabled = false; b.innerHTML = h; if (r.messageId && (await tg.sendCard(r.messageId))) { toast(t("Shared")); tg.haptic("success"); return closeSheet(); } if (r.messageId) return; } catch { b.disabled = false; b.innerHTML = h; } }
      tg.share(text(), param());
    },
    story: async (_, b) => { let url = new URL("assets/story.png", location.href).href; if (rich()) { b.disabled = true; try { url = (await upload(await jpeg(await drawCard(it.card(), true)))).url; } catch {} b.disabled = false; } tg.story(text(), url, param()); },
    save: async (_, b) => {
      const blob = await jpeg(await art), file = "brilliant-chess.jpg"; b.disabled = true;
      try { if (canFile) await navigator.share({ files: [new File([blob], file, { type: "image/jpeg" })] }); else if (tg.inside) tg.download((await upload(blob)).url, file); else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }
      catch (e) { if (e.name !== "AbortError") toast(t("The picture could not be saved.")); } b.disabled = false;
    },
  }, { cls: "share", onClose: () => { it.onClose?.(); } });
  const paint = () => { if (!pic) { $(".bubble p", s.el).textContent = text(); $(".bubble b", s.el).textContent = tg.appLink(param()); return; } const n = ++seq; art = drawCard(it.card()); art.then((cv) => { if (n === seq) $(".shot img", s.el).src = cv.toDataURL("image/jpeg", 0.8); }).catch(() => $(".shot", s.el)?.remove()); };
  paint();
}
async function upload(blob, card = {}) {
  const c = new AbortController(), wait = setTimeout(() => c.abort(), 12000), meta = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(card)))).replace(/=+$/, "");
  try { const r = await fetch(CONFIG.apiBase + "/v1/card", { method: "POST", headers: { "Content-Type": "image/jpeg", Authorization: "tma " + tg.initData(), "X-Card": meta }, body: blob, signal: c.signal, redirect: "error", referrerPolicy: "no-referrer" }); if (!r.ok) throw Error("card " + r.status); return await r.json(); } finally { clearTimeout(wait); }
}

/* ---------- arriving from a link ---------- */
/** Returns true when the link was understood and something was opened for it. */
export function arrive(param) {
  const k = unpack(param); if (!k) return false; const who = k.name ? esc(k.name) : t("A friend"), name = `<bdi>${who}</bdi>`;
  if (k.kind === "daily") nav.go("puzzle", { mode: "daily" }); else if (k.kind === "rush") nav.toTab("puzzles"); else if (k.kind === "bot") nav.go("setup", { bot: k.bot });
  else if (k.kind === "puzzle") { nav.go("puzzle", { mode: "single", id: k.id }); if (k.name) toast(t("{name} sent you this puzzle", { name: k.name })); }
  else if (k.kind === "beat") hello(`<p class="rate num" style="font-size:84px;margin:4px 0">${k.score}</p>`, t("{name} dares you", { name }), t("They solved {n} in Puzzle rush. Beat that!", { n: k.score }), t("Start"), async () => { if (await ads.gate("rush")) { closeSheet(); nav.go("rush", { kind: k.rush, beat: { name: k.name, score: k.score } }); } });
  else if (k.kind === "challenge") {
    const b = botById(k.bot), v = { name, bot: esc(botName(b)), n: k.moves }, run = () => { closeSheet(); nav.go("game", { game: { ...newGame(b, { color: k.color, tc: k.tc, assist: k.assist }), vs: { name: k.name, moves: k.moves, result: k.result } } }); };
    hello(`<div class="vs"><div>${botFace(k.bot)}<span class="cut">${esc(botName(b))}</span></div></div><p class="soft num">${t("Rating {n}", { n: b.rating })}, ${k.color === "w" ? t("you play White") : t("you play Black")}</p>`, t("{name} challenges you", { name }), k.result === "w" ? t("{name} beat {bot} in {n} moves. Can you do it faster?", v) : k.result === "d" ? t("{name} drew with {bot}. Can you win?", v) : t("{name} lost to {bot}. Can you win?", v), t("Accept the challenge"),
      () => (store.current()?.moves ? confirmSheet(t("Replace your current game?"), t("You have an unfinished game. Starting a new one discards it."), t("Start new game"), run) : run()));
  } else if (k.kind === "game") {
    const b = botById(k.bot), { fens } = replay(k.moves), her = { name: k.name || t("A friend"), rating: k.rating }, it = { name: b.name, rating: b.rating }, g = { id: "s" + [...param].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36), ts: Date.now(), mode: "import", color: k.color, moves: k.moves, result: k.result, reason: k.reason, white: k.color === "w" ? her : it, black: k.color === "w" ? it : her };
    hello(`<div class="peek">${miniBoard(fens.at(-1), k.color === "b")}</div><p class="soft num">${{ "1-0": "1–0", "0-1": "0–1" }[k.result] || "½–½"} ${reason(k.reason)}</p>`, t("{name} shared a game", { name }), t("Against {bot}, {n} moves", { bot: esc(botName(b)), n: Math.ceil(k.moves.split(" ").length / 2) }), t("Watch the game"), () => { store.saveGame(g); closeSheet(); nav.go("review", { id: g.id, watch: true }); });
  }
  return true;
}
const hello = (art, title, text, yes, f) => sheet(`<h1>${title}</h1>${art}<p style="font-weight:600">${text}</p><button class="btn gold big" data-a="yes">${yes}</button><button class="btn plain" data-a="close">${t("Not now")}</button>`, { yes: f }, { cls: "over", still: true });
