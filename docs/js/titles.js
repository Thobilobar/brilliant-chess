/* Titles: from Newcomer to Super Grandmaster, and on without end. A title asks for an established rating, for things learned on
 * the training path, and near the top for norms: five rated games in a row played at the strength of the title. As in real
 * chess, a title is for life; only the rating goes up and down. These are this app's own titles, not FIDE's.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as skills from "./skills.js"; import * as log from "./log.js"; import * as R from "./rating.js"; import { BOTS } from "./bots.js"; import { earn } from "./wallet.js"; import { picURL } from "./art.js";
/* [name, letters, rating, steps, best bot beaten, opening lines, endings, [skills, at], norms, colours of the badge] */
const T = [
  ["Newcomer", "", 0, 0, 0, 0, 0, null, 0, ["#93a0b8", "#55617a"]],
  ["Beginner", "", 500, 3, 0, 0, 0, null, 0, ["#e2a070", "#7e4422"]], ["Learner", "", 700, 9, 600, 1, 0, null, 0, ["#e2a070", "#7e4422"]], ["Improver", "", 900, 18, 800, 2, 2, null, 0, ["#e2a070", "#7e4422"]],
  ["Club player", "", 1100, 32, 1000, 4, 4, [6, 900], 0, ["#e8edf6", "#7484a3"]], ["Strong club player", "", 1300, 50, 1200, 7, 6, [8, 1100], 0, ["#e8edf6", "#7484a3"]], ["Tournament player", "", 1500, 72, 1400, 10, 8, [10, 1300], 0, ["#e8edf6", "#7484a3"]],
  ["Challenger", "", 1700, 98, 1600, 14, 10, [10, 1500], 0, ["#ffe08a", "#c57a08"]], ["Expert", "", 1850, 128, 1800, 18, 12, [12, 1650], 0, ["#ffe08a", "#c57a08"]], ["Elite player", "", 2000, 160, 1900, 23, 14, [14, 1800], 0, ["#ffe08a", "#c57a08"]],
  ["Candidate Master", "CM", 2200, 200, 2200, 28, 16, [15, 2000], 1, ["#58c98a", "#0f6a42"]], ["Master", "FM", 2300, 250, 2200, 32, 18, [16, 2100], 2, ["#5aa9f2", "#124c94"]], ["International Master", "IM", 2400, 310, 2400, 34, 19, [17, 2200], 3, ["#b189f5", "#4d2399"]],
  ["Grandmaster", "GM", 2500, 380, 2600, 36, 19, [18, 2300], 3, ["#ff8a76", "#a01d14"]], ["Super Grandmaster", "SGM", 2700, 480, 2600, 36, 19, [19, 2400], 5, ["#4a4f6a", "#0c0f1e"]],
];
export const LAST = T.length - 1, NORM = 5;
/** Title number i. Beyond the last one come Legend 1, 2, 3 and so on, for ever. */
export function title(i) {
  if (i > LAST) { const n = i - LAST; return { i, n, name: "Legend {n}", short: "L" + n, r: 2700, steps: 480 + n * 100, beat: 2600, lines: 36, ends: 19, skills: [19, 2400], norms: 5, hue: ["#ffe9a8", "#7a4300"] }; }
  const [name, short, r, steps, beat, lines, ends, sk, norms, hue] = T[Math.max(0, i)]; return { i, n: 0, name, short, r, steps, beat, lines, ends, skills: sk, norms, hue };
}
export const mine = () => title(store.profile.title), next = () => title(store.profile.title + 1), all = () => T.map((_, i) => title(i));
/** What title i asks for, and how far this player is: [{ k, have, want, done, from? }] */
export function needs(i = store.profile.title + 1) {
  const p = store.profile, t = title(i), c = log.counts(), g = [], top = Math.max(0, ...BOTS.filter((b) => p.crowns[b.id] === 3).map((b) => b.rating)), sure = R.placed(p) && !R.shaky(p);
  const add = (k, have, want, more = {}) => want && g.push({ k, have: Math.min(have, k === "rating" ? 9999 : want), want, done: have >= want, ...more });
  add("rating", p.bot, t.r, { from: title(i - 1).r }); if (t.r && !sure) g[0].done = false, (g[0].unsure = true); add("steps", p.steps, t.steps); add("beat", top, t.beat); add("lines", c.lines, t.lines); add("ends", c.endings, t.ends);
  if (t.skills) add("skills", skills.SKILLS.filter(([k]) => { const s = skills.skill(k); return s.n >= 6 && s.r >= t.skills[1]; }).length, t.skills[0], { at: t.skills[1] }); add("norms", p.norms, t.norms, { at: t.r }); return g;
}
/** How much of the way to the next title is done, 0 to 1. */
export function part(i = store.profile.title + 1) { const l = needs(i).map((x) => (x.done ? 1 : Math.max(0, Math.min(0.97, x.k === "rating" ? (x.have - Math.min(x.from, x.want - 200)) / (x.want - Math.min(x.from, x.want - 200)) : x.have / x.want)))); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 1; }
/** Gives every title that has been earned. Returns the highest new one, or null. */
export function award() { const p = store.profile, was = p.title; let coins = 0; while (needs(p.title + 1).every((x) => x.done) && p.title < 9000) { p.title++; p.norms = 0; const c = 20 + 10 * Math.min(LAST, p.title); coins += c; earn(c); } if (p.title === was) return null; store.saveProfile(); return { ...mine(), coins, jumped: p.title - was }; }
/* ---------- norms ---------- */
/** How strong a run of games was: the average opponent, plus or minus what the score says. */
export const performance = (l) => Math.round(l.reduce((a, x) => a + x[0], 0) / l.length + 800 * (l.reduce((a, x) => a + x[1], 0) / l.length - 0.5));
export const form = () => { const l = store.read("form", []); return Array.isArray(l) ? l.filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1])).slice(-NORM) : []; };
/** After every rated game. Returns the performance when it was good enough for a norm. */
export function record(opp, score) {
  const p = store.profile, l = [...form(), [opp, score]].slice(-NORM), t = next(); if (l.length === NORM && t.norms && p.norms < t.norms && !R.shaky(p) && performance(l) >= t.r) { p.norms++; store.write("form", []); store.saveProfile(); return performance(l); }
  store.write("form", l); return 0;
}
/** The badge: a painted shield, richer from rank to rank. The app adds stripes below the master titles and letters from there on. */
const RANK = ["iron", "bronze", "silver", "gold", "emerald", "sapphire", "amethyst", "ruby", "obsidian", "legend"], VIEW = ["12 12 76 82", "12 12 76 82", "12 12 76 82", "12 12 76 82", "6 10 88 86", "2 7 96 88", "3 4 94 90", "3 4 94 90", "3 4 94 90", "1 1 98 97"], INK = ["#e9eefb", "#fff", "#46546f", "#6b3f05", "#fff", "#fff", "#fff", "#fff", "#ffd977", "#7a4300"];
export function badge(i, cls = "") {
  const t = title(i), m = i >= 10, k = i > LAST ? 9 : m ? i - 6 : Math.ceil(i / 3), bars = i && !m ? ((i - 1) % 3) + 1 : 0, ink = INK[k], dark = k === 8 ? "#000" : k === 2 || k === 3 || k === 9 ? "#fff" : "#00000088";
  const mark = m ? `<text x="50" y="${t.short.length > 2 ? 58 : 60}" text-anchor="middle" font-family="Figtree,Arial,sans-serif" font-weight="900" font-size="${t.short.length > 3 ? 19 : t.short.length > 2 ? 23 : 28}" letter-spacing="-.5" fill="${ink}" stroke="${dark}" stroke-width="2.4" stroke-opacity=".5" paint-order="stroke" stroke-linejoin="round">${t.short}</text>`
    : bars ? Array.from({ length: bars }, (_, n) => { const y = 49 + bars * 5.5 - n * 12; return `<path d="M35 ${y}L50 ${y - 9}L65 ${y}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`; }).join("") : `<circle cx="50" cy="48" r="8" fill="${ink}"/>`;
  return `<svg class="tbadge ${cls}" viewBox="${VIEW[k]}" aria-hidden="true"><image href="${picURL("rank-" + RANK[k])}" width="100" height="100"/>${mark}</svg>`;
}
