/* The board: tap-tap and drag input, premoves, arrows, badges and move animation.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { pieceURL, badgeSVG, boardImages } from "./art.js";
import { settings } from "./store.js";

export const BOARDS = {
  tournament: { name: "Tournament", light: "#ecebd6", dark: "#6a925e" }, wood: { name: "Wood", light: "#ecca9a", dark: "#a8744a" }, stone: { name: "Stone", light: "#e8e8e4", dark: "#6b7f8d" },
  harbour: { name: "Harbour", light: "#e6ebe6", dark: "#5f8fa3" }, green: { name: "Club green", light: "#ecefd8", dark: "#6b955c" },
  walnut: { name: "Walnut", light: "#eed9b5", dark: "#b0835a" }, slate: { name: "Slate", light: "#d5dae3", dark: "#7583a0" },
  ocean: { name: "Ocean", light: "#d9eef2", dark: "#2f7f98", glow: "#0b4a6b" }, forest: { name: "Forest", light: "#e3ead0", dark: "#4d7a4a", glow: "#1f4526" }, blossom: { name: "Blossom", light: "#fdeef0", dark: "#d98ca0", glow: "#a34a6c" }, ember: { name: "Ember", light: "#f6dcc0", dark: "#a8462c", glow: "#4c120a" },
  frost: { name: "Frost", light: "#f4faff", dark: "#8db4d6", glow: "#3f6f9f" }, royal: { name: "Royal", light: "#e9def5", dark: "#6b4aa0", glow: "#2c1660" }, night: { name: "Midnight", light: "#a9b6d6", dark: "#4a5a86", glow: "#141d3d" }, gold: { name: "Golden hall", light: "#fbeec4", dark: "#bd8a2e", glow: "#6b3f05" },
  plum: { name: "Plum", light: "#ece3ef", dark: "#8d73a3" }, clay: { name: "Clay", light: "#f3e0d2", dark: "#c07a5b" },
};
const F = "abcdefgh", sq = (x, y) => F[x] + (y + 1), xy = (s) => [s.charCodeAt(0) - 97, +s[1] - 1];
export function parse(fen) {
  const m = new Map(), rows = fen.split(" ")[0].split("/");
  rows.forEach((r, i) => { let x = 0; for (const c of r) { if (c > "0" && c < "9") x += +c; else m.set(sq(x++, 7 - i), (c < "a" ? "w" : "b") + c.toLowerCase()); } });
  return m;
}
export function boardCSS(name, coords, flip) {
  const { light, dark, glow } = BOARDS[name] || BOARDS.harbour; let s = ""; const img = boardImages[name];
  if (!img) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100" fill="${dark}"/>`;
  /* the boards from the shop: polished squares, lit from the top left */
  if (glow && !img) s += `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${glow}" stop-opacity=".42"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${glow}" stop-opacity=".2"/></linearGradient><pattern id="c" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="url(#b)"/><path d="M0 99.500H100M99.500 0V100" stroke="${glow}" stroke-opacity=".22"/></pattern></defs><rect width="800" height="800" fill="url(#c)"/><rect width="800" height="800" fill="url(#a)"/>`;
  if (coords) for (let i = 0; i < 8; i++) {
    const r = flip ? i + 1 : 8 - i, f = flip ? F[7 - i] : F[i], st = 'font-family="Figtree,Arial,sans-serif" font-weight="700" font-size="22"';
    s += `<text x="5" y="${i * 100 + 23}" ${st} fill="${i % 2 ? light : dark}">${r}</text><text x="${i * 100 + 95}" y="793" text-anchor="end" ${st} fill="${i % 2 ? dark : light}">${f}</text>`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${img ? "" : `<rect width="800" height="800" fill="${light}"/>`}${s}</svg>`)}")${img ? `,url("${img}")` : ""}`;
}
/** A static picture of a position, for cards and lists. */
export function miniBoard(fen, flip = false) {
  let s = "";
  for (const [k, p] of parse(fen)) { const [x, y] = xy(k); s += `<i style="left:${(flip ? 7 - x : x) * 12.5}%;top:${(flip ? y : 7 - y) * 12.5}%;background-image:url(&quot;${pieceURL(p[1], p[0], settings.pieces)}&quot;)"></i>`; }
  return `<div class="mini" style="background-image:${boardCSS(settings.board, false, flip).replaceAll('"', "&quot;")}">${s}</div>`;
}

export class Board {
  /** opts: flip, onMove({from,to,promotion}), onPremove(), can(color) → may the player move this colour */
  constructor(el, opts = {}) {
    Object.assign(this, { el, opts, flip: !!opts.flip, pieces: new Map(), dests: new Map(), turn: "w", sel: null, pre: null, arrows: [], badges: [], last: [], marks: [] });
    el.className = "board";
    el.innerHTML = '<div class="hl"></div><div class="pcs"></div><svg class="arrows" viewBox="0 0 800 800"></svg><div class="bdg"></div>';
    [this.hl, this.pcs, this.svg, this.bdg] = el.children;
    this.skin();
    el.addEventListener("pointerdown", (e) => this.down(e));
    el.addEventListener("pointermove", (e) => this.move(e));
    el.addEventListener("pointerup", (e) => this.up(e));
    el.addEventListener("pointercancel", () => this.cancel());
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  skin() { this.el.style.backgroundImage = boardCSS(settings.board, settings.coords, this.flip); for (const p of this.pieces.values()) p.el.style.backgroundImage = `url("${pieceURL(p.code[1], p.code[0], settings.pieces)}")`; }
  pos(s) { const [x, y] = xy(s); return this.flip ? [7 - x, y] : [x, 7 - y]; }
  place(el, s) { const [x, y] = this.pos(s); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
  setFlip(f) { if (f === this.flip) return; this.cancel(); if (this.unask) { this.unask(); for (const [s, p] of this.pieces) this.place(p.el, s); } this.flip = f; this.skin(); this.pcs.classList.add("still"); for (const [s, p] of this.pieces) this.place(p.el, s); this.paint(); this.drawArrows(); this.drawBadges(); void this.pcs.offsetWidth; this.pcs.classList.remove("still"); }

  set(fen, { last = [], check = null, animate = true, dropped = null } = {}) {
    this.cancel(); this.unask?.(); this.sel = null;
    const next = parse(fen); this.turn = fen.split(" ")[1]; this.last = last; this.check = check;
    this.pcs.classList.toggle("still", !animate);
    const keep = new Map(), spare = [], need = [];
    for (const [s, p] of this.pieces) (next.get(s) === p.code ? keep.set(s, p) : spare.push([s, p]));
    for (const [s, code] of next) if (!keep.has(s)) need.push([s, code]);
    for (const [s, code] of need) {
      const [x, y] = xy(s); let best = -1, bd = 99;
      spare.forEach(([f, p], i) => { if (p.code !== code) return; const [a, b] = xy(f), d = Math.max(Math.abs(a - x), Math.abs(b - y)); if (d < bd) { bd = d; best = i; } });
      let p;
      if (best >= 0) { [[, p]] = spare.splice(best, 1); p.el.classList.toggle("snap", dropped === s); }
      else { const e = document.createElement("div"); e.className = "pc snap"; e.style.backgroundImage = `url("${pieceURL(code[1], code[0], settings.pieces)}")`; this.pcs.append(e); p = { el: e, code }; }
      this.place(p.el, s); keep.set(s, p);
    }
    for (const [, p] of spare) { p.el.classList.add("out"); setTimeout(() => p.el.remove(), animate ? 150 : 0); }
    this.pieces = keep; this.paint();
    if (!animate) { void this.pcs.offsetWidth; this.pcs.classList.remove("still"); }
    requestAnimationFrame(() => this.pcs.querySelectorAll(".snap").forEach((e) => e.classList.remove("snap")));
  }
  /** moves: verbose chess.js moves available now */
  setMoves(moves) { this.dests = new Map(); for (const m of moves) { if (!this.dests.has(m.from)) this.dests.set(m.from, []); this.dests.get(m.from).push(m); } }
  can(color) { return this.opts.can ? this.opts.can(color) : false; }

  at(e) { const r = this.el.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? null : this.flip ? sq(7 - x, y) : sq(x, 7 - y); }
  down(e) {
    if (this.promo || e.button > 0 || (this.drag && this.drag.id !== e.pointerId)) return; // one finger at a time
    const s = this.at(e); if (!s) return;
    this.opts.onTouch?.();
    const p = this.pieces.get(s);
    if (this.sel && this.sel !== s && this.tryTo(this.sel, s, null)) return;
    if (p && this.can(p.code[0])) {
      if (this.pre) this.clearPremove();
      const again = this.sel === s; this.sel = s; this.paint();
      this.drag = { s, p, id: e.pointerId, x: e.clientX, y: e.clientY, live: false, again };
      try { this.el.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    } else { const had = this.pre; this.sel = null; if (had) this.clearPremove(); this.paint(); }
  }
  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    if (!d.live && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.live = true; d.p.el.classList.add("drag");
    const r = this.el.getBoundingClientRect(), c = r.width / 8, lift = e.pointerType === "mouse" ? 0.5 : 1.05; // keep the piece visible above a finger
    d.p.el.style.transform = `translate(${e.clientX - r.left - c / 2}px,${e.clientY - r.top - c * lift}px) scale(${e.pointerType === "mouse" ? 1.05 : 1.45})`;
    const over = this.at(e); if (over !== d.over) { d.over = over; this.paint(); }
  }
  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null;
    if (!d.live) { if (d.again) { this.sel = null; this.paint(); } return; }
    d.p.el.classList.remove("drag");
    const to = this.at(e);
    if (to && to !== d.s && this.tryTo(d.s, to, to)) return;
    this.place(d.p.el, d.s); this.paint();
  }
  cancel() { const d = this.drag; this.drag = null; if (d) { d.p.el.classList.remove("drag"); this.place(d.p.el, d.s); } }
  tryTo(from, to, dropped) {
    const p = this.pieces.get(from); if (!p) return false;
    if (p.code[0] !== this.turn) {
      if (!settings.premove || !this.opts.premove || !this.reach(p.code, from).includes(to)) return false;
      this.pre = { from, to }; this.sel = null; this.place(p.el, from); this.paint(); this.opts.onPremove?.(); return true;
    }
    const ms = (this.dests.get(from) || []).filter((m) => m.to === to);
    if (!ms.length) return false;
    this.sel = null;
    if (ms[0].promotion && !settings.autoQueen) {
      if (dropped) this.place(p.el, to);
      this.askPromotion(to, p.code[0]).then((t) => { if (t === undefined) return; if (t) this.opts.onMove({ from, to, promotion: t, dropped }); else { this.place(p.el, from); this.paint(); } });
    } else this.opts.onMove({ from, to, promotion: ms[0].promotion ? "q" : undefined, dropped });
    return true;
  }
  clearPremove() { this.pre = null; this.paint(); }
  takePremove() { const p = this.pre; this.pre = null; if (p) this.paint(); return p; }
  /** Everywhere a piece could go on an otherwise empty board, for premoves. */
  reach(code, from) {
    const [x, y] = xy(from), out = [], add = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8 && out.push(sq(a, b)), t = code[1];
    const ray = (dirs, n) => dirs.forEach(([a, b]) => { for (let i = 1; i <= n; i++) add(x + a * i, y + b * i); });
    const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], O = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (t === "p") { const d = code[0] === "w" ? 1 : -1; add(x, y + d); add(x - 1, y + d); add(x + 1, y + d); if (y === (d > 0 ? 1 : 6)) add(x, y + 2 * d); }
    if (t === "n") [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].forEach(([a, b]) => add(x + a, y + b));
    if (t === "b" || t === "q") ray(D, 7); if (t === "r" || t === "q") ray(O, 7);
    if (t === "k") { ray([...D, ...O], 1); if (from === (code[0] === "w" ? "e1" : "e8")) { add(6, y); add(2, y); } }
    return out;
  }
  askPromotion(to, color) {
    return new Promise((ok) => {
      const [x, y] = this.pos(to), box = document.createElement("div"); this.promo = true;
      box.className = "promo"; box.innerHTML = `<div class="promo-col ${y ? "up" : ""}" style="left:${x * 12.5}%">${["q", "n", "r", "b"].map((t) => `<button data-t="${t}" aria-label="${{ q: "Queen", n: "Knight", r: "Rook", b: "Bishop" }[t]}" style="background-image:url(&quot;${pieceURL(t, color, settings.pieces)}&quot;)"></button>`).join("")}</div>`;
      let armed = false; // the tap that opened this menu also ends with a click; ignore that one
      box.addEventListener("pointerdown", (e) => { e.stopPropagation(); armed = true; });
      box.addEventListener("click", (e) => { if (!armed && e.detail) return; box.remove(); this.promo = false; this.unask = null; ok(e.target.dataset.t || null); });
      this.unask = () => { this.unask = null; box.remove(); this.promo = false; ok(undefined); }; // the position changed under the question
      this.el.append(box);
    });
  }
  paint() {
    const h = []; const add = (s, c) => { const [x, y] = this.pos(s); h.push(`<i class="${c}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`); };
    this.last.forEach((s) => add(s, "last")); this.marks.forEach(([s, c]) => add(s, c));
    if (this.check) add(this.check, "check");
    if (this.pre) { add(this.pre.from, "pre"); add(this.pre.to, "pre"); }
    if (this.sel) {
      add(this.sel, "sel"); const p = this.pieces.get(this.sel);
      if (settings.legal && p) (p.code[0] === this.turn ? [...new Set((this.dests.get(this.sel) || []).map((m) => m.to))] : this.opts.premove && settings.premove ? this.reach(p.code, this.sel) : []).forEach((s) => add(s, this.pieces.has(s) ? "ring" : "dot"));
    }
    if (this.drag?.live && this.drag.over) add(this.drag.over, "over");
    this.hl.innerHTML = h.join("");
  }
  setArrows(a) { this.arrows = a; this.drawArrows(); }
  drawArrows() {
    this.svg.innerHTML = this.arrows.map(({ from, to, color = "#ffb938" }) => {
      const c = (s) => this.pos(s).map((v) => v * 100 + 50), [a, b] = c(from), [x, y] = c(to), L = Math.hypot(x - a, y - b) || 1, u = (x - a) / L, v = (y - b) / L, w = 11, hw = 27, hl = 40, s = 32, bx = x - u * hl, by = y - v * hl;
      const P = [[a + u * s - v * w, b + v * s + u * w], [bx - v * w, by + u * w], [bx - v * hw, by + u * hw], [x, y], [bx + v * hw, by - u * hw], [bx + v * w, by - u * w], [a + u * s + v * w, b + v * s - u * w]];
      return `<path d="M${P.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}Z" fill="${color}" fill-opacity=".86" stroke="${color}" stroke-linejoin="round" stroke-width="5" stroke-opacity=".86"/>`;
    }).join("");
  }
  setBadges(b) { this.badges = b; this.drawBadges(); }
  drawBadges() { this.bdg.innerHTML = this.badges.map(({ sq: s, q }) => { const [x, y] = this.pos(s); return `<span style="left:${Math.min(x * 12.5 + 8.4, 94)}%;top:${Math.max(y * 12.5 - 3.4, -1)}%">${badgeSVG(q)}</span>`; }).join(""); }
  setMarks(m) { this.marks = m; this.paint(); }
  shake() { this.el.classList.remove("shake"); void this.el.offsetWidth; this.el.classList.add("shake"); }
}
