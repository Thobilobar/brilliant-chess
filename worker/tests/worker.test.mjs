import test from "node:test"; import assert from "node:assert/strict"; import { randomUUID as id } from "node:crypto";
import { transition, fresh, config } from "../src/ledger.mjs"; import { createWorker } from "../src/api.mjs"; import { verifyTelegram } from "../src/telegram.mjs";
const S = "a".repeat(64), env = { ADSGRAM_ENABLED: "true", ADSGRAM_CALLBACK_SECRET: S, MONETAG_ENABLED: "true", MONETAG_CALLBACK_SECRET: "b".repeat(64), MONETAG_ZONE_ID: "9", ONCLICKA_ENABLED: "true", ALLOWED_ORIGIN: "https://x.github.io", BOT_ID: "1" }, cfg = config(env);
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
  const o = go(s, "fallback", { ...m, reason: "SDK" }).data; assert.equal(o.provider, "onclicka"); assert.equal(go(s, "complete", o).data.status, "granted"); assert.equal(s.clientGrants, 1);
  const b = begin(s, T + 60000), n = go(s, "fallback", { ...b, reason: "NO_FILL" }, T + 60000).data; assert.equal(go(s, "fallback", { ...n, reason: "NO_FILL" }, T + 60000).data.code, "NO_AD", "client-only network is limited to one a day");
});
test("late Monetag confirmation still pays", () => { const s = fresh(), a = begin(s, T), m = go(s, "fallback", { ...a, reason: "NO_FILL" }).data; go(s, "complete", m); go(s, "callback", { provider: "monetag", deliveryId: m.deliveryId }, T + 20 * 3600e3); assert.equal(s.totals.review, 2); });
test("cooldown, daily limit, cancel and expiry", () => {
  const s = fresh(); let t = T; for (let i = 0; i < 12; i++, t += 61000) { const a = begin(s, t); go(s, "callback", { provider: "adsgram" }, t); go(s, "complete", a, t); if (!i) assert.equal(begin(s, t + 10000).code, "COOLDOWN"); }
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
