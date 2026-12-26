/* When an automatic ad may appear. Pure, so every rule can be tested. The aim is a player who is still here next month: ads
 * follow the player's mood, not the clock alone. SPDX-License-Identifier: GPL-3.0-or-later */
const HOUR = 3600e3;
/** Minutes between automatic ads: longer for players who left after one, and for those who already watch ads by choice. */
export const gap = (s, B) => B.minMinutes * 1.6 ** Math.min(3, s.strikes || 0) * ((s.chosen || 0) >= 2 ? 1.5 : 1);
export const most = (s, B) => Math.max(1, B.perDay - Math.floor(s.strikes || 0) - ((s.chosen || 0) >= 3 ? 2 : 0));
/** c: { now, since, games, started, losses } */
export function may(s, B, c) {
  if (c.now - c.since < B.newcomerHours * HOUR || c.games < B.firstGames) return false; // let people find out whether they like the game
  if (c.now - c.started < B.calmMinutes * 60e3) return false; // nobody opens an app to see an ad
  if (c.losses >= 2) return false; // two losses in a row are enough
  if (c.now - s.lastAd < B.quietHoursAfterReward * HOUR) return false; // they have just given one freely
  return s.breaks + s.loads < most(s, B) && c.now - s.lastBreak >= gap(s, B) * 60e3;
}
/** Left within a minute of an automatic ad, and stayed away: count it against ads. Stayed: forgive a little. */
export const left = (s) => ({ ...s, strikes: Math.min(3, (s.strikes || 0) + 1) });
export const stayed = (s) => ({ ...s, strikes: Math.max(0, (s.strikes || 0) - 0.25) });
