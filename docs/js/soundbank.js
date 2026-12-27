/* The app's sounds, worked out from how the real things ring: a weighted wooden piece on a wooden board, a small bell,
 * a marimba. Each one is calculated once and kept in memory, so there is nothing to download or license.
 * SPDX-License-Identifier: GPL-3.0-or-later */
const TAU = Math.PI * 2;
/* One ringing part: a tone that dies away. A turning pair of numbers is much cheaper than a sine for every sample. */
function ring(out, rate, at, f, amp, decay, attack = 0.0006) {
  if (f > rate * 0.45) return; const from = Math.round(at * rate), n = Math.min(out.length - from, Math.round(decay * 7 * rate)), w = TAU * f / rate, c = Math.cos(w), s = Math.sin(w), k = Math.exp(-1 / (decay * rate)), up = Math.max(1, attack * rate);
  let x = 0, y = 1, e = amp; for (let i = 0; i < n; i++) { const nx = x * c + y * s; y = y * c - x * s; x = nx; out[from + i] += x * e * (i < up ? i / up : 1); e *= k; }
}
/* A short scrape of noise between two pitches: the moment of contact. */
function hiss(out, rate, at, low, high, amp, decay, rnd) {
  const from = Math.round(at * rate), n = Math.min(out.length - from, Math.round(decay * 7 * rate)), a = 1 - Math.exp(-TAU * high / rate), b = 1 - Math.exp(-TAU * low / rate), k = Math.exp(-1 / (decay * rate)); let l = 0, m = 0, e = amp;
  for (let i = 0; i < n; i++) { l += a * (rnd() * 2 - 1 - l); m += b * (l - m); out[from + i] += (l - m) * e * Math.min(1, i / 12); e *= k; }
}
/* Wood on wood. size: a heavier piece sounds lower. hard: how hard it lands. */
function wood(out, rate, at, { size = 1, hard = 1, amp = 1 }, rnd) {
  const f = 305 * (1 + (rnd() - 0.5) * 0.09) / size, j = () => 1 + (rnd() - 0.5) * 0.05;
  for (const [r, a, d] of [[1, 0.62, 0.034], [1.83, 0.40, 0.026], [2.76, 0.30, 0.019], [4.55, 0.20 * hard, 0.012], [6.9, 0.13 * hard, 0.008], [10.7, 0.07 * hard, 0.005]]) ring(out, rate, at, f * r * j(), a * amp, d);
  hiss(out, rate, at, 900, 5200, 0.85 * hard * amp, 0.0022, rnd); // the click of contact
  const b = at + 0.019 + rnd() * 0.012; ring(out, rate, b, f * 2.1 * j(), 0.075 * amp, 0.013); hiss(out, rate, b, 1100, 4200, 0.16 * amp, 0.0016, rnd); // it settles
}
/* Piece against piece. */
function clack(out, rate, at, amp, rnd) { const f = 1080 * (1 + (rnd() - 0.5) * 0.12); for (const [r, a, d] of [[1, 0.34, 0.012], [1.62, 0.26, 0.009], [2.41, 0.16, 0.006], [0.41, 0.24, 0.018]]) ring(out, rate, at, f * r, a * amp, d); hiss(out, rate, at, 1800, 7800, 0.75 * amp, 0.0018, rnd); }
const bar = (out, rate, at, f, amp = 0.3, len = 1) => { ring(out, rate, at, f, amp, 0.21 * len, 0.002); ring(out, rate, at, f * 3.98, amp * 0.17, 0.062 * len, 0.001); ring(out, rate, at, f * 9.3, amp * 0.05, 0.018); ring(out, rate, at, f * 0.5, amp * 0.10, 0.16 * len, 0.004); };
const bell = (out, rate, at, f, amp = 0.2, len = 1) => { for (const [r, a, d] of [[1, 1, 0.34], [2.003, 0.42, 0.22], [2.99, 0.20, 0.13], [4.21, 0.10, 0.07]]) ring(out, rate, at, f * r, a * amp, d * len, 0.002); };
const pad = (out, rate, at, f, amp, len) => { ring(out, rate, at, f, amp, len, 0.09); ring(out, rate, at, f * 1.004, amp * 0.7, len, 0.12); };
/* A small, soft room, so nothing sounds as if it came out of a tin. */
function room(x, rate, wet) {
  const y = x.slice(), taps = [[0.0113, 0.42], [0.0171, 0.34], [0.0237, 0.27], [0.0311, 0.20], [0.0433, 0.13]]; for (const [t, g] of taps) { const d = Math.round(t * rate); let l = 0; for (let i = d; i < x.length; i++) { l += 0.38 * (x[i - d] - l); y[i] += l * g * wet; } }
  for (const [t, g] of [[0.0397, 0.56], [0.0531, 0.50]]) { const d = Math.round(t * rate), c = new Float32Array(x.length); let l = 0; for (let i = d; i < x.length; i++) { l += 0.30 * (c[i - d] - l); c[i] = x[i - d] + l * g; y[i] += c[i] * 0.10 * wet; } } return y;
}
const C = 523.25, E = 659.26, F = 698.46, G = 783.99, A = 880, B = 987.77;
/* name: [seconds, room, loudness, how to play it] */
const BOOK = {
  move: [0.3, 0.6, 0.62, (o, r, n) => wood(o, r, 0.002, { size: 1 }, n)], reply: [0.3, 0.65, 0.56, (o, r, n) => wood(o, r, 0.002, { size: 1.16, hard: 0.85 }, n)],
  capture: [0.38, 0.6, 0.78, (o, r, n) => { clack(o, r, 0.002, 0.95, n); wood(o, r, 0.052, { size: 1.06, hard: 1.15 }, n); }],
  castle: [0.46, 0.6, 0.62, (o, r, n) => { wood(o, r, 0.002, { size: 1.14 }, n); wood(o, r, 0.135, { size: 0.98, amp: 0.85 }, n); }],
  check: [0.95, 0.65, 0.66, (o, r, n) => { wood(o, r, 0.002, { size: 0.98, hard: 1.2 }, n); bell(o, r, 0.03, B, 0.20, 0.7); }],
  promote: [1.2, 0.8, 0.64, (o, r, n) => { wood(o, r, 0.002, { size: 1 }, n); [C, E, G].forEach((f, i) => bell(o, r, 0.06 + i * 0.075, f * 1, 0.2, 0.8)); }],
  premove: [0.2, 0.5, 0.26, (o, r, n) => wood(o, r, 0.002, { size: 0.72, hard: 0.6, amp: 0.7 }, n)], illegal: [0.24, 0.4, 0.42, (o, r) => { for (const [t, f] of [[0.002, 233], [0.085, 208]]) { ring(o, r, t, f, 0.5, 0.034, 0.002); ring(o, r, t, f * 2.4, 0.22, 0.018, 0.001); } }],
  low: [0.16, 0.4, 0.4, (o, r, n) => { ring(o, r, 0.002, 1240, 0.4, 0.012); ring(o, r, 0.002, 2010, 0.16, 0.007); hiss(o, r, 0.002, 1500, 6000, 0.2, 0.0012, n); }],
  start: [1.1, 0.9, 0.5, (o, r) => { bar(o, r, 0.002, G / 2); bar(o, r, 0.13, C); }], right: [0.95, 0.8, 0.52, (o, r) => { bar(o, r, 0.002, E, 0.28, 0.8); bar(o, r, 0.09, B, 0.32); }], wrong: [0.8, 0.8, 0.46, (o, r) => { bar(o, r, 0.002, 246.9, 0.34, 0.8); bar(o, r, 0.13, 207.7, 0.34, 0.9); }],
  coin: [0.7, 0.6, 0.42, (o, r) => { bell(o, r, 0.002, B * 1, 0.16, 0.4); bell(o, r, 0.07, E * 2, 0.24, 0.75); }],
  win: [2.4, 1, 0.66, (o, r) => { [C, E, G, C * 2].forEach((f, i) => bar(o, r, 0.002 + i * 0.105, f, 0.3, 1.1)); [C / 2, G / 2, E].forEach((f) => pad(o, r, 0.33, f, 0.075, 0.42)); bell(o, r, 0.42, G * 2, 0.09, 1.2); }],
  title: [3.2, 1.1, 0.7, (o, r) => { [G / 2, C, E, G].forEach((f, i) => bar(o, r, 0.002 + i * 0.12, f, 0.28, 1.2)); [C / 2, E / 2, G / 2, C, E].forEach((f) => pad(o, r, 0.5, f, 0.075, 0.6)); [C * 2, E * 2, G * 2].forEach((f, i) => bell(o, r, 0.52 + i * 0.09, f, 0.10, 1.5)); }],
  lose: [1.9, 1, 0.5, (o, r) => { [A / 2, F / 2, 293.66].forEach((f, i) => bar(o, r, 0.002 + i * 0.17, f, 0.32, 1.2)); [146.83, 220].forEach((f) => pad(o, r, 0.34, f, 0.09, 0.32)); }],
  draw: [1.3, 0.9, 0.48, (o, r) => { bar(o, r, 0.002, A / 2, 0.3); bar(o, r, 0.14, B / 2, 0.28); bar(o, r, 0.28, A / 2, 0.3, 1.1); }],
};
export const NAMES = Object.keys(BOOK), TAKES = { move: 4, reply: 4, capture: 3, castle: 2 }; // moves are heard hundreds of times, so no two in a row are quite the same
export function make(name, rate = 44100, take = 0) {
  let s = (take + 1) * 7919 + name.length * 104729; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const [len, wet, loud, how] = BOOK[name], dry = new Float32Array(Math.ceil(len * rate)); how(dry, rate, rnd); const out = room(dry, rate, wet); let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); const tail = Math.round(rate * 0.03);
  for (let i = 0; i < out.length; i++) out[i] *= loud / top * Math.min(1, (out.length - i) / tail); return out;
}
