/* Which ad network goes next. Pure functions, so they can be tested without a phone or a network.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Networks pay less for each further view by the same person on the same day, so views are dealt out in turns: a few from
 * one network, then the next. A network that has nothing to show or does not answer rests, longer each time, and is
 * still tried when no other is left. Among equals, the one that has been answering most often goes first. */
const REST = [0, 1, 4, 15, 45]; // minutes, by failures in a row
export const blank = () => ({ n: 0, bad: 0, rest: 0, ask: 0, got: 0, top: 0, last: 0 });
/** A new day: views and prices start again, half of the answering record is kept. */
export const dawn = (all = {}) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...blank(), bad: v.bad || 0, rest: v.rest || 0, ask: (v.ask || 0) / 2, got: (v.got || 0) / 2 }]));
/* Turns taken today. A price that fell well below the day's best ends the turn early. */
const turns = (s, turn) => Math.floor(s.n / turn) + (s.n % turn && s.top > 0 && s.last < s.top * 0.6 ? 1 : 0);
export function rank(names, all, now, turn = 3) {
  return names.map((k, i) => { const s = { ...blank(), ...all?.[k] }; return { k, i, rest: s.rest > now ? 1 : 0, t: turns(s, turn), fill: (s.got + 2) / (s.ask + 2.5) }; })
    .sort((a, b) => a.rest - b.rest || a.t - b.t || (Math.abs(a.fill - b.fill) > 0.25 ? b.fill - a.fill : a.i - b.i)).map((x) => x.k);
}
/** Remember what happened. result: done | skip (an ad was on screen) | none | fault */
export function learn(all, k, result, now, price) {
  const s = (all[k] = { ...blank(), ...all[k] }); s.ask++;
  if (result === "done" || result === "skip") { s.n++; s.got++; s.bad = 0; s.rest = 0; if (Number.isFinite(price) && price >= 0) { s.last = price; s.top = Math.max(s.top, price); } }
  else { s.bad++; s.rest = now + REST[Math.min(s.bad, REST.length - 1)] * 60e3; }
  return all;
}
