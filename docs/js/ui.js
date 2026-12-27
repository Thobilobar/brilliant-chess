/* Small DOM helpers and the shared pieces of interface. SPDX-License-Identifier: GPL-3.0-or-later */
import { icon, pic, portraitURL, pieceURL } from "./art.js";
import { settings, profile } from "./store.js";
import * as tg from "./tg.js"; import { t, date } from "./i18n.js";
export { icon, pic };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const $ = (s, r = document) => r.querySelector(s);
/** One click listener per screen; buttons carry data-a="name" and optional data-v. */
export function acts(root, map) { root.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b || b.disabled || !root.contains(b)) return; const f = map[b.dataset.a]; if (f) { f(b.dataset.v, b, e); } }); }
export function toast(t) { $(".toast")?.remove(); const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2300); }
/** Leads on by itself: the button fills up and then presses itself. Any touch elsewhere leaves it as a plain button, and
 * time stands still while the app is in the background. The player can switch this off in the settings. */
let leading = null;
export function lead(b, secs, run) {
  leading?.(); if (!b || !settings.guide) return; let left = secs * 1000, at = performance.now(); b.classList.add("lead"); b.style.setProperty("--t", secs + "s");
  const stop = () => { clearInterval(timer); removeEventListener("pointerdown", touch, true); removeEventListener("keydown", touch, true); b.classList.remove("lead", "held"); if (leading === stop) leading = null; };
  const touch = (e) => { if (!b.contains(e.target)) stop(); }, timer = setInterval(() => { const now = performance.now(), dt = now - at; at = now; if (!b.isConnected) return stop(); const wait = document.hidden || document.documentElement.dataset.ad === "on"; b.classList.toggle("held", wait); if (wait) return; left -= Math.min(dt, 400); if (left <= 0) { stop(); run ? run() : b.click(); } }, 100);
  addEventListener("pointerdown", touch, true); addEventListener("keydown", touch, true); leading = stop; return stop;
}
/** A short burst of coloured bits around an element, for things worth celebrating. */
const LOOK = { confetti: ["#ffb938", "#4fae62", "#4a86e0", "#e4502c", "#fff3d0"], stars: ["#ffd45a", "#fff3b8", "#ffb938"], petals: ["#ffb3c7", "#ff8fae", "#ffe1e9"], sparks: ["#fff6c8", "#ffb938", "#ff7a2c"], coins: ["#ffd45a", "#f0a51e"] };
export function burst(el, n = 24, kind = LOOK[settings.effect] ? settings.effect : "confetti") {
  const r = el.getBoundingClientRect(), d = document.createElement("div"), c = LOOK[kind], far = kind === "sparks" ? 1.5 : 1, rain = kind === "coins"; d.className = "burst " + kind; d.style.left = (rain ? innerWidth / 2 : r.left + r.width / 2) + "px"; d.style.top = (rain ? -20 : r.top + r.height / 2) + "px"; if (rain) n = Math.round(n * 1.4); if (lite) n = Math.ceil(n * 0.5);
  d.innerHTML = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + Math.random() * 0.3, k = (70 + Math.random() * 100) * far, x = rain ? (Math.random() - 0.5) * innerWidth : Math.cos(a) * k, y = rain ? innerHeight * (0.55 + Math.random() * 0.5) : Math.sin(a) * k - 24; return `<i style="--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px;--r:${(kind === "sparks" ? (a * 180) / Math.PI + 90 : Math.random() * 540 - 270).toFixed(0)}deg;animation-delay:${rain ? (Math.random() * 0.5).toFixed(2) : 0}s;background:${c[i % c.length]}"></i>`; }).join(""); document.body.append(d); setTimeout(() => d.remove(), 2100);
}
addEventListener("toast", (e) => toast(e.detail));
const lite = (navigator.deviceMemory || 4) <= 2 || (navigator.hardwareConcurrency || 8) <= 4; if (lite) document.documentElement.dataset.lite = "on"; // fewer moving parts on a small phone
let openSheet = null;
export const sheetOpen = () => !!openSheet;
export const sheetLocked = () => !!openSheet?.locked;
export const closeSheet = () => openSheet?.close();
/** Bottom sheet. Returns {el, close}. Back button and tapping outside close it unless locked. */
export function sheet(html, map = {}, { cls = "", onClose, locked, still } = {}) { // still: a stray tap neither closes it nor presses its buttons
  openSheet?.close(); $(".toast")?.remove();
  const v = document.createElement("div"); v.className = "veil" + (cls ? " v-" + cls : ""); const born = performance.now();
  v.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" tabindex="-1">${locked ? "" : `<button class="ib" data-a="close" aria-label="${t("Close")}">${icon("close")}</button>`}${html}</div>`;
  const s = { el: v.firstChild, locked, close() { if (openSheet !== s) return; openSheet = null; v.remove(); onClose?.(); } };
  openSheet = s; document.body.append(v); s.el.focus({ preventScroll: true });
  if (still) v.addEventListener("click", (e) => { if (performance.now() - born < 450) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  if (!locked && !still) v.addEventListener("click", (e) => e.target === v && s.close());
  acts(v, { close: () => s.close(), ...map });
  return s;
}
export const confirmSheet = (title, text, yes, f, tone = "red") => sheet(`<h1>${title}</h1><p class="soft">${text}</p><button class="btn ${tone}" data-a="yes">${yes}</button><button class="btn plain" data-a="close">${t("Cancel")}</button>`, { yes: () => { closeSheet(); f(); } });
export const botFace = (id, cls = "", mood = "") => `<span class="face ${cls}" data-bot="${id}" style="background-image:url(&quot;${portraitURL(id, mood)}&quot;)"></span>`;
/** Gives an opponent another expression wherever their face is shown inside el. */
export const feel = (el, id, mood) => { for (const f of el.querySelectorAll(`.face[data-bot="${id}"]`)) f.style.backgroundImage = `url("${portraitURL(id, mood)}")`; };
export const myFace = (cls = "") => `<span class="face ${cls}">${tg.known() ? esc([...tg.firstName()][0].toUpperCase()) : icon("user")}${tg.photo() ? `<img src="${esc(tg.photo())}" alt="" referrerpolicy="no-referrer">` : ""}</span>`;
export const pieceImg = (t, c, cls = "") => `<img class="${cls}" src="${pieceURL(t, c, settings.pieces)}" alt="">`;
export const bar = (title, right = "") => `<header class="bar"><button class="ib" data-a="back" aria-label="${t("Back")}">${icon("left")}</button><h2 class="cut">${title}</h2>${right || '<span class="ib"></span>'}</header>`;
export const seg = (a, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join("")}</div>`;
export const clock = (ms) => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return ms < 10000 ? (Math.floor(ms / 100) / 10).toFixed(1) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export function ago(ts) { const d = (Date.now() - ts) / 60000; if (d < 1) return t("Just now"); if (d < 60) return t("{n} min ago", { n: Math.floor(d) }); if (d < 1440) return t("{n} h ago", { n: Math.floor(d / 60) }); if (d < 10080) return t("{n} d ago", { n: Math.floor(d / 1440) }); return date(ts); }
export const streakBadge = () => `<span class="streak ${profile.daily.streak ? "lit" : ""}" title="${t("Daily puzzle streak")}">${pic("streak_flame")}${profile.daily.streak}</span>`;
export const reason = (r) => (r ? t(REASON[r]) : "");
const REASON = { mate: "by checkmate", resign: "by resignation", time: "on time", stalemate: "by stalemate", repetition: "by repetition", material: "by insufficient material", fifty: "by the 50-move rule", agreed: "by agreement" };
/** Horizontal move list. quality: optional per-move badge names. */
export function stripHTML(sans, cur, badge) { return sans.map((s, i) => `${i % 2 ? "" : `<span class="num">${i / 2 + 1}.</span>`}<button data-a="ply" data-v="${i + 1}" class="${i + 1 === cur ? "on" : ""}">${badge?.(i) || ""}${s}</button>`).join(""); }
/* The move list as a table, two moves to a row, with the current move kept in sight. */
export function moveTable(el, list, cur, badge) {
  const rows = []; for (let i = 0; i < list.length; i += 2) rows.push(`<tr><td>${i / 2 + 1}.</td>${[i, i + 1].map((k) => (list[k] ? `<td><button data-a="ply" data-v="${k + 1}" class="${k + 1 === cur ? "on" : ""}">${pieceImg(list[k].piece, list[k].color)}${list[k].san}${badge?.(k) || ""}</button></td>` : "<td></td>")).join("")}</tr>`);
  el.innerHTML = rows.length ? `<table dir="ltr">${rows.join("")}</table>` : `<p class="soft">${t("Your moves will be listed here.")}</p>`;
  const on = $(".on", el), a = el.getBoundingClientRect(), b = on?.getBoundingClientRect(); if (b) { if (b.bottom > a.bottom - 40) el.scrollTop += b.bottom - a.bottom + 46; else if (b.top < a.top + 6) el.scrollTop -= a.top + 6 - b.top; }
}
export function centerStrip(el) { const b = $(".on", el); if (b) el.scrollTo({ left: b.offsetLeft - el.offsetWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }
export function captured(fen) { // what each side has taken, and who is ahead
  const n = { p: 8, n: 2, b: 2, r: 2, q: 1 }, v = { p: 1, n: 3, b: 3, r: 5, q: 9 }, c = {}; let diff = 0;
  for (const ch of fen.split(" ")[0]) if (/[pnbrqPNBRQ]/.test(ch)) { c[ch] = (c[ch] || 0) + 1; diff += ch < "a" ? v[ch.toLowerCase()] : -v[ch]; }
  const lost = (white) => Object.keys(n).map((t) => pieceImg(t, white ? "w" : "b").repeat(Math.max(0, n[t] - (c[white ? t.toUpperCase() : t] || 0))).replace('class=""', 'class="gap"')).join("");
  const tag = (d) => (d > 0 ? `<span>+${d}</span>` : "");
  return { w: lost(false) + tag(diff), b: lost(true) + tag(-diff) };
}
