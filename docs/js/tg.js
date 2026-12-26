/* Telegram Mini App layer. The app never waits for it: launch parameters are read
 * straight from the URL so name and colours are right on the first frame, and the
 * official SDK is attached when (and if) it arrives.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { CONFIG } from "./config.js";
import * as store from "./store.js"; import { t } from "./i18n.js";

const launch = (() => {
  let raw = location.hash.slice(1);
  try { if (raw.includes("tgWebAppData")) sessionStorage.setItem("brilliant:launch", raw); else raw = sessionStorage.getItem("brilliant:launch") || ""; } catch {}
  const p = new URLSearchParams(raw), data = new URLSearchParams(p.get("tgWebAppData") || "");
  const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
  return { stamp: data.get("auth_date") || "", inside: !!p.get("tgWebAppVersion"), user: json(data.get("user")), theme: json(p.get("tgWebAppThemeParams")) || {}, platform: p.get("tgWebAppPlatform") || "", start: data.get("start_param") || new URLSearchParams(location.search).get("startapp") || new URLSearchParams(location.search).get("tgWebAppStartParam") || "" };
})();
export const inside = launch.inside, startParam = launch.start, launchStamp = launch.stamp;
export const user = launch.user && Number.isSafeInteger(launch.user.id) ? launch.user : null;
const tidy = (s, n) => String(s || "").replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, n);
export const known = () => !!tidy(user?.first_name, 32);
export const firstName = () => tidy(user?.first_name, 32) || t("You");
export const fullName = () => tidy([user?.first_name, user?.last_name].filter(Boolean).join(" "), 60) || t("You");
export const username = () => (/^\w{4,32}$/.test(user?.username || "") ? user.username : "");
export const premium = () => user?.is_premium === true;
export const language = () => user?.language_code || navigator.language || "en";
/* Only Telegram's own hosts, so a doctored link cannot make the app call somewhere else. */
export const photo = () => { try { const u = new URL(user?.photo_url || ""); return u.protocol === "https:" && /(^|\.)(t\.me|telegram\.org|telesco\.pe|cdn-telegram\.org)$/.test(u.hostname) ? u.href : ""; } catch { return ""; } };

export let app = null;
let theme = launch.theme, backHandler = null, closing = false;
const themeSubs = new Set();
export const onTheme = (f) => themeSubs.add(f);
export const themeParams = () => theme;
const since = (v) => !!app?.isVersionAtLeast?.(v);
const attempt = (f) => { try { return f(); } catch { return undefined; } };

export function isDark() {
  const bg = theme.bg_color;
  if (/^#[0-9a-f]{6}$/i.test(bg || "")) { const n = parseInt(bg.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; }
  return matchMedia("(prefers-color-scheme: dark)").matches || !matchMedia("(prefers-color-scheme: light)").matches;
}
export function load() {
  if (!inside) return;
  const s = document.createElement("script"); // cached by the service worker, so Telegram features also work offline
  s.src = "https://telegram.org/js/telegram-web-app.js"; s.async = true;
  s.onload = attach; document.head.append(s);
}
function attach() {
  app = window.Telegram?.WebApp;
  if (!app) return;
  attempt(() => app.ready()); attempt(() => app.expand());
  if (since("7.7")) attempt(() => app.disableVerticalSwipes()); // dragging a piece must never close the app
  if (since("8.0")) attempt(() => app.lockOrientation());
  attempt(() => app.onEvent("themeChanged", () => { theme = app.themeParams || theme; themeSubs.forEach((f) => f()); }));
  attempt(() => app.BackButton.onClick(() => backHandler?.()));
  if (since("7.0")) attempt(() => { app.SettingsButton.show(); app.SettingsButton.onClick(() => dispatchEvent(new Event("open-settings"))); });
  theme = app.themeParams || theme; themeSubs.forEach((f) => f());
  setBack(backHandler); guardClose(closing);
  startFullscreen();
  attempt(() => app.onEvent("homeScreenAdded", () => { shortcut = "added"; dispatchEvent(new Event("home-added")); })); checkHome().then(() => dispatchEvent(new Event("home-checked")));
  sync();
}
export function paint(color, bottom) { // colour Telegram's own header and bars to match the app
  if (!app) return;
  attempt(() => since("6.9") ? app.setHeaderColor(color) : app.setHeaderColor("bg_color"));
  attempt(() => app.setBackgroundColor(color));
  if (since("7.10")) attempt(() => app.setBottomBarColor(bottom || color));
}
export function setBack(f) { backHandler = f; if (app) attempt(() => (f ? app.BackButton.show() : app.BackButton.hide())); }
export function guardClose(on) { closing = on; if (app && since("6.2")) attempt(() => (on ? app.enableClosingConfirmation() : app.disableClosingConfirmation())); }
/* ---------- full screen and the phone's own buttons ----------
 * On Android, full screen also hides the back, home and recents buttons, but Telegram hides them only once: a swipe
 * from the edge brings them back, and they stay. Telegram hides them again whenever a Mini App updates its main button,
 * so the app sends "no main button" (which changes nothing else) shortly after the player's touches.
 * Below Android 12 the system itself shows the buttons on every touch and swallows that touch, so there it is left alone. */
let refused = false, hidTimer = 0, hidAt = 0;
export const android = launch.platform === "android" || (!launch.inside && /Android/.test(navigator.userAgent));
const SDK = +(navigator.userAgent.match(/Telegram-Android[^)]*SDK (\d+)/) || [])[1] || 0;
export const slow = /Telegram-Android[^)]*; LOW\)/.test(navigator.userAgent);
export const canFullscreen = () => since("8.0") && !refused && ["android", "ios"].includes(app.platform);
export const isFull = () => !!app?.isFullscreen;
export const canHideButtons = () => android && SDK >= 31 && canFullscreen();
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
export function hideButtons(wait = 350) {
  if (!canHideButtons() || !isFull()) return; clearTimeout(hidTimer);
  hidTimer = setTimeout(() => { if (typing() || document.hidden) return; hidAt = Date.now(); attempt(() => window.Telegram.WebView.postEvent("web_app_setup_main_button", false, { is_visible: false })); }, Math.max(wait, 1600 - (Date.now() - hidAt)));
}
/* The strip under the phone's buttons is never used for anything, whether the buttons show or not: they can come back at any
 * moment, for example after minimising. Telegram sometimes reports that strip as zero (while a keyboard is open, or just
 * after returning), so the largest value seen on this phone counts; before there is one, the height of three buttons. */
const inset = () => Math.min(96, Math.max(0, Math.round((app?.safeAreaInset?.bottom || 0) + (app?.contentSafeAreaInset?.bottom || 0))));
function edge() {
  if (!android) return; const now = inset(), full = isFull(); let known = +store.read("strip", 0) || 0; if (full && now > known) store.write("strip", (known = now));
  document.documentElement.style.setProperty("--keep", full ? (known || 48) + "px" : "0px");
}
/* After coming back, sizes are asked for again instead of trusting the old ones. */
const measure = () => { for (const k of ["web_app_request_safe_area", "web_app_request_content_safe_area", "web_app_request_viewport"]) attempt(() => window.Telegram.WebView.postEvent(k)); edge(); };
export function fullscreen(on) { if (canFullscreen()) attempt(() => (on ? !isFull() && app.requestFullscreen() : app.exitFullscreen())); edge(); }
function startFullscreen() {
  attempt(() => app.onEvent("fullscreenFailed", (e) => { if (e?.error === "UNSUPPORTED") refused = true; }));
  attempt(() => app.onEvent("fullscreenChanged", () => { edge(); if (isFull()) { attempt(() => app.lockOrientation()); hideButtons(600); } setTimeout(measure, 300); }));
  for (const k of ["safeAreaChanged", "contentSafeAreaChanged", "viewportChanged"]) attempt(() => app.onEvent(k, edge));
  const again = () => { if (store.settings.fullscreen && !isFull()) fullscreen(true); hideButtons(500); measure(); setTimeout(measure, 900); };
  attempt(() => app.onEvent("activated", again)); document.addEventListener("visibilitychange", () => !document.hidden && again());
  addEventListener("pointerup", () => hideButtons(), { passive: true, capture: true }); addEventListener("focusout", () => hideButtons(700));
  if (store.settings.fullscreen) fullscreen(true); edge();
}

/** kinds: light medium heavy | success warning error | select */
export function haptic(kind) {
  if (!store.settings.haptics) return;
  const h = app?.HapticFeedback;
  if (h && since("6.1")) return attempt(() => (kind === "select" ? h.selectionChanged() : ["success", "warning", "error"].includes(kind) ? h.notificationOccurred(kind) : h.impactOccurred(kind)));
  if (!inside && kind !== "select") attempt(() => navigator.vibrate?.(kind === "error" ? [20, 40, 20] : 8));
}

export function appLink(param = "") {
  if (CONFIG.botUsername) return `https://t.me/${CONFIG.botUsername}${CONFIG.appShortName ? "/" + CONFIG.appShortName : ""}?startapp${param ? "=" + encodeURIComponent(param) : ""}`;
  return location.origin + location.pathname + (param ? `?startapp=${encodeURIComponent(param)}` : "");
}
export async function share(text, param) {
  const url = appLink(param);
  if (app) return attempt(() => app.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`));
  if (navigator.share) return navigator.share({ text, url }).catch(() => {});
  return copy(text + " " + url).then((ok) => ok && dispatchEvent(new CustomEvent("toast", { detail: t("Link copied") })));
}
export const copy = (t) => navigator.clipboard?.writeText(t).then(() => true, () => false) ?? Promise.resolve(false);
export const canStory = () => since("7.8") && ["ios", "android"].includes(app?.platform);
export const story = (text, url, param = "") => attempt(() => app.shareToStory(url, { text: text.slice(0, 200), ...(premium() ? { widget_link: { url: appLink(param), name: t("Play") } } : {}) })); // Telegram allows links in stories for Premium only
export const canSendCard = () => since("8.0") && !!app.shareMessage && !!initData();
/** Opens Telegram's chat picker for a message the Worker prepared. True once it was sent. */
export const sendCard = (id) => new Promise((ok) => { try { app.shareMessage(id, (sent) => ok(!!sent)); } catch { ok(false); } });
export const download = (url, file_name) => attempt(() => app.downloadFile({ url, file_name }));
export const openLink = (u) => (app ? attempt(() => app.openLink(u)) : open(u, "_blank", "noopener"));
export const initData = () => app?.initData || "";
export function homeScreen() { // resolves to "missed" when a shortcut can be offered
  return new Promise((ok) => { if (!since("8.0")) return ok("unsupported"); attempt(() => app.checkHomeScreenStatus(ok)); setTimeout(() => ok("unknown"), 1500); });
}
export const addToHome = () => attempt(() => app.addToHomeScreen());
export let shortcut = ""; // the last known answer: added, missed, unknown or unsupported
export const checkHome = () => homeScreen().then((x) => (shortcut = shortcut === "added" ? shortcut : x));

/* ---------- CloudStorage: profile + latest 40 games follow the player to any device ---------- */
let cloudState = "off"; // off | ok | error
export const cloud = () => (cloudState === "off" && app && !since("6.9") ? "old" : cloudState);
const CLOUD_GAMES = 40;
const cs = (m, ...a) => new Promise((ok, no) => { const wait = setTimeout(() => no(Error("timeout")), 8000); app.CloudStorage[m](...a, (e, v) => { clearTimeout(wait); e ? no(Error(String(e))) : ok(v); }); });
const slim = ({ left, opts, clk, ...g }) => g;
async function sync() {
  if (!since("6.9") || !app.CloudStorage) return;
  try {
    let keys = await cs("getKeys"); if (erased()) { if (keys.length) await cs("removeItems", keys); erased(false); keys = []; } // erased while Telegram was out of reach
    const got = keys.length ? await cs("getItems", keys.filter((k) => k === "profile" || k === "settings" || store.travels.includes(k) || k.startsWith("g_"))) : {};
    const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
    let changed = store.mergeProfile(parse(got.profile)); if (store.mergeSettings(parse(got.settings))) dispatchEvent(new Event("settings-merged"));
    for (const k of store.travels) if (store.mergeTravel(k, parse(got[k]))) changed = true;
    const have = new Set(store.games.map((g) => g.id)), gone = new Set(store.read("gone", []));
    for (const [k, v] of Object.entries(got)) if (k.startsWith("g_")) { const g = store.cleanGame(parse(v)); if (g && !have.has(g.id) && !gone.has(g.id)) { store.saveGame(g); changed = true; } }
    cloudState = "ok";
    push("profile"); push("settings"); store.travels.forEach(push);
    for (const g of store.games.slice(0, CLOUD_GAMES)) if (!got["g_" + g.id]) push("game:" + g.id);
    const stale = keys.filter((k) => k.startsWith("g_") && !store.games.slice(0, CLOUD_GAMES).some((g) => "g_" + g.id === k));
    if (stale.length) cs("removeItems", stale).catch(() => {});
    if (changed) dispatchEvent(new Event("cloud-merged"));
  } catch { cloudState = "error"; }
}
const timers = {};
function push(what) {
  if (what.startsWith("ungame:")) store.write("gone", [...store.read("gone", []), what.slice(7)].slice(-200)); // remembered even without a connection, so it does not come back
  if (cloudState !== "ok") return;
  if (what === "profile" || what === "settings" || store.travels.includes(what)) { clearTimeout(timers[what]); timers[what] = setTimeout(() => { const s = JSON.stringify(store.travels.includes(what) ? store.read(what, {}) : store[what]); if (s.length < 4096) cs("setItem", what, s).catch(() => {}); }, 1200); }
  else if (what.startsWith("game:")) { const g = store.games.find((x) => x.id === what.slice(5)); const s = g && JSON.stringify(slim(g)); if (s && s.length < 4096) cs("setItem", "g_" + g.id, s).catch(() => {}); }
  else if (what.startsWith("ungame:")) { cs("removeItem", "g_" + what.slice(7)).catch(() => {}); }
}
store.onSave(push);
/* Erasing everything also has to reach the backup. If Telegram does not answer now, it is done on the next start. */
const ERASED = "brilliant-erased:" + (user?.id || "guest"), erased = (v) => { try { if (v === undefined) return !!localStorage.getItem(ERASED); v ? localStorage.setItem(ERASED, "1") : localStorage.removeItem(ERASED); } catch {} return false; };
export async function wipeCloud() { if (inside) erased(true); if (cloudState === "ok") { Object.values(timers).forEach(clearTimeout); cloudState = "off"; try { const k = await cs("getKeys"); if (k.length) await cs("removeItems", k); erased(false); } catch {} } }
