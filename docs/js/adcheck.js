/* For the owner: t.me/<bot>?startapp=adcheck tries every network with test ads where the network offers them, and says what
 * happened. It pays nothing and counts nothing. English only. SPDX-License-Identifier: GPL-3.0-or-later */
import { CONFIG } from "./config.js"; import { sheet, esc } from "./ui.js"; import * as net from "./networks.js"; import * as tg from "./tg.js"; import * as ads from "./ads.js";
export function adcheck() {
  const out = {}, say = (k, v) => { out[k] = v; const e = document.querySelector(`[data-r="${k}"]`); if (e) e.textContent = v; const w = document.querySelector("[data-r=refused]"); if (w) w.textContent = [...net.refused].join(", ") || "nothing"; };
  const row = (k, h, btn) => `<div class="item" style="flex-wrap:wrap"><span class="grow" style="min-width:0"><b>${h}</b><small data-r="${k}" style="overflow-wrap:anywhere;white-space:normal">…</small></span>${btn ? `<button class="pill gold" style="margin:0" data-a="try" data-v="${k}">${btn}</button>` : ""}</div>`;
  sheet(`<h1>Ad check</h1><p class="soft">Only for the owner of this app. AdsGram and RichAds show test ads. Monetag has none, so only its connection is tried.</p><div class="list">${row("server", "Reward server")}${row("adsgram", "AdsGram", "Test ad")}${row("monetag", "Monetag", "Test")}${row("richads", "RichAds", "Test ad")}${row("refused", "Blocked by this app")}</div><button class="btn" data-a="copy">Copy the results</button>`, {
    try: async (k, b) => { b.disabled = true; say(k, "Working…"); const at = Date.now(), t = () => ((Date.now() - at) / 1000).toFixed(1) + " s";
      try { if (k === "monetag") { await net.ready(k); say(k, `Script loaded in ${t()}. Asking for an ad…`); const p = window["show_" + CONFIG.ads.monetag.zoneId]({ type: "preload", requestVar: "check", timeout: 10 }); await p; say(k, `An ad is available (${t()})`); } else { const r = await net.play(k, "reward", { debug: true }); say(k, ({ done: "Works: test ad shown", skip: "Works: test ad shown, closed early", none: "Connected, but no ad", fault: "Problem" })[r.result] + (r.why ? `. It said: ${r.why}` : "") + ` (${t()})`); } } catch (e) { say(k, `No: ${e?.message || e} (${t()})`); } b.disabled = false; },
    copy: () => tg.copy(`${CONFIG.name} ${CONFIG.version} ad check\n${Object.entries(out).map(([k, v]) => k + ": " + v).join("\n")}\nblocked: ${[...net.refused].join(", ") || "nothing"}`),
  }, { still: true });
  for (const k of ["adsgram", "monetag", "richads"]) say(k, net.has(k, "reward") ? "Not tried yet" : "No ID set");
  fetch(CONFIG.apiBase + "/health").then((r) => r.json()).then(async (d) => { say("server", `Live networks: ${esc(d.providers.join(", ") || "none")}. ${await ads.identity()}`); }).catch(() => say("server", "No answer"));
}
