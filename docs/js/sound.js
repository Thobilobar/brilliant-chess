/* Plays the sounds of soundbank.js. SPDX-License-Identifier: GPL-3.0-or-later */
import { settings } from "./store.js"; import { make, NAMES, TAKES } from "./soundbank.js";
let ctx, out, last = {}; const kept = new Map();
function ready() {
  if (!settings.sound) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 4; out.attack.value = 0.002; out.release.value = 0.12; out.connect(ctx.destination); warm(); }
    if (ctx.state !== "running") ctx.resume?.()?.catch?.(() => {});
    return ctx;
  } catch { return null; }
}
function buffer(name, take) { const k = name + take; let b = kept.get(k); if (!b) { const d = make(name, ctx.sampleRate, take); b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); kept.set(k, b); } return b; }
/* One sound at a time while the phone is idle, the most used first, so that the first move is not late. */
function warm() { const jobs = NAMES.flatMap((n) => Array.from({ length: TAKES[n] || 1 }, (_, i) => [n, i])), idle = window.requestIdleCallback || ((f) => setTimeout(f, 60)), go = () => { const j = jobs.shift(); if (!j) return; try { buffer(...j); } catch { return; } idle(go); }; idle(go); }
export function play(name) {
  if (!NAMES.includes(name) || !ready()) return; try { const n = TAKES[name] || 1, take = n > 1 ? ((last[name] ?? -1) + 1 + ((Math.random() * (n - 1)) | 0)) % n : 0; last[name] = take; const s = ctx.createBufferSource(); s.buffer = buffer(name, take); s.connect(out); s.start(); } catch {}
}
export const moveSound = (m, mine = true) => play(m.san.includes("+") || m.san.includes("#") ? "check" : m.promotion ? "promote" : m.captured ? "capture" : /^O/.test(m.san) ? "castle" : mine ? "move" : "reply");
/* iOS only starts audio from a touch. */
addEventListener("pointerdown", ready, { once: true, passive: true });
