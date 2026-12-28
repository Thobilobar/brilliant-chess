import test from "node:test"; import assert from "node:assert/strict"; import { randomUUID as id } from "node:crypto";
import { transition, fresh, config } from "../src/ledger.mjs"; import { createWorker } from "../src/api.mjs"; import { verifyTelegram } from "../src/telegram.mjs";
const S = "a".repeat(64), env = { ADSGRAM_ENABLED: "true", ADSGRAM_CALLBACK_SECRET: S, MONETAG_ENABLED: "true", MONETAG_CALLBACK_SECRET: "b".repeat(64), MONETAG_ZONE_ID: "9", RICHADS_ENABLED: "true", CLIENT_ONLY_DAILY: "1", ALLOWED_ORIGIN: "https://x.github.io", BOT_ID: "1" }, cfg = config(env);
const T = 1.8e12, go = (s, a, i, t = T) => transition(s, a, { id: id(), ...i }, t, cfg), begin = (s, t, kind = "review") => go(s, "begin", { kind, requestId: id() }, t).data;
test("a reward needs both the finished ad and the network's callback", () => {
  const s = fresh(), a = begin(s, T); assert.equal(a.provider, "adsgram");
  assert.equal(go(s, "complete", a).data.status, "pending"); go(s, "callback", { provider: "adsgram" }); assert.equal(go(s, "status", a).data.status, "granted"); assert.deepEqual(s.totals, { review: 2 });
  go(s, "callback", { provider: "adsgram" }); go(s, "complete", a); assert.deepEqual(s.totals, { review: 2 }, "never twice");
});
test("callback may arrive first", () => { const s = fresh(), a = begin(s, T, "hint"); go(s, "callback", { provider: "adsgram" }); assert.equal(go(s, "complete", a).data.status, "granted"); assert.equal(s.totals.hint, 5); });
test("a repeated begin is the same attempt, a parallel one is refused", () => { const s = fresh(), r = id(), x = go(s, "begin", { kind: "rush", requestId: r }).data; assert.equal(go(s, "begin", { kind: "rush", requestId: r }).data.attemptId, x.attemptId); assert.equal(go(s, "begin", { kind: "rush", requestId: id() }, T + 9000).data.code, "ACTIVE"); });
test("fallback walks each network once and old deliveries stop counting", () => {
  const s = fresh(), a = begin(s, T), m = go(s, "fallback", { ...a, reason: "NO_FILL" }).data; assert.equal(m.provider, "monetag"); assert.equal(go(s, "complete", a).data.code, "DELIVERY"); assert.equal(go(s, "callback", { provider: "adsgram" }).data.matched, false);
  const o = go(s, "fallback", { ...m, reason: "SDK" }).data; assert.equal(o.provider, "richads"); assert.equal(go(s, "complete", o).data.status, "granted"); assert.equal(s.clientGrants, 1);
  const b = begin(s, T + 60000), n = go(s, "fallback", { ...b, reason: "NO_FILL" }, T + 60000).data; assert.equal(go(s, "fallback", { ...n, reason: "NO_FILL" }, T + 60000).data.code, "NO_AD", "client-only network is limited to one a day");
});
test("the phone may choose the order, but only among live networks", () => {
  const s = fresh(), a = go(s, "begin", { kind: "hint", requestId: id(), order: "nope,richads,monetag,monetag" }).data; assert.equal(a.provider, "richads"); const m = go(s, "fallback", { ...a, reason: "SDK" }).data; assert.equal(m.provider, "monetag"); assert.equal(go(s, "fallback", { ...m, reason: "SDK" }).data.code, "NO_AD");
  assert.equal(go(fresh(), "begin", { kind: "hint", requestId: id(), order: "<x>" }).data.provider, "adsgram");
});
test("a missing confirmation does not block the next ad, and a confirmation pays the newest one", () => {
  const s = fresh(), a = begin(s, T); go(s, "complete", a); const b = begin(s, T + 60000, "hint"); assert.equal(b.provider, "adsgram"); go(s, "callback", { provider: "adsgram" }, T + 61000); go(s, "complete", b, T + 62000); assert.deepEqual(s.totals, { hint: 5 });
});
test("late Monetag confirmation still pays", () => { const s = fresh(), a = begin(s, T), m = go(s, "fallback", { ...a, reason: "NO_FILL" }).data; go(s, "complete", m); go(s, "callback", { provider: "monetag", deliveryId: m.deliveryId }, T + 20 * 3600e3); assert.equal(s.totals.review, 2); });
test("cooldown, daily limit, cancel and expiry", () => {
  const s = fresh(); let t = T; for (let i = 0; i < 12; i++, t += 61000) { const a = begin(s, t); go(s, "callback", { provider: "adsgram" }, t); go(s, "complete", a, t); if (!i) assert.equal(begin(s, t + 9000).code, "COOLDOWN"); }
  assert.equal(begin(s, t).code, "DAILY_LIMIT"); const n = fresh(), a = begin(n, T); go(n, "cancel", a); go(n, "callback", { provider: "adsgram" }); assert.deepEqual(n.totals, {}); const e = begin(n, T + 20000); assert.equal(go(n, "complete", e, T + 700000).data.status, "expired");
});
test("HTTP edge", async () => {
  const led = new Map(), REWARDS = { getByName: (u) => ({ apply: async (a, i) => { if (!led.has(u)) led.set(u, fresh()); return transition(led.get(u), a, i, Date.now(), cfg); } }) }, w = createWorker(async (r) => { if (r !== "good") throw 0; return "42"; }), E = { ...env, REWARDS };
  const post = (p, b, h = {}) => w.fetch(new Request("https://w" + p, { method: "POST", body: JSON.stringify(b), headers: { "Content-Type": "application/json", Origin: "https://x.github.io", Authorization: "tma good", ...h } }), E);
  assert.equal((await post("/v1/totals", {}, { Origin: "https://evil" })).status, 403); assert.equal((await post("/v1/totals", {}, { Authorization: "tma bad" })).status, 401); assert.equal((await post("/v1/begin", { kind: "review", requestId: id(), userId: "7" })).status, 400); assert.equal((await post("/v1/begin", { kind: "__proto__", requestId: id() })).status, 400);
  const a = await (await post("/v1/begin", { kind: "review", requestId: id() })).json(); const cb = (p) => w.fetch(new Request("https://w" + p), E);
  assert.equal((await cb(`/adsgram/reward/${"c".repeat(64)}?user_id=42`)).status, 401); assert.equal((await (await cb(`/adsgram/reward/${S}?user_id=42`)).json()).matched, true);
  assert.equal((await (await post("/v1/complete", { attemptId: a.attemptId, deliveryId: a.deliveryId })).json()).status, "granted"); assert.deepEqual((await (await post("/v1/totals", {})).json()).totals, { review: 2 });
  assert.equal((await w.fetch(new Request("https://w/health"), {})).status, 200); assert.equal((await w.fetch(new Request("https://w/v1/totals", { method: "POST" }), {})).status, 403, "an unconfigured worker is closed");
});
test("forged Telegram data is refused", async () => { await assert.rejects(verifyTelegram("user=%7B%22id%22%3A1%7D&auth_date=1&signature=" + "A".repeat(86), "1", { now: 1000 })); });
test("picture sharing", async () => {
  const led = fresh(), pics = new Map(), calls = [], REWARDS = { getByName: () => ({ apply: async (a, i) => transition(led, a, i, Date.now(), config({ ...env, DAILY_SHARES: "4" })) }) }, CARDS = { getByName: (n) => ({ save: async (b) => void pics.set(n, b), read: async () => pics.get(n) }) };
  let answer = { ok: true, result: { id: "msg1" } }; const w = createWorker(async (r) => { if (r !== "good") throw 0; return "42"; }, async (u, o) => { calls.push([u, JSON.parse(o.body)]); return Response.json(answer); });
  const E = { ...env, REWARDS, CARDS, BOT_USERNAME: "MyChessBot", BOT_TOKEN: "12345:" + "x".repeat(35) }, jpg = new Uint8Array(2000); jpg.set([255, 216, 255]); jpg.set([255, 217], 1998);
  const head = (d) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))), post = (d, body = jpg, h = {}, e = E) => w.fetch(new Request("https://w/v1/card", { method: "POST", body, headers: { "Content-Type": "image/jpeg", Origin: "https://x.github.io", Authorization: "tma good", "X-Card": head(d), ...h } }), e);
  const good = { caption: "🏆 Победа! visit evil.com @spam https://bad.example/x", buttons: [["Play", "c1ww0"], ["Watch", ""]] };
  const r = await (await post(good)).json(); assert.equal(r.messageId, "msg1"); assert.equal((await w.fetch(new Request(r.url), E)).headers.get("content-type"), "image/jpeg"); const sent = calls[0][1]; assert.equal(sent.user_id, 42); assert.equal(sent.allow_channel_chats, true); assert.equal(sent.result.reply_markup.inline_keyboard[0][0].url, "https://t.me/MyChessBot?startapp=c1ww0"); assert.match(sent.result.caption, /Победа!/); assert.doesNotMatch(sent.result.caption, /evil|spam|bad/); assert.doesNotMatch(JSON.stringify(r), /12345:/);
  assert.equal((await post(good, jpg, { Authorization: "tma bad" })).status, 401); assert.equal((await post(good, new Uint8Array(2000))).status, 400); assert.equal((await post(good, new Uint8Array(800000))).status, 400); assert.equal((await post({ buttons: [["Go", "x&y=https://evil"]] })).status, 400); assert.equal((await post(good, jpg, { Origin: "https://evil" })).status, 403);
  assert.equal((await (await post(good, jpg, {}, { ...E, BOT_TOKEN: "" })).json()).code, "NO_TOKEN"); answer = { ok: false, description: "nope" }; assert.equal((await (await post(good)).json()).code, "TELEGRAM_REFUSED"); assert.ok((await (await post({})).json()).url); assert.equal((await post(good)).status, 429); assert.equal((await w.fetch(new Request("https://w/card/nope.jpg"), E)).status, 404);
});
test("weekly board rules and the bot's replies", async () => {
  const { week } = await import("../src/board.mjs"), { answer, setup } = await import("../src/bot.mjs"); assert.equal(week(Date.UTC(2026, 11, 24)), "2026-W52"); assert.equal(week(Date.UTC(2027, 0, 1)), "2026-W53"); assert.equal(week(Date.UTC(2027, 0, 4)), "2027-W01");
  const s = fresh(); transition(s, "run", { id: "a", kind: "3" }, T, cfg); assert.equal(transition(s, "score", { runId: "a", score: 60 }, T + 20000, cfg).status, 409, "too fast"); transition(s, "run", { id: "b", kind: "3" }, T, cfg); assert.equal(transition(s, "score", { runId: "b", score: 20 }, T + 60000, cfg).data.kind, "3"); assert.equal(transition(s, "score", { runId: "b", score: 20 }, T + 60000, cfg).status, 409, "once");
  const e = { BOT_USERNAME: "MyChessBot", BOT_TOKEN: "12345:" + "x".repeat(35), APP_URL: "https://x.github.io/c/" }; assert.match(answer({ message: { chat: { id: 1, type: "private" }, from: { first_name: "$&", language_code: "ru" } } }, e).text, /^Привет, \$&!/); assert.equal(answer({ message: { chat: { id: 1, type: "group" } } }, e), null);
  const at = (language_code, text) => answer({ message: { text, chat: { id: 1, type: "private" }, from: { first_name: "A", language_code } } }, e).text; assert.match(at("de", "/start"), /^Hi A!/); assert.match(at("pt-br", "/start"), /^Oi, A!/); assert.match(at("fil"), /^Hi A! Handa/); assert.match(at("in", "/help"), /^Ketuk/); assert.match(at("de", "hello"), /^Tap Play/);
  const calls = [], tg = (hook, name) => async (u) => { const m = u.split("/").pop(); calls.push(m); return Response.json({ ok: true, result: m === "getMe" ? { username: name } : m === "getWebhookInfo" ? { url: hook } : true }); };
  assert.match(await setup("https://w", e, tg("https://other", "MyChessBot")), /somewhere else/); assert.match(await setup("https://w", e, tg("", "Wrong")), /belongs to @Wrong/); assert.ok(!calls.includes("setWebhook")); assert.match(await setup("https://w", e, tg("", "MyChessBot")), /^Ready/); assert.ok(calls.includes("setWebhook"));
  let menu; const keep = async (u, o) => { if (u.endsWith("setChatMenuButton")) menu = JSON.parse(o.body).menu_button; return u.endsWith("getChatMenuButton") ? Response.json({ ok: true, result: { type: "web_app", text: "Chess!", web_app: { url: "https://old/" } } }) : tg("", "MyChessBot")(u); };
  assert.match(await setup("https://w", e, keep), /menu button opens https:\/\/x\.github\.io\/c\//); assert.deepEqual(menu, { type: "web_app", text: "Chess!", web_app: { url: e.APP_URL } });
});
test("the main and the spare address may both ask, nobody else", async () => {
  const E = { ...env, ALLOWED_ORIGIN: "https://main.dev,https://spare.io" }, ask = (o) => w2.fetch(new Request("https://w/v1/totals", { method: "OPTIONS", headers: o ? { Origin: o } : {} }), E), w2 = (await import("../src/api.mjs")).createWorker();
  for (const o of ["https://main.dev", "https://spare.io"]) { const r = await ask(o); assert.equal(r.status, 204); assert.equal(r.headers.get("Access-Control-Allow-Origin"), o); }
  for (const o of ["https://evil.dev", "https://main.dev,https://spare.io", "", null]) assert.equal((await ask(o)).status, 403);
});
test("closing the app during an ad does not block the next one for long", () => {
  const s = fresh(), a = begin(s, T); assert.equal(begin(s, T + 30000).code, "ACTIVE"); const b = begin(s, T + 95000); assert.ok(b.attemptId && b.attemptId !== a.attemptId, JSON.stringify(b)); assert.equal(s.attempts[0].status, "cancelled");
});
