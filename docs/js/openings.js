/* Opening names and the "book" test used by game review. SPDX-License-Identifier: GPL-3.0-or-later */
export function posKey(fen) {
  const s = fen.split(" ").slice(0, 3).join(" ");
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
let book = null, loading = null;
export function loadOpenings() {
  return (loading ||= fetch("data/openings.json").then((r) => r.json()).then((d) => {
    const map = new Map();
    for (const e of d.pos.split(" ")) { const [k, i] = e.split(":"); map.set(k, i === undefined ? -1 : parseInt(i, 36)); }
    return (book = { names: d.names, map });
  }).catch((e) => { loading = null; throw e; }));
}
export const inBook = (fen) => !!book && book.map.has(posKey(fen));
/** Latest named opening reached in a list of FENs. */
export function openingOf(fens) {
  if (!book) return null;
  for (let i = Math.min(fens.length, 40) - 1; i > 0; i--) {
    const n = book.map.get(posKey(fens[i]));
    if (n >= 0) { const s = book.names[n]; return { eco: s.slice(0, 3), name: s.slice(4) }; }
  }
  return null;
}
