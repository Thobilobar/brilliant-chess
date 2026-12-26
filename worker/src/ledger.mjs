/* Per-player reward ledger: a pure state machine, so it can be tested without Cloudflare.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * begin → (fallback)* → complete + provider callback → granted. A reward is granted once per attempt.
 * `totals` only ever grows; the app subtracts what it has spent, so a lost reply is recovered on the next sync. */
export const KINDS = { review: 2, hint: 5, rush: 3, revive: 1, streak: 1, chest: 1, heart: 1, swap: 1, coins: 1 }; // must match `grant` in docs/js/config.js
export const config = (env) => {
  const n = (v, d, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || d)), secret = (s) => /^[a-f0-9]{64}$/.test(s || "");
  return {
    providers: [["adsgram", env.ADSGRAM_ENABLED === "true" && secret(env.ADSGRAM_CALLBACK_SECRET)], ["monetag", env.MONETAG_ENABLED === "true" && secret(env.MONETAG_CALLBACK_SECRET)], ["richads", env.RICHADS_ENABLED === "true"]].filter((p) => p[1]).map((p) => p[0]),
    dailyLimit: n(env.DAILY_LIMIT, 12, 1, 60), cooldownMs: n(env.COOLDOWN_SECONDS, 10, 5, 3600) * 1000, windowMs: 600000, lateMs: 48 * 3600000,
    dailyShares: n(env.DAILY_SHARES, 40, 1, 200),
    clientOnlyDaily: n(env.CLIENT_ONLY_DAILY, 4, 1, 20), // RichAds has no server callback, so its rewards have a cap of their own
  };
};
export const fresh = () => ({ attempts: [], totals: {}, day: "", grants: 0, clientGrants: 0, nextAllowed: 0, lastBegin: 0, budget: {}, metrics: {} });
export function transition(s, action, input, now, cfg) {
  const out = (data, status = 200) => ({ data, status }), no = (error, code, status = 409, extra = {}) => out({ error, code, ...extra }, status);
  const lane = action === "callback" ? "callback" : "client", b = (s.budget[lane] ||= { start: now, n: 0 });
  if (now - b.start >= 60000 || now < b.start) Object.assign(b, { start: now, n: 0 });
  if (++b.n > (lane === "callback" ? 30 : 60)) return no("Too many requests. Wait a moment.", "RATE_LIMIT", 429, { retryAfter: Math.ceil((b.start + 60000 - now) / 1000) });
  const day = new Date(now).toISOString().slice(0, 10); if (s.day !== day) Object.assign(s, { day, grants: 0, clientGrants: 0, shares: 0, runs: 0 });
  s.attempts = s.attempts.filter((a) => a.createdAt > now - 7 * 864e5).slice(-120);
  for (const a of s.attempts) if (a.status === "pending" && now > a.expiresAt) a.status = "expired";
  const count = (p, k) => { ((s.metrics[p] ||= {})[k] = (s.metrics[p][k] || 0) + 1); };
  const active = s.attempts.find((a) => a.status === "pending" && now <= a.showUntil && !a.complete);
  const view = (a) => ({ attemptId: a.id, kind: a.kind, provider: a.provider, deliveryId: a.deliveryId, status: a.status, verification: a.provider === "richads" ? "client" : "server", totals: s.totals });
  const settle = (a) => {
    if (a.status !== "pending" || !a.complete || (a.provider !== "richads" && !a.callbackAt)) return;
    a.status = "granted"; a.grantedAt = now; s.grants++; if (a.provider === "richads") s.clientGrants++;
    s.totals[a.kind] = (s.totals[a.kind] || 0) + KINDS[a.kind]; s.nextAllowed = now + cfg.cooldownMs; count(a.provider, "granted");
  };
  const usable = (p) => p !== "richads" || s.clientGrants < cfg.clientOnlyDaily;
  /* The phone knows which network has been paying and answering lately, so it may ask for an order. Only live networks count. */
  const ordered = (o) => { const l = String(o || "").split(",").filter((p, i, x) => cfg.providers.includes(p) && x.indexOf(p) === i); return l.length ? l : cfg.providers; };
  const select = (a, p, id) => { a.provider = p; a.tried.push(p); a.deliveryId = id; a.showUntil = now + cfg.windowMs; a.expiresAt = now + (p === "monetag" ? cfg.lateMs : cfg.windowMs); count(p, "requested"); };

  /* Puzzle rush: a run is announced at its start and can be handed in once, no faster than a quick player could solve. */
  if (action === "run") { if ((s.runs || 0) >= 150) return no("Too many runs today.", "RUN_LIMIT", 429); s.runs = (s.runs || 0) + 1; s.run = { id: input.id, kind: input.kind, at: now }; return out({ runId: input.id }); }
  if (action === "score") {
    const r = s.run; if (!r || r.id !== input.runId) return no("That run is not known.", "RUN"); s.run = null; const t = now - r.at, most = { 3: 180e3, 5: 300e3, s: 4 * 3600e3 }[r.kind] + 15 * 60e3;
    return t < input.score * 800 || t > most ? no("That score could not be checked.", "RUN") : out({ kind: r.kind });
  }
  if (action === "daily") { const fresh = !(s.dailies ||= []).includes(input.day); if (fresh) s.dailies = [...s.dailies, input.day].slice(-5); return out({ fresh }); }
  if (action === "share") { if ((s.shares || 0) >= cfg.dailyShares) return no("You have shared a lot today. Try again tomorrow.", "SHARE_LIMIT", 429); s.shares = (s.shares || 0) + 1; return out({ ok: true }); }
  if (action === "totals") return out({ totals: s.totals, left: Math.max(0, cfg.dailyLimit - s.grants) });
  if (action === "begin") {
    if (!Object.hasOwn(KINDS, input.kind)) return no("Unknown reward.", "INVALID", 400);
    const same = s.attempts.find((a) => a.requestId === input.requestId); if (same) return same.kind === input.kind ? out(view(same)) : no("Reward mismatch.", "MISMATCH");
    if (active && now - (active.showUntil - cfg.windowMs) < 90000) return no("Another ad is still being confirmed.", "ACTIVE");
    if (active) active.status = "cancelled"; // the app was closed in the middle of an ad; no ad runs this long
    if (s.grants >= cfg.dailyLimit) return no("You have reached today's ad limit.", "DAILY_LIMIT", 429);
    if (now < s.nextAllowed || now - s.lastBegin < 8000) return no("Wait a moment before the next ad.", "COOLDOWN", 429, { retryAfter: Math.ceil((Math.max(s.nextAllowed, s.lastBegin + 8000) - now) / 1000) });
    const order = ordered(input.order), p = order.find(usable); if (!p) return no("No ad network is available.", "NO_PROVIDER", 503);
    const a = { id: input.id, requestId: input.requestId, kind: input.kind, createdAt: now, status: "pending", tried: [], order }; select(a, p, input.id); s.lastBegin = now; s.attempts.push(a); return out(view(a), 201);
  }
  if (action === "callback") {
    const a = input.deliveryId ? s.attempts.find((x) => x.provider === input.provider && x.deliveryId === input.deliveryId) : s.attempts.findLast((x) => x.provider === input.provider && x.status === "pending" && now <= x.expiresAt); // without a reference, the newest one
    if (!a || a.status !== "pending") return out({ accepted: true, matched: false });
    if (!a.callbackAt) { a.callbackAt = now; count(a.provider, "confirmed"); } settle(a); return out({ accepted: true, matched: true });
  }
  const a = s.attempts.find((x) => x.id === input.attemptId); if (!a) return no("Reward not found.", "NOT_FOUND", 404);
  if (action === "status") return out(view(a));
  if (action !== "cancel" && input.deliveryId !== a.deliveryId) return no("The ad changed. Check again.", "DELIVERY");
  if (action === "complete") { if (a.status === "pending") a.complete = true; settle(a); return out(view(a)); }
  if (action === "cancel") { if (a.status === "pending" && !a.complete) { a.status = "cancelled"; s.nextAllowed = Math.max(s.nextAllowed, now + 15000); } return out(view(a)); }
  if (action === "fallback") {
    if (!["NO_FILL", "SDK"].includes(input.reason)) return no("Invalid reason.", "INVALID", 400);
    const p = a.status === "pending" && !a.complete && !a.callbackAt && (a.order || cfg.providers).find((x) => !a.tried.includes(x) && usable(x));
    count(a.provider, input.reason === "NO_FILL" ? "noFill" : "sdkFailed");
    if (!p) { if (a.status === "pending" && !a.callbackAt) a.status = "cancelled"; return no("No ad is available right now.", "NO_AD"); }
    select(a, p, input.id); return out(view(a));
  }
  return no("Unknown action.", "NOT_FOUND", 404);
}
