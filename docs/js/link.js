/* What a shared link carries. Everything is packed into Telegram's start parameter (letters, digits, - and _), so
 * no server is needed: the link itself holds the challenge, the puzzle or the whole game.
 * Links come from strangers. unpack() returns only checked values, or null. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../vendor/chess.js"; import { BOTS } from "./bots.js";
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", END = ["", "mate", "resign", "time", "stalemate", "repetition", "material", "fifty", "agreed"];
export const TCS = ["", "1800+0", "900+10", "600+0", "300+3", "180+0"]; // order is part of the link format: only ever add to the end
const n36 = (n, w) => Math.max(0, Math.min(36 ** w - 1, Math.round(n) || 0)).toString(36).padStart(w, "0"), i36 = (s) => (/^[0-9a-z]+$/.test(s) ? parseInt(s, 36) : NaN);
/* A name is a label, never an advert: no links, handles or line breaks. */
export const tidyName = (s) => String(s || "").replace(/[\p{C}\p{Zl}\p{Zp}<>@/\\:.]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 24);
const enc = (s, max) => { const e = new TextEncoder(); let t = [...tidyName(s)]; while (e.encode(t.join("")).length > max) t.pop(); return btoa(String.fromCharCode(...e.encode(t.join("").trim()))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""); };
const dec = (s) => { try { return tidyName(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))); } catch { return ""; } };
const sum = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 4096; return A[h >> 6] + A[h & 63]; };
const legal = (c) => c.moves({ verbose: true }).map((m) => m.lan).sort();
/* One character per move: its place in the sorted list of legal moves. "_" starts a three-character move past the 63rd. */
function packMoves(moves) { const c = new Chess(); let s = ""; for (const u of moves.split(" ").filter(Boolean)) { const i = legal(c).indexOf(u); if (i < 0) return null; s += i < 63 ? A[i] : "_" + A[(i - 63) >> 6] + A[(i - 63) & 63]; c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } return s; }
function openMoves(s) {
  const c = new Chess(), out = [];
  for (let k = 0; k < s.length; k++) { let i = A.indexOf(s[k]); if (i === 63) { i = 63 + A.indexOf(s[k + 1]) * 64 + A.indexOf(s[k + 2]); k += 2; } const u = legal(c)[i]; if (!u || out.length > 600) return null; out.push(u); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); }
  return out.length ? out.join(" ") : null;
}
const bot36 = (id) => n36(id.length, 1) + id, readBot = (s) => { const n = i36(s[0]), id = s.slice(1, 1 + n); return BOTS.some((b) => b.id === id) ? [id, s.slice(1 + n)] : null; };
const outcome = (g) => (g.result === "1/2-1/2" ? "d" : (g.result === "1-0") === (g.color === "w") ? "w" : "l");

export const pack = {
  /* at most 64 characters, so it survives even the strictest Telegram client */
  challenge: (g, name) => `c1${outcome(g)}${g.color}${g.coach ? 2 : g.assist ? 1 : 0}${n36(Math.ceil(g.moves.split(" ").filter(Boolean).length / 2), 2)}${Math.max(0, TCS.indexOf(g.tc ? `${g.tc.base}+${g.tc.inc}` : ""))}${bot36(g.bot)}${enc(name, 27)}`,
  /** The whole game, or null when it is too long for a link. */
  game(g, name) { if (g.startFen || !g.bot) return null; const m = packMoves(g.moves), who = enc(name, 27); if (!m) return null; const s = `g1${outcome(g)}${g.color}${END.indexOf(g.reason)}${n36(g[g.color === "w" ? "white" : "black"].rating, 3)}${bot36(g.bot)}${n36(who.length, 2)}${who}${m}`; return s.length > 440 ? null : s + sum(s); },
  rush: (kind, score, name) => `r1${kind}${n36(score, 2)}${enc(name, 27)}`,
  puzzle: (id, name) => `q1${n36(id.length, 1)}${id}${enc(name, 27)}`,
};
export function unpack(s) {
  if (typeof s !== "string" || !/^[\w-]{1,480}$/.test(s)) return null; let m;
  if (s === "daily" || s === "rush") return { kind: s };
  if ((m = /^p_([\w-]{4,8})$/.exec(s))) return { kind: "puzzle", id: m[1], name: "" };
  if ((m = /^bot_([a-z]{2,12})$/.exec(s))) return BOTS.some((b) => b.id === m[1]) ? { kind: "bot", bot: m[1] } : null;
  if ((m = /^q1([4-8])(.+)$/.exec(s))) return m[2].length >= +m[1] ? { kind: "puzzle", id: m[2].slice(0, +m[1]), name: dec(m[2].slice(+m[1])) } : null;
  if ((m = /^r1([35s])([0-9a-z]{2})(.*)$/.exec(s))) return { kind: "beat", rush: m[1], score: i36(m[2]), name: dec(m[3]) };
  if ((m = /^c1([wdl])([wb])([012])([0-9a-z]{2})([0-5])(.+)$/.exec(s))) { const b = readBot(m[6]); return b && { kind: "challenge", result: m[1], color: m[2], assist: m[3], moves: i36(m[4]), tc: TCS[+m[5]], bot: b[0], name: dec(b[1]) }; }
  if ((m = /^g1([wdl])([wb])([0-8])([0-9a-z]{3})(.+)$/.exec(s))) {
    if (sum(s.slice(0, -2)) !== s.slice(-2)) return null; const b = readBot(m[5].slice(0, -2)); if (!b) return null; const n = i36(b[1].slice(0, 2)), moves = openMoves(b[1].slice(2 + n)); if (!moves) return null;
    return { kind: "game", result: m[1] === "d" ? "1/2-1/2" : (m[1] === "w") === (m[2] === "w") ? "1-0" : "0-1", color: m[2], reason: END[+m[3]], rating: Math.min(4000, i36(m[4])), bot: b[0], name: dec(b[1].slice(2, 2 + n)), moves };
  }
  return null;
}
