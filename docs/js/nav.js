/* Screen stack. Works with Telegram's back button and with the browser's.
 *
 * Going back should feel like turning back a page, so every step remembers how it was left: the scroll position, what the
 * screen itself says about its state (state()), or the whole screen, kept alive, when something only opens on top of it.
 * A main screen never appears twice: asking for one that is already below goes back to it instead of piling up.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as tg from "./tg.js";
import { icon, sheetOpen, sheetLocked, closeSheet } from "./ui.js"; import { t } from "./i18n.js"; import { crash } from "./notice.js"; import * as store from "./store.js";
const TABS = [["home", "home", "Home"], ["bots", "play", "Play"], ["puzzles", "puzzle", "Puzzles"], ["games", "review", "Review"], ["you", "user", "You"]];
/** Little dots on the tabs: name of the tab → a function that says whether it has something new. */
export const dots = {};
const screens = {}; let stack = [], live = null, app;
export const register = (o) => Object.assign(screens, o);
export function mount(el) {
  app = el; tg.setBack(null);
  if (!tg.inside) addEventListener("popstate", () => { if (sheetOpen()) { closeSheet(); history.pushState({}, ""); } else if (stack.length > 1) step(); else if (stack[0]?.name !== "home") { tab_("home"); history.pushState({}, ""); } });
}
const HUBS = new Set(["train", "titles", "stats", "shop", "climb", "guide", "report", "duo", "board"]), isTab = (k) => TABS.some((x) => x[0] === k);
const top = () => stack[stack.length - 1], scroller = () => app.querySelector(".screen > .scroll");
/* Leaving a screen that stays below: note how it looks. keep: hold on to the screen itself. */
function leave(keep) { const e = top(); if (!e) return; e.y = scroller()?.scrollTop || 0; let s = null; try { s = live?.state?.(); if (keep) live?.hide?.(); } catch {} if (s) e.params = { ...e.params, ...s }; if (keep && live) { e.kept = { root: app.querySelector(".screen"), live }; live = null; } }
/* Steps that leave the stack take their kept screens with them. */
function trim(next) { for (const e of stack) if (e.kept && !next.includes(e)) { e.kept.live.destroy?.(); e.kept = null; } stack = next; }
function render() {
  live?.destroy?.(); closeSheet(); const e = top(), { name, params, kept, y } = e; let root; live = null; app.textContent = "";
  if (kept) { ({ root, live } = kept); e.kept = null; app.append(root); live.shown?.(); }
  else { root = document.createElement("div"); root.className = "screen"; app.append(root); try { live = screens[name](root, params || {}) || {}; } catch (x) { crash(root, x, () => tab_("home")); live = {}; e.broken = true; } }
  if (stack.length === 1 && isTab(name)) { const n = document.createElement("nav"); n.className = "tabs"; n.innerHTML = TABS.map(([k, i, l]) => `<button data-k="${k}" ${k === name ? 'aria-current="page"' : ""}>${icon(i)}${dots[k]?.() ? "<u></u>" : ""}${t(l)}</button>`).join(""); n.onclick = (x) => { const b = x.target.closest("button"); if (b) { tg.haptic("select"); if (b.dataset.k === name && scroller()?.scrollTop > 40) scroller().scrollTo({ top: 0, behavior: "smooth" }); else tab_(b.dataset.k); } }; app.append(n); }
  if (y) { const s = scroller(); if (s) { s.scrollTop = y; if (s.scrollTop < y - 4) requestAnimationFrame(() => s.isConnected && (s.scrollTop = y)); } }
  tg.setBack(stack.length > 1 ? back : tg.android && name !== "home" ? () => (sheetOpen() ? closeSheet() : live?.back?.() === false || tab_("home")) : null); dispatchEvent(new Event("screen")); // Android's back goes to Home before it leaves the app
  place();
}
const tab_ = (k) => { trim([{ name: k }]); render(); };
export const toTab = tab_;
/** One screen with nothing around it and nothing below. */
export const only = (name, params) => { trim([{ name, params }]); render(); };
/** Opens a screen. replace: instead of the current one. keep: the current one waits underneath exactly as it is. */
export function go(name, params, replace, keep) {
  const same = (x) => x.name === name && (HUBS.has(name) || isTab(name) || (["review", "drill"].includes(name) && x !== top() && !!(params?.id || params?.gid) && x.params?.id === params.id && x.params?.gid === params.gid)), i = stack.findIndex(same);
  if (i >= 0) { const e = stack[i]; if (params) { e.params = params; e.y = 0; if (e.kept) { e.kept.live.destroy?.(); e.kept = null; } } trim(stack.slice(0, i + 1)); return render(); }
  if (replace && stack.length > 1) trim(stack.slice(0, -1)); else { leave(keep); if (!tg.inside && stack.length) history.pushState({}, ""); }
  stack.push({ name, params }); render();
}
/** Opens a screen directly above another one (the training page), whatever lay between. name null: just that one. */
export function into(base, name, params) { if (top()?.name === base) leave(); const i = stack.findIndex((x) => x.name === base); trim(i >= 0 ? stack.slice(0, i + 1) : [...stack.slice(0, 1), { name: base }]); if (name) { if (!tg.inside) history.pushState({}, ""); stack.push({ name, params }); } else Object.assign(top(), { y: 0, params: { open: "plan" } }); render(); }
function step(force) { if (!force && live?.back?.() === false) { if (!tg.inside) history.pushState({}, ""); return; } if (stack.length > 1) { trim(stack.slice(0, -1)); render(); } }
/** Leave the current screen. force skips the screen's own "are you sure". */
export function back(force) { if (document.documentElement.dataset.ad === "on") return; if (sheetOpen() && force !== true) { const out = sheetLocked(); closeSheet(); if (!out) return; force = true; } if (tg.inside) step(force === true); else if (force === true) step(true); else history.back(); }
/** Draws the dots again without touching the screen. */
export const dot = () => app.querySelectorAll(".tabs button").forEach((b) => { const on = dots[b.dataset.k]?.(), u = b.querySelector("u"); if (on && !u) b.querySelector("svg")?.after(document.createElement("u")); else if (!on) u?.remove(); });
export const refresh = () => { if (!stack.length) return; leave(); render(); };
export const current = () => top()?.name;

/* Telegram may close the app at any moment, and people reopen it seconds later. If that was not long ago, they find
 * themselves where they were. Only places that can be opened again safely count; a clocked game waits on Home, so that its
 * time does not start to run unasked. */
const SAFE = { game: (p, g) => g?.moves && !g.tc && { resume: true }, review: (p) => p.id && { id: p.id, at: p.at }, puzzle: (p) => ["rated", "daily", "theme"].includes(p.mode) && { mode: p.mode, theme: p.theme }, train: (p) => ({ open: p.open }), opening: null, setup: (p) => ({ bot: p.bot }) }, PLAIN = new Set(["titles", "stats", "shop", "climb", "guide", "report", "about", "duo", "board"]);
const safe = (e) => { const p = { ...e.params }, f = SAFE[e.name]; return f ? f(p, store.current()) || null : isTab(e.name) || PLAIN.has(e.name) ? {} : null; };
function place() { const l = []; for (const e of stack) { const p = !e.broken && safe(e); if (!p) break; l.push({ name: e.name, params: p, y: e.y || 0 }); } store.write("place", { at: Date.now(), l }); }
export const mark = () => { if (!stack.length) return; const e = top(), kept = e.params; e.y = scroller()?.scrollTop || 0; let s = null; try { s = live?.state?.(); } catch {} if (s) e.params = { ...kept, ...s }; place(); };
/** Goes back to where the last visit ended, if that was a moment ago. False when there is no such place. */
export function restore(within = 20 * 6e4) {
  const p = store.read("place"); store.drop("place"); if (!p || !Array.isArray(p.l) || !(Date.now() - p.at < within) || Date.now() < p.at) return false;
  const l = p.l.slice(0, 6).filter((e) => e && screens[e.name] && (isTab(e.name) || SAFE[e.name] || PLAIN.has(e.name))); if (!l.length || !isTab(l[0].name) || (l.length === 1 && l[0].name === "home")) return false;
  if (l.some((e) => e.name === "review" && !store.games.some((g) => g.id === e.params?.id)) || l.some((e) => e.name === "game" && !store.current()?.moves)) return false;
  stack = l.map((e) => ({ name: e.name, params: e.params || {}, y: +e.y || 0 })); if (!tg.inside) for (let i = 1; i < l.length; i++) history.pushState({}, ""); render(); return true;
}
