/* Screen stack. Works with Telegram's back button and with the browser's. SPDX-License-Identifier: GPL-3.0-or-later */
import * as tg from "./tg.js";
import { icon, sheetOpen, sheetLocked, closeSheet } from "./ui.js"; import { t } from "./i18n.js"; import { crash } from "./notice.js";
const TABS = [["home", "home", "Home"], ["bots", "play", "Play"], ["puzzles", "puzzle", "Puzzles"], ["games", "review", "Review"], ["you", "user", "You"]];
const screens = {}; let stack = [], live = null, app;
export const register = (o) => Object.assign(screens, o);
export function mount(el) {
  app = el; tg.setBack(null);
  if (!tg.inside) addEventListener("popstate", () => { if (sheetOpen()) { closeSheet(); history.pushState({}, ""); } else if (stack.length > 1) step(); });
}
function render() {
  live?.destroy?.(); closeSheet(); const { name, params } = stack[stack.length - 1], root = document.createElement("div"); root.className = "screen";
  app.textContent = ""; app.append(root); live = null; try { live = screens[name](root, params || {}) || {}; } catch (e) { crash(root, e, () => tab_("home")); live = {}; }
  const tab = stack.length === 1 && TABS.some((x) => x[0] === name);
  if (tab) { const n = document.createElement("nav"); n.className = "tabs"; n.innerHTML = TABS.map(([k, i, l]) => `<button data-k="${k}" ${k === name ? 'aria-current="page"' : ""}>${icon(i)}${t(l)}</button>`).join(""); n.onclick = (e) => { const b = e.target.closest("button"); if (b) { tg.haptic("select"); tab_(b.dataset.k); } }; app.append(n); }
  tg.setBack(stack.length > 1 ? back : tg.android && name !== "home" ? () => (sheetOpen() ? closeSheet() : tab_("home")) : null); dispatchEvent(new Event("screen")); // Android's back goes to Home before it leaves the app
}
const tab_ = (k) => { stack = [{ name: k }]; render(); };
export const toTab = tab_;
export function go(name, params, replace) { if (replace && stack.length > 1) stack.pop(); else if (!tg.inside && stack.length) history.pushState({}, ""); stack.push({ name, params }); render(); }
/** Opens a screen directly above another one (the training page), whatever lay between. name null: just that one. */
export function into(base, name, params) { const i = stack.findIndex((x) => x.name === base); if (i >= 0) stack = stack.slice(0, i + 1); else stack = [...stack.slice(0, 1), { name: base }]; if (name) { if (!tg.inside) history.pushState({}, ""); stack.push({ name, params }); } render(); }
function step(force) { if (!force && live?.back?.() === false) { if (!tg.inside) history.pushState({}, ""); return; } if (stack.length > 1) { stack.pop(); render(); } }
/** Leave the current screen. force skips the screen's own "are you sure". */
export function back(force) { if (document.documentElement.dataset.ad === "on") return; if (sheetOpen() && force !== true) { const out = sheetLocked(); closeSheet(); if (!out) return; force = true; } if (tg.inside) step(force === true); else if (force === true) { live = null; const s = stack.pop(); void s; render(); } else history.back(); }
export const refresh = () => stack.length && render();
export const current = () => stack[stack.length - 1]?.name;
