/* Thin UCI client around Stockfish 19 lite, single-threaded so it runs on GitHub Pages
 * without special headers. SPDX-License-Identifier: GPL-3.0-or-later */
const PATH = "vendor/stockfish/stockfish-19-lite-single.js";
/** A phone with little memory or few cores gets lighter settings everywhere. */
export const SMALL = (globalThis.navigator?.deviceMemory || 4) <= 2 || (globalThis.navigator?.hardwareConcurrency || 8) <= 2;
export class Engine {
  constructor(make) { this.make = make || (() => new Worker(PATH)); this.waiting = []; this.busy = false; this.job = null; this.rest = null; }
  start() {
    return (this.ready ||= new Promise((ok, no) => {
      const t = setTimeout(() => fail(Error("The engine did not start.")), 60000);
      const fail = (e) => { clearTimeout(t); clearInterval(this.watch); this.ready = null; this.up = false; const j = this.job; this.job = null; j?.no(e); try { this.w?.terminate(); } catch {} no(e); };
      try { this.w = this.make(); } catch (e) { return fail(e); }
      this.fail = fail; this.w.onerror = (e) => { e.preventDefault?.(); fail(Error("The engine could not load. Connect once to download it.")); };
      this.w.onmessage = (e) => { const l = String(e.data?.data ?? e.data); this.quiet = 0; if (l === "uciok") this.send("setoption name Hash value " + (SMALL ? 16 : 32)), this.send("isready"); else if (l === "readyok" && !this.up) { this.up = true; clearTimeout(t); ok(); } else this.line(l); };
      this.send("uci");
    }));
  }
  send(s) { this.w.postMessage(s); }
  /* A phone can stop a worker without a word, for example after a long time in the background. Silence for 30 seconds of
   * visible waiting means it is gone: the job fails, and the next one starts a new engine. */
  guard() { clearInterval(this.watch); this.quiet = 0; this.watch = setInterval(() => { if (!this.job) return void clearInterval(this.watch); if (globalThis.document?.hidden) return; if (++this.quiet > 5) this.fail?.(Error("The engine stopped answering.")); }, 5000); this.watch.unref?.(); }
  line(l) {
    const j = this.job; if (!j) return;
    if (l.startsWith("info") && l.includes(" pv ") && !/bound/.test(l)) {
      const g = (k) => +(l.match(new RegExp(` ${k} (-?\\d+)`)) || [])[1], i = (g("multipv") || 1) - 1, mate = g("mate");
      j.lines[i] = { depth: g("depth"), cp: g("cp"), mate: Number.isNaN(mate) ? null : mate, pv: l.split(" pv ")[1].trim().split(" ") };
      j.info?.(j.lines.filter(Boolean));
    } else if (l.startsWith("bestmove")) { this.job = null; j.ok({ best: l.split(" ")[1], lines: j.lines.filter(Boolean) }); }
  }
  /** {fen, nodes|depth|movetime, multipv, only:[uci], info, fresh, signal, low} → {best, lines} from the side to move's view.
   * low: a function that says whether this is background work. Background work waits for everything else, and if the player
   * needs the engine while it runs, that one position is put back and searched again later. */
  go(o) {
    return new Promise((ok, no) => {
      this.waiting.push({ ok, no, info: o.info, o }); o.signal?.addEventListener("abort", () => { if (this.job?.o === o) this.send("stop"); else this.pump(); }, { once: true });
      if (this.job && !this.job.cut && this.job.o.low?.() && !o.low?.()) { this.job.cut = true; this.send("stop"); }
      this.pump();
    });
  }
  /* The next piece of work: first whatever the player is waiting for, then the background, unless it is told to rest. */
  async pump() {
    this.waiting = this.waiting.filter((j) => !j.o.signal?.aborted || (j.ok(null), false)); if (this.busy) return;
    let i = this.waiting.findIndex((j) => !j.o.low?.()); if (i < 0 && !this.rest?.()) i = 0; const job = this.waiting[i]; if (!job) return;
    this.waiting.splice(i, 1); this.busy = true; const { o } = job, back = o.low?.() || false, free = () => { this.busy = false; this.pump(); }, later = () => { this.waiting.unshift(job); free(); };
    try { await this.start(); } catch (e) { job.no(e); return free(); }
    if (o.signal?.aborted) { job.ok(null); return free(); }
    if (back && this.waiting.some((j) => !j.o.low?.())) return later(); // someone asked while the engine was starting
    const cur = (this.job = { o, lines: [], info: job.info, cut: false, ok: (r) => { if (cur.cut && !o.signal?.aborted) return later(); job.ok(r); free(); }, no: (e) => { job.no(e); free(); } }); this.guard();
    if (o.fresh) this.send("ucinewgame");
    this.send(`setoption name MultiPV value ${o.multipv || 1}`);
    this.send("position fen " + o.fen);
    this.send("go" + (o.nodes ? " nodes " + o.nodes : "") + (o.depth ? " depth " + o.depth : "") + (o.movetime ? " movetime " + o.movetime : "") + (o.only?.length ? " searchmoves " + o.only.join(" ") : ""));
  }
  /** Frees its memory when there is nothing to do. The next question starts it again. */
  sleep() { if (this.busy || this.waiting.length || !this.up) return false; clearInterval(this.watch); try { this.w.terminate(); } catch {} this.w = null; this.ready = null; this.up = false; return true; }
  stop() { if (this.job) this.send("stop"); }
}
export const engine = new Engine();
/** Expected score 0-100 from centipawns (the widely published logistic fit to real games). */
export const winPct = (l) => (l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, l.cp)))));
export const flipLine = (l) => ({ ...l, cp: l.cp == null || Number.isNaN(l.cp) ? null : -l.cp, mate: l.mate == null ? null : -l.mate });
export const evalText = (l) => (l.over ? l.over : l.mate != null ? (l.mate < 0 ? "−" : "") + "M" + Math.abs(l.mate) : (l.cp > 4 ? "+" : l.cp < -4 ? "−" : "") + (Math.abs(l.cp) / 100).toFixed(1));
