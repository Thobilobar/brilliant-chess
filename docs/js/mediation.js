/* Which ad network goes next. Pure functions, so they can be tested without a phone or a network.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Networks pay less for each further view by the same person on the same day, so views are dealt out in turns: a few from
 * one network, then the next. The count follows the player into the next day: whoever sees one ad a day meets a different
 * network every few days instead of the first one for ever. When every network has had its turn today the round is complete,
 * and automatic ads stop until tomorrow (see toured); ads a player asks for go on.
 * A network that has nothing to show or does not answer rests, longer each time, and is still tried when no other is left.
 * Among equals, one that answers clearly more often goes first, then the one this player has not seen for longest. */
const REST = [0, 1, 4, 15, 45]; // minutes, by failures in a row
export const blank = () => ({ n: 0, bad: 0, rest: 0, ask: 0, got: 0, top: 0, last: 0, when: 0, run: 0 });
/** A new day: views and prices start again. Kept: when each was last seen, how far its turn (run) had got, and half of the answering record. */
export const dawn = (all = {}) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...blank(), bad: v.bad || 0, rest: v.rest || 0, when: v.when || 0, run: v.run || 0, ask: (v.ask || 0) / 2, got: (v.got || 0) / 2 }]));
/* A price that fell well below the day's best ends the turn early. */
const cheap = (s) => s.n > 0 && s.top > 0 && s.last < s.top * 0.6;
/* Turns taken today. */
const turns = (s, turn) => Math.floor(s.n / turn) + (s.n % turn && cheap(s) ? 1 : 0);
/** Has this player seen enough today? Yes once every network has had its turn, or once the others kept failing and one or two carried the whole round. */
export function toured(names, all, turn = 2) { const l = names.map((k) => ({ ...blank(), ...all?.[k] })); return l.length > 0 && (l.every((s) => turns(s, turn) >= 1) || l.reduce((a, s) => a + s.n, 0) >= turn * l.length); }
export function rank(names, all, now, turn = 2) {
  return names.map((k, i) => { const s = { ...blank(), ...all?.[k] }; return { k, i, rest: s.rest > now ? 1 : 0, t: turns(s, turn), on: s.run > 0 && s.run < turn && !cheap(s) ? 0 : 1, when: s.when, fill: (s.got + 2) / (s.ask + 2.5) }; })
    .sort((a, b) => a.rest - b.rest || a.t - b.t || a.on - b.on || (Math.abs(a.fill - b.fill) > 0.25 ? b.fill - a.fill : a.when - b.when || a.i - b.i)).map((x) => x.k);
}
/** Remember what happened. result: done | skip (an ad was on screen) | none | fault */
export function learn(all, k, result, now, price, turn = 2) {
  const s = (all[k] = { ...blank(), ...all[k] }); s.ask++;
  if (result === "done" || result === "skip") { for (const o of Object.keys(all)) if (o !== k) all[o] = { ...blank(), ...all[o], run: 0 }; s.run = s.run >= turn ? 1 : s.run + 1; s.when = now; s.n++; s.got++; s.bad = 0; s.rest = 0; if (Number.isFinite(price) && price >= 0) { s.last = price; s.top = Math.max(s.top, price); } }
  else { s.bad++; s.rest = now + REST[Math.min(s.bad, REST.length - 1)] * 60e3; }
  return all;
}
