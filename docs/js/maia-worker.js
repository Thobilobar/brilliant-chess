/* Runs the Maia networks off the main thread. SPDX-License-Identifier: GPL-3.0-or-later */
import { MaiaNet } from "./maia-net.js";
const nets = new Map();
const get = (r) => { if (!nets.has(r)) { const p = fetch(new URL(`../nets/maia-${r}.bin`, import.meta.url)).then((x) => { if (!x.ok) throw Error("net"); return x.arrayBuffer(); }).then((b) => new MaiaNet(b)); p.catch(() => nets.delete(r)); nets.set(r, p); for (const k of nets.keys()) if (nets.size > 2 && k !== r) nets.delete(k); } /* two opponents' networks are enough to hold */ return nets.get(r); };
onmessage = async ({ data: { id, net, fens, legal } }) => {
  try { const n = await get(net); postMessage({ id, policy: legal ? n.policy(fens, legal) : [] }); } catch (e) { postMessage({ id, error: String(e.message || e) }); }
};
