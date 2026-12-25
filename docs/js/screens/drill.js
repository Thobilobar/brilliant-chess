/* Practising the player's own mistakes: one game's (gid), or everything that is due. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, bar, esc, pieceImg } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr } from "../i18n.js"; import { back, go, toTab } from "../nav.js";
import { Board } from "../board.js"; import { engine } from "../engine.js"; import { split, pvSan, replay } from "../review.js"; import { play, moveSound } from "../sound.js"; import * as drills from "../drills.js"; import { badgeSVG } from "../art.js"; import * as T from "../train.js"; import { run as onward } from "./train.js";
export function drill(root, { gid, train }) {
  let queue = [], total = 0, k = 0, d = null, done = false, missed = false, hint = 0, dead = false, seq = 0, right = 0, busy = false;
  root.classList.add("play"); root.innerHTML = `${bar(tr(gid ? "Learn from your mistakes" : "Fix your mistakes"), '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="ct" dir="ltr"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="dots"></div></div><div class="tools"></div>`;
  const board = new Board($("#bd", root), { can: (c) => !!d && !done && !busy && c === d.f.split(" ")[1], onMove: tryMove }), marks = [];
  const ask = (h, s, c = "", art = "") => { const p = $(".panel", root); p.className = "panel " + c; p.innerHTML = `<div class="ask">${art || pieceImg("k", d ? d.f.split(" ")[1] : "w")}<div class="grow"><h2>${h}</h2><span class="soft">${s}</span></div></div>`; };
  const tools = (l) => { $(".tools", root).innerHTML = l.map(([a, i, t, hot]) => `<button data-a="${a}" class="${hot ? "hot" : ""}">${icon(i)}${tr(t)}</button>`).join(""); };
  const dots = () => { $("#ct", root).textContent = total ? `${Math.min(k + 1, total)}/${total}` : ""; $(".dots", root).innerHTML = total > 1 && total < 21 ? Array.from({ length: total }, (_, i) => `<i class="${marks[i] ?? (i === k ? "on" : "")}"></i>`).join("") : ""; };
  const place = (f, last, o = {}) => { const c = new Chess(f); board.set(f, { last: last || [], check: c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null, ...o }); return c; };
  function load() {
    seq++; d = queue[k]; if (!d) return end(); done = missed = busy = false; hint = 0; board.setFlip(d.f.split(" ")[1] === "b"); board.setArrows([]); board.setBadges([]); board.setMarks([]);
    const c = place(d.f, d.last ? [d.last.slice(0, 2), d.last.slice(2)] : [], { animate: false }); board.setMoves(c.moves({ verbose: true })); dots();
    ask(tr("You played {m}", { m: `<bdi dir="ltr">${esc(d.m)}</bdi>` }), d.foe ? tr("Against {name}. Find something better.", { name: `<bdi>${esc(d.foe)}</bdi>` }) : tr("Find something better.")); tools([["hint", "hint", "Hint"], ["show", "target", "Solution"], ["open", "review", "Game"], ["skip", "right", "Skip"]]);
  }
  const settle = (ok) => { if (missed) return; missed = !ok; if (ok) right++; marks[k] = ok ? "ok" : "no"; drills.mark(d.id, ok); dots(); };
  function finish(ok, text) { done = true; board.setMoves([]); const line = pvSan(d.f, d.pv, 6); ask(ok ? tr("Correct") : tr("Solution"), `${text ? text + " " : ""}<bdi dir="ltr">${esc(line.join(" "))}</bdi>`, ok ? "ok" : "", badgeSVG(ok ? "right" : "best")); tools([["again", "undo", "Retry"], ["open", "review", "Game"], ["skip", "right", k + 1 < total ? "Next" : "Finish", 1]]); }
  async function tryMove(mv) {
    if (done || busy) return; const my = seq, c = new Chess(d.f); let m; try { m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; }
    busy = true; board.setArrows([]); place(m.after, [m.from, m.to], { dropped: mv.dropped }); board.setMoves([]); moveSound(m); tg.haptic("light"); let ok = m.lan === d.b || m.san.includes("#");
    if (!ok && m.san !== d.m) { ask(tr("Checking"), tr("One moment…")); try { ok = await drills.good(engine, m, d.b, d.w); } catch { ok = false; } if (dead || my !== seq) return; }
    busy = false; board.setBadges([{ sq: m.to, q: ok ? "right" : "wrong" }]); play(ok ? "right" : "wrong"); tg.haptic(ok ? "success" : "error");
    if (ok) { if (!hint) settle(true); else { marks[k] ||= "ok"; dots(); } return finish(true, m.lan === d.b ? "" : tr("Good enough to keep your chances.")); }
    settle(false); ask(tr("Not {m}", { m: `<bdi dir="ltr">${esc(m.san)}</bdi>` }), tr(m.san === d.m ? "That is what you played. Look for another idea." : "Have another look."), "no");
    setTimeout(() => { if (dead || my !== seq || done) return; const q = place(d.f, d.last ? [d.last.slice(0, 2), d.last.slice(2)] : []); board.setBadges([]); board.setMoves(q.moves({ verbose: true })); }, 900);
  }
  function show() { if (done || busy) return; settle(false); const m = new Chess(d.f).move(split(d.b)); place(m.after, [m.from, m.to]); moveSound(m); board.setBadges([{ sq: m.to, q: "best" }]); finish(false, ""); }
  function end() {
    d = null; board.setMoves([]); dots(); $("#ct", root).textContent = ""; if (train) T.fixed(); const left = gid ? 0 : drills.due().length;
    root.classList.remove("play"); root.innerHTML = `${bar(tr(gid ? "Learn from your mistakes" : "Fix your mistakes"))}<div class="scroll" style="display:grid;place-content:center;text-align:center;gap:10px">${pic(total ? (right === total ? "trophy" : "drill") : "drill", "big")}<h1>${total ? tr("{a} of {b} right first time", { a: right, b: total }) : tr("Nothing to practise right now")}</h1><p class="soft" style="max-width:300px;margin:0 auto">${tr(total ? "Missed ones come back tomorrow, solved ones a little later, until they stick." : "Review a game and its mistakes come here to practise.")}</p></div><div class="foot stack">${left ? `<button class="btn gold big" data-a="next">${tr("Keep going")}</button>` : ""}<button class="btn ${left ? "" : "gold big"}" data-a="out">${tr(train ? "Practise what you missed" : total ? "Done" : "Game review")}</button></div>`;
  }
  async function start() {
    if (gid) { const g = store.games.find((x) => x.id === gid), rv = g && (await store.getReview(gid)); if (dead) return; if (rv?.moves) { const { fens, list } = replay(g.moves, g.startFen); queue = drills.fromReview(g, fens, list, rv); if (train) queue = queue.sort((a, b) => b.w - a.w).slice(0, 5).sort((a, b) => a.i - b.i); } } else queue = drills.due().slice(0, 12);
    total = queue.length; k = 0; load();
  }
  start();
  acts(root, { back: () => back(), out: () => (train ? (T.fixed(), onward()) : total ? back(true) : toTab("games")), next: () => go("drill", {}, true), skip: () => { k++; load(); }, again: () => { const keep = missed; load(); missed = keep || true; }, show, open: () => go("review", { id: d.g, at: d.i + 1 }),
    hint: () => { if (done || busy) return; if (hint++) return board.setArrows([{ from: d.b.slice(0, 2), to: d.b.slice(2, 4), color: "#4a86e0" }]); board.setMarks([[d.b.slice(0, 2), "hint"]]); settle(false); ask(tr("Move this piece"), tr("Tap Hint again to see where.")); } });
  return { destroy() { dead = true; seq++; } };
}
