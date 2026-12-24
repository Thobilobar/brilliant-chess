#!/usr/bin/env python3
"""Paints the textured boards into docs/js/boards/*.js. Everything is procedural noise; no photos.
SPDX-License-Identifier: GPL-3.0-or-later   Usage: boards.py [--sheet out.png]"""
import base64, io, json, os, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image
S = 96; N = 8 * S; rng = np.random.default_rng(64)
def noise(h, w, sy, sx, seed):
    r = np.random.default_rng(seed).standard_normal((h, w)); n = nd.gaussian_filter(r, (sy, sx), mode='wrap'); return n / n.std()
def wood(base, dark, seed, vertical=True):
    """One square of veneer: slow colour drift, growth rings seen from the side, fine pores."""
    H = S * 3; y, x = np.mgrid[0:H, 0:H] / S; w = noise(H, H, 60, 14, seed) * .10; rings = .5 + .5 * np.sin((x * 1.5 + w + .10 * np.sin(y * .8 + seed)) * 2 * np.pi * 2.4); rings = rings ** 2.4
    g = .55 * rings + .20 * noise(H, H, 40, 2.0, seed + 1).clip(-2, 2) / 2 + .16 * noise(H, H, 14, .7, seed + 2).clip(-2, 2) / 2 + .16 * noise(H, H, 70, 30, seed + 3); oy, ox = np.random.default_rng(seed).integers(0, S * 2, 2); g = g[oy:oy + S, ox:ox + S].clip(-.25, 1.1)
    if not vertical: g = g.T
    return np.array(base) * (1 - g[..., None]) + np.array(dark) * g[..., None]
def marble(base, vein, seed):
    H = S * 2; y, x = np.mgrid[0:H, 0:H] / S; w = noise(H, H, 16, 16, seed) * .55 + noise(H, H, 5, 5, seed + 9) * .14; v = 1 - np.abs(np.sin((x * .55 + y * .8 + w) * 2.6)); g = .75 * v ** 14 + .30 * v ** 3 + .10 * noise(H, H, 26, 26, seed + 4) + .03 * noise(H, H, .7, .7, seed + 5); g = g[S // 2:S // 2 + S, S // 3:S // 3 + S].clip(-.2, 1)
    return np.array(base) * (1 - g[..., None]) + np.array(vein) * g[..., None]
def vinyl(base, seed): g = noise(S, S, .8, .8, seed) * 2.0 + noise(S, S, 2.2, 2.2, seed + 1) * 1.3; return np.array(base) + g[..., None]
def board(light, dark, groove):
    out = np.zeros((N, N, 3))
    for r in range(8):
        for f in range(8): out[r * S:r * S + S, f * S:f * S + S] = (light if (r + f) % 2 == 0 else dark)(r * 8 + f + 100)
    if groove: # inlaid squares: a hairline shadow and highlight where they meet
        for i in range(1, 8):
            out[:, i * S - 1] *= .86; out[:, i * S] *= 1.05; out[i * S - 1, :] *= .86; out[i * S, :] *= 1.05
    y, x = np.mgrid[0:N, 0:N] / N; out *= (1.035 - .075 * ((x - .35) ** 2 + (y - .3) ** 2))[..., None] # soft light from the upper left
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))
B = {
 'tournament': lambda: board(lambda s: vinyl((236, 236, 214), s), lambda s: vinyl((106, 146, 94), s), False),
 'wood': lambda: board(lambda s: wood((233, 201, 152), (206, 164, 108), s), lambda s: wood((176, 122, 78), (134, 86, 52), s), True),
 'stone': lambda: board(lambda s: marble((232, 232, 228), (176, 180, 184), s), lambda s: marble((112, 130, 142), (74, 90, 102), s), True)}
if __name__ == '__main__':
    d = os.path.dirname(os.path.abspath(__file__)) + '/../../docs/js/boards'; os.makedirs(d, exist_ok=True); im = {k: f() for k, f in B.items()}
    for k, i in im.items():
        b = io.BytesIO(); i.save(b, 'WEBP', quality=80, method=6); t = f'/* {k} board, painted for Brilliant Chess by tools/pieces3d/boards.py. SPDX-License-Identifier: GPL-3.0-or-later */\nexport default "{base64.b64encode(b.getvalue()).decode()}";\n'; open(f'{d}/{k}.js', 'w').write(t); print(k, len(t) // 1024, 'KB')
    for k, i in im.items(): i.save(f'/tmp/board_{k}.png')
