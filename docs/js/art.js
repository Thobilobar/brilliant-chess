/* Artwork for Brilliant Chess: pieces, bot portraits, pictures, icons, badges.
 * SPDX-License-Identifier: GPL-3.0-or-later. Made for this project; see NOTICE.txt. */

/* ---------- Pieces ---------- */
export const PIECE_SETS = {
  classic: { name: "Classic", raster: true }, staunton: { name: "Tournament", raster: true }, wood: { name: "Boxwood", raster: true }, stone: { name: "Marble", raster: true }, metal: { name: "Metal", raster: true },
  club:   { name: "Flat",   w: ["#fbf7ec", "#ddd5c1", "#42404d"], b: ["#4b5068", "#343849", "#12141d"] },
  jade:   { name: "Jade", raster: true, w: [["#f2fbf4", "#c3e6cf"], "#a5d3b5", "#2c5a43"], b: [["#3f9a72", "#1c5b41"], "#134631", "#0a2219"] },
  frostfire: { name: "Ice and fire", raster: true, w: [["#ffffff", "#a9dcff"], "#86c3ee", "#1f4f7c"], b: [["#ff8a3c", "#b81f12"], "#861208", "#330603"] },
  neon:   { name: "Neon", raster: true, w: ["#f4ffff", "#c9fbff", "#0797ad"], b: ["#1a1430", "#120d24", "#ff3fae"] },
  crown:  { name: "Crown jewels", raster: true, w: [["#fffbe0", "#f3bd3e"], "#d99a1c", "#6b3f05"], b: [["#8b5be0", "#3b1a80"], "#2a1160", "#f0c24b"] },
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
  let [fill, shade, ink] = (PIECE_SETS[set]?.w ? PIECE_SETS[set] : PIECE_SETS.club)[color], p = BODY[type];
  let defs = ""; if (Array.isArray(fill)) { defs = `<linearGradient id="g" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${fill[0]}"/><stop offset="1" stop-color="${fill[1]}"/></linearGradient>`; fill = "url(#g)"; }
  const inner = color === "b" ? "#fff" : ink, op = color === "b" ? 0.5 : 0.75;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 3 92 92">${defs}<path d="${p.out}" fill="${fill}"/><path d="${p.shade}" fill="${shade}"/><path d="${p.line}" fill="none" stroke="${inner}" stroke-opacity="${op}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>${(p.dot || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${inner}" fill-opacity="${color === "b" ? 0.85 : 0.9}"/>`).join("")}<path d="${p.out}" fill="none" stroke="${ink}" stroke-width="3.600" stroke-linejoin="round"/></svg>`;
}
const uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const cache = new Map();
/* The realistic sets are pictures. They are unpacked once into in-memory files,
 * which the browser draws faster than long data: addresses. */
const unpack = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: "image/webp" })); };
export async function loadPieces(set) {
  if (!PIECE_SETS[set]?.raster || cache.has("kw" + set)) return;
  const d = (await import(`./pieces/${set}.js`)).default; for (const [k, v] of Object.entries(d)) cache.set(k + set, unpack(v));
  await Promise.all(Object.keys(d).map((k) => { const i = new Image(); i.src = cache.get(k + set); return i.decode().catch(() => {}); })); // no flicker on the first board
}
export const boardImages = {};
export async function loadBoard(name) { if (["tournament", "wood", "stone", "ocean", "forest", "blossom", "ember", "frost", "royal", "night", "gold"].includes(name)) boardImages[name] ||= unpack((await import(`./boards/${name}.js`)).default); }
export function pieceURL(type, color, set) {
  const k = type + color + set;
  if (cache.has(k)) return cache.get(k); const flat = k + "-flat"; // a realistic set that has not arrived yet is shown flat, and replaced as soon as it is there
  if (!cache.has(flat)) cache.set(flat, uri(pieceSVG(type, color, set)));
  return cache.get(flat);
}

/* ---------- Pictures ----------
 * Portraits, objects and scenes, prepared from the full-size artwork by tools/import_art.py. */
const pics = {};
export async function loadArt() {
  const [faces, items, scenes, ranks] = (await Promise.all([import("./art/faces.js"), import("./art/items.js"), import("./art/scenes.js"), import("./art/badges.js")])).map((m) => m.default), r = document.documentElement;
  for (const [k, v] of Object.entries(faces)) cache.set("bot" + k, unpack(v)); for (const [k, v] of Object.entries(items)) pics[k] = unpack(v); for (const [k, v] of Object.entries(ranks)) pics["rank-" + k] = unpack(v);
  for (const [k, v] of Object.entries(scenes)) r.style.setProperty("--pic-" + k, `url("${unpack(v)}")`);
}
export const portraitURL = (id, mood = "") => (mood && cache.get("bot" + id + mood)) || cache.get("bot" + id) || "";
/** How an opponent looks after a win and after a loss. Fetched when a game with them starts; without it they keep their usual face. */
export async function loadMoods(id) { if (cache.has("bot" + id + "win")) return; const d = (await import(`./art/moods/${id}.js`)).default; for (const [k, v] of Object.entries(d)) cache.set("bot" + id + k, unpack(v)); await Promise.all(Object.keys(d).map((k) => { const i = new Image(); i.src = cache.get("bot" + id + k); return i.decode().catch(() => {}); })); }
/** The tower and the title hall: large pictures, fetched when their page is opened. */
let places; export const loadPlaces = () => (places ||= import("./art/places.js").then((m) => { for (const [k, v] of Object.entries(m.default)) document.documentElement.style.setProperty("--pic-" + k, `url("${unpack(v)}")`); }).catch(() => { places = null; }));
export const picURL = (name) => pics[name] || "";
/** One of the painted objects; the names are in tools/import_art.py. */
export const pic = (name, cls = "") => `<img class="pic ${cls}" src="${pics[name] || ""}" alt="">`;

/* ---------- Icons ---------- 24x24, 2px round strokes, currentColor. */
const I = {
  refresh: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.400"/><path d="M20 4.500v5h-5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  home: '<path d="M4 11.500 12 4l8 7.500V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19Z"/><path d="M9.500 20v-6h5v6"/>',
  play: '<rect x="3.500" y="3.500" width="17" height="17" rx="3"/><path d="M12 3.500v17M3.500 12h17"/><path d="M4.500 4.500H12V12H4.500zM12 12h7.500v7.500H12z" fill="currentColor" stroke="none"/>',
  puzzle: '<path d="M10 5.500a2 2 0 1 1 4 0V7h4a1.500 1.500 0 0 1 1.500 1.500V12h-1.300a2 2 0 1 0 0 4h1.300v3a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 19V8.500A1.500 1.500 0 0 1 6 7h4Z"/>',
  review: '<path d="M4 4v14.500A1.500 1.500 0 0 0 5.500 20H20"/><path d="m7.500 14 3.500-4 3 2.500L19 6"/><circle cx="19" cy="6" r="1.600" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.800-4 3.500-6 7.500-6s6.700 2 7.500 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', down: '<path d="m5 9.500 7 7 7-7"/>',
  go: '<path d="M7.500 4.500v15l12-7.500Z" fill="currentColor"/>',
  heart: '<path d="M12 20.500S3.500 15.500 3.500 9.300A4.700 4.700 0 0 1 12 6.700a4.700 4.700 0 0 1 8.500 2.600c0 6.200-8.500 11.200-8.500 11.200Z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.400"/>',
  last: '<path d="m6 5 8 7-8 7M18 5v14"/>',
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
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 8.500V6A1.500 1.500 0 0 0 14 4.500H6A1.500 1.500 0 0 0 4.500 6v8A1.500 1.500 0 0 0 6 15.500h2.500"/>',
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
