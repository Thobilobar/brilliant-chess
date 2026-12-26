/* Learns from games played elsewhere: looks through the newest ones quietly while the training page is open, so the
 * plan fits the player before they have played a single bot. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as im from "./imports.js"; import * as skills from "./skills.js"; import * as drills from "./drills.js"; import { reviewGame, replay } from "./review.js"; import { engine } from "./engine.js"; import { loadOpenings } from "./openings.js";
const MOST = 12; let job = null; const subs = new Set();
export const todo = () => im.connected().flatMap((s) => im.feed(s)?.games || []).sort((a, b) => b.ts - a.ts).slice(0, MOST).filter((g) => !skills.learned(g.id));
export const total = () => Math.min(MOST, im.connected().reduce((n, s) => n + (im.feed(s)?.games.length || 0), 0));
export const watch = (f) => { subs.add(f); return () => subs.delete(f); };
export const running = () => !!job;
export function stop() { job?.abort(); job = null; }
export async function run() {
  if (job) return; const a = (job = new AbortController());
  try {
    await loadOpenings().catch(() => {});
    for (const g of todo()) {
      if (a.signal.aborted) return; const { fens, list } = replay(g.moves, g.startFen), kept = await store.getReview(g.id), rv = kept?.moves?.length === list.length ? kept : await reviewGame(g, engine, { nodes: 30000, signal: a.signal, low: () => true });
      if (!rv || a.signal.aborted) return; if (rv !== kept) store.setReview(g.id, rv); skills.learn(g, fens, list, rv); drills.add(drills.fromReview(g, fens, list, rv)); subs.forEach((f) => f());
    }
  } catch {} finally { if (job === a) job = null; subs.forEach((f) => f()); }
}
