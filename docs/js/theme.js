/* Light, dark, or follow Telegram's own colours. SPDX-License-Identifier: GPL-3.0-or-later */
import { settings } from "./store.js"; import * as tg from "./tg.js"; import { lang } from "./i18n.js";
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null), ch = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + ch(a).map((x, i) => Math.round(x * (1 - t) + ch(b)[i] * t).toString(16).padStart(2, "0")).join("");
const lum = (c) => ch(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const KEYS = ["--bg", "--bar", "--card", "--card2", "--line", "--text", "--soft", "--blue", "--gold", "--gold2", "--on-gold", "--accent"];
export function applyTheme() {
  const r = document.documentElement, auto = settings.theme === "auto", dark = auto ? tg.isDark() : settings.theme === "dark", t = tg.themeParams(), vars = {}, set = (k, v) => { vars[k] = v; r.style.setProperty(k, v); };
  r.dataset.mode = dark ? "dark" : "light"; KEYS.forEach((k) => r.style.removeProperty(k));
  const bg = hex(t.secondary_bg_color) || hex(t.bg_color), text = hex(t.text_color);
  if (auto && bg && text && contrast(bg, text) > 4) { // borrow the person's Telegram palette
    const card = hex(t.section_bg_color) || hex(t.bg_color) || mix(bg, text, 0.06), c = card === bg ? mix(bg, text, 0.07) : card;
    set("--bg", bg); set("--text", text); set("--card", c); set("--card2", mix(c, text, dark ? 0.13 : 0.09)); set("--line", mix(c, text, 0.15)); set("--soft", mix(c, text, 0.66)); set("--bar", hex(t.bottom_bar_bg_color) || hex(t.header_bg_color) || c); if (hex(t.link_color) && contrast(t.link_color, bg) > 3) set("--blue", t.link_color);
  }
  const btn = hex(t.button_color);
  if (settings.accent === "telegram" && btn) { // their accent colour, darkened or lightened only where text needs it
    const on = contrast(btn, "#ffffff") >= 3 ? "#ffffff" : "#14202e", base = getComputedStyle(r).getPropertyValue("--bg").trim(); let a = btn; for (let i = 0; i < 8 && contrast(a, hex(base) || "#1b2333") < 3.6; i++) a = mix(a, dark ? "#ffffff" : "#000000", 0.14);
    set("--gold", btn); set("--gold2", mix(btn, "#000000", 0.25)); set("--on-gold", on); set("--accent", a);
  }
  const near = (a, b) => ch(a).every((v, i) => Math.abs(v - ch(b)[i]) < 26), now = hex(getComputedStyle(r).getPropertyValue("--bg").trim()); r.dataset.wall = now && (dark ? near(now, "#1b2333") : near(now, "#eef1f7")) ? "on" : "off"; // the wallpaper only where it suits the colours
  const s = getComputedStyle(r); tg.paint(s.getPropertyValue("--bg").trim(), s.getPropertyValue("--bar").trim()); document.querySelector('meta[name="theme-color"]').content = s.getPropertyValue("--bg").trim();
  try { localStorage.setItem("brilliant:look", JSON.stringify({ mode: r.dataset.mode, lang, dir: r.dir, vars })); } catch {} // colours only, read by boot.js
}
tg.onTheme(applyTheme); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
