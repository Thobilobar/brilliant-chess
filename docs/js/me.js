/* What the app knows about this player, in one place, worked out from what they do and never from anything outside the app.
 * Used for one thing: to offer what fits right now. Nobody is pushed, nothing is taken away, and a wish outweighs a guess.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as log from "./log.js";
const HOUR = 3600e3;
/** 0: has not really begun, 1: the first few games, 2: at home here. The Home screen grows with it. */
export function stage(p = store.profile) { const n = p.botGames + p.puzzleDone / 8 + p.steps / 2 + store.games.length / 2; return n < 1 ? 0 : n < 5 ? 1 : 2; }
/** Called once at every start. Returns how many whole days the player was away, 0 for the first visit of all. */
export function arrive(now = Date.now()) {
  const m = store.read("me", {}), day = store.dayKey(now), last = /^\d{4}-\d\d-\d\d$/.test(m.day) ? m.day : ""; let n = 0; if (last && last < day) { const [y, a, d] = last.split("-").map(Number); n = Math.max(0, Math.round((new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate(), 12) - new Date(y, a - 1, d, 12)) / 864e5) - 1); }
  if (last !== day) store.write("me", { ...m, day, gone: n, said: {} }); return n;
}
export const away = () => store.read("me", {}).gone || 0;
const won = (g) => (g.result === "1/2-1/2" ? 0.5 : (g.result === "1-0") === (g.color === "w") ? 1 : 0);
/** How the latest games against bots went: -3 means three losses in a row, 4 four wins. Old results do not count. */
export function run(games = store.games, now = Date.now(), hours = 20) { let n = 0; for (const g of games) { if (!g.bot || g.task || g.result === "*") continue; if (now - g.ts > hours * HOUR) break; const s = won(g); if (s === 0.5 || (n && Math.sign(n) !== (s ? 1 : -1))) break; n += s ? 1 : -1; } return n; }
/** How far the next opponent moves away from the player's rating: gentler after a hard run, bolder after a good one. */
export const lean = (n = run()) => (n <= -2 ? Math.max(-3, n + 1) * 90 : n >= 3 ? Math.min(3, n - 2) * 50 : 0);

/* What the player keeps skipping is offered less, and comes back by itself after a while: tastes change. [done, skipped] */
export function taste(kind, did) { const t = store.read("taste", {}), x = Array.isArray(t[kind]) ? t[kind] : [0, 0]; if (did) { x[0]++; x[1] = Math.max(0, x[1] - 1); } else x[1]++; t[kind] = x.map((n) => Math.min(99, n)); store.write("taste", t); }
export const dislikes = (kind) => { const x = store.read("taste", {})[kind]; return Array.isArray(x) && x[1] >= 2 && x[1] > x[0]; };
/** A new chapter: every dislike fades a little. */
export function fade() { const t = store.read("taste", {}); for (const k of Object.keys(t)) if (Array.isArray(t[k]) && t[k][1] > 0) t[k] = [t[k][0], t[k][1] - 0.5]; store.write("taste", t); }

/** One sentence for the Home screen, when there is something worth saying. { k, n } or null. Each only once a day. */
export function word({ quests = false, tomorrow = 0 } = {}) {
  const m = store.read("me", {}), said = m.said || {}, n = run(), today = log.on(store.dayKey()), done = today[0] + today[1] + today[3];
  const l = [[away() >= 14 && done < 1, "long"], [away() >= 3 && done < 1, "back"], [n <= -3, "tough"], [n >= 3, "hot", n], [quests, "done", tomorrow]]; const x = l.find(([ok, k]) => ok && !said[k]); return x ? { k: x[1], n: x[2] || 0 } : null;
}
export const heard = (k) => { const m = store.read("me", {}); store.write("me", { ...m, said: { ...m.said, [k]: 1 } }); };
