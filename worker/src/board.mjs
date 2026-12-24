/* Weekly puzzle rush board and daily puzzle numbers, kept in D1. SPDX-License-Identifier: GPL-3.0-or-later
 * Scores come from phones, so they are checked for plausibility, not proven: a run must be announced when it starts,
 * is worth one score, and cannot be faster than a person can move. Do not attach prizes to it. */
export const week = (t) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const y = d.getUTCFullYear(); return `${y}-W${String(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0")}`; };
const KIND = /^[35s]$/, ID = /^[0-9a-f-]{36}$/, tidy = (s) => String(s || "").replace(/[\p{C}\p{Zl}\p{Zp}<>@/\\:.]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 24) || "Player";
const bad = [{ error: "Invalid request", code: "INVALID" }, 400];
/* the raw data has passed the signature check before this is called */
export const nameOf = (raw) => { try { return tidy(JSON.parse(new URLSearchParams(raw).get("user")).first_name); } catch { return "Player"; } };
const hot = new Map(); // the top list, remembered for 20 seconds per server
export const BOARD = {
  async run(i, { ledger }) { if (!KIND.test(i.kind)) return bad; const r = await ledger("run", { kind: i.kind }); return [r.data, r.status]; },
  async score(i, x) {
    if (!ID.test(i.runId) || !Number.isInteger(i.score) || i.score < 1 || i.score > 200) return bad;
    const r = await x.ledger("score", { runId: i.runId, score: i.score }); if (r.status !== 200) return [r.data, r.status];
    await x.db.prepare("INSERT INTO rush (week, kind, uid, name, score, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (week, kind, uid) DO UPDATE SET name = ?4, score = ?5, at = ?6 WHERE ?5 > score").bind(week(x.now), r.data.kind, Number(x.uid), x.name, i.score, x.now).run();
    hot.clear(); return BOARD.board({ kind: r.data.kind }, x);
  },
  async board(i, { db, uid, now }) {
    if (!KIND.test(i.kind)) return bad; const w = week(now), key = w + i.kind; let t = hot.get(key);
    if (!t || now - t.at > 20000) { const { results } = await db.prepare("SELECT uid, name, score FROM rush WHERE week = ? AND kind = ? ORDER BY score DESC, at LIMIT 50").bind(w, i.kind).all(); hot.set(key, (t = { at: now, rows: results })); }
    const at = t.rows.findIndex((r) => r.uid === Number(uid)); let me = at >= 0 ? { rank: at + 1, score: t.rows[at].score } : null;
    if (!me && t.rows.length >= 50) { const mine = await db.prepare("SELECT score, at FROM rush WHERE week = ? AND kind = ? AND uid = ?").bind(w, i.kind, Number(uid)).first(); if (mine) { const n = await db.prepare("SELECT COUNT(*) AS n FROM (SELECT 1 FROM rush WHERE week = ?1 AND kind = ?2 AND (score > ?3 OR (score = ?3 AND at < ?4)) LIMIT 2000)").bind(w, i.kind, mine.score, mine.at).first(); me = { rank: n.n + 1, score: mine.score }; } }
    return [{ week: w, top: t.rows.map((r) => ({ name: r.name, score: r.score, me: r.uid === Number(uid) })), me }, 200]; // no player IDs leave the server
  },
  async leave(i, { db, uid }) { await db.prepare("DELETE FROM rush WHERE uid = ?").bind(Number(uid)).run(); hot.clear(); return [{ ok: true }, 200]; },
  async daily(i, { ledger, db, now }) {
    if (!/^\d{4}-\d\d-\d\d$/.test(i.day) || !(Math.abs(Date.parse(i.day + "T12:00Z") - now) < 36 * 36e5) || typeof i.first !== "boolean") return bad;
    const r = await ledger("daily", { day: i.day }); if (r.status !== 200) return [r.data, r.status];
    if (r.data.fresh) await db.prepare("INSERT INTO daily (day, players, first) VALUES (?1, 1, ?2) ON CONFLICT (day) DO UPDATE SET players = players + 1, first = first + ?2").bind(i.day, i.first ? 1 : 0).run();
    return [(await db.prepare("SELECT players, first FROM daily WHERE day = ?").bind(i.day).first()) || { players: 0, first: 0 }, 200];
  },
};
export async function sweep(db, now) { await db.batch([db.prepare("DELETE FROM rush WHERE week < ?").bind(week(now - 56 * 864e5)), db.prepare("DELETE FROM daily WHERE day < ?").bind(new Date(now - 60 * 864e5).toISOString().slice(0, 10))]); }
