/* The bot's own voice: a welcome with a Play button, and cards for "@bot" typed in any chat.
 * Answers go back in the webhook response, so the token is needed only once, to register the webhook.
 * SPDX-License-Identifier: GPL-3.0-or-later */
const SAY = {
  en: ["Hi {name}! Ready for a game of chess?\n\nPlay 18 opponents who make human mistakes, solve puzzles, and see where your games turned.", "Play", "Daily puzzle", "Invite a friend", "Play chess with me", "Can you solve today's puzzle?"],
  ru: ["Привет, {name}! Сыграем в шахматы?\n\n18 соперников, которые ошибаются как люди, задачи и разбор ваших партий.", "Играть", "Задача дня", "Пригласить друга", "Сыграем в шахматы", "Решите задачу дня?"],
  fa: ["سلام {name}! آمادهٔ یک دست شطرنج هستی؟\n\nبا ۱۸ حریف بازی کن که مثل آدم‌ها اشتباه می‌کنند، معما حل کن و بازی‌هایت را مرور کن.", "بازی", "معمای روز", "دعوت از دوست", "بیا شطرنج بازی کنیم", "معمای امروز را حل می‌کنی؟"],
  ar: ["مرحبًا {name}! هل أنت مستعد لمباراة شطرنج؟\n\nالعب ضد 18 خصمًا يخطئون كالبشر، وحُلّ الألغاز، وراجع مبارياتك.", "العب", "لغز اليوم", "ادعُ صديقًا", "العب الشطرنج معي", "هل تحل لغز اليوم؟"],
  es: ["¡Hola, {name}! ¿Jugamos al ajedrez?\n\nJuega contra 18 rivales que se equivocan como personas, resuelve problemas y analiza tus partidas.", "Jugar", "Problema del día", "Invitar a un amigo", "Juega al ajedrez conmigo", "¿Resuelves el problema de hoy?"],
};
const say = (code) => SAY[String(code || "").slice(0, 2)] || SAY.en, link = (env, p = "") => `https://t.me/${env.BOT_USERNAME}?startapp${p ? "=" + p : ""}`;
export const tokenOk = (env) => /^\d{5,16}:[\w-]{30,64}$/.test(env.BOT_TOKEN || "") && /^\w{4,32}$/.test(env.BOT_USERNAME || "");
export async function hookSecret(env) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("brilliant-chess webhook " + env.BOT_TOKEN)); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
export function answer(u, env) {
  const m = u?.message, q = u?.inline_query;
  if (m && m.chat?.type === "private" && Number.isSafeInteger(m.chat.id) && !m.from?.is_bot) {
    const t = say(m.from?.language_code), name = String(m.from?.first_name || "").slice(0, 40);
    return { method: "sendMessage", chat_id: m.chat.id, text: name ? t[0].replace("{name}", () => name) : t[0].replace(/,? ?\{name\}/, ""), reply_markup: { inline_keyboard: [[{ text: "♟️ " + t[1], web_app: { url: env.APP_URL } }], [{ text: "🧩 " + t[2], url: link(env, "daily") }, { text: "📨 " + t[3], url: `https://t.me/share/url?url=${encodeURIComponent(link(env))}&text=${encodeURIComponent("♟️ " + t[4])}` }]] } };
  }
  if (q && typeof q.id === "string") {
    const t = say(q.from?.language_code), card = (id, title, p, text) => ({ type: "article", id, title, description: "Brilliant Chess", thumbnail_url: env.APP_URL + "assets/icon-192.png", input_message_content: { message_text: text }, reply_markup: { inline_keyboard: [[{ text: title, url: link(env, p) }]] } });
    return { method: "answerInlineQuery", inline_query_id: q.id, cache_time: 3600, is_personal: false, results: [card("play", t[1], "", "♟️ " + t[4]), card("daily", t[2], "daily", "🧩 " + t[5])] };
  }
  return null;
}
/** Opened once by the owner after adding BOT_TOKEN. Safe to repeat, and it never replaces somebody else's webhook. */
export async function setup(origin, env, call) {
  if (!tokenOk(env)) return "BOT_TOKEN is not set yet. In Cloudflare open Workers & Pages, brilliant-chess, Settings, Variables and Secrets, and add it as a Secret.";
  const api = (method, body = {}) => call(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
  const me = await api("getMe"); if (!me.ok) return "Telegram refused the token. Copy it again from @BotFather.";
  if (me.result.username !== env.BOT_USERNAME) return `That token belongs to @${me.result.username}, but this app uses @${env.BOT_USERNAME}. Nothing was changed.`;
  const url = origin + "/bot", now = (await api("getWebhookInfo")).result?.url || ""; if (now && now !== url) return "This bot already sends its messages somewhere else. Nothing was changed.";
  const set = await api("setWebhook", { url, secret_token: await hookSecret(env), allowed_updates: ["message", "inline_query"], max_connections: 20 });
  return set.ok ? `Ready. @${env.BOT_USERNAME} now answers messages, and shared pictures are on.${me.result.supports_inline_queries ? "" : " Optional: send /setinline to @BotFather so people can also type @" + env.BOT_USERNAME + " in any chat."}` : "Telegram did not accept the address. Try again in a minute.";
}
