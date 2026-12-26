/* Game reviews, one after another, whether or not anybody is looking. The review on the screen goes first and at full
 * speed. Everything else runs in the background: it gives way whenever the player needs the engine, rests during a clocked
 * game on a small phone, keeps its answers when the app is closed, and says so when a review is ready.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as drills from "./drills.js"; import { hit } from "./quests.js"; import { Engine, engine, SMALL } from "./engine.js"; import { reviewGame, replay, DEPTHS } from "./review.js"; import { loadOpenings } from "./openings.js";
const MOST = 20, cores = globalThis.navigator?.hardwareConcurrency || 2, memory = globalThis.navigator?.deviceMemory || 4, small = SMALL;
/* Somebody who watches should not wait for ever on a slow phone; unseen, a review takes the time it needs. */
const PATIENCE = { 40000: 350, 120000: 800, 500000: 3000 };
/* jobs: {id, nodes, bg, warm} in order. bg: the player asked for it to go on unseen; warm: only a head start, nobody asked. */
let jobs = [], cur = null, eyes = "", calm = false, retry = 0; const subs = new Set(), fresh = new Set(), parts = new Map();
export const watch = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = (e) => subs.forEach((f) => f(e));
const game = (id) => store.games.find((g) => g.id === id), nodesOf = () => (DEPTHS[store.settings.depth] || DEPTHS.standard).nodes;
const keep = () => store.write("queue", jobs.filter((j) => j.bg).map((j) => ({ id: j.id, nodes: j.nodes })));
/* Two engines at once is for the screen in front of the player, and only on phones with cores and memory to spare. */
let second = null, doze = 0; const spare = () => (cur && eyes === cur.id && cores >= 4 && memory >= 3 ? (second ||= new Engine()) : null);
const low = () => !cur || eyes !== cur.id;

/* What has been worked out so far, so that nothing is done twice. Lines are cut short: a review never reads further. */
const slim = (r) => r && { ...(r.over ? { over: true, lost: r.lost } : { best: r.best }), lines: r.lines.slice(0, 2).map((l) => ({ depth: l.depth, cp: l.cp, mate: l.mate, pv: l.pv.slice(0, 12) })) };
const line = (l) => l && (Number.isFinite(l.cp) || Number.isFinite(l.mate)) && Array.isArray(l.pv) && l.pv.every((u) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u));
const sound = (r) => !!r && Array.isArray(r.lines) && r.lines.length > 0 && r.lines.every(line) && (r.over === true || /^[a-h][1-8]/.test(r.best));
function part(id, nodes, moves) {
  let p = parts.get(id); if (!p) { const s = store.read("partial", {})[id]; p = s && Array.isArray(s.raw) ? { ...s, raw: s.raw.map((r) => (sound(r) ? r : undefined)) } : null; }
  if (!p || p.nodes !== nodes || p.moves !== moves) p = { nodes, moves, raw: [] }; parts.set(id, p); return p;
}
function stash(id) { const p = parts.get(id); if (!p) return; const all = Object.entries(store.read("partial", {})).filter(([k]) => k !== id).slice(-2); store.write("partial", Object.fromEntries([...all, [id, { ...p, raw: Array.from(p.raw, (r) => slim(r) || null) }]])); }
function forget(id) { parts.delete(id); const all = store.read("partial", {}); if (all[id]) { delete all[id]; store.write("partial", all); } }

/** What a finished review brings with it, once: the quest, the practice deck, the accuracy in the list. */
export function credit(g, rv) {
  if (!g.acc) hit("review"); if (!g.two) { const { fens, list } = replay(g.moves, g.startFen); drills.add(drills.fromReview(g, fens, list, rv)); }
  g.acc = rv.acc; if (rv.opening) g.opening = rv.opening.name.split(":")[0]; store.saveGame(g);
}
async function run() {
  if (cur) return; const j = jobs.find((x) => x.id === eyes) || jobs.find((x) => !x.warm) || jobs[0]; if (!j) return;
  const g = game(j.id); if (!g) { jobs = jobs.filter((x) => x !== j); keep(); return run(); }
  const me = (cur = { ...j, stop: new AbortController(), share: 0, pace: 0, at: performance.now() }), p = part(j.id, j.nodes, g.moves), total = g.moves.split(" ").filter(Boolean).length + 1; let saved = performance.now(), rv = null, bad = null; me.share = p.raw.filter(Boolean).length / (total + 1); me.left = total - p.raw.filter(Boolean).length;
  tell({ id: j.id, start: true });
  try {
    await loadOpenings().catch(() => {});
    rv = await reviewGame(g, engine, { nodes: j.nodes, helper: spare, low, raw: p.raw, most: PATIENCE[j.nodes], signal: me.stop.signal, onProgress: (i, t, w, fen, move) => {
      if (cur !== me) return; const now = performance.now(), took = now - me.at; me.at = now; if (took < 60000 && move) me.pace = me.pace ? me.pace * 0.85 + took * 0.15 : took;
      me.left = t - i; me.share = (i + 1) / (t + 2); tell({ id: j.id, share: me.share, w, fen, move }); if (now - saved > 6000) { saved = now; stash(j.id); }
    } });
  } catch (e) { bad = e; }
  cur = null; clearTimeout(doze); doze = setTimeout(() => second?.sleep(), 20000); const now = jobs.find((x) => x.id === j.id);
  if (rv) {
    jobs = jobs.filter((x) => x.id !== j.id); keep(); store.setReview(j.id, rv); forget(j.id); const live = game(j.id); if (now && !now.warm && live) credit(live, rv);
    if (now?.bg && eyes !== j.id) fresh.add(j.id); tell({ id: j.id, done: rv, bg: !!now?.bg && eyes !== j.id });
  } else { stash(j.id); if (bad) { if (!now?.bg || eyes === j.id) jobs = jobs.filter((x) => x.id !== j.id); tell({ id: j.id, error: bad }); if (jobs.length && ++retry > 3) return; } } // no engine: try again later, not for ever
  if (rv) retry = 0; if (bad) setTimeout(run, 15000); else run();
}
/* Something else should be at work now: let go of the current game. Its answers stay. */
function turn() { const want = jobs.find((x) => x.id === eyes) || jobs.find((x) => !x.warm) || jobs[0]; if (cur && want?.id !== cur.id) cur.stop.abort(); else if (!cur) run(); engine.pump(); }

/** The review screen opens a game: it goes first, now. again: search deeper than before. */
export function look(id, nodes = nodesOf()) { eyes = id; retry = 0; const j = jobs.find((x) => x.id === id); if (j) { j.warm = false; if (j.nodes !== nodes) { j.nodes = nodes; if (cur?.id === id) cur.stop.abort(); } else if (cur?.id === id && spare()) cur.stop.abort(); } else jobs.unshift({ id, nodes }); turn(); }
/** The screen closes. stay: carry on in the background. */
export function away(id, stay) { if (eyes === id) eyes = ""; const j = jobs.find((x) => x.id === id); if (j) { if (stay) j.bg = true; else if (!j.bg) jobs = jobs.filter((x) => x !== j); } keep(); turn(); tell({ id }); }
export function add(id) { const j = jobs.find((x) => x.id === id); if (j) { j.bg = true; j.warm = false; } else { if (jobs.length >= MOST || !game(id)) return false; jobs.push({ id, nodes: nodesOf(), bg: true }); } keep(); retry = 0; turn(); tell({ id }); return true; }
export function cancel(id) { jobs = jobs.filter((x) => x.id !== id); fresh.delete(id); keep(); turn(); tell({ id }); }
/** A head start while the result card is still open. It ends with the card unless the player asks for the review. */
export function warm(id) { if (SMALL || jobs.length || !game(id) || game(id).acc) return; jobs.push({ id, nodes: nodesOf(), warm: true }); turn(); }
export function cool(id) { if (jobs.some((x) => x.id === id && x.warm)) cancel(id); }
/** null, or how far a game is: {at: "run" | "wait", share, secs, rest} */
export function status(id) { const j = jobs.find((x) => x.id === id && !x.warm); if (!j) return null; const on = cur?.id === id; return { at: on ? "run" : "wait", share: on ? cur.share : 0, secs: on && cur.pace ? Math.ceil((cur.left * cur.pace) / 1000) : 0, rest: on && resting() }; }
export const list = () => jobs.filter((x) => x.bg).map((x) => x.id);
export const ready = () => [...fresh];
export const saw = (id) => { if (fresh.delete(id)) tell({ id }); };
/** A clocked game on a small phone gets the whole phone. */
export function hush(on) { calm = on; if (!on) engine.pump(); tell({}); }
const resting = () => calm && small;
engine.rest = resting;
/** At start: whatever was still waiting when the app was closed. */
export function resume() {
  const l = store.read("queue", []); for (const x of Array.isArray(l) ? l.slice(0, MOST) : []) if (game(x?.id) && Object.values(DEPTHS).some((d) => d.nodes === x.nodes) && !jobs.some((j) => j.id === x.id)) jobs.push({ id: x.id, nodes: x.nodes, bg: true }); if (jobs.length) turn();
  store.onSave((what) => { if (what.startsWith("ungame:")) { const id = what.slice(7); forget(id); if (jobs.some((j) => j.id === id) || fresh.has(id)) cancel(id); } });
  addEventListener("online", () => { retry = 0; run(); });
}
