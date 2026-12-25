"""Turns the full-size artwork (1024 px PNG files) into the small pictures the app ships.
Usage: python3 tools/import_art.py <folder with the PNG files>   Needs numpy, scipy and Pillow.
SPDX-License-Identifier: GPL-3.0-or-later"""
import sys, io, base64, json, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
SRC = pathlib.Path(sys.argv[1]); ROOT = pathlib.Path(__file__).resolve().parent.parent / 'docs'; JS = ROOT / 'js'
im = lambda n: Image.open(SRC / f'{n}.png')
def b64(i, q, fmt='WEBP'): b = io.BytesIO(); i.save(b, fmt, quality=q, method=6, exact=False); return base64.b64encode(b.getvalue()).decode()
def js(path, what, data): p = JS / path; p.parent.mkdir(exist_ok=True); p.write_text(f'/* {what}, prepared by tools/import_art.py. SPDX-License-Identifier: GPL-3.0-or-later */\nexport default {json.dumps(data, separators=(",", ":"))};\n'); print(path, p.stat().st_size)

def premul(i, box, size):  # resize without dark or light fringes
    a = np.array(i.convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., c]).resize(size, Image.LANCZOS, box=box)) for c in range(4)]
    o = np.clip(np.stack(ch, -1), 0, 1); o[..., :3] = np.where(o[..., 3:] > 1e-3, o[..., :3] / np.maximum(o[..., 3:], 1e-3), 0); return np.clip(o, 0, 1)
pil = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA' if a.shape[-1] == 4 else 'RGB')

# ---- pieces: one ivory and one ebony for the whole set, one base width, one base line, a thin edge for contrast
RAMP = np.array([[0, .14, .09, .05], [.25, .42, .31, .20], [.45, .70, .57, .41], [.62, .88, .79, .64], [.78, .965, .915, .81], [1, 1, .99, .95]])
N = 256; HEIGHT = dict(k=.965, q=.945, b=.90, n=.91, r=.80, p=.715)
def piece(color, name, key):
    i = im(f'piece_{color}_{name}'); a = np.array(i)[..., 3] > 100; ys, xs = np.where(a); y0, y1 = ys.min(), ys.max() + 1
    foot = np.where(a[y1 - 90:y1 - 12].any(0))[0]; cx = (foot[0] + foot[-1] + 1) / 2; h = (y1 - y0) / HEIGHT[key] ; bottom = y1 + h * .012
    side = h; pad = Image.new('RGBA', (2048, 2048)); pad.paste(i, (512, 512)); o = premul(pad, (cx + 512 - side / 2, bottom + 512 - side, cx + 512 + side / 2, bottom + 512), (N, N))
    L = o[..., :3] @ np.array([.3, .59, .11], np.float32); m = o[..., 3] > .9
    if color == 'white':
        L = np.clip(L * (.735 / L[m].mean()), 0, 1); o[..., :3] = np.stack([np.interp(L, RAMP[:, 0], RAMP[:, c]) for c in (1, 2, 3)], -1) * .88 + o[..., :3] * .12
        edge, alpha = (.22, .15, .09), .85
    else:
        L = np.clip((L / L[m].mean() * .185) ** .93, 0, 1); t = np.array([.95, 1, 1.09], np.float32); o[..., :3] = np.clip(L[..., None] * t, 0, 1); edge, alpha = (.80, .84, .90), .34
    A = o[..., 3]; ring = np.clip(nd.gaussian_filter(nd.maximum_filter(A, footprint=nd.generate_binary_structure(2, 1), ), .7) * 1.35, 0, 1) if color == 'black' else np.clip(nd.gaussian_filter(nd.grey_dilation(A, size=(3, 3)), .8) * 1.3, 0, 1)
    out = A + ring * alpha * (1 - A); rgb = (o[..., :3] * A[..., None] + np.array(edge) * (ring * alpha * (1 - A))[..., None]) / np.maximum(out, 1e-3)[..., None]
    return pil(np.dstack([rgb, out]))
NAMES = dict(k='king', q='queen', r='rook', b='bishop', n='knight', p='pawn'); P = {k + c[0]: piece(c, n, k) for c in ('white', 'black') for k, n in NAMES.items()}
js('pieces/classic.js', 'Classic pieces', {k: b64(v, 82) for k, v in P.items()})

# ---- boards: exact squares cut from the materials, each square from its own place in the sheet
def even(i): a = np.array(i.convert('RGB')).astype(np.float32) / 255; return np.clip(a - np.stack([nd.gaussian_filter(a[..., c], 90, mode='nearest') for c in range(3)], -1) + a.mean((0, 1)), 0, 1)
COLORS = dict(tournament=('#ecebd6', '#6a925e'), wood=('#ecca9a', '#a8744a'), stone=('#e8e8e4', '#6b7f8d')); rng = np.random.default_rng(8)
def board(name, q=124):
    out = np.zeros((q * 8, q * 8, 3), np.float32); T = []
    for tone, hx in zip(('light', 'dark'), COLORS[name]): t = even(im(f'board_{name}_{tone}')); want = np.array([int(hx[k:k + 2], 16) / 255 for k in (1, 3, 5)]); T.append(np.clip(want + (t - t.mean((0, 1))) * dict(tournament=.42, wood=.8, stone=1.0)[name], 0, 1))
    for y in range(8):
        for x in range(8):
            t = T[(x + y) % 2]; m = t.shape[0] - q; v, u = rng.integers(0, m, 2); s = t[v:v + q, u:u + q]; s = s[:, ::-1] if rng.random() < .5 else s; k = 1 + rng.normal(0, .012 if name == 'wood' else .004); out[y * q:y * q + q, x * q:x * q + q] = s * k
    return pil(out)
for n in COLORS: js(f'boards/{n}.js', f'{n.title()} board', b64(board(n), 74))

# ---- faces, objects
js('art/faces.js', 'Opponent portraits', {f.stem[4:]: b64(Image.open(f).convert('RGB').resize((232, 232), Image.LANCZOS), 77) for f in sorted(SRC.glob('bot_*.png'))})
def item(n):
    i = im('brand_logo_mark' if n == 'mark' else 'item_' + n); a = np.array(i); 
    if n == 'trophy': a[..., 3] = np.where(a[..., 3] < 150, 0, a[..., 3]); lab, k = nd.label(a[..., 3] > 0); big = np.argmax(nd.sum(a[..., 3] > 0, lab, range(1, k + 1))) + 1; a[..., 3] = np.where(lab == big, a[..., 3], 0)
    i = Image.fromarray(a, 'RGBA'); b = i.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox(); s = max(b[2] - b[0], b[3] - b[1]) * 1.03; cx, cy = (b[0] + b[2]) / 2 + 512, (b[1] + b[3]) / 2 + 512; pad = Image.new('RGBA', (2048, 2048)); pad.paste(i, (512, 512)); return pil(premul(pad, (cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2), (148, 148)))
js('art/items.js', 'Menu and reward pictures', {n: b64(item(n), 80) for n in ('crown', 'daily', 'gift', 'mark', 'puzzle', 'review', 'rush', 'streak_flame', 'trophy')})

# ---- scenes: the kings fade out towards the words; quiet wallpapers
def band(n, x0):
    i = im('result_' + n).convert('RGB').crop((x0, 30, 1536, 930)); w = round(i.width * 330 / i.height); a = np.array(i.resize((w, 330), Image.LANCZOS)).astype(np.float32) / 255; fade = np.clip(np.linspace(0, 3.2, w), 0, 1); fade = fade * fade * (3 - 2 * fade); return pil(np.dstack([a, np.broadcast_to(fade, a.shape[:2])]))
def wall(n): a = np.array(im('background_' + n).convert('RGB').resize((640, 960), Image.LANCZOS)).astype(np.float32); return Image.fromarray(np.clip(a + np.random.default_rng(1).normal(0, .8, a.shape), 0, 255).astype(np.uint8))
js('art/scenes.js', 'Result pictures and wallpapers', {'win': b64(band('win', 640), 80), 'loss': b64(band('loss', 740), 80), 'tie': b64(band('draw', 760), 80), 'dark': b64(wall('dark'), 72), 'light': b64(wall('light'), 66)})
st = im('brand_story_background').convert('RGB'); st = st.resize((1280, 1920), Image.LANCZOS).crop((100, 0, 1180, 1920))

# ---- brand
icon = im('brand_app_icon').convert('RGB'); (JS / 'brand.js').write_text('/* The logo, prepared by tools/import_art.py. SPDX-License-Identifier: GPL-3.0-or-later */\nexport const LOGO = "data:image/webp;base64,' + b64(icon.resize((168, 168), Image.LANCZOS), 82) + '";\n')
for n in (192, 512): icon.resize((n, n), Image.LANCZOS).save(ROOT / f'assets/icon-{n}.png')
st.save('/tmp/story_bg.png'); im('brand_link_picture').convert('RGB').save('/tmp/link_bg.png')
