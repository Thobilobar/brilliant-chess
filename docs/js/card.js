/* Draws the picture that travels with a shared result: 1080 x 1080 for chats, 1080 x 1920 for stories.
 * Everything is drawn on the phone from the app's own artwork. SPDX-License-Identifier: GPL-3.0-or-later */
import { pieceURL, portraitURL, boardImages, logoSVG } from "./art.js"; import { BOARDS, parse } from "./board.js"; import { settings } from "./store.js"; import { CONFIG } from "./config.js"; import { rtl } from "./i18n.js";
const FONT = "Figtree, system-ui, sans-serif", load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const COLORS = { win: ["#1f5a37", "#123524"], loss: ["#4a3b52", "#271f30"], tie: ["#3a4963", "#1e2838"], puzzle: ["#1d4f63", "#112c3a"], gold: ["#6b4a0c", "#33230a"] };
/** spec: {tone, title, sub, fen, flip, last, people: [{bot | letter, name, note, crown}], facts: [[label, value]], big: {value, label}} */
export async function drawCard(spec, story = false) {
  const W = 1080, H = story ? 1920 : 1080, y0 = story ? 400 : 0, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d"), right = rtl();
  await Promise.all(["800 60px Figtree", "600 34px Figtree"].map((f) => document.fonts.load(f, spec.title).catch(() => {})));
  const box = (x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  const put = (s, x, y, size, weight, color, align = "left", max = 900) => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.direction = right ? "rtl" : "ltr"; while (size > 20 && c.measureText(s).width > max) { size -= 2; c.font = `${weight} ${size}px ${FONT}`; } c.fillText(s, x, y); return size; };
  const [a, b] = COLORS[spec.tone] || COLORS.tie, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const L = right ? W - 60 : 60, al = right ? "right" : "left";
  put(spec.title, L, y0 + 118, 72, 850, "#fff", al, 960); put(spec.sub, L, y0 + 180, 38, 600, "rgba(255,255,255,.82)", al, 960);
  const top = y0 + 226, S = 744;
  if (spec.fen) {
    const X = 60, q = S / 8, skin = BOARDS[settings.board], img = boardImages[settings.board] && (await load(boardImages[settings.board]));
    c.save(); c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 40; c.shadowOffsetY = 12; box(X, top, S, S, 18); c.fillStyle = skin.dark; c.fill(); c.restore(); c.save(); box(X, top, S, S, 18); c.clip();
    if (img) c.drawImage(img, X, top, S, S); else for (let i = 0; i < 64; i++) { c.fillStyle = ((i & 7) + (i >> 3)) % 2 ? skin.dark : skin.light; c.fillRect(X + (i & 7) * q, top + (i >> 3) * q, q, q); }
    const at = (s) => { const x = s.charCodeAt(0) - 97, y = +s[1] - 1; return [X + (spec.flip ? 7 - x : x) * q, top + (spec.flip ? y : 7 - y) * q]; };
    c.fillStyle = "rgba(255,193,60,.55)"; for (const s of spec.last || []) c.fillRect(...at(s), q, q);
    const men = [...parse(spec.fen)], pics = await Promise.all(men.map(([, p]) => load(pieceURL(p[1], p[0], settings.pieces)))); men.forEach(([s], i) => pics[i] && c.drawImage(pics[i], ...at(s), q, q)); c.restore();
  } else if (spec.big) {
    const trio = await Promise.all((spec.pieces || ["n", "q", "r"]).map((k) => load(pieceURL(k, "w", settings.pieces)))); c.save(); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 30; c.shadowOffsetY = 14;
    trio.forEach((p, i) => p && c.drawImage(p, 60 + i * 200, top + 330, 380, 380)); c.restore();
    put(String(spec.big.value), 430, top + 270, 300, 850, "#ffc24a", "center", 740); put(spec.big.label, 430, top + 336, 40, 700, "#fff", "center", 740);
  }
  let y = top; const X = 828, w = 200, mid = X + w / 2;
  for (const p of spec.people || []) {
    const s = 150, x = mid - s / 2; c.save(); box(x, y, s, s, 36); c.fillStyle = "rgba(255,255,255,.18)"; c.fill(); c.clip(); const face = p.bot && (await load(portraitURL(p.bot))); if (face) c.drawImage(face, x, y, s, s); else put(p.letter, mid, y + 102, 76, 800, "#fff", "center"); c.restore();
    if (p.crown) { box(x - 5, y - 5, s + 10, s + 10, 41); c.strokeStyle = "#ffc24a"; c.lineWidth = 8; c.stroke(); }
    put(p.name, mid, y + 194, 32, 800, "#fff", "center", w); if (p.note) put(p.note, mid, y + 230, 27, 600, "rgba(255,255,255,.75)", "center", w); y += 256;
  }
  for (const [label, value] of spec.facts || []) { box(X, y, w, 100, 20); c.fillStyle = "rgba(255,255,255,.12)"; c.fill(); put(String(value), mid, y + 50, 42, 850, "#fff", "center", w - 20); put(label, mid, y + 82, 24, 600, "rgba(255,255,255,.75)", "center", w - 16); y += 114; }
  const logo = await load(`data:image/svg+xml,${encodeURIComponent(logoSVG(128))}`), fy = y0 + 1000; if (logo) { c.save(); box(60, fy, 56, 56, 14); c.clip(); c.drawImage(logo, 60, fy, 56, 56); c.restore(); }
  c.direction = "ltr"; put(CONFIG.name, 134, fy + 39, 34, 800, "#fff"); if (CONFIG.botUsername) put("t.me/" + CONFIG.botUsername, 1020, fy + 39, 30, 700, "#ffc24a", "right", 560);
  return cv;
}
export const jpeg = (cv, q = 0.88) => new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(Error("picture"))), "image/jpeg", q));
