/* Ray-marches one Staunton chess piece and writes RGBA (8-bit, straight alpha).
 * SPDX-License-Identifier: GPL-3.0-or-later
 * usage: render <piece> <material> <size> <profile.f32> <knight.f32|-> <out.rgba>
 * profile: 512x1024 signed distance field of the turned outline, r in [0,0.5), y in [0,1.0)
 * knight:  640x640 half-thickness map of the carved head, x in [-0.5,0.5), y in [0,1.0) */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } v3;
static v3 V(float x, float y, float z) { v3 a = {x, y, z}; return a; }
static v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static v3 mul(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static v3 norm(v3 a) { return mul(a, 1.f / sqrtf(dot(a, a) + 1e-12f)); }
static float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
#define PW 512
#define PH 1024
#define KN 640
static float prof[PW * PH], kn[KN * KN]; static char P; static int M;
static float samp(const float *t, int w, int h, float u, float v) {
  u = cl(u, 0, w - 1.001f); v = cl(v, 0, h - 1.001f); int i = u, j = v; float a = u - i, b = v - j; const float *q = t + j * w + i;
  return (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[w] * (1 - a) + q[w + 1] * a) * b;
}
static float lathe(v3 p) { float r = sqrtf(p.x * p.x + p.z * p.z), y = p.y, e = 0; if (y < 0) { float d0 = samp(prof, PW, PH, fminf(r, 0.498f) / 0.5f * PW, 0); if (d0 < 0) d0 = 0; return sqrtf(d0 * d0 + y * y) - 0.0015f; } if (y > 0.998f) { e = y - 0.998f; y = 0.998f; } if (r > 0.498f) { e += r - 0.498f; r = 0.498f; } return samp(prof, PW, PH, r / 0.5f * PW, y * PH) + e; }
static float box(v3 p, v3 b, float r) { float x = fabsf(p.x) - b.x + r, y = fabsf(p.y) - b.y + r, z = fabsf(p.z) - b.z + r; float ax = fmaxf(x, 0), ay = fmaxf(y, 0), az = fmaxf(z, 0); return sqrtf(ax * ax + ay * ay + az * az) + fminf(fmaxf(x, fmaxf(y, z)), 0) - r; }
static float smin(float a, float b, float k) { float h = fmaxf(k - fabsf(a - b), 0) / k; return fminf(a, b) - h * h * k * 0.25f; }
static float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static float SX = 1, SU = 1; /* widen and enlarge each piece so it reads at thumb size */
static float map0(v3 p);
static float map(v3 p) { return map0(V(p.x / (SX * SU), p.y / SU, p.z / (SX * SU))) * SU; }
/* below zero inside the wedge that is cut out of the bishop's head */
static float cut(v3 p) { float dx = 0.755f, dy = 0.656f, qx = p.x + 0.008f, qy = p.y - 0.592f, along = qx * dx + qy * dy, off = fabsf(qy * dx - qx * dy); return fmaxf((off - 0.021f - 0.135f * along) * 0.97f, -along); }
static float map0(v3 p) {
  float d = lathe(p);
  if (P == 'k') { /* flared cross */
    v3 q = p; q.y -= 0.912f; q.x /= 1.62f; q.z /= 1.5f; float fl = 1 + 5.5f * fabsf(q.y), fx = 1 + 5.5f * fabsf(q.x);
    float up = box(V(q.x / fl, q.y, q.z), V(0.0155f, 0.066f, 0.021f), 0.006f) * 0.75f, ac = box(V(q.x, (q.y - 0.012f) / fx, q.z), V(0.056f, 0.0155f, 0.021f), 0.006f) * 0.75f;
    d = smin(d, smin(up, ac, 0.008f), 0.010f);
  }
  if (P == 'q') { /* scalloped coronet */
    float a = atan2f(p.z, p.x), n = 10, s = 6.2831853f / n; a = a - s * floorf(a / s + 0.5f); float r = sqrtf(p.x * p.x + p.z * p.z);
    v3 q = V(r * cosf(a) - 0.272f, p.y - 0.866f, r * sinf(a)); float c = sqrtf(q.x * q.x * 0.25f + q.y * q.y + q.z * q.z) - 0.056f; d = smax(d, -c, 0.010f);
  }
  if (P == 'r') { /* battlements */
    float a = atan2f(p.z, p.x) + 0.5235988f, s = 1.0471976f; a = a - s * floorf(a / s + 0.5f); float r = sqrtf(p.x * p.x + p.z * p.z);
    float c = box(V(r * cosf(a) - 0.20f, p.y - 0.735f, r * sinf(a)), V(0.11f, 0.055f, 0.034f), 0.004f); d = smax(d, -c, 0.007f);
  }
  if (P == 'b') { /* the mitre: a wide wedge right through the head, so that the cut shows in the outline and nobody takes it for a pawn */
    d = smax(d, -cut(p), 0.006f);
  }
  if (P == 'n') {
    float u = (p.x + 0.5f) * KN, v = p.y * KN; float h = samp(kn, KN, KN, u, v), k; k = (fabsf(p.z) - h); 
    float e = h <= 0 ? -h + fmaxf(fabsf(p.z) - 0.002f, 0) * 0.5f : k; e *= 0.42f; d = smin(d, e, 0.012f);
  }
  return d;
}
static v3 nrm(v3 p) { const float e = 0.0011f; return norm(V(map(V(p.x + e, p.y, p.z)) - map(V(p.x - e, p.y, p.z)), map(V(p.x, p.y + e, p.z)) - map(V(p.x, p.y - e, p.z)), map(V(p.x, p.y, p.z + e)) - map(V(p.x, p.y, p.z - e)))); }
static float hash(float n) { float s = sinf(n) * 43758.547f; return s - floorf(s); }
static float noise(v3 p) { v3 i = V(floorf(p.x), floorf(p.y), floorf(p.z)), f = V(p.x - i.x, p.y - i.y, p.z - i.z); f = V(f.x * f.x * (3 - 2 * f.x), f.y * f.y * (3 - 2 * f.y), f.z * f.z * (3 - 2 * f.z)); float n = i.x + i.y * 57 + i.z * 113; 
#define H(o) hash(n + (o))
  return ((H(0) * (1 - f.x) + H(1) * f.x) * (1 - f.y) + (H(57) * (1 - f.x) + H(58) * f.x) * f.y) * (1 - f.z) + ((H(113) * (1 - f.x) + H(114) * f.x) * (1 - f.y) + (H(170) * (1 - f.x) + H(171) * f.x) * f.y) * f.z; }
static float fbm(v3 p) { return 0.5f * noise(p) + 0.25f * noise(mul(p, 2.03f)) + 0.125f * noise(mul(p, 4.1f)) + 0.0625f * noise(mul(p, 8.2f)); }
/* photo-studio surroundings: a large soft box up left, a strip on the right, a dim floor */
static float env(v3 r) { float s = 0.10f + 0.22f * ss(-0.3f, 1, r.y); float a = ss(0.62f, 0.82f, dot(r, norm(V(-0.62f, 0.62f, 0.62f)))); float b = ss(0.86f, 0.95f, dot(r, norm(V(0.93f, 0.28f, 0.30f)))); float c = ss(0.80f, 0.93f, dot(r, norm(V(0.1f, 0.98f, -0.15f)))); return s + 1.9f * a + 0.75f * b + 0.55f * c; }
typedef struct { v3 a, b; float spec, gloss, rim, sss, wood, vein; } mat;
static const mat MT[] = {
  /* 0 ivory  */ {{0.955f, 0.915f, 0.825f}, {0.87f, 0.80f, 0.68f}, 0.055f, 60, 0.05f, 0.30f, 0, 0},
  /* 1 onyx   */ {{0.085f, 0.082f, 0.088f}, {0.05f, 0.048f, 0.055f}, 0.10f, 60, 0.36f, 0.02f, 0, 0},
  /* 2 boxwood*/ {{0.90f, 0.70f, 0.42f}, {0.74f, 0.50f, 0.25f}, 0.050f, 50, 0.05f, 0.18f, 1, 0},
  /* 3 rosewd */ {{0.185f, 0.072f, 0.042f}, {0.085f, 0.032f, 0.022f}, 0.085f, 50, 0.30f, 0.05f, 1, 0},
  /* 4 marble */ {{0.94f, 0.945f, 0.96f}, {0.60f, 0.64f, 0.71f}, 0.075f, 90, 0.06f, 0.25f, 0, 1},
  /* 5 green  */ {{0.055f, 0.185f, 0.150f}, {0.30f, 0.50f, 0.42f}, 0.10f, 90, 0.30f, 0.06f, 0, 1},
  /* 6 silver */ {{0.86f, 0.88f, 0.91f}, {0.7f, 0.72f, 0.76f}, 0.62f, 120, 0.05f, 0, 0, 0},
  /* 7 bronze */ {{0.42f, 0.235f, 0.105f}, {0.30f, 0.15f, 0.07f}, 0.50f, 120, 0.12f, 0, 0, 0},
  /* the sets from the shop; what makes them special is in EX below */
  /* 8 pale jade */ {{0.80f, 0.93f, 0.82f}, {0.50f, 0.76f, 0.60f}, 0.085f, 90, 0.10f, 0.45f, 0, 0.55f},
  /* 9 deep jade */ {{0.030f, 0.215f, 0.140f}, {0.12f, 0.42f, 0.28f}, 0.11f, 90, 0.34f, 0.22f, 0, 0.6f},
  /* 10 ice      */ {{0.54f, 0.81f, 0.99f}, {0.93f, 0.99f, 1.0f}, 0.17f, 110, 0.10f, 0.50f, 0, 0.8f},
  /* 11 lava     */ {{0.062f, 0.030f, 0.030f}, {0.062f, 0.030f, 0.030f}, 0.08f, 50, 0.20f, 0.04f, 0, 0},
  /* 12 neon day */ {{0.86f, 0.95f, 0.98f}, {0.86f, 0.95f, 0.98f}, 0.10f, 100, 0.05f, 0.30f, 0, 0},
  /* 13 neon dark*/ {{0.070f, 0.050f, 0.135f}, {0.070f, 0.050f, 0.135f}, 0.12f, 100, 0.10f, 0.03f, 0, 0},
  /* 14 pearl    */ {{0.955f, 0.930f, 0.905f}, {0.90f, 0.84f, 0.86f}, 0.12f, 110, 0.06f, 0.35f, 0, 0.25f},
  /* 15 amethyst */ {{0.165f, 0.050f, 0.330f}, {0.34f, 0.15f, 0.58f}, 0.14f, 120, 0.30f, 0.12f, 0, 0.6f}};
/* trim: 0 none, 1 gold, 2 light tubes. glow: colour of the light tubes, cracks and edges */
typedef struct { int trim; v3 glow; float crack, edge; } extra;
static const extra EX[] = {{0}, {0}, {0}, {0}, {0}, {0}, {0}, {0}, {0, {0.5f, 0.9f, 0.65f}, 0, 0.12f}, {0, {0.35f, 0.9f, 0.6f}, 0, 0.18f}, {0, {0.10f, 0.45f, 0.95f}, 0, 0.30f}, {0, {1.0f, 0.36f, 0.05f}, 1, 0.45f},
  {2, {0.0f, 0.72f, 0.88f}, 0, 0.0f}, {2, {1.0f, 0.16f, 0.62f}, 0, 0.75f}, {1, {1, 1, 1}, 0, 0}, {1, {0.75f, 0.5f, 1.0f}, 0, 0.15f}};
/* where the rings, collars and crowns of each piece are, so they can be made of something else */
static float trims(v3 p) {
  v3 q = V(p.x / (SX * SU), p.y / SU, p.z / (SX * SU)); float r = sqrtf(q.x * q.x + q.z * q.z), y = q.y;
  #define BAND(a, b) (y > (a) && y < (b))
  if (BAND(0.060f, 0.107f) && (P != 'n' || r > 0.15f)) return 1;
  switch (P) { case 'p': return BAND(0.352f, 0.389f); case 'r': return BAND(0.502f, 0.535f) || BAND(0.612f, 0.640f); case 'b': return BAND(0.428f, 0.465f) || y > 0.800f;
    case 'q': return BAND(0.553f, 0.589f) || y > 0.862f; case 'k': return BAND(0.556f, 0.594f) || y > 0.842f; }
  return 0; }
static float occl(v3 p, v3 n) { float o = 0, w = 1; for (int i = 1; i <= 6; i++) { float h = 0.010f * i * (1 + 0.35f * i); o += (h - map(add(p, mul(n, h)))) * w; w *= 0.72f; } return cl(1 - 2.6f * o, 0, 1); }
static float shadow(v3 p, v3 l) { float t = 0.012f, s = 1; for (int i = 0; i < 48 && t < 0.9f; i++) { float h = map(add(p, mul(l, t))); s = fminf(s, 9 * h / t); if (s < 0.01f) return 0; t += cl(h, 0.006f, 0.05f); } return s * s * (3 - 2 * s); }
int main(int c, char **v) {
  if (c < 7) return 2; P = v[1][0]; { const char *k = "prnbqk"; const float sx[] = {1.08f, 1.08f, 1.04f, 1.08f, 1.10f, 1.10f}, su[] = {1.09f, 1.13f, 1.18f, 1.07f, 1.0f, 1.0f}; int i = strchr(k, P) - k; SX = sx[i]; SU = su[i]; } M = atoi(v[2]); int N = atoi(v[3]); const int S = 4; FILE *f = fopen(v[4], "rb"); if (!f || fread(prof, 4, PW * PH, f) != PW * PH) return 3; fclose(f);
  if (P == 'n') { f = fopen(v[5], "rb"); if (!f || fread(kn, 4, KN * KN, f) != KN * KN) return 4; fclose(f); }
  unsigned char *o = malloc(N * N * 4); const mat m = MT[M]; const float th = 0.245f, ct = cosf(th), st = sinf(th); /* camera looks down 14 degrees */
  const v3 fw = V(0, -st, -ct), up = V(0, ct, -st), key = norm(V(-0.55f, 0.72f, 0.62f)), fil = norm(V(0.85f, 0.25f, 0.55f)), view = mul(fw, -1);
  for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
    float R = 0, G = 0, B = 0, A = 0;
    for (int s = 0; s < S * S; s++) {
      float x = ((i + (s % S + 0.5f) / S) / N - 0.5f) * 1.085f, y = (1 - (j + (s / S + 0.5f) / S) / N) * 1.085f - 0.096f; /* frame: a little air on every side */
      v3 p = add(V(x, 0, 0), add(mul(up, y * 1.0f), mul(fw, -1.4f))); p.y += 0.0f; float t = 0; int hit = 0;
      for (int k = 0; k < 150 && t < 2.8f; k++) { float d = map(add(p, mul(fw, t))); if (d < 0.0004f) { hit = 1; break; } t += d * 0.85f; }
      if (!hit) continue; p = add(p, mul(fw, t)); v3 n = nrm(p); float nv = cl(dot(n, view), 0, 1);
      float g = 0; if (m.wood) { v3 q = V(p.x + 0.13f + 0.03f * noise(V(p.x * 5, p.y * 3, 1)), p.y, p.z - 0.31f); float ring = sqrtf(q.x * q.x + q.z * q.z) * 46 + 1.6f * fbm(V(p.x * 6, p.y * 2.2f, p.z * 6)); g = 0.5f + 0.5f * sinf(ring * 3.2f); g = g * g * 0.62f + 0.38f * fbm(V(p.x * 90, p.y * 7, p.z * 90)); }
      if (m.vein) { float w = fbm(V(p.x * 5 + 3, p.y * 5, p.z * 5)); float q = fabsf(sinf((p.x * 1.2f + p.y * 1.9f + p.z + 2.4f * w) * 8.0f)); g = powf(1 - q, 5) * 0.75f + 0.12f * w; }
      v3 al = add(mul(m.a, 1 - g), mul(m.b, g)); if (P == 'b') { v3 q = V(p.x / (SX * SU), p.y / SU, p.z / (SX * SU)); if (cut(q) < 0.004f && q.y > 0.5f) { float l = al.x + al.y + al.z; al = l < 1.2f ? add(mul(al, 1.6f), V(0.34f, 0.34f, 0.35f)) : mul(al, 0.62f); } } /* the inside of the cut: lighter on a dark piece, darker on a light one */
      const extra *x2 = &EX[M]; float tr = x2->trim ? trims(p) : 0, lit = 0; if (tr && x2->trim == 1) al = V(0.98f, 0.70f, 0.24f); if (tr && x2->trim == 2) { al = mul(x2->glow, 0.5f); lit = 0.62f + 0.33f * powf(nv, 1.5f); }
      if (x2->crack) { v3 c = V(p.x * 6.5f + 4, p.y * 6.5f, p.z * 6.5f); float w = 1.5f * fbm(mul(c, 0.7f)); float e2 = fabsf(noise(add(c, V(w, w * 1.3f, -w))) - 0.5f); lit = powf(cl(1 - e2 * 13.0f, 0, 1), 1.6f) * (1.0f - 0.85f * ss(0.22f, 0.70f, p.y)); }
      float ao = occl(p, n), sh = shadow(add(p, mul(n, 0.004f)), key);
      float kd = cl(dot(n, key), 0, 1), wrap = cl((dot(n, key) + m.sss) / (1 + m.sss), 0, 1), fd = cl(dot(n, fil), 0, 1), sky = 0.5f + 0.5f * n.y; float dif = 1.03f * (kd * 0.68f + wrap * 0.32f) * (0.20f + 0.80f * sh) + 0.17f * fd * ao + (0.15f + 0.21f * sky) * ao;
      v3 rf = add(mul(n, 2 * dot(n, view)), mul(view, -1)); float sp = tr && x2->trim == 1 ? 0.62f : m.spec; float fr = sp + (1 - sp) * powf(1 - nv, 5) * 0.55f, e = env(rf) * (0.35f + 0.65f * ao); v3 h = norm(add(key, view)); float hl = powf(cl(dot(n, h), 0, 1), m.gloss * 4) * 0.55f * sh;
      float rim = m.rim * powf(1 - nv, 2.4f) * (0.45f + 0.55f * ao) * (0.7f + 0.3f * n.y + 0.25f * fabsf(n.x)); float metal = sp > 0.3f; float dk = metal ? 0.35f : 1 - fr;
      float edge = 1 - 0.55f * powf(1 - nv, 3.0f) * (m.rim < 0.1f); 
      v3 col = add(mul(al, dif * dk * edge), metal ? mul(al, e * 0.95f) : V(fr * e, fr * e, fr * e)); col = add(col, V(hl + rim * 0.55f, hl + rim * 0.58f, hl + rim * 0.66f));
      { float ed = x2->edge * powf(1 - nv, 2.2f); col = add(mul(col, 1 - 0.75f * lit), add(mul(x2->glow, lit * 1.05f + ed), mul(V(1, 1, 1), powf(lit, 5) * (x2->crack ? 0.10f : 0.34f)))); if (x2->crack) col = add(col, mul(V(0.9f, 0.55f, 0.05f), powf(lit, 4) * 0.55f)); }
      R += powf(cl(col.x / (1 + 0.10f * col.x) * 1.03f, 0, 1), 1 / 1.35f); G += powf(cl(col.y / (1 + 0.10f * col.y) * 1.03f, 0, 1), 1 / 1.35f); B += powf(cl(col.z / (1 + 0.10f * col.z) * 1.03f, 0, 1), 1 / 1.35f); A += 1;
    }
    unsigned char *q = o + (j * N + i) * 4; if (A > 0) { q[0] = 255 * R / A + 0.5f; q[1] = 255 * G / A + 0.5f; q[2] = 255 * B / A + 0.5f; } else q[0] = q[1] = q[2] = 0; q[3] = 255 * A / (S * S) + 0.5f;
  }
  f = fopen(v[6], "wb"); fwrite(o, 4, N * N, f); fclose(f); return 0;
}
