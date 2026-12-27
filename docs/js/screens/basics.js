/* First steps: how the pieces move, for somebody who has never played. Twelve tiny boards, one idea each, nothing to read twice.
 * Nobody can fail here: a wrong try is simply taken back. SPDX-License-Identifier: GPL-3.0-or-later */
import { Chess } from "../../vendor/chess.js"; import { acts, $, icon, pic, bar, burst, sheet, closeSheet, pieceImg } from "../ui.js"; import * as store from "../store.js"; import * as tg from "../tg.js"; import { t as tr } from "../i18n.js"; import { back } from "../nav.js"; import { Board } from "../board.js"; import * as log from "../log.js"; import { play, moveSound } from "../sound.js"; import { run } from "./train.js"; import { hit } from "../quests.js";
/* stars: squares to visit with the one piece. goal: what the move on a real board has to achieve. */
export const STEPS = [
  { p: "r", name: "The rook", say: "It moves in straight lines, as far as it likes.", at: "a1", stars: ["a6", "f6", "f2"] },
  { p: "b", name: "The bishop", say: "It moves diagonally and always stays on its colour.", at: "c1", stars: ["g5", "e7", "b4"] },
  { p: "q", name: "The queen", say: "The strongest piece. She moves like a rook and a bishop together.", at: "d1", stars: ["h5", "e8", "e3"] },
  { p: "k", name: "The king", say: "One step in any direction. He is what the game is about.", at: "e1", stars: ["e2", "d3", "d4"] },
  { p: "n", name: "The knight", say: "Two squares straight and one to the side. It may jump over others.", at: "b1", stars: ["c3", "d5", "e7"] },
  { p: "p", name: "The pawn", say: "One step forward, from its first square also two.", fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", goal: (m) => m.piece === "p" },
  { p: "p", name: "Pawns capture diagonally", say: "Take the knight with your pawn.", fen: "4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1", goal: (m) => m.piece === "p" && m.captured },
  { p: "p", name: "A pawn becomes a queen", say: "At the last rank it turns into a new piece. Take it there.", fen: "8/4P3/8/8/8/1k6/8/4K3 w - - 0 1", goal: (m) => !!m.promotion },
  { p: "r", name: "Check", say: "Attack the enemy king with your rook. He then has to get away.", fen: "4k3/8/8/8/8/8/8/R5K1 w - - 0 1", goal: (m, c) => m.piece === "r" && c.inCheck() },
  { p: "k", name: "Castling", say: "King and rook move together, once per game. Move the king two squares to the rook.", fen: "r3k2r/pppqpppp/8/8/8/8/PPPQPPPP/R3K2R w KQkq - 0 1", goal: (m) => m.san.startsWith("O-O") },
  { p: "r", name: "Checkmate", say: "The king is attacked and cannot get away. That wins the game. Find the move.", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", goal: (m, c) => c.isCheckmate() },
  { p: "q", name: "Checkmate with the queen", say: "Your king helps. Find the move that ends the game.", fen: "4k3/8/4K3/8/8/8/8/Q7 w - - 0 1", goal: (m, c) => c.isCheckmate() },
];
const DIR = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] };
/** Everywhere one piece can go on an empty board. */
export function reach(p, from) {
  const x = from.charCodeAt(0) - 97, y = +from[1] - 1, d = p === "q" || p === "k" ? [...DIR.r, ...DIR.b] : DIR[p], far = p === "n" || p === "k" ? 1 : 7, out = [];
  for (const [a, b] of d) for (let i = 1; i <= far; i++) { const u = x + a * i, v = y + b * i; if (u < 0 || v < 0 || u > 7 || v > 7) break; out.push("abcdefgh"[u] + (v + 1)); } return out;
}
const lone = (p, s) => { const y = 8 - s[1], x = s.charCodeAt(0) - 97; return Array.from({ length: 8 }, (_, i) => (i === y ? (x || "") + p.toUpperCase() + (7 - x || "") : "8")).join("/") + " w - - 0 1"; };
export const doneSteps = () => { const n = store.read("basics", {}).n; return Number.isInteger(n) ? Math.max(0, Math.min(STEPS.length, n)) : 0; };
export function basics(root, { first } = {}) {
  let k = doneSteps() % STEPS.length, at = "", left = [], open = true, dead = false, tries = 0, chess = null;
  root.classList.add("play"); root.innerHTML = `${bar(tr("First steps"), '<span class="ib num" style="width:64px;font-weight:800;color:var(--text)" id="ct" dir="ltr"></span>')}<div class="mid pz"><div class="panel"></div><div id="bd"></div><div class="dots"></div></div><div class="tools"></div>`;
  const board = new Board($("#bd", root), { can: (c) => open && c === "w", onMove });
  const ask = (h, s, c = "") => { const e = $(".panel", root); e.className = "panel " + c; e.innerHTML = `<div class="ask">${pieceImg(STEPS[k].p, "w")}<div class="grow"><h2>${h}</h2><span class="soft">${s}</span></div></div>`; };
  const stars = () => { root.querySelectorAll(".goalstar").forEach((e) => e.remove()); for (const s of left) { const [x, y] = board.pos(s), e = document.createElement("i"); e.className = "goalstar"; e.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%`; e.innerHTML = icon("star"); board.el.append(e); } };
  function load() {
    const s = STEPS[k]; open = true; tries = 0; $("#ct", root).textContent = `${k + 1}/${STEPS.length}`; $(".dots", root).innerHTML = STEPS.map((_, i) => `<i class="${i < k ? "ok" : i === k ? "on" : ""}"></i>`).join(""); ask(tr(s.name), tr(s.say));
    board.setArrows([]); board.setMarks([]); if (s.fen) { chess = new Chess(s.fen); left = []; board.set(s.fen, { animate: false }); board.setMoves(chess.moves({ verbose: true })); } else { chess = null; at = s.at; left = [...s.stars]; board.set(lone(s.p, at), { animate: false }); aim(); } stars();
    $(".tools", root).innerHTML = [["hint", "hint", "Hint"], ["skip", "right", "Skip"]].map(([a, i, x]) => `<button data-a="${a}">${icon(i)}${tr(x)}</button>`).join("");
  }
  const aim = () => board.setMoves(reach(STEPS[k].p, at).map((to) => ({ from: at, to, piece: STEPS[k].p })));
  function onMove({ from, to, promotion, dropped }) {
    const s = STEPS[k]; board.setArrows([]);
    if (!chess) { at = to; board.set(lone(s.p, at), { last: [from, to], dropped }); const got = left.includes(to); left = left.filter((x) => x !== to); stars(); play(got ? "right" : "move"); if (got) tg.haptic("light"); if (!left.length) return good(); return aim(); }
    const m = chess.move({ from, to, promotion }); if (s.goal(m, chess)) { board.set(chess.fen(), { last: [from, to], dropped, check: chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : null }); moveSound(m, chess.inCheck()); return good(); }
    board.set(chess.fen(), { last: [from, to], dropped }); open = false; play("low"); tries++; const now = k; setTimeout(() => { if (dead || now !== k) return; chess.undo(); board.set(chess.fen()); board.setMoves(chess.moves({ verbose: true })); open = true; board.shake(); if (tries > 1) hint(); }, 550);
  }
  function good() {
    open = false; board.setMoves([]); ask(tr("Well done"), tr(STEPS[k].name), "ok"); play("right"); tg.haptic("success"); burst(board.el, 14); store.write("basics", { n: Math.max(doneSteps(), k + 1) });
    const now = k; if (k + 1 < STEPS.length) setTimeout(() => !dead && now === k && (k++, load()), 1000); else setTimeout(() => !dead && end(), 900);
  }
  function hint() {
    const s = STEPS[k]; if (!open) return; if (chess) { const m = chess.moves({ verbose: true }).find((x) => { const c = new Chess(chess.fen()); c.move(x); return s.goal(x, c); }); if (m) board.setArrows([{ from: m.from, to: m.to }]); return; }
    const seen = new Map([[at, null]]), line = [at]; for (const q of line) { if (left.includes(q)) { let b = q; while (seen.get(b) !== at) b = seen.get(b); return board.setArrows([{ from: at, to: b }]); } for (const n of reach(s.p, q)) if (!seen.has(n)) { seen.set(n, q); line.push(n); } } // the shortest way to a star
  }
  function end() {
    if (!store.read("basics", {}).paid) { store.write("basics", { n: STEPS.length, paid: true }); log.add("exercise"); hit("step"); }
    const box = sheet(`${pic("trophy", "big")}<h1>${tr("You know how the pieces move")}</h1><p>${tr("The rest you learn by playing. Your first opponent is friendly, and you can take moves back.")}</p><button class="btn gold big" data-a="play">${tr("Play the first game")}</button><button class="btn plain" data-a="out">${tr("Not now")}</button>`, { play: () => { closeSheet(); if (first) store.write("trainhelp", 1); run(); }, out: () => { closeSheet(); back(true); } }, { cls: "over", still: true, locked: true }); burst($("h1", box.el), 26);
  }
  acts(root, { back: () => back(), hint, skip: () => { if (k + 1 < STEPS.length) { store.write("basics", { ...store.read("basics", {}), n: Math.max(doneSteps(), k + 1) }); k++; load(); } else end(); } }); load();
  return { destroy() { dead = true; } };
}
