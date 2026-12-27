/* One window at a time. Telegram can keep a minimised copy of the app alive while a second one is opened. Two copies would write
 * over each other's progress, so the one opened last goes on and the older one stops saving and says so.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js"; import * as tg from "./tg.js"; import { t } from "./i18n.js"; import { pic } from "./ui.js";
export function watch() {
  if (!self.BroadcastChannel) return; const c = new BroadcastChannel("brilliant:" + (tg.user?.id || "guest") + location.pathname), born = Date.now() + Math.random(); let out = false;
  c.onmessage = async (e) => {
    if (out || typeof e.data !== "number" || e.data <= born) return; out = true; await store.freeze(); document.documentElement.dataset.idle = "on"; dispatchEvent(new Event("window-lost"));
    const d = document.createElement("div"); d.className = "elsewhere"; d.innerHTML = `<div class="crash">${pic("mark", "big")}<h1>${t("The game is open in another window")}</h1><p class="soft">${t("Your progress is saved there.")}</p><button class="btn gold big">${t("Continue here")}</button></div>`; d.querySelector("button").onclick = () => location.reload(); document.body.append(d);
  };
  c.postMessage(born);
}
