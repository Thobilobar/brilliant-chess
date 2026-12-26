/* Coins and what they buy. Coins come from playing; they only buy looks, never strength, and nothing that used to be free is
 * for sale. SPDX-License-Identifier: GPL-3.0-or-later */
import * as store from "./store.js";
/* id: [kind, key, name, price] */
export const SHOP = [
  ["board", "ocean", "Ocean", 150], ["board", "forest", "Forest", 150], ["board", "blossom", "Blossom", 200], ["board", "ember", "Ember", 250], ["board", "frost", "Frost", 250], ["board", "royal", "Royal", 350], ["board", "night", "Midnight", 400], ["board", "gold", "Golden hall", 600],
  ["pieces", "jade", "Jade", 400], ["pieces", "frostfire", "Ice and fire", 500], ["pieces", "neon", "Neon", 600], ["pieces", "crown", "Crown jewels", 900],
  ["effect", "stars", "Stars", 120], ["effect", "petals", "Petals", 160], ["effect", "sparks", "Sparks", 200], ["effect", "coins", "Coin rain", 300],
].map(([kind, k, name, price]) => ({ kind, k, name, price, id: kind[0] + ":" + k }));
const item = (kind, k) => SHOP.find((x) => x.kind === kind && x.k === k);
export const coins = () => store.profile.coins;
export const owns = (kind, k) => { const x = item(kind, k); return !x || !!store.profile.owned[x.id]; };
export function earn(n) { store.profile.coins = Math.min(999999, store.profile.coins + n); store.saveProfile(); dispatchEvent(new Event("coins")); return n; }
export function buy(id) { const x = SHOP.find((i) => i.id === id), p = store.profile; if (!x || p.owned[id] || p.coins < x.price) return false; p.coins -= x.price; p.owned[id] = 1; store.saveProfile(); wear(x); dispatchEvent(new Event("coins")); return true; }
export function wear(x) { store.settings[x.kind] = x.k; store.saveSettings(); }
