/* Thin UCI client around Stockfish 19 lite, single-threaded so it runs on GitHub Pages
 * without special headers. SPDX-License-Identifier: GPL-3.0-or-later */
const PATH = "vendor/stockfish/stockfish-19-lite-single.js";
export class Engine {
  constructor(make) { this.make = make || (() => new Worker(PATH)); this.queue = Promise.resolve(); this.job = null; }
  start() {
    return (this.ready ||= new Promise((ok, no) => {
      const t = setTimeout(() => fail(Error("The engine did not start.")), 60000);
      const fail = (e) => { clearTimeout(t); this.ready = null; try { this.w?.terminate(); } catch {} no(e); };
      try { this.w = this.make(); } catch (e) { return fail(e); }
      this.w.onerror = (e) => { e.preventDefault?.(); this.job?.no(Error("Engine error")); fail(Error("The engine could not load. Connect once to download it.")); };
      this.w.onmessage = (e) => { const l = String(e.data?.data ?? e.data); if (l === "uciok") this.send("setoption name Hash value 32"), this.send("isready"); else if (l === "readyok" && !this.up) { this.up = true; clearTimeout(t); ok(); } else this.line(l); };
      this.send("uci");
    }));
  }
  send(s) { this.w.postMessage(s); }
  line(l) {
    const j = this.job; if (!j) return;
    if (l.startsWith("info") && l.includes(" pv ") && !/bound/.test(l)) {
      const g = (k) => +(l.match(new RegExp(` ${k} (-?\\d+)`)) || [])[1], i = (g("multipv") || 1) - 1, mate = g("mate");
      j.lines[i] = { depth: g("depth"), cp: g("cp"), mate: Number.isNaN(mate) ? null : mate, pv: l.split(" pv ")[1].trim().split(" ") };
      j.info?.(j.lines.filter(Boolean));
    } else if (l.startsWith("bestmove")) { this.job = null; j.ok({ best: l.split(" ")[1], lines: j.lines.filter(Boolean) }); }
  }
  /** {fen, nodes|depth|movetime, multipv, only:[uci], info, fresh, signal} → {best, lines} from the side to move's view */
  go(o) {
    const run = async () => {
      if (o.signal?.aborted) return null;
      await this.start();
      return new Promise((ok, no) => {
        this.job = { ok, no, lines: [], info: o.info };
        o.signal?.addEventListener("abort", () => this.job && this.send("stop"), { once: true });
        if (o.fresh) this.send("ucinewgame");
        this.send(`setoption name MultiPV value ${o.multipv || 1}`);
        this.send("position fen " + o.fen);
        this.send("go" + (o.nodes ? " nodes " + o.nodes : "") + (o.depth ? " depth " + o.depth : "") + (o.movetime ? " movetime " + o.movetime : "") + (o.only?.length ? " searchmoves " + o.only.join(" ") : ""));
      });
    };
    const p = this.queue.then(run); this.queue = p.catch(() => {}); return p;
  }
  stop() { if (this.job) this.send("stop"); }
}
export const engine = new Engine();
/** Expected score 0-100 from centipawns (the widely published logistic fit to real games). */
export const winPct = (l) => (l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, l.cp)))));
export const flipLine = (l) => ({ ...l, cp: l.cp == null || Number.isNaN(l.cp) ? null : -l.cp, mate: l.mate == null ? null : -l.mate });
export const evalText = (l) => (l.over ? l.over : l.mate != null ? (l.mate < 0 ? "−" : "") + "M" + Math.abs(l.mate) : (l.cp > 4 ? "+" : l.cp < -4 ? "−" : "") + (Math.abs(l.cp) / 100).toFixed(1));
