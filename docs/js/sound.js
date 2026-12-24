/* All sounds are synthesised on the fly, so there are no audio files to license or download.
 * SPDX-License-Identifier: GPL-3.0-or-later */
import { settings } from "./store.js";
let ctx, noise;
function ready() {
  if (!settings.sound) return null;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return ctx;
  } catch { return null; }
}
/* A wooden piece landing on a board: a filtered click plus a short, low thump. */
function knock(at, { f = 190, click = 1900, gain = 1, len = 0.07 } = {}) {
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; bp.type = "bandpass"; bp.frequency.value = click; bp.Q.value = 1.1;
  g.gain.setValueAtTime(0.5 * gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len * 0.55);
  s.connect(bp).connect(g).connect(ctx.destination); s.start(t); s.stop(t + len);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
  og.gain.setValueAtTime(0.42 * gain, t); og.gain.exponentialRampToValueAtTime(0.001, t + len * 1.5);
  o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + len * 1.6);
}
function tone(at, f, len = 0.18, gain = 0.12, type = "triangle") {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
}
const S = {
  move: () => knock(0), reply: () => knock(0, { f: 160, click: 1500 }),
  capture: () => { knock(0, { f: 230, click: 2900, gain: 1.15 }); knock(0.045, { f: 150, click: 1300, gain: 0.8 }); },
  castle: () => { knock(0); knock(0.11, { f: 165 }); },
  check: () => { knock(0, { gain: 1.1 }); tone(0.03, 880, 0.16, 0.1); },
  promote: () => { knock(0); [523, 659, 784].forEach((f, i) => tone(0.05 + i * 0.06, f, 0.16)); },
  illegal: () => tone(0, 150, 0.12, 0.12, "square"), premove: () => knock(0, { f: 260, click: 2400, gain: 0.4, len: 0.04 }),
  right: () => { tone(0, 659, 0.12); tone(0.09, 988, 0.22); }, wrong: () => { tone(0, 233, 0.16, 0.13); tone(0.12, 185, 0.26, 0.13); },
  start: () => { tone(0, 392, 0.14); tone(0.11, 587, 0.24); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.1, f, 0.32, 0.12)),
  lose: () => [440, 370, 294].forEach((f, i) => tone(i * 0.14, f, 0.34, 0.11)), draw: () => [440, 494, 440].forEach((f, i) => tone(i * 0.12, f, 0.24, 0.1)), low: () => tone(0, 740, 0.07, 0.09),
};
export function play(name) { if (ready()) try { S[name]?.(); } catch {} }
export const moveSound = (m, mine = true) => play(m.san.includes("+") || m.san.includes("#") ? "check" : m.promotion ? "promote" : m.captured ? "capture" : /^O/.test(m.san) ? "castle" : mine ? "move" : "reply");
/* iOS only starts audio from a touch. */
addEventListener("pointerdown", ready, { once: true, passive: true });
