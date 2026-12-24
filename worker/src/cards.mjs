/* Picture sharing: keep the player's picture for a moment and ask Telegram to prepare a photo message with buttons,
 * which the player then sends to any chat, group or channel. SPDX-License-Identifier: GPL-3.0-or-later */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, MAX = 700000;
async function bytes(req) {
  const r = req.body?.getReader(), parts = []; let n = 0; if (!r) return null;
  for (;;) { const { value, done } = await r.read(); if (done) break; if ((n += value.byteLength) > MAX) { await r.cancel(); return null; } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return n > 1000 && out[0] === 0xff && out[1] === 0xd8 && out[2] === 0xff && out[n - 2] === 0xff && out[n - 1] === 0xd9 ? out : null; // a JPEG, whole
}
/* The message is signed with the bot's name, so it may not carry links or handles of the sender's choosing. */
const plain = (s, n) => (typeof s === "string" ? s.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ").replace(/\b[a-z][a-z0-9+.-]*:\/\/\S*|@\w+|\b[\w-]+\.(?:[a-z]{2,})(?:\/\S*)?/giu, "").replace(/ {2,}/g, " ").trim().slice(0, n) : "");
export function readCard(header) {
  try {
    if (!header || header.length > 6000) return null; const d = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(header), (c) => c.charCodeAt(0))));
    if (!d || typeof d !== "object" || !Array.isArray(d.buttons ?? [])) return null;
    const buttons = (d.buttons ?? []).slice(0, 2).map((b) => (Array.isArray(b) && typeof b[1] === "string" && /^[\w-]{0,480}$/.test(b[1]) ? { text: plain(b[0], 40), param: b[1] } : null)); if (buttons.some((b) => !b?.text)) return null;
    return { caption: plain(d.caption, 300), buttons };
  } catch { return null; }
}
export async function shareCard(req, url, env, uid, ledger, call) {
  const card = readCard(req.headers.get("X-Card")); if (!card || req.headers.get("Content-Type") !== "image/jpeg") return [{ error: "Invalid request", code: "INVALID" }, 400];
  const pic = await bytes(req); if (!pic) return [{ error: "Invalid picture", code: "INVALID" }, 400];
  const ok = await ledger("share", {}); if (ok.status !== 200) return [ok.data, ok.status];
  const id = crypto.randomUUID(), link = `${url.origin}/card/${id}.jpg`; await env.CARDS.getByName(id).save(pic);
  if (!card.buttons.length) return [{ url: link }, 200];
  if (!/^\d{5,16}:[\w-]{30,64}$/.test(env.BOT_TOKEN || "") || !/^\w{4,32}$/.test(env.BOT_USERNAME || "")) return [{ url: link, code: "NO_TOKEN" }, 200];
  /* The token appears only in this address. It is never logged or returned. */
  const r = await call(`https://api.telegram.org/bot${env.BOT_TOKEN}/savePreparedInlineMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    user_id: Number(uid), allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
    result: { type: "photo", id: id.slice(0, 32), photo_url: link, thumbnail_url: link, photo_width: 1080, photo_height: 1080, caption: card.caption, reply_markup: { inline_keyboard: card.buttons.map((b) => [{ text: b.text, url: `https://t.me/${env.BOT_USERNAME}?startapp${b.param ? "=" + b.param : ""}` }]) } },
  }) }).then((x) => x.json()).catch(() => null);
  return [r?.ok ? { url: link, messageId: r.result.id } : { url: link, code: "TELEGRAM_REFUSED", reason: String(r?.description || "no answer").slice(0, 120) }, 200];
}
export async function showCard(req, url, env) {
  const id = url.pathname.slice(6, -4), no = () => new Response("Not found", { status: 404 }); if (!["GET", "HEAD"].includes(req.method) || !url.pathname.endsWith(".jpg") || !UUID.test(id)) return no();
  const pic = await env.CARDS.getByName(id).read(); if (!pic) return no();
  return new Response(req.method === "HEAD" ? null : pic, { headers: { "Content-Type": "image/jpeg", "Content-Length": String(pic.byteLength), "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'", "Content-Disposition": 'inline; filename="brilliant-chess.jpg"', "Access-Control-Allow-Origin": "https://web.telegram.org" } });
}
