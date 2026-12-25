/* Brings in finished games from public Chess.com and Lichess profiles. The phone asks each site directly:
 * no password, no server of ours in between. Both answers are treated as untrusted text and rebuilt move by move.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../vendor/chess.js"; import * as store from "./store.js"; import { loadOpenings, openingOf } from "./openings.js";
export const SITES = { chesscom: "Chess.com", lichess: "Lichess" };
export const KEEP = 40;
const PATTERN = { chesscom: /^[\w-]{3,25}$/, lichess: /^[\w-]{2,30}$/ };
export const valid = (site, name) => !!PATTERN[site]?.test(name);
/** Reads a name, an @name or a profile address. Returns {site, name}; site is empty when the text does not say. */
export function whoIs(text) {
  const s = String(text || "").trim(), url = s.match(/^(?:https?:\/\/)?(?:www\.)?(chess\.com|lichess\.org)\/(?:@\/|member\/|players?\/|stats\/[^/]*\/[^/]*\/)?([\w-]+)/i);
  return url ? { site: url[1].toLowerCase() === "chess.com" ? "chesscom" : "lichess", name: url[2] } : { site: "", name: s.replace(/^@/, "") };
}
const fail = (code) => Object.assign(Error(code), { code });
async function ask(url, accept) {
  const c = new AbortController(), wait = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { Accept: accept }, credentials: "omit", referrerPolicy: "no-referrer", signal: c.signal });
    if (r.status === 404 || r.status === 410) throw fail("NOBODY"); if (r.status === 429) throw fail("BUSY"); if (!r.ok) throw fail("DOWN"); return await r.text();
  } catch (e) { throw e.code && isNaN(e.code) ? e : fail(navigator.onLine === false ? "OFFLINE" : "DOWN"); } finally { clearTimeout(wait); }
}
const rest = () => new Promise((ok) => setTimeout(ok)); // lets the screen breathe between games
const same = (a, b) => String(a || "").toLowerCase() === String(b).toLowerCase();
const seconds = (s) => { const [h, m, x] = s.split(":").map(Number); return Math.round((h * 3600 + m * 60 + x) * 10); };
function finish(o, moves, clk, fens) {
  if (moves.length < 2) return null; const book = !o.startFen && openingOf(fens); if (book) o.opening = book.name.split(":")[0];
  o.moves = moves.join(" "); if (clk?.length >= moves.length - 1 && clk.length) o.clk = clk.slice(0, moves.length); return store.cleanGame(o);
}
const LOST = { checkmated: "mate", resigned: "resign", timeout: "time" }, DREW = { agreed: "agreed", repetition: "repetition", stalemate: "stalemate", insufficient: "material", timevsinsufficient: "material", "50move": "fifty" };
/** One entry of a Chess.com monthly archive → a game record, or null when it is a variant or unreadable. */
export function fromChesscom(x, user) {
  try {
    if (!x || (x.rules && x.rules !== "chess") || typeof x.pgn !== "string" || x.pgn.length > 60000) return null;
    const ref = String(x.url || "").match(/\/game\/(live|daily)\/(\d{1,18})/); if (!ref) return null;
    const c = new Chess(); c.loadPgn(x.pgn); const h = c.getHeaders(), list = c.history({ verbose: true }), W = x.white || {}, B = x.black || {}, tc = String(x.time_control || "").match(/^(\d{1,5})(?:\+(\d{1,3}))?$/);
    const result = W.result === "win" ? "1-0" : B.result === "win" ? "0-1" : "1/2-1/2", why = result === "1-0" ? LOST[B.result] : result === "0-1" ? LOST[W.result] : DREW[W.result] || DREW[B.result];
    const o = { id: (ref[1] === "daily" ? "cd-" : "cc-") + ref[2], ts: (x.end_time || 0) * 1000, mode: "import", site: "chesscom", color: same(B.username, user) ? "b" : "w", result, reason: why || "", white: { name: W.username, rating: W.rating }, black: { name: B.username, rating: B.rating }, tc: tc && { base: +tc[1], inc: +(tc[2] || 0) } };
    if (h.FEN && h.FEN !== new Chess().fen()) o.startFen = h.FEN;
    return finish(o, list.map((m) => m.lan), tc && [...x.pgn.matchAll(/\[%clk (\d+:\d+:[\d.]+)\]/g)].map((m) => seconds(m[1])), list.map((m) => m.before).concat(list.at(-1)?.after || []));
  } catch { return null; }
}
const ENDS = { mate: "mate", resign: "resign", outoftime: "time", stalemate: "stalemate", insufficientMaterialClaim: "material" };
/** One line of a Lichess export → a game record, or null. */
export function fromLichess(x, user) {
  try {
    if (!x || !["standard", "fromPosition"].includes(x.variant) || typeof x.moves !== "string" || ["created", "started", "aborted", "noStart"].includes(x.status) || !/^\w{8,12}$/.test(x.id)) return null;
    const c = x.initialFen ? new Chess(x.initialFen) : new Chess(), lan = [], fens = [c.fen()]; for (const s of x.moves.split(" ").filter(Boolean)) { const m = c.move(s); lan.push(m.lan); fens.push(m.after); }
    const who = (p) => ({ name: p?.user?.name || (p?.aiLevel ? "Stockfish " + p.aiLevel : p?.name || "Anonymous"), rating: p?.rating || 0 }), result = x.winner === "white" ? "1-0" : x.winner === "black" ? "0-1" : "1/2-1/2";
    const o = { id: "li-" + x.id, ts: x.lastMoveAt || x.createdAt, mode: "import", site: "lichess", color: same(x.players?.black?.user?.id, user) ? "b" : "w", result, reason: (result === "1/2-1/2" && x.status === "outoftime" ? "material" : ENDS[x.status]) || "", white: who(x.players?.white), black: who(x.players?.black), tc: x.clock ? { base: x.clock.initial || 1, inc: x.clock.increment } : null };
    if (x.opening?.name) o.opening = x.opening.name.split(":")[0]; if (x.initialFen && x.variant === "fromPosition") o.startFen = x.initialFen;
    return finish(o, lan, x.clock && Array.isArray(x.clocks) ? x.clocks.map((n) => Math.round(n / 10)) : null, fens);
  } catch { return null; }
}
async function pull(site, user) {
  const out = [], u = encodeURIComponent(user.toLowerCase());
  if (site === "lichess") {
    const text = await ask(`https://lichess.org/api/games/user/${u}?max=${KEEP}&clocks=true&opening=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`, "application/x-ndjson");
    for (const l of text.split("\n")) { if (!l.trim()) continue; let x; try { x = JSON.parse(l); } catch { continue; } const g = fromLichess(x, user); if (g) out.push(g); if (out.length % 5 === 0) await rest(); }
    return out;
  }
  /* Chess.com files games by month and asks for one request at a time. */
  let months; try { months = JSON.parse(await ask(`https://api.chess.com/pub/player/${u}/games/archives`, "application/json")).archives; } catch (e) { throw e.code ? e : fail("DOWN"); }
  const wanted = (Array.isArray(months) ? months : []).map((m) => String(m).match(/\/(\d{4})\/(\d\d)$/)).filter(Boolean).slice(-4).reverse();
  for (const [, y, m] of wanted) {
    let list; try { list = JSON.parse(await ask(`https://api.chess.com/pub/player/${u}/games/${y}/${m}`, "application/json")).games; } catch (e) { if (out.length) break; throw e.code ? e : fail("DOWN"); }
    for (const x of (Array.isArray(list) ? list : []).reverse()) { const g = fromChesscom(x, user); if (g) out.push(g); if (out.length >= KEEP) return out; if (out.length % 5 === 0) await rest(); }
  }
  return out;
}

/* ---------- what is connected, and its latest games ---------- */
let feeds = null; const busy = {};
function all() { if (!feeds) { feeds = {}; const kept = store.read("feeds", {}); for (const s of Object.keys(SITES)) { const f = kept?.[s]; if (f && same(f.user, store.settings[s]) && Array.isArray(f.games)) feeds[s] = { user: f.user, at: +f.at || 0, games: f.games.map(store.cleanGame).filter(Boolean).slice(0, KEEP) }; } } return feeds; }
export const connected = () => Object.keys(SITES).filter((s) => store.settings[s]);
export const feed = (site) => { const f = all()[site]; return f && same(f.user, store.settings[site]) ? f : null; };
export const loading = (site) => !!busy[site];
/** Fetches the newest games. Resolves to how many were not there before. */
export function refresh(site, user = store.settings[site]) {
  return (busy[site] ||= (async () => {
    await loadOpenings().catch(() => {}); const got = await pull(site, user), old = same(all()[site]?.user, user) ? all()[site].games : [], ids = new Set(old.map((g) => g.id)), fresh = got.filter((g) => !ids.has(g.id));
    const now = new Map([...old, ...got].map((g) => [g.id, g])), games = [...now.values()].sort((a, b) => b.ts - a.ts).slice(0, KEEP);
    all()[site] = { user, at: Date.now(), games }; store.write("feeds", feeds); return { fresh: fresh.length, games };
  })().finally(() => { delete busy[site]; }));
}
/** Remembers the name only once the site has answered for it. */
export async function connect(site, user) { const r = await refresh(site, user); store.settings[site] = user; store.saveSettings(); return r; }
export function disconnect(site) { store.settings[site] = ""; store.saveSettings(); delete all()[site]; store.write("feeds", feeds); }
export const stale = (site) => Date.now() - (feed(site)?.at || 0) > 10 * 60000;
export const original = (g) => (g.site === "lichess" ? "https://lichess.org/" + g.id.slice(3) : g.site === "chesscom" ? `https://www.chess.com/game/${g.id.startsWith("cd-") ? "daily" : "live"}/${g.id.slice(3)}` : "");
