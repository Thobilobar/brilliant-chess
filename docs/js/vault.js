/* Encrypted on-device storage. SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Every save is sealed with AES-256-GCM before it touches the disk. The key is made on this device,
 * one per Telegram account, and marked non-extractable: the browser will use it for this app but will
 * not hand its bytes to anyone, this app's own code included. Each record is also bound to its owner and
 * name, so an edited, corrupted or swapped record fails to open and is thrown away instead of trusted.
 *
 * Limits worth knowing: someone who can run code inside the unlocked app on this phone can do what the
 * app can do. This protects data at rest and catches tampering; it does not make scores cheat-proof. */
const DB = "brilliant-chess", enc = new TextEncoder(), dec = new TextDecoder();
let db = null, key = null, ns = "guest", damaged = 0;
const legacy = "chessbound:", plain = "brilliant:", kept = "brilliant-held:"; // plain: only used where IndexedDB or WebCrypto is missing. kept: the newest records, when the disk refused them
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (t) => new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error || Error("storage")); });
const range = (p) => IDBKeyRange.bound(p, p + "\uffff");
const store = (mode) => db.transaction("kv", mode, { durability: "relaxed" }).objectStore("kv");
export const encrypted = () => !!key;
/* "" while saving works. "full": no room on the phone. "lost": the phone does not give access to the storage. */
let bad = ""; const say = (e) => globalThis.dispatchEvent?.(new Event(e)), trouble = (why) => { if (bad !== why) { bad = why; say("storage-trouble"); } }, fine = () => { if (bad) { bad = ""; say("storage-fine"); } };
/* everything: all small records, for the case that the disk was emptied while the app is open. relief: frees space elsewhere. */
export const help = { everything: () => new Map(), relief: async () => false };
export const troubled = () => bad;
export const damagedCount = () => damaged;

function openDB() {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(Error("slow")), 9000), r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("keys"); };
    r.onsuccess = () => { clearTimeout(t); r.result.onversionchange = () => { r.result.close(); if (db === r.result) db = null; }; r.result.onclose = () => { if (db === r.result) db = null; }; ok(r.result); }; r.onerror = () => { clearTimeout(t); no(r.error); };
  });
}
async function seal(name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, ct: await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(ns + "/" + name) }, key, enc.encode(JSON.stringify(value))) };
}
async function unseal(name, r) {
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv, additionalData: enc.encode(ns + "/" + name) }, key, r.ct))); }
  catch { damaged++; return undefined; }
}
/** Opens the vault for one owner and returns a Map of its small records (reviews are read on demand). */
export async function open(owner) {
  ns = owner; const out = new Map();
  try {
    if (!crypto?.subtle) throw Error("no crypto");
    db = await openDB();
    const keys = db.transaction("keys").objectStore("keys"); key = await req(keys.get(ns));
    if (!key) {
      const fresh = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const t = db.transaction(["keys", "kv"], "readwrite"); t.objectStore("keys").put(fresh, ns); t.objectStore("kv").delete(range(ns + "/")); await done(t); key = fresh; // records without their key are unreadable
    }
    const s = store("readonly"), [names, rows] = await Promise.all([req(s.getAllKeys(range(ns + "/k/"))), req(s.getAll(range(ns + "/k/")))]);
    await Promise.all(names.map(async (n, i) => { const name = n.slice(ns.length + 1), v = await unseal(name, rows[i]); if (v === undefined) store("readwrite").delete(n); else out.set(name.slice(2), v); }));
  } catch { db = key = null; for (const k of keysOf(plain)) { try { out.set(k.slice((plain + ns + ":").length), JSON.parse(localStorage.getItem(k))); } catch {} } }
  if (key) for (const k of keysOf(kept)) { try { const name = k.slice((kept + ns + ":").length), v = JSON.parse(localStorage.getItem(k)); out.set(name, v); put(name, v); } catch {} try { localStorage.removeItem(k); } catch {} }
  if (key) for (const k of keysOf(plain)) { // a visit when the storage would not open was kept aside: bring it home
    try { const name = k.slice((plain + ns + ":").length), v = JSON.parse(localStorage.getItem(k)), old = out.get(name); if (!name.startsWith("review:")) { const n = name === "games" && Array.isArray(old) && Array.isArray(v) ? [...v.filter((g) => !old.some((o) => o?.id === g?.id)), ...old] : (name === "profile" || name === "settings") && old ? (v?.at > old.at && (v.botGames ?? 9) + (v.puzzleDone ?? 9) >= (old.botGames ?? 0) + (old.puzzleDone ?? 0) ? v : old) : old ?? v; if (n !== old) { out.set(name, n); put(name, n); } } } catch {}
    try { localStorage.removeItem(k); } catch {}
  }
  for (const k of keysOf(legacy)) { // saves from the first test version, which were not encrypted
    const name = k.slice((legacy + ns + ":").length); if (name && !out.has(name) && !name.startsWith("review:")) { try { const v = JSON.parse(localStorage.getItem(k)); out.set(name, v); put(name, v); } catch {} }
    try { localStorage.removeItem(k); } catch {}
  }
  return out;
}
const keysOf = (p) => { try { return Object.keys(localStorage).filter((k) => k.startsWith(p + ns + ":")); } catch { return []; } };

/* Writes are merged: only the newest value of each record is sealed, in order, off the caller's path. */
let queue = new Map(), flying = new Map(), running = null, held = new Map(), again = 0;
const path = (name) => (name.startsWith("review:") ? "r/" + name.slice(7) : "k/" + name);
const go = () => (running ||= Promise.resolve().then(flush).finally(() => { running = null; if (queue.size) return go(); }));
export function put(name, value) { queue.set(name, value); held.delete(name); return go(); }
export const idle = () => (queue.size ? go() : running || Promise.resolve());
const tx = async (f) => { const t = db.transaction("kv", "readwrite", { durability: "relaxed" }); f(t.objectStore("kv")); await done(t); };
const isFull = (e) => /quota|full|space/i.test(`${e?.name} ${e?.message}`);
/* The connection to the disk broke, or the disk was emptied while the app was open. Open it again and write everything back. */
async function reopen() {
  try { db?.close(); } catch {} db = await openDB(); const keys = db.transaction("keys").objectStore("keys"), there = await req(keys.get(ns)), t = db.transaction(["keys", "kv"], "readwrite"); t.objectStore("keys").put(key, ns); await done(t);
  if (!there) for (const [n, v] of help.everything()) if (!queue.has(n) && !flying.has(n)) queue.set(n, v);
}
const aside = (n, v, p = plain) => { try { v === undefined ? localStorage.removeItem(`${p}${ns}:${n}`) : localStorage.setItem(`${p}${ns}:${n}`, JSON.stringify(v)); return true; } catch { return false; } };
async function flush() {
  while (queue.size) {
    const batch = (flying = queue); queue = new Map();
    if (!key) { let ok = true; for (const [n, v] of batch) if (!aside(n, v)) ok = false; ok ? fine() : trouble("full"); continue; }
    const rows = await Promise.all([...batch].map(async ([n, v]) => [path(n), v === undefined ? null : await seal(path(n), v)]));
    const write = () => tx((s) => { for (const [n, r] of rows) r ? s.put(r, ns + "/" + n) : s.delete(ns + "/" + n); });
    /* What to try when saving fails, mildest first. Reviews and downloaded extras can be made again, progress cannot. */
    let err = null; for (const cure of [null, () => (isFull(err) ? tx((s) => s.delete(range(ns + "/r/"))) : reopen()), () => (isFull(err) ? help.relief() : reopen()), () => help.relief()]) { try { if (cure) await cure(); await write(); err = null; break; } catch (e) { err = e; } }
    if (!err) { fine(); if (keysOf(kept).length) for (const n of batch.keys()) aside(n, undefined, kept); continue; }
    /* Nothing helped: the small records go to the other storage, which is read back at the next start, and it is tried again. */
    for (const [n, v] of batch) if (!n.startsWith("review:")) { held.set(n, v); if (n !== "games") aside(n, v, kept); }
    trouble(isFull(err) ? "full" : "lost"); clearTimeout(again); again = setTimeout(retry, 20000);
  }
}
/** Tries what could not be saved once more: after a while, and when the app comes back to the front. */
export function retry() { if (!held.size) return; for (const [n, v] of held) if (!queue.has(n)) queue.set(n, v); held = new Map(); go(); }
export async function get(name) {
  for (const m of [queue, flying]) if (m.has(name)) return m.get(name) === undefined ? null : structuredClone(m.get(name)); // still on its way to the disk
  if (!key) { try { return JSON.parse(localStorage.getItem(`${plain}${ns}:${name}`)); } catch { return null; } }
  let r = null; try { r = await req(store("readonly").get(ns + "/" + path(name))); } catch {} return r ? (await unseal(path(name), r)) ?? null : null;
}
/** Deletes every record and then the key itself, so nothing left on the disk can be read again. */
export async function destroy() {
  clearTimeout(again); held = new Map(); queue = new Map(); await running; flying = new Map(); for (const p of [plain, legacy, kept]) for (const k of keysOf(p)) localStorage.removeItem(k);
  if (db) { const t = db.transaction(["kv", "keys"], "readwrite"); t.objectStore("kv").delete(range(ns + "/")); t.objectStore("keys").delete(ns); await done(t); key = null; db.close(); db = null; }
}
