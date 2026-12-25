/* Languages. The English text is the key, so a missing translation falls back to readable English.
 * To add a language: add tools/lang/<code>.txt (see tools/build-lang.mjs), then its code to LANGS here, to ONE_OF.lang in store.js and to boot.js.
 * SPDX-License-Identifier: GPL-3.0-or-later */
export const LANGS = { en: "English", ru: "Русский", uk: "Українська", pt: "Português (Brasil)", es: "Español", id: "Bahasa Indonesia", hi: "हिन्दी", fil: "Filipino", tr: "Türkçe", ar: "العربية", fa: "فارسی", ur: "اردو", vi: "Tiếng Việt" };
const RTL = new Set(["fa", "ar", "ur"]), SAME = { in: "id", tl: "fil" }; // older codes for the same languages
/* English plurals and names of pieces as the object of a sentence. */
const EN = {
  "obj.p": "a pawn", "obj.n": "the knight", "obj.b": "the bishop", "obj.r": "the rook", "obj.q": "the queen",
  "{n} days": { one: "{n} day", other: "{n} days" }, "Go over the {n} you missed": { one: "Go over the one you missed", other: "Go over the {n} you missed" },
  "{n} moves decided this game. Let's find them.": { one: "One move decided this game. Let's find it.", other: "{n} moves decided this game. Let's find them." },
  "I beat {bot} ({r}) in {n} moves on {app}. Your turn?": { one: "I beat {bot} ({r}) in {n} move on {app}. Your turn?", other: "I beat {bot} ({r}) in {n} moves on {app}. Your turn?" },
};
export let lang = "en"; let D = {}, rules = new Intl.PluralRules("en");
export const rtl = () => RTL.has(lang);
export const match = (code) => { const c = String(code || "").toLowerCase().split(/[-_]/)[0]; return LANGS[c] ? c : SAME[c] || "en"; }; // anything else: English
export async function setLang(code) {
  if (!LANGS[code]) code = "en";
  try { D = code === "en" ? {} : (await import(`./lang/${code}.js`)).default; lang = code; } catch { D = {}; lang = "en"; }
  rules = new Intl.PluralRules(lang); const r = document.documentElement; r.lang = lang; r.dir = rtl() ? "rtl" : "ltr";
}
/** t("Rating {n}", {n: 5}). Values keep their own direction inside right-to-left text. */
export function t(key, p) {
  let s = D[key] ?? EN[key] ?? key;
  if (typeof s === "object") s = s[rules.select(p?.n ?? 0)] ?? s.other;
  return p ? s.replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : rtl() && !String(p[k]).startsWith("<") ? `\u2068${p[k]}\u2069` : String(p[k]))) : s;
}
export const comma = () => (rtl() ? "، " : ", ");
export const botName = (b) => D.names?.[b.id] ?? b.name;
export const botBio = (b) => D.bots?.[b.id]?.[0] ?? b.bio;
export const botHi = (b) => D.bots?.[b.id]?.[1] ?? b.hi;
/** Review sentences are stored as [key, values] and worded only when shown. */
export const worded = ([k, p]) => t(k, p?.piece ? { ...p, piece: t("obj." + p.piece) } : p);
export const date = (ts) => new Date(ts).toLocaleDateString(lang + "-u-nu-latn-ca-gregory", { day: "numeric", month: "short", year: "numeric" });
