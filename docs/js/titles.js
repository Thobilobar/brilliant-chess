/* Titles: from Newcomer to Super Grandmaster, and on without end. A title asks for an established rating, for things learned on
 * the training path, and near the top for norms: five rated games in a row played at the strength of the title. As in real
 * chess, a title is for life; only the rating goes up and down. These are this app's own titles, not FIDE's.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as skills from "./skills.js"; import * as log from "./log.js"; import * as R from "./rating.js"; import { BOTS } from "./bots.js"; import { earn } from "./wallet.js";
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
/** The badge: a shield in the title's colours, with stripes below the master titles and letters from there on. */
export function badge(i, cls = "") {
  const t = title(i), [a, b] = t.hue, m = i >= 10, bars = i && !m ? ((i - 1) % 3) + 1 : 0, id = "tb" + (i > LAST ? "l" : i), crown = i >= 13, dark = i === LAST || i > LAST, ink = i > LAST ? "#5a2f00" : dark ? "#ffd977" : m ? "#fff" : i > 3 && i < 7 ? "#3d4a68" : "#fff";
  return `<svg class="tbadge ${cls}" viewBox="0 0 100 112" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${m ? `<g fill="none" stroke="${dark ? "#ffc53a" : a}" stroke-width="5" stroke-linecap="round" opacity=".95"><path d="M14 40Q-1 72 26 100M86 40Q101 72 74 100"/><path d="M10 54l-7-7M8 68l-8-4M12 82l-9 0M90 54l7-7M92 68l8-4M88 82l9 0"/></g>` : ""}<path d="M50 ${crown ? 20 : 8}L86 ${crown ? 30 : 20}V58Q86 90 50 106Q14 90 14 58V${crown ? 30 : 20}Z" fill="url(#${id})" stroke="${dark ? "#ffc53a" : "#fff"}" stroke-width="4" stroke-linejoin="round"/><path d="M50 ${crown ? 27 : 15}L79 ${crown ? 35 : 25}V58Q79 60 78 63Q50 ${crown ? 50 : 44} 21 63V${crown ? 35 : 25}Z" fill="#fff" opacity=".2"/>${crown ? `<path d="M30 22L27 3L40 12L50 0L60 12L73 3L70 22Z" fill="#ffc53a" stroke="#a85f00" stroke-width="2.500" stroke-linejoin="round"/>` : ""}${m ? `<text x="50" y="${crown ? 76 : 70}" text-anchor="middle" font-family="Figtree,Arial,sans-serif" font-weight="900" font-size="${t.short.length > 2 ? 25 : 33}" fill="${ink}">${t.short}</text>` : bars ? Array.from({ length: bars }, (_, k) => `<path d="M30 ${78 - k * 16}L50 ${66 - k * 16}L70 ${78 - k * 16}" fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`).join("") : `<circle cx="50" cy="56" r="11" fill="${ink}" opacity=".9"/>`}</svg>`;
}
