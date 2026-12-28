/* HTTP edge: origin check, Telegram identity, strict bodies, provider callbacks. SPDX-License-Identifier: GPL-3.0-or-later */
import { timingSafeEqual } from "node:crypto";
import { verifyTelegram } from "./telegram.mjs"; import { config } from "./ledger.mjs"; import { shareCard, showCard } from "./cards.mjs"; import { BOARD, nameOf, sweep } from "./board.mjs"; import { answer, hookSecret, setup, tokenOk } from "./bot.mjs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, UID = /^[1-9]\d{0,15}$/;
const json = (d, status = 200, extra = {}) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'", ...(d?.retryAfter ? { "Retry-After": String(d.retryAfter) } : {}), ...extra } });
const same = (a, b) => /^[a-f0-9]{64}$/.test(a || "") && /^[a-f0-9]{64}$/.test(b || "") && timingSafeEqual(new TextEncoder().encode(a), new TextEncoder().encode(b));
async function body(req, max = 1024) {
  if ((req.headers.get("Content-Type") || "").split(";")[0].trim() !== "application/json") throw Error("type");
  const r = req.body?.getReader(), d = new TextDecoder("utf-8", { fatal: true }); if (!r) throw Error("body"); let n = 0, t = "";
  for (;;) { const { value, done } = await r.read(); if (done) break; if ((n += value.byteLength) > max) { await r.cancel(); throw Error("size"); } t += d.decode(value, { stream: true }); }
  const v = JSON.parse(t + d.decode()); if (!v || typeof v !== "object" || Array.isArray(v)) throw Error("shape"); return v;
}
/* The game has a main and a spare address. "" when the request comes from anywhere else. */
const from = (req, env) => { const o = req.headers.get("Origin"); return o && String(env.ALLOWED_ORIGIN || "").split(",").map((x) => x.trim()).includes(o) ? o : ""; };
/* One player can ask the board for only so much in a minute, whatever it is. Counted per server, which is enough to stop a loop. */
const asked = new Map(); let since = 0, setAt = 0; // anyone can open /setup, so it does its work at most once a minute
const tooMany = (uid, now) => { if (now - since > 60000 || now < since) { asked.clear(); since = now; } const n = (asked.get(uid) || 0) + 1; asked.set(uid, n); return n > 40; };
const MAYBE = { begin: ["order"] }, FIELDS = { totals: [], begin: ["kind", "requestId"], fallback: ["attemptId", "deliveryId", "reason"], complete: ["attemptId", "deliveryId"], status: ["attemptId"], cancel: ["attemptId"] };
export const createWorker = (authenticate = verifyTelegram, call = (...a) => fetch(...a)) => ({
  async scheduled(event, env) { await sweep(env.DB, event.scheduledTime); },
  async fetch(req, env) {
    if (!env.BOT_ID && tokenOk(env)) env = { ...env, BOT_ID: env.BOT_TOKEN.split(":")[0] };
    const url = new URL(req.url), apply = async (uid, action, input) => env.REWARDS.getByName(uid).apply(action, input);
    if (req.url.length > 2048) return json({ error: "Request too long" }, 414);
    if (url.pathname === "/health") return json({ ok: true, service: "brilliant-chess", version: "1.4.0", providers: config(env).providers, share: tokenOk(env) && !!env.CARDS, board: !!env.BOT_ID && !!env.DB }, 200, { "Access-Control-Allow-Origin": from(req, env) || "null", Vary: "Origin" });
    if (url.pathname === "/setup" && req.method === "GET" && Date.now() - setAt < 60000) return new Response("This was done a moment ago. Wait a minute, then open the address again.", { status: 429, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60" } });
    if (url.pathname === "/setup" && req.method === "GET" && (setAt = Date.now())) return new Response(await setup(url.origin, env, call), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    if (url.pathname === "/bot") {
      if (req.method !== "POST" || !tokenOk(env) || !same(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), await hookSecret(env))) return json({ error: "Not found" }, 404);
      try { const a = answer(await body(req, 65536), env); return a ? json(a) : json({ ok: true }); } catch { return json({ ok: true }); }
    }
    /* Callback addresses contain a secret. Keep them out of the repository and out of logs. */
    const cb = /^\/(adsgram|monetag)\/reward\/([a-f0-9]{64})$/.exec(url.pathname);
    if (cb) {
      if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
      const [, provider, key] = cb, q = url.searchParams; if (!same(key, env[provider === "adsgram" ? "ADSGRAM_CALLBACK_SECRET" : "MONETAG_CALLBACK_SECRET"])) return json({ error: "Unauthorized" }, 401);
      try {
        if (provider === "adsgram") { const uid = q.get("user_id"); if (q.getAll("user_id").length !== 1 || !UID.test(uid)) return json({ error: "Invalid callback" }, 400); return json((await apply(uid, "callback", { provider })).data); }
        if (!q.get("ymid")) return json({ accepted: true, qualified: false }); // an ad without a reward behind it
        const m = /^([1-9]\d{0,15})\.([0-9a-f-]{36})$/.exec(q.get("ymid") || ""); if (!m || !UUID.test(m[2]) || (q.get("telegram_id") && q.get("telegram_id") !== m[1])) return json({ error: "Invalid callback" }, 400);
        if (q.get("zone_id") !== String(env.MONETAG_ZONE_ID) || q.get("event_type") !== "impression" || q.get("reward_event_type") !== "valued") return json({ accepted: true, qualified: false });
        return json((await apply(m[1], "callback", { provider, deliveryId: m[2] })).data);
      } catch { return json({ error: "Try again" }, 503); }
    }
    if (url.pathname.startsWith("/card/")) return showCard(req, url, env);
    const origin = from(req, env); if (!origin) return json({ error: "Origin not allowed" }, 403);
    const cors = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Card", "Access-Control-Max-Age": "86400" } });
    if (url.pathname === "/v1/card") {
      if (req.method !== "POST" || url.search) return json({ error: "Invalid request" }, 405, cors); let uid;
      try { const h = req.headers.get("Authorization") || ""; if (!h.startsWith("tma ") || h.length > 8200) throw Error("auth"); uid = await authenticate(h.slice(4), String(env.BOT_ID), { maxAge: Number(env.MAX_AUTH_AGE_SECONDS) || 86400 }); } catch { return json({ error: "Close and reopen Brilliant Chess in Telegram.", code: "TELEGRAM" }, 401, cors); }
      try { const [d, s] = await shareCard(req, url, env, uid, (a, i) => apply(uid, a, i), call); return json(d, s, cors); } catch { return json({ error: "Sharing is busy.", code: "UNAVAILABLE" }, 503, cors); }
    }
    const play = /^\/v1\/(run|score|board|leave|daily)$/.exec(url.pathname)?.[1];
    if (play) {
      if (req.method !== "POST" || url.search || !env.DB) return json({ error: "Invalid request" }, 405, cors); let uid, input, raw;
      try { input = await body(req); } catch { return json({ error: "Invalid request", code: "INVALID" }, 400, cors); }
      try { const h = req.headers.get("Authorization") || ""; if (!h.startsWith("tma ") || h.length > 8200) throw Error("auth"); raw = h.slice(4); uid = await authenticate(raw, String(env.BOT_ID), { maxAge: Number(env.MAX_AUTH_AGE_SECONDS) || 86400 }); } catch { return json({ error: "Close and reopen Brilliant Chess in Telegram.", code: "TELEGRAM" }, 401, cors); }
      if (tooMany(uid, Date.now())) return json({ error: "Too many requests. Wait a moment.", code: "RATE_LIMIT", retryAfter: 60 }, 429, cors);
      try { const [d, s] = await BOARD[play](input, { uid, name: nameOf(raw), db: env.DB, now: Date.now(), ledger: (a, i) => apply(uid, a, { ...i, id: crypto.randomUUID() }) }); return json(d, s, cors); } catch { return json({ error: "The board is busy.", code: "UNAVAILABLE" }, 503, cors); }
    }
    const action = /^\/v1\/(\w+)$/.exec(url.pathname)?.[1]; if (!Object.hasOwn(FIELDS, action || "")) return json({ error: "Not found" }, 404, cors);
    if (req.method !== "POST" || url.search) return json({ error: "Invalid request" }, 405, cors);
    let input, uid;
    try { input = await body(req); if (Object.keys(input).some((k) => !FIELDS[action].includes(k) && !(MAYBE[action]?.includes(k) && typeof input[k] === "string" && input[k].length < 64)) || FIELDS[action].some((k) => typeof input[k] !== "string" || (/Id$/.test(k) && !UUID.test(input[k])))) throw Error("fields"); } catch { return json({ error: "Invalid request", code: "INVALID" }, 400, cors); }
    try { const h = req.headers.get("Authorization") || ""; if (!h.startsWith("tma ") || h.length > 8200) throw Error("auth"); uid = await authenticate(h.slice(4), String(env.BOT_ID), { maxAge: Number(env.MAX_AUTH_AGE_SECONDS) || 86400 }); } catch { return json({ error: "Close and reopen Brilliant Chess in Telegram.", code: "TELEGRAM" }, 401, cors); }
    try { const r = await apply(uid, action, { ...input, id: crypto.randomUUID() }), d = r.data; if (d.provider === "monetag") d.ymid = `${uid}.${d.deliveryId}`; return json(d, r.status, cors); } catch { return json({ error: "The reward service is busy.", code: "UNAVAILABLE" }, 503, cors); }
  },
});
export default createWorker();
