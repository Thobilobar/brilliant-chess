/* Telegram initData check, carried over from Skybound. SPDX-License-Identifier: GPL-3.0-or-later */
// Telegram's documented third-party validation. The bot token is never needed.
export const TELEGRAM_PUBLIC_KEY =
  "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
const hex = (s) => Uint8Array.from(s.match(/.{2}/g), (x) => parseInt(x, 16));
export async function verifyTelegram(
  raw,
  botId,
  { now = Date.now(), maxAge = 86400, publicKey = TELEGRAM_PUBLIC_KEY } = {},
) {
  if (typeof raw !== "string" || raw.length > 8192 || !/^\d{1,16}$/.test(botId))
    throw Error("Invalid Telegram authentication");
  const params = new URLSearchParams(raw),
    seen = new Set();
  for (const [k] of params) {
    if (seen.has(k)) throw Error("Duplicate authentication field");
    seen.add(k);
  }
  const sig = params.get("signature"),
    stamp = params.get("auth_date");
  if (
    !sig ||
    !/^[A-Za-z0-9_-]{86}={0,2}$/.test(sig) ||
    !/^\d{1,12}$/.test(stamp || "")
  )
    throw Error("Reopen the game in updated Telegram");
  const age = now / 1000 - Number(stamp);
  if (age < -60 || age > maxAge) throw Error("Telegram session expired");
  const data = [...params]
    .filter(([k]) => k !== "hash" && k !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const bytes = Uint8Array.from(
    atob(
      sig.replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - (sig.length % 4)) % 4),
    ),
    (c) => c.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    hex(publicKey),
    "Ed25519",
    false,
    ["verify"],
  );
  if (
    bytes.length !== 64 ||
    !(await crypto.subtle.verify(
      "Ed25519",
      key,
      bytes,
      new TextEncoder().encode(`${botId}:WebAppData\n${data}`),
    ))
  )
    throw Error("Invalid Telegram authentication");
  let user;
  try {
    user = JSON.parse(params.get("user"));
  } catch (_) {
    throw Error("Missing Telegram user");
  }
  if (!Number.isSafeInteger(user?.id) || user.id <= 0 || user.is_bot === true)
    throw Error("Missing Telegram user");
  return String(user.id);
}
