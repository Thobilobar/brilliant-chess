/* SPDX-License-Identifier: GPL-3.0-or-later */
import { DurableObject } from "cloudflare:workers"; import { transition, fresh, config } from "./ledger.mjs";
export class RewardLedger extends DurableObject {
  apply(action, input) { return this.ctx.storage.transaction(async (t) => { const s = (await t.get("ledger")) || fresh(), r = transition(s, action, input, Date.now(), config(this.env)); await t.put("ledger", s); return structuredClone(r); }); }
}
export { default } from "./api.mjs";
