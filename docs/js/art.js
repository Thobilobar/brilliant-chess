/* Original vector artwork for Brilliant Chess: pieces, bot portraits, icons, badges.
 * SPDX-License-Identifier: GPL-3.0-or-later. Drawn for this project; no third-party art. */

/* ---------- Pieces ---------- */
export const PIECE_SETS = {
  staunton: { name: "Tournament", raster: true }, wood: { name: "Boxwood", raster: true }, stone: { name: "Marble", raster: true }, metal: { name: "Metal", raster: true },
  club:   { name: "Flat",   w: ["#fbf7ec", "#ddd5c1", "#42404d"], b: ["#4b5068", "#343849", "#12141d"] },
  ink:    { name: "Ink",    w: ["#ffffff", "#ffffff", "#15171f"], b: ["#23262f", "#23262f", "#000000"] },
};
const BODY = {
  p: { out: "M50 17a14 14 0 0 1 9.2 24.600l5 3.400a3 3 0 0 1-1.700 5.500H59c1 12 5 20 12 26.500 2 2 3 4 3 6v3H26v-3c0-2 1-4 3-6 7-6.500 11-14.500 12-26.500h-3.500a3 3 0 0 1-1.700-5.500l5-3.400A14 14 0 0 1 50 17Z",
       shade: "M50 17a14 14 0 0 1 9.200 24.600l5 3.400a3 3 0 0 1-1.700 5.500H59c1 12 5 20 12 26.500 2 2 3 4 3 6v3H54c5-10 3-24 0-36 6-6 7-22-4-33Z", line: "M41 50.500h18M30 77h40" },
  r: { out: "M27 17h11v8h7v-8h10v8h7v-8h11v18l-7 7 2.500 31 6.500 6v7H25v-7l6.500-6L34 42l-7-7Z",
       shade: "M62 17h11v18l-7 7 2.500 31 6.500 6v7H56l-1-44h7Z", line: "M34 42h32M31.500 73h37M27 33h46" },
  n: { out: "M31 86c-1-15 7-22 14-31-4 1.500-9 3-12 6-3.500 3.500-8 4.500-11.500 2.500l-4.500-4c-2-2.500-1.500-6 0-9 3-6 5.500-9 7.500-14 2-5.500 4.500-9 8-12l-1-10.500c0-2 2-2.500 3.300-1.300L43 20c21-1 36 17 35 45-.300 8-.500 14-1 21Z",
       shade: "M43 20c21-1 36 17 35 45-.300 8-.500 14-1 21H59c6-18 7-48-16-66Z", line: "M31.500 77h45.500M45 55c5-3 7.500-6.500 8-11", dot: [[37.5, 35.5, 2.6], [22, 54, 1.700]] },
  b: { out: "M50 10a5.500 5.500 0 0 1 4 9.300C65 26 71 35 70 45c-.500 6-4 10-8 13l3 3.500a2.700 2.700 0 0 1-2 4.500h-3c1 5 4.500 8 10 11 3 1.700 4 4 4 6.500V86H26v-2.500c0-2.500 1-4.800 4-6.500 5.500-3 9-6 10-11h-3a2.700 2.700 0 0 1-2-4.500l3-3.500c-4-3-7.500-7-8-13-1-10 5-19 16-25.700a5.500 5.500 0 0 1 4-9.300Z",
       shade: "M54 19.300C65 26 71 35 70 45c-.500 6-4 10-8 13l3 3.500a2.700 2.700 0 0 1-2 4.500h-3c1 5 4.500 8 10 11 3 1.700 4 4 4 6.500V86H55c4-8 4-20 1-28 5-12 4-26-2-38.700Z", line: "M38 58h24M40 66h20M57 27 48 42M31 77h38" },
  q: { out: "M50 9.500a5 5 0 0 1 3 9l6.500 15L70 21a4.800 4.800 0 1 1 5.500 1.500L73 41l8-7a4.600 4.600 0 1 1 5 3.500L73 63c-1 5 1 9 4 13 1.500 2 2 4 2 6v4H21v-4c0-2 .5-4 2-6 3-4 5-8 4-13L14 37.500a4.600 4.600 0 1 1 5-3.500l8 7-2.500-18.500A4.800 4.800 0 1 1 30 21l10.500 12.500 6.500-15a5 5 0 0 1 3-9Z",
       shade: "M70 21a4.800 4.800 0 1 1 5.500 1.500L73 41l8-7a4.600 4.600 0 1 1 5 3.500L73 63c-1 5 1 9 4 13 1.500 2 2 4 2 6v4H58c4-8 3-16 1-23 4-8 8-26 11-42Z", line: "M27 63c15-4 31-4 46 0M24 76h52" },
  k: { out: "M47 7h6v6h6.500v6H53v7c3 1.500 5 4 6 7 12-6 26 0 26 13 0 9-8 13-12 18-2 4-1 8 3 12 2 2 3 4 3 6v4H21v-4c0-2 1-4 3-6 4-4 5-8 3-12-4-5-12-9-12-18 0-13 14-19 26-13 1-3 3-5.500 6-7v-7h-6.500v-6H47Z",
       shade: "M59 33c12-6 26 0 26 13 0 9-8 13-12 18-2 4-1 8 3 12 2 2 3 4 3 6v4H58c4-8 3-15 1-23 9-6 10-20 0-30Z", line: "M27 64c15-4 31-4 46 0M24 76h52M50 61c-1-11-4-21-9-28M50 61c1-11 4-21 9-28" },
};
export function pieceSVG(type, color, set = "club") {
  const [fill, shade, ink] = (PIECE_SETS[set]?.w ? PIECE_SETS[set] : PIECE_SETS.club)[color], p = BODY[type];
  const inner = color === "b" ? "#fff" : ink, op = color === "b" ? 0.5 : 0.75;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 3 92 92"><path d="${p.out}" fill="${fill}"/><path d="${p.shade}" fill="${shade}"/><path d="${p.line}" fill="none" stroke="${inner}" stroke-opacity="${op}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>${(p.dot || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${inner}" fill-opacity="${color === "b" ? 0.85 : 0.9}"/>`).join("")}<path d="${p.out}" fill="none" stroke="${ink}" stroke-width="3.600" stroke-linejoin="round"/></svg>`;
}
const uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const cache = new Map();
/* The 3D sets are pictures rendered by tools/pieces3d. They are unpacked once into in-memory files,
 * which the browser draws faster than long data: addresses. */
const unpack = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: "image/webp" })); };
export async function loadPieces(set) {
  if (!PIECE_SETS[set]?.raster || cache.has("kw" + set)) return;
  const d = (await import(`./pieces/${set}.js`)).default; for (const [k, v] of Object.entries(d)) cache.set(k + set, unpack(v));
  await Promise.all(Object.keys(d).map((k) => { const i = new Image(); i.src = cache.get(k + set); return i.decode().catch(() => {}); })); // no flicker on the first board
}
export const boardImages = {};
export async function loadBoard(name) { if (["tournament", "wood", "stone"].includes(name)) boardImages[name] ||= unpack((await import(`./boards/${name}.js`)).default); }
export function pieceURL(type, color, set) {
  const k = type + color + set;
  if (!cache.has(k)) cache.set(k, uri(pieceSVG(type, color, set)));
  return cache.get(k);
}

/* ---------- Portraits ----------
 * One bust, assembled from a small wardrobe so the cast reads as one family. */
const SKIN = { a: ["#f3c9a5", "#e0ab83"], b: ["#e2ab7c", "#c98f60"], c: ["#c08552", "#a56d3e"], d: ["#8d5a3a", "#74472c"], e: ["#623c28", "#4d2d1d"] };
const HAIR = {
  crop:   (h) => ["", `<path d="M37 47c-3-22 8-32 24-32s26 11 22 32c-2-7-4-11-7-14-9 2-22 2-31-2-4 4-6 9-8 16Z" fill="${h}"/>`],
  fade:   (h) => ["", `<path d="M38 42c-1-16 8-25 22-25s23 9 22 25c-2-5-3-8-5-10-10-3-24-3-34 0-2 2-3 5-5 10Z" fill="${h}"/>`],
  part:   (h) => ["", `<path d="M37 48c-4-20 6-33 25-33 17 0 25 13 21 33-2-8-5-13-9-16-8 1-17-1-23-7-2 7-8 11-11 14-1 3-2 6-3 9Z" fill="${h}"/>`],
  afro:   (h) => [`<circle cx="60" cy="38" r="33" fill="${h}"/>`, `<path d="M38 46c-1-13 8-20 22-20s23 7 22 20c4-20-6-32-22-32S34 26 38 46Z" fill="${h}"/>`],
  long:   (h) => [`<path d="M60 12c-24 0-31 18-30 40 1 16-3 28-6 36 14 6 58 6 72 0-3-8-7-20-6-36 1-22-6-40-30-40Z" fill="${h}"/>`, `<path d="M37 52c-2-20 7-34 23-36 16 2 25 16 23 36-3-10-9-18-23-25-9 7-19 12-23 25Z" fill="${h}"/>`],
  bob:    (h) => [`<path d="M60 12c-22 0-30 15-29 34 0 12-1 20-3 26 10 5 54 5 64 0-2-6-3-14-3-26 1-19-7-34-29-34Z" fill="${h}"/>`, `<path d="M36 50c-2-22 8-35 24-35s26 13 24 35c-2-6-3-10-4-14H40c-1 4-2 8-4 14Z" fill="${h}"/>`],
  bun:    (h) => [`<circle cx="60" cy="11" r="11" fill="${h}"/>`, `<path d="M37 47c-3-20 7-30 23-30s26 10 23 30c-3-9-8-15-23-17-15 2-20 8-23 17Z" fill="${h}"/>`],
  curls:  (h) => [`<g fill="${h}"><circle cx="38" cy="34" r="13"/><circle cx="82" cy="34" r="13"/><circle cx="48" cy="21" r="13"/><circle cx="72" cy="21" r="13"/><circle cx="60" cy="17" r="12"/><circle cx="34" cy="50" r="10"/><circle cx="86" cy="50" r="10"/></g>`, `<g fill="${h}"><circle cx="46" cy="29" r="9"/><circle cx="60" cy="26" r="10"/><circle cx="74" cy="29" r="9"/></g>`],
  braids: (h) => [`<path d="M60 13c-22 0-30 14-29 32l-4 46c0 5 9 5 9 0l3-34h42l3 34c0 5 9 5 9 0l-4-46c1-18-7-32-29-32Z" fill="${h}"/>`, `<path d="M37 48c-3-21 8-32 23-32s26 11 23 32c-3-10-10-16-23-18-13 2-20 8-23 18Z" fill="${h}"/><path d="M60 17v12M49 19l3 12M71 19l-3 12" stroke="#fff" stroke-opacity=".22" stroke-width="1.600"/>`],
  tail:   (h) => [`<path d="M78 22c18-2 24 14 18 30-3 9-3 14 0 22-12-2-18-14-16-28Z" fill="${h}"/>`, `<path d="M37 47c-3-20 7-31 23-31s26 11 23 31c-2-8-6-14-13-17-12 2-24 5-33 17Z" fill="${h}"/>`],
  spikes: (h) => ["", `<path d="M36 47c-3-9-2-17 1-22l4 2 3-12 9 6 6-11 8 10 9-7 2 12 6 1c3 7 3 13 0 21-2-7-4-11-7-14-10 3-23 3-33 0-4 3-6 7-8 14Z" fill="${h}"/>`],
  bald:   (h) => ["", `<path d="M38 53c-4-3-4-12-1-17 2 5 2 11 1 17ZM82 53c4-3 4-12 1-17-2 5-2 11-1 17Z" fill="${h}"/>`],
  hijab:  (h) => [`<path d="M60 9c-25 0-32 20-31 42 0 16-6 27-10 34 16 14 66 14 82 0-4-7-10-18-10-34 1-22-6-42-31-42Z" fill="${h}"/>`, `<path fill-rule="evenodd" d="M60 11c-22 0-29 18-28 40 1 20 10 34 28 41 18-7 27-21 28-41 1-22-6-40-28-40Zm0 14c14 0 20 9 20 25 0 17-8 27-20 27S40 67 40 50c0-16 6-25 20-25Z" fill="${h}"/><path d="M36 74c14 14 34 16 50 6" stroke="#000" stroke-opacity=".16" stroke-width="3" fill="none"/>`],
  wrap:   (h) => [`<path d="M29 32C24 10 42 3 60 6c20-6 38 2 31 27Z" fill="${h}"/>`, `<path d="M34 43c-8-16-3-31 26-32 29 1 34 16 26 32-7-9-15-12-26-12s-19 3-26 12Z" fill="${h}"/><path d="M36 36c10-14 30-18 47-14M40 24c12-7 24-9 38-6" stroke="#fff" stroke-opacity=".35" stroke-width="2.500" fill="none"/>`],
};
const EXTRA = {
  glasses: `<g fill="#fff" fill-opacity=".22" stroke="#22232e" stroke-width="2.200"><circle cx="50.500" cy="50" r="7.600"/><circle cx="69.500" cy="50" r="7.600"/><path d="M58 49.500h4" fill="none"/></g>`,
  square: `<g fill="#fff" fill-opacity=".22" stroke="#22232e" stroke-width="2.200"><rect x="42" y="44" width="16" height="12" rx="3"/><rect x="62" y="44" width="16" height="12" rx="3"/><path d="M58 49h4" fill="none"/></g>`,
  phones: `<path d="M34 50C33 24 42 13 60 13s27 11 26 37" fill="none" stroke="#22232e" stroke-width="5"/><rect x="30" y="43" width="9" height="17" rx="4.500" fill="#ffb938"/><rect x="81" y="43" width="9" height="17" rx="4.500" fill="#ffb938"/>`,
  cap: `<path d="M36 37c-1-18 9-26 24-26s25 8 24 26c-15-5-33-5-48 0Z" fill="#d9503f"/><path d="M36 37c14-7 34-7 48 0 4 2 5 5 1 6-15-5-35-5-50 0-4-1-3-4 1-6Z" fill="#ad3a2c"/>`,
  studs: `<circle cx="37" cy="61" r="2.300" fill="#ffd470"/><circle cx="83" cy="61" r="2.300" fill="#ffd470"/>`,
};
const BEARD = {
  full: (h) => `<path d="M38 53c1 17 8 28 22 28s21-11 22-28c-3 6-6 8-10 8-4-2-20-2-24 0-4 0-7-2-10-8Z" fill="${h}"/>`,
  goatee: (h) => `<path d="M52 70c4-3 12-3 16 0 0 6-3 10-8 10s-8-4-8-10Z" fill="${h}"/>`,
  tache: (h) => `<path d="M60 62c-5-3-11-1-13 4 5 1 10 0 13-2 3 2 8 3 13 2-2-5-8-7-13-4Z" fill="${h}"/>`,
};
export const PORTRAITS = {
  tobi:   { bg: "#ffcf6b", skin: "e", hair: "fade", h: "#1c1613", top: "#e8604c", mouth: "grin" },
  lena:   { bg: "#a9d8c9", skin: "a", hair: "tail", h: "#d98d3a", top: "#4b7fb5", mouth: "smile" },
  marco:  { bg: "#f3b8a2", skin: "b", hair: "crop", h: "#3a2418", top: "#3e8e74", extra: "cap", mouth: "grin" },
  amara:  { bg: "#c3b6ea", skin: "d", hair: "braids", h: "#231813", top: "#ffb938", extra: "studs", mouth: "smile" },
  kofi:   { bg: "#8fcbe0", skin: "e", hair: "afro", h: "#1d1512", top: "#f3efe4", mouth: "smile" },
  sana:   { bg: "#f6d9a0", skin: "b", hair: "hijab", h: "#377e83", top: "#2b5f66", mouth: "smile" },
  diego:  { bg: "#b9d48b", skin: "c", hair: "curls", h: "#2b1b13", top: "#d9503f", mouth: "smirk" },
  yuki:   { bg: "#f0b7c4", skin: "a", hair: "bob", h: "#20202b", top: "#52577f", mouth: "flat" },
  nadia:  { bg: "#9fc4ec", skin: "b", hair: "long", h: "#5a2f1d", top: "#7b4a8c", mouth: "smile" },
  emeka:  { bg: "#e5c7a0", skin: "d", hair: "fade", h: "#1a1411", top: "#2f6d53", beard: "full", mouth: "smile" },
  freya:  { bg: "#b7d9e6", skin: "a", hair: "bun", h: "#ecc772", top: "#a63f52", extra: "glasses", mouth: "smirk" },
  ravi:   { bg: "#f4c17a", skin: "c", hair: "part", h: "#17171e", top: "#34507e", extra: "phones", mouth: "flat" },
  hugo:   { bg: "#cfd6b0", skin: "a", hair: "part", h: "#8b8f99", top: "#5e4634", beard: "tache", mouth: "none" },
  zainab: { bg: "#e9a88f", skin: "e", hair: "wrap", h: "#6b3fa0", top: "#ffb938", extra: "studs", mouth: "smile" },
  viktor: { bg: "#a7b0c6", skin: "a", hair: "bald", h: "#6d6460", top: "#23273a", beard: "full", mouth: "flat" },
  mei:    { bg: "#f2d27e", skin: "a", hair: "spikes", h: "#23222e", top: "#c23f4e", mouth: "smirk" },
  okoro:  { bg: "#9ed0b5", skin: "d", hair: "bald", h: "#d8d8dc", top: "#4a3355", beard: "goatee", extra: "square", mouth: "smile" },
};
export function portraitSVG(id) {
  if (id === "stockfish") return machineSVG();
  const p = PORTRAITS[id] || PORTRAITS.kofi, [s1, s2] = SKIN[p.skin], [back, front] = HAIR[p.hair](p.h);
  const lash = p.skin === "e" || p.skin === "d" ? "#160f0c" : "#2a2430";
  const mouth = { smile: `<path d="M53 66.500c4 4 10 4 14 0" fill="none" stroke="${lash}" stroke-width="2.400" stroke-linecap="round"/>`, grin: `<path d="M51.500 65h17c-.500 6-4 9-8.500 9s-8-3-8.500-9Z" fill="#7a2730"/><path d="M51.500 65h17l-.6 3H52.100Z" fill="#fff"/>`, smirk: `<path d="M54 67.500c4 2 9 1 12.500-2.500" fill="none" stroke="${lash}" stroke-width="2.400" stroke-linecap="round"/>`, flat: `<path d="M54.500 67.500h11" stroke="${lash}" stroke-width="2.400" stroke-linecap="round"/>`, none: "" }[p.mouth];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${p.bg}"/>${back}
<path d="M12 121c0-22 16-31 36-34h24c20 3 36 12 36 34Z" fill="${p.top}"/><path d="M60 87h12c20 3 36 12 36 34H60Z" fill="#000" fill-opacity=".1"/>
${p.hair === "hijab" ? "" : `<path d="M50 70h20v17c0 6-4 10-10 10s-10-4-10-10Z" fill="${s2}"/><ellipse cx="37" cy="52" rx="4.500" ry="6.500" fill="${s1}"/><ellipse cx="83" cy="52" rx="4.500" ry="6.500" fill="${s2}"/>`}
<path d="M60 22c14 0 22.500 9 22.500 26 0 19-9.500 32-22.500 32S37.500 67 37.500 48C37.500 31 46 22 60 22Z" fill="${s1}"/><path d="M60 22c14 0 22.500 9 22.500 26 0 19-9.500 32-22.500 32 7-10 9-20 8-30 0-12-3-22-8-28Z" fill="${s2}" fill-opacity=".55"/>
${p.beard ? BEARD[p.beard](p.h) : ""}<ellipse cx="50.500" cy="50.500" rx="2.700" ry="3.400" fill="${lash}"/><ellipse cx="69.500" cy="50.500" rx="2.700" ry="3.400" fill="${lash}"/><circle cx="51.500" cy="49.300" r=".9" fill="#fff"/><circle cx="70.500" cy="49.300" r=".9" fill="#fff"/>
<path d="M45.500 42.500c3-2 7-2 9.500-.5M65 42c2.500-1.500 6.500-1.500 9.500.5" fill="none" stroke="${p.hair === "hijab" || p.hair === "wrap" ? lash : p.h}" stroke-width="2.600" stroke-linecap="round"/><path d="M60 53c-.500 3-1.500 4.500-2 6 1 1 2.500 1.200 4 .800" fill="none" stroke="${s2}" stroke-width="2.200" stroke-linecap="round"/>${mouth}${front}${p.extra ? EXTRA[p.extra] : ""}</svg>`;
}
function machineSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#2b3448"/><g stroke="#40506d" stroke-width="3" fill="none"><path d="M0 30h22l10 10M0 84h20l10-8M120 30H98L88 40M120 84h-20l-10-8M60 0v14M60 120v-12"/></g><rect x="24" y="20" width="72" height="82" rx="20" fill="#dfe6f1"/><path d="M60 20h16a20 20 0 0 1 20 20v42a20 20 0 0 1-20 20H60Z" fill="#c1ccde"/><rect x="33" y="36" width="54" height="30" rx="13" fill="#19202e"/><circle cx="48" cy="51" r="6" fill="#ffb938"/><circle cx="72" cy="51" r="6" fill="#ffb938"/><path d="M44 78h32M44 86h32" stroke="#8696b1" stroke-width="4" stroke-linecap="round"/></svg>`;
}
export const portraitURL = (id) => { const k = "bot" + id; if (!cache.has(k)) cache.set(k, uri(portraitSVG(id))); return cache.get(k); };

/* ---------- Icons ---------- 24x24, 2px round strokes, currentColor. */
const I = {
  home: '<path d="M4 11.500 12 4l8 7.500V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19Z"/><path d="M9.500 20v-6h5v6"/>',
  play: '<rect x="3.500" y="3.500" width="17" height="17" rx="3"/><path d="M12 3.500v17M3.500 12h17"/><path d="M4.500 4.500H12V12H4.500zM12 12h7.500v7.500H12z" fill="currentColor" stroke="none"/>',
  puzzle: '<path d="M10 5.500a2 2 0 1 1 4 0V7h4a1.500 1.500 0 0 1 1.500 1.500V12h-1.300a2 2 0 1 0 0 4h1.300v3a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 19V8.500A1.500 1.500 0 0 1 6 7h4Z"/>',
  review: '<path d="M4 4v14.500A1.500 1.500 0 0 0 5.500 20H20"/><path d="m7.500 14 3.500-4 3 2.500L19 6"/><circle cx="19" cy="6" r="1.600" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.800-4 3.500-6 7.500-6s6.700 2 7.500 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', down: '<path d="m5 9.500 7 7 7-7"/>',
  first: '<path d="m17 5-7 7 7 7M6.500 5v14"/>', last: '<path d="m7 5 7 7-7 7M17.500 5v14"/>',
  flip: '<path d="M7 4v14M7 4 3.500 7.500M7 4l3.500 3.500M17 20V6M17 20l-3.500-3.500M17 20l3.500-3.500"/>',
  hint: '<path d="M9 17.500h6M10 20.500h4"/><path d="M8.500 14.500C6.500 13 5.500 11.200 5.500 9a6.500 6.500 0 0 1 13 0c0 2.200-1 4-3 5.500Z"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11H9"/>',
  flag: '<path d="M6 21V4M6 4.500c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>',
  more: '<circle cx="5" cy="12" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><circle cx="19" cy="12" r="1.500" fill="currentColor"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  share: '<path d="M12 15V4M8 7.500 12 4l4 3.500"/><path d="M6 11.500H5V20h14v-8.500h-1"/>',
  clock: '<circle cx="12" cy="12.500" r="8"/><path d="M12 8v5l3 2"/>', bolt: '<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500Z" fill="currentColor"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.500 1.500 1.300 2 2 2C10 8 10.500 5 12 3Z" fill="currentColor"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>',
  send: '<path d="M21 3 10 14M21 3l-6.500 18-4.500-7L3 9.500 21 3Z"/>', story: '<circle cx="12" cy="12" r="9" stroke-dasharray="4.500 2.600"/><path d="M12 8.500v7M8.500 12h7"/>', gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10.500 3 8 3.500 8 7 12 7Zm0 0s1.500-4 4-3.500S16 7 12 7Z"/>', rematch: '<path d="M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5"/>', crown: '<path d="M4 18.500h16M4.500 15.500 3 7l5 4 4-6.500L16 11l5-4-1.500 8.500Z" fill="currentColor"/>', chart: '<path d="M5 20V11M12 20V4M19 20v-6" stroke-width="3.500"/>', star: '<path d="m12 3.500 2.600 5.500 6 .700-4.400 4.100 1.200 6L12 16.800l-5.400 3 1.200-6-4.400-4.100 6-.700Z" fill="currentColor"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>', lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2"/>',
  search: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>', cloud: '<path d="M7.500 18.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.500 1 3.500 3.500 0 0 1 0 7Z"/>',
  download: '<path d="M12 4v11M8 11.500l4 4 4-4M5 20h14"/>', trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>', copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 5.500v-1h-11v11h1"/>',
  board: '<path d="M4 4h16v16H4zM4 9.300h16M4 14.600h16M9.300 4v16M14.600 4v16"/>', handshake: '<path d="M3 8.500 7 6l5 2 5-2 4 2.500M3 15l4 1 4 3 6-3 4-1M7.500 12.500l4-3.500 6.500 6"/>', ad: '<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="M10 9.500v5l4.500-2.500Z" fill="currentColor"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.1"/>',
};
export const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ""}</svg>`;

/* ---------- Move-quality badges ---------- standard annotation signs in our own colours. */
export const QUALITY = {
  brilliant: { label: "Brilliant", color: "#12b5b0", sign: "!!" }, great: { label: "Great", color: "#4a86e0", sign: "!" },
  best: { label: "Best", color: "#4fae62", sign: "star" }, excellent: { label: "Excellent", color: "#6cb65a", sign: "check" }, good: { label: "Good", color: "#8fae6b", sign: "dot" },
  book: { label: "Book", color: "#a8825b", sign: "book" }, forced: { label: "Forced", color: "#8792a8", sign: "arrow" },
  inaccuracy: { label: "Inaccuracy", color: "#e9b02f", sign: "?!" }, mistake: { label: "Mistake", color: "#ea8a3a", sign: "?" }, miss: { label: "Miss", color: "#e5695f", sign: "x" }, blunder: { label: "Blunder", color: "#d8392f", sign: "??" },
  right: { label: "Correct", color: "#4fae62", sign: "check" }, wrong: { label: "Wrong", color: "#d8392f", sign: "x" },
};
export function badgeSVG(q) {
  const { color, sign } = QUALITY[q];
  const g = { star: '<path d="m16 7.500 2.500 5.400 5.900.700-4.400 4 1.200 5.800L16 20.500l-5.200 2.900 1.200-5.800-4.400-4 5.900-.700Z" fill="#fff"/>', check: '<path d="m9.500 16.500 4.500 4.500 8.500-9" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>', dot: '<circle cx="16" cy="16" r="4.500" fill="#fff"/>', x: '<path d="m11 11 10 10M21 11 11 21" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>', arrow: '<path d="M9 16h12M16.500 11l5 5-5 5" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>', book: '<path d="M16 11c-2-1.500-5-2-8-1.500V21c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V9.500c-3-.500-6 0-8 1.500Z" fill="#fff"/><path d="M16 11v11.500" stroke="' + color + '" stroke-width="1.800"/>' }[sign]
    || `<text x="16" y="22" direction="ltr" unicode-bidi="bidi-override" text-anchor="middle" font-family="Figtree,Arial,sans-serif" font-weight="900" font-size="17" fill="#fff">${sign}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="q" viewBox="0 0 32 32" role="img" aria-label="${QUALITY[q].label}"><circle cx="16" cy="16" r="15" fill="${color}"/>${g}</svg>`;
}
/* ---------- Brand mark ---------- */
export const logoSVG = (size = 512) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1c2434"/><path d="M0 512 512 0v512Z" fill="#ffb938"/><g transform="translate(-14 26) scale(4.6)">${pieceSVG("n", "w").replace(/<\/?svg[^>]*>/g, "")}</g><g fill="#1c2434"><path d="M392 232h38l-7 118h-24ZM446 232h38l-7 118h-24Z"/><circle cx="411" cy="386" r="19"/><circle cx="465" cy="386" r="19"/></g></svg>`;
