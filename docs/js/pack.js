/* Turns progress into one short piece of text and back: for Telegram's storage and for the backup code a player can keep.
 * What comes back is only data. store.js checks every field before anything is used. SPDX-License-Identifier: GPL-3.0-or-later */
const MOST = 3e6, enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function pour(bytes, through) { // stops at a size no real save reaches, so a doctored code cannot fill the memory
  const r = new Blob([bytes]).stream().pipeThrough(through).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MOST) { r.cancel().catch(() => {}); throw Error("too big"); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
export async function pack(o) { const raw = enc.encode(JSON.stringify(o)); try { return "z" + b64(await pour(raw, new CompressionStream("gzip"))); } catch { return "j" + b64(raw); } }
/** Resolves to the object, or null when the text is not one of ours or is damaged. */
export async function unpack(s) {
  try { s = String(s).replace(/\s+/g, ""); if (s.length > MOST || !/^[zj][A-Za-z0-9+/]+=*$/.test(s)) return null; const u = unb64(s.slice(1)), o = JSON.parse(dec.decode(s[0] === "z" ? await pour(u, new DecompressionStream("gzip")) : u)); return o && typeof o === "object" && !Array.isArray(o) ? o : null; } catch { return null; }
}
