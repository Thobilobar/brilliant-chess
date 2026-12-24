/* Brilliant Chess: a tiny inference engine for the Maia chess networks.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Maia is a neural network trained on millions of human games, so it predicts
 * the move a person of a given rating would play rather than the best move.
 * This file reads the compact .bin made by tools/convert_maia.py and runs one
 * forward pass (6 residual blocks, 64 channels) in plain JavaScript.
 * Input and policy encoding follow Leela Chess Zero's 112-plane format.
 */
const STRIDE = 10; // 8x8 board inside a one-square zero border

class Reader {
  constructor(buf) { this.buf = buf; this.dv = new DataView(buf); this.p = 0; }
  u32() { const v = this.dv.getUint32(this.p, true); this.p += 4; return v; }
  f32(n) { const v = new Float32Array(this.buf.slice(this.p, this.p + 4 * n)); this.p += 4 * n; return v; }
  conv() {
    const cout = this.u32(), cin = this.u32(), k = this.u32();
    const scale = this.f32(cout), bias = this.f32(cout);
    const n = k * k * cin * cout, q = new Int8Array(this.buf, this.p, n);
    this.p += n + ((4 - (n % 4)) % 4);
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) w[i] = q[i] * scale[i % cout];
    return { cin, cout, w, bias };
  }
  vec() { return this.f32(this.u32()); }
}

/* 3x3 convolution. Channel-last layout keeps the inner loop contiguous, and
 * zeros (over half of all activations after ReLU) are skipped outright. */
function conv3(c, input, out) {
  const { cin, cout, w, bias } = c;
  out.fill(0);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const o = ((y + 1) * STRIDE + x + 1) * cout;
    for (let j = 0; j < cout; j++) out[o + j] = bias[j];
    for (let t = 0; t < 9; t++) {
      const s = ((y + ((t / 3) | 0)) * STRIDE + x + (t % 3)) * cin;
      for (let i = 0; i < cin; i++) {
        const v = input[s + i];
        if (v === 0) continue;
        const wp = (t * cin + i) * cout;
        for (let j = 0; j < cout; j += 4) {
          out[o + j] += v * w[wp + j];
          out[o + j + 1] += v * w[wp + j + 1];
          out[o + j + 2] += v * w[wp + j + 2];
          out[o + j + 3] += v * w[wp + j + 3];
        }
      }
    }
  }
}
const relu = (a) => { for (let i = 0; i < a.length; i++) if (a[i] < 0) a[i] = 0; };

/* Move strings for the 80x64 policy planes: 56 sliding, 8 knight, 9 underpromotion. */
const F = "abcdefgh";
const name = (x, y) => F[x] + (y + 1);
export const POLICY = (() => {
  const map = new Map();
  const Q = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
  const N = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  let plane = 0;
  const add = (dx, dy, suffix, only7) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || X > 7 || Y < 0 || Y > 7 || (only7 && y !== 6)) continue;
      map.set(name(x, y) + name(X, Y) + suffix, [plane, x, y]);
    }
    plane++;
  };
  for (const [dx, dy] of Q) for (let s = 1; s <= 7; s++) add(dx * s, dy * s, "", false);
  for (const [dx, dy] of N) add(dx, dy, "", false);
  for (const dx of [-1, 0, 1]) for (const p of "rbq") add(dx, 1, p, true);
  return map;
})();

const mirror = (uci) => uci.replace(/[1-8]/g, (d) => 9 - d);

/** fens: every position of the game so far, oldest first, current last. */
export function encode(fens) {
  const x = new Float32Array(STRIDE * STRIDE * 112);
  const cur = fens[fens.length - 1].split(" ");
  const black = cur[1] === "b";
  const key = (f) => f.split(" ").slice(0, 4).join(" ");
  const seen = new Map(), reps = fens.map((f) => { const k = key(f), n = seen.get(k) || 0; seen.set(k, n + 1); return n; });
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
  const at = (rank, file, p, v) => { x[((rank + 1) * STRIDE + file + 1) * 112 + p] = v; };
  const all = (p, v) => { for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) at(r, f, p, v); };
  for (let h = 0; h < 8; h++) {
    let i = fens.length - 1 - h;
    const missing = i < 0;
    if (missing) i = 0;
    const board = fens[i].split(" ")[0];
    if (missing && board === START) break; // no invented history before move one
    const rows = board.split("/");
    for (let r = 0; r < 8; r++) {
      let file = 0;
      for (const c of rows[7 - r]) {
        if (c >= "1" && c <= "8") { file += +c; continue; }
        const white = c < "a", type = "pnbrqk".indexOf(c.toLowerCase());
        at(black ? 7 - r : r, file, h * 13 + type + (white === !black ? 0 : 6), 1);
        file++;
      }
    }
    if (reps[i] >= 1) all(h * 13 + 12, 1);
  }
  const has = (c) => cur[2].includes(c);
  const [uq, uk, tq, tk] = black ? ["q", "k", "Q", "K"] : ["Q", "K", "q", "k"];
  [uq, uk, tq, tk].forEach((c, i) => has(c) && all(104 + i, 1));
  if (black) all(108, 1);
  all(109, +cur[4] || 0);
  all(111, 1);
  return x;
}

export class MaiaNet {
  constructor(buffer) {
    const r = new Reader(buffer);
    if (r.u32() !== 0x314e4243) throw new Error("Not a valid network file");
    this.ch = r.u32();
    const blocks = r.u32();
    this.input = r.conv();
    this.res = [];
    for (let i = 0; i < blocks; i++) this.res.push({ c1: r.conv(), c2: r.conv(), w1: r.vec(), b1: r.vec(), w2: r.vec(), b2: r.vec() });
    this.p1 = r.conv(); this.p2 = r.conv();
  }
  se(b, y) {
    const C = this.ch, S = b.b1.length, pool = new Float32Array(C), mid = new Float32Array(S);
    for (let r = 1; r <= 8; r++) for (let f = 1; f <= 8; f++) { const o = (r * STRIDE + f) * C; for (let c = 0; c < C; c++) pool[c] += y[o + c] / 64; }
    for (let s = 0; s < S; s++) { let v = b.b1[s]; for (let c = 0; c < C; c++) v += b.w1[s * C + c] * pool[c]; mid[s] = v > 0 ? v : 0; }
    const g = new Float32Array(2 * C);
    for (let c = 0; c < 2 * C; c++) { let v = b.b2[c]; for (let s = 0; s < S; s++) v += b.w2[c * S + s] * mid[s]; g[c] = c < C ? 1 / (1 + Math.exp(-v)) : v; }
    for (let r = 1; r <= 8; r++) for (let f = 1; f <= 8; f++) { const o = (r * STRIDE + f) * C; for (let c = 0; c < C; c++) y[o + c] = y[o + c] * g[c] + g[C + c]; }
  }
  /** Probability of each legal move (UCI strings) for the last position in fens. */
  policy(fens, legal) {
    const C = this.ch, n = STRIDE * STRIDE * C;
    let x = new Float32Array(n), t = new Float32Array(n), y = new Float32Array(n);
    conv3(this.input, encode(fens), x); relu(x);
    for (const b of this.res) {
      conv3(b.c1, x, t); relu(t);
      conv3(b.c2, t, y); this.se(b, y);
      for (let i = 0; i < n; i++) { const v = x[i] + y[i]; x[i] = v > 0 ? v : 0; }
    }
    conv3(this.p1, x, t); relu(t);
    const P = this.p2.cout, out = new Float32Array(STRIDE * STRIDE * P);
    conv3(this.p2, t, out);
    const black = fens[fens.length - 1].split(" ")[1] === "b";
    const castle = { e1g1: "e1h1", e1c1: "e1a1" };
    const king = (() => { // a castling move is encoded as king-takes-rook
      const f = fens[fens.length - 1].split(" "), rows = f[0].split("/"), row = black ? rows[0] : rows[7];
      let file = 0; for (const c of row) { if (c >= "1" && c <= "8") file += +c; else { if (c.toLowerCase() === "k") return file === 4; file++; } }
      return false;
    })();
    const logits = legal.map((m) => {
      let u = black ? mirror(m) : m;
      if (king && castle[u]) u = castle[u];
      if (u.endsWith("n")) u = u.slice(0, 4); // knight promotion is the plain move
      const [p, fx, ry] = POLICY.get(u);
      return out[((ry + 1) * STRIDE + fx + 1) * P + p];
    });
    const max = Math.max(...logits), e = logits.map((v) => Math.exp(v - max)), sum = e.reduce((a, b) => a + b, 0);
    return legal.map((m, i) => ({ move: m, p: e[i] / sum })).sort((a, b) => b.p - a.p);
  }
}
