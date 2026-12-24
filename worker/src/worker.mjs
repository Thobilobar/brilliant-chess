/* SPDX-License-Identifier: GPL-3.0-or-later */
import { DurableObject } from "cloudflare:workers"; import { transition, fresh, config } from "./ledger.mjs";
export class RewardLedger extends DurableObject {
  apply(action, input) { return this.ctx.storage.transaction(async (t) => { const s = (await t.get("ledger")) || fresh(), r = transition(s, action, input, Date.now(), config(this.env)); await t.put("ledger", s); return structuredClone(r); }); }
}
/* One shared picture. Telegram copies it as soon as the message is made, so ours is deleted after three days. */
export class CardStore extends DurableObject {
  async save(bytes) { await this.ctx.storage.put("jpeg", bytes); await this.ctx.storage.setAlarm(Date.now() + 3 * 864e5); }
  read() { return this.ctx.storage.get("jpeg"); }
  alarm() { return this.ctx.storage.deleteAll(); }
}
export { default } from "./api.mjs";
