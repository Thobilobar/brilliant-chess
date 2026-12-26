/* Tells the player what just happened and what to do about it: no connection, a new version, a full phone, a link that
 * cannot be read, or a fault in the app itself. One message at a time, and never the same one twice in a visit.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { t } from "./i18n.js"; import { esc, toast, sheet, closeSheet, icon, pic } from "./ui.js"; import * as tg from "./tg.js"; import { CONFIG } from "./config.js"; import { offline } from "./offline.js"; import * as store from "./store.js"; import { refused } from "./networks.js";
const told = new Set(); let last = "";
export function note(id, text, btn, run, secs) {
  if (told.has(id)) return; told.add(id); document.querySelector(".note")?.remove(); const d = document.createElement("div"); d.className = "note"; d.setAttribute("role", "alert");
  d.innerHTML = `<span class="grow">${esc(text)}</span>${btn ? `<button class="go">${esc(btn)}</button>` : ""}<button aria-label="${t("Close")}">${icon("close")}</button>`;
  d.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; d.remove(); if (b.className === "go") run(); }; document.body.append(d); if (secs) setTimeout(() => d.remove(), secs * 1000);
}
const parts = () => note("part", t("This part is not on your phone yet. Connect to the internet and try again."), t("Try again"), () => location.reload());
const missing = (m) => /dynamically imported module|Importing a module script failed|module script/i.test(m);
/** A screen that could not be drawn is replaced by this, instead of staying empty. */
export function crash(root, e, home) {
  remember(e); if (missing(String(e?.message))) parts();
  root.innerHTML = `<div class="crash">${pic("mark", "big")}<h1>${t("This page did not open")}</h1><p class="soft">${t("Nothing is lost. Your games and ratings are saved.")}</p><button class="btn gold big" data-c="home">${t("Go to Home")}</button><button class="btn" data-c="again">${t("Restart the app")}</button><button class="btn plain" data-c="tell">${t("Report a problem")}</button></div>`;
  root.onclick = (x) => { const k = x.target.closest("[data-c]")?.dataset.c; if (k === "home") home(); if (k === "again") location.reload(); if (k === "tell") report(); };
}
const remember = (e) => { last = String(e?.stack || e?.message || e || "").replaceAll(location.origin + location.pathname, "").split("\n").slice(0, 4).join(" / ").slice(0, 400); try { console.error(e); } catch {} };
/** Everything a report needs and nothing personal: version, phone, language, the last fault. */
export const details = () => [`${CONFIG.name} ${CONFIG.version}`, `Telegram ${tg.app ? tg.app.version + " " + tg.app.platform : "no"}`, navigator.userAgent, `${document.documentElement.lang}, ${innerWidth}x${innerHeight}, ${navigator.onLine ? "online" : "offline"}, save ${store.trouble() || "ok"}, backup ${tg.cloud()}`, refused.size && "Blocked: " + [...refused].slice(0, 6).join(", "), last && "Last fault: " + last].filter(Boolean).join("\n");
export function report() {
  const url = CONFIG.supportUrl || (CONFIG.sourceUrl ? CONFIG.sourceUrl + "/issues/new?title=" + encodeURIComponent("Problem in " + CONFIG.version) + "&body=" + encodeURIComponent("What happened:\n\n\nWhat I expected:\n\n\n" + details()) : "");
  sheet(`<h1>${t("Report a problem")}</h1><p>${t("Say what you did and what happened. These technical details help to find it. Your name and games are not in them.")}</p><pre class="tech" dir="ltr">${esc(details())}</pre>${url ? `<button class="btn gold big" data-a="open">${t("Write a report")}</button>` : ""}<button class="btn" data-a="copy">${t("Copy the details")}</button><p class="soft" style="font-size:14px">${t("Closing the app completely and opening it again often helps.")}</p>`,
    { open: () => { closeSheet(); tg.openLink(url); }, copy: () => tg.copy(details()).then((ok) => toast(t(ok ? "Copied" : "Copying is blocked here"))) });
}
export function watch(idle) {
  const ours = (s) => !s || String(s).includes(location.origin);
  addEventListener("error", (e) => { if (!e.message || !ours(e.filename) || /ResizeObserver/.test(e.message)) return; remember(e.error || e.message); note("fault", t("Something went wrong here. Nothing is lost."), t("Restart"), () => location.reload()); });
  addEventListener("unhandledrejection", (e) => { const m = String(e.reason?.message || e.reason || ""); if (e.reason?.name === "AbortError") return; remember(e.reason); if (missing(m)) parts(); });
  addEventListener("offline", () => toast(t("No internet. You can keep playing."))); addEventListener("online", () => toast(t("You are back online.")));
  if (!navigator.onLine) offline.status().then((s) => { if (!s.done) note("half", t("You are offline and some parts are not saved yet. Bots, puzzles or reviews may not open until you connect.")); }).catch(() => {});
  addEventListener("storage-trouble", () => note("full", t("Your phone could not save this. Free some space, or your newest progress may be lost.")));
  /* A new version is ready once its files are checked and saved. It is offered between games, never in the middle of one. */
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) { let ready = false; const offer = () => { if (ready && idle()) { ready = false; note("new", t("A new version is ready."), t("Update"), () => location.reload()); } }; navigator.serviceWorker.addEventListener("controllerchange", () => { ready = true; offer(); }); addEventListener("screen", offer); }
  const was = store.read("version", ""); if (was !== CONFIG.version) { store.write("version", CONFIG.version); if (was || store.profile.level) toast(t("Updated to version {n}", { n: CONFIG.version })); }
}
