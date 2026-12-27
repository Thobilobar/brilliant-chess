#!/usr/bin/env python3
"""Models a Staunton set from scratch and renders it into docs/js/pieces/*.js.
SPDX-License-Identifier: GPL-3.0-or-later
Every outline below was drawn for this project. Needs gcc, numpy, scipy, pillow.
Usage: make.py [size] [--sheet out.png]"""
import base64, io, json, os, subprocess, sys, tempfile
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = tempfile.mkdtemp()

def bez(p0, p1, p2, p3, n=24):
    t = np.linspace(0, 1, n + 1)[1:, None]; a, b, c, d = map(np.array, (p0, p1, p2, p3))
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
def trace(cmds):
    pts = [np.array(cmds[0], float)]
    for c in cmds[1:]:
        if len(c) == 2: pts.append(np.array(c, float))
        elif len(c) == 6: pts.extend(bez(pts[-1], c[0:2], c[2:4], c[4:6]))
        elif len(c) == 5: # arc: centre r,y, radius, from, to (degrees, 0 = outward)
            for a in np.radians(np.linspace(c[3], c[4], 30)): pts.append(np.array([c[0] + c[2] * np.cos(a), c[1] + c[2] * np.sin(a)]))
    return np.array(pts)
def bead(r, y, h): return [(r - h * .9, y - h), (r - h * .1, y - h, r + h * .25, y - h * .5, r + h * .25, y), (r + h * .25, y + h * .5, r - h * .1, y + h, r - h * .9, y + h)]
def foot(R): # the weighted base every piece shares
    return [(0, 0), (R - .012, 0), (R, 0, R + .004, .012, R + .004, .026), (R + .004, .048, R - .010, .058, R - .030, .060), (R - .034, .066), (R - .022, .070, R - .020, .096, R - .046, .104), (R - .056, .108), (R - .060, .116)]
P = {
 'p': foot(.232) + [(.120, .165, .088, .235, .074, .345)] + [(.074, .352)] + bead(.140, .370, .017) + [(.066, .392), (0, .492, .118, -56, 90), (0, .610)],
 'r': foot(.250) + [(.150, .200, .142, .330, .136, .470), (.134, .500)] + bead(.172, .518, .015) + [(.142, .540), (.150, .575, .196, .575, .200, .610), (.202, .690), (.196, .700), (.142, .700), (.138, .694), (.138, .632), (0, .625)],
 'n': foot(.250) + [(.186, .124), (.178, .150, .10, .168, 0, .172)],
 'b': foot(.242) + [(.118, .185, .078, .280, .064, .415), (.064, .428)] + bead(.134, .446, .017) + [(.070, .468), (.066, .486), (.070, .498), (.150, .512, .176, .585, .128, .668), (.092, .728, .044, .752, .024, .806), (0, .842, .042, -56, 90), (0, .884)],
 'q': foot(.268) + [(.128, .190, .084, .330, .074, .540), (.074, .552)] + bead(.142, .570, .016) + [(.082, .592), (.084, .598)] + bead(.116, .610, .010) + [(.084, .626), (.092, .700, .148, .790, .196, .846), (.198, .858), (.190, .866), (.170, .862), (.135, .845), (.100, .872, .060, .886, .032, .890), (0, .915, .034, -48, 90), (0, .949)],
 'k': foot(.276) + [(.132, .190, .088, .330, .078, .545), (.078, .556)] + bead(.150, .574, .017) + [(.086, .598), (.088, .604)] + bead(.122, .616, .010) + [(.088, .632), (.094, .690, .130, .760, .172, .794), (.178, .802), (.172, .812), (.120, .836, .070, .846, .034, .850), (.030, .858), (0, .862)],
}
# heads are carved larger than on a wooden set, so a king, queen and bishop stay distinct at 45 pixels
HEAD = {'p': ([0, .30, .42], [1, 1.10, 1.22]), 'r': ([0, .4, .56], [1, 1.10, 1.14]), 'n': ([0, 1], [1, 1]), 'b': ([0, .32, .48, .72, .80], [1, 1.16, 1.30, 1.26, 1.20]), 'q': ([0, .35, .62, .80], [1, 1.22, 1.32, 1.36]), 'k': ([0, .35, .62, .80], [1, 1.22, 1.36, 1.40])}
def sdf_grid(poly):
    """Exact signed distance to the outline, so curved surfaces shade without banding."""
    q = poly[np.r_[True, np.abs(np.diff(poly, axis=0)).sum(1) > 1e-7]]; W, H = 512, 1024
    r = ((np.arange(W)) * .5 / W).astype(np.float32); y = (np.arange(H) / H).astype(np.float32); X, Y = np.meshgrid(r, y); best = np.full(X.shape, 9., np.float32); ins = np.zeros(X.shape, bool)
    loop = np.vstack([q, [[0, q[-1][1]]]]) if q[-1][0] else q
    for (x0, y0), (x1, y1) in zip(loop[:-1], loop[1:]):
        dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy
        if L < 1e-14: continue
        t = np.clip(((X - x0) * dx + (Y - y0) * dy) / L, 0, 1); np.minimum(best, (X - x0 - t * dx) ** 2 + (Y - y0 - t * dy) ** 2, out=best)
        if y0 != y1: ins ^= ((Y >= min(y0, y1)) & (Y < max(y0, y1)) & (X < x0 + (Y - y0) * dx / dy)) # crossings to the right
    d = np.sqrt(best); d = np.where(ins, -d, d); return nd.gaussian_filter(d, 1.2).astype(np.float32) - .0015

# --- the knight: outline of a horse's head and neck, x -0.5..0.5, y 0..1, facing left
KNIGHT = [(-.150, .118), (-.158, .170, -.128, .232, -.082, .290), (-.040, .342, -.012, .368, -.012, .408), (-.030, .396, -.070, .392, -.100, .398), (-.128, .404, -.142, .388, -.160, .372), (-.176, .358, -.196, .352, -.212, .362), (-.222, .368, -.226, .378, -.232, .388), (-.252, .392, -.268, .410, -.268, .434), (-.268, .458, -.252, .474, -.240, .492), (-.222, .520, -.206, .548, -.188, .578), (-.172, .606, -.158, .634, -.136, .654), (-.124, .666, -.112, .674, -.102, .682), (-.108, .706, -.110, .738, -.098, .772), (-.076, .752, -.056, .732, -.042, .710), (-.030, .712, -.016, .712, -.004, .710), (.010, .732, .026, .748, .044, .762), (.050, .736, .050, .714, .048, .694), (.112, .664, .158, .606, .178, .532), (.198, .456, .196, .372, .186, .292), (.180, .230, .176, .170, .176, .118)]
def knight():
    N, K = 640, 3; S = N * K; pts = trace(KNIGHT); to = lambda q: [((x + .5) * S, y * S) for x, y in q]
    im = Image.new('L', (S, S)); ImageDraw.Draw(im).polygon(to(pts), fill=255); a = np.array(im) > 127
    small = np.array(im.resize((N, N), Image.BOX)) / 255.; inside = nd.distance_transform_edt(small > .5) / N; outside = nd.distance_transform_edt(small <= .5) / N
    y, x = np.mgrid[0:N, 0:N] / N; x = x - .5
    T = np.interp(y, [.10, .20, .34, .46, .60, .70, .78], [.140, .128, .104, .092, .078, .052, .022]) # thickness, narrowing to the ears
    T = nd.gaussian_filter1d(T, 26, axis=0)
    T = T * (1 - .30 * np.clip((-x - .10) / .16, 0, 1)) # slimmer muzzle
    R = np.interp(y, [.10, .40, .70], [.115, .085, .055]); R = nd.gaussian_filter1d(R, 26, axis=0); u = np.clip(inside / R, 0, 1); h = T * np.sqrt(np.clip(1 - (1 - u) ** 2.2, 0, 1))
    def stroke(q, w, blur): # carved line or raised ridge, as a soft 0..1 mask
        m = Image.new('L', (S, S)); ImageDraw.Draw(m).line(to(trace(q)), fill=255, width=int(w * S), joint='curve'); return nd.gaussian_filter(np.array(m.resize((N, N), Image.BOX)) / 255., blur)
    def blob(cx, cy, rx, ry, rot=0): c, s = np.cos(rot), np.sin(rot); X = (x - cx) * c + (y - cy) * s; Y = -(x - cx) * s + (y - cy) * c; return np.exp(-((X / rx) ** 2 + (Y / ry) ** 2))
    h = h + .016 * blob(-.045, .500, .062, .078, .5) + .008 * blob(-.205, .440, .034, .040) + .010 * blob(-.128, .590, .040, .022, 1.0) # cheek, muzzle, brow
    h = h - .024 * stroke([(-.012, .408), (.020, .440, .034, .490, .020, .548)], .006, 2.0) # jaw line
    h = h - .017 * stroke([(-.232, .392), (-.205, .404, -.180, .412, -.158, .414)], .005, 1.3) # mouth
    h = h - .018 * blob(-.236, .436, .012, .009, .7) - .021 * blob(-.128, .572, .027, .017, .9) + .019 * blob(-.128, .572, .0125, .0100, .9) # nostril, eye socket, eye
    h = h - .007 * stroke([(-.120, .640), (-.150, .590, -.190, .520, -.214, .470)], .006, 3.0)
    h = h - .016 * stroke([(-.082, .744), (-.078, .722, -.070, .706, -.062, .700)], .008, 2.4) # ear
    main = [(-.004, .706), (.064, .640, .102, .560, .104, .470), (.106, .380, .100, .300, .092, .230)]
    h = h - .014 * stroke(main, .005, 1.6) # where the mane lies on the neck
    for i in range(9): # locks of the mane
        t = i / 8; a = np.array([.022 + .082 * np.sin(t * 1.75 + .1), .668 - .425 * t]); b = np.array([np.interp(a[1] - .070, [.12, .29, .45, .53, .60, .66, .70], [.176, .186, .197, .180, .158, .118, .048]) + .004, a[1] - .070])
        h = h - .0135 * stroke([tuple(a), (a[0] + .030, a[1] + .004, b[0] - .030, b[1] + .030, b[0], b[1])], .0045, 1.35)
    h = np.where(small > .5, np.maximum(h, .0015), 0); h = nd.gaussian_filter(h, .8); return np.where(small > .5, np.maximum(h, .001), -outside).astype(np.float32)

SETS = {'staunton': ('Tournament', 0, 1), 'wood': ('Boxwood', 2, 3), 'stone': ('Marble', 4, 5), 'metal': ('Metal', 6, 7), 'jade': ('Jade', 8, 9), 'frostfire': ('Ice and fire', 10, 11), 'neon': ('Neon', 12, 13), 'crown': ('Crown jewels', 14, 15)}
def finish(raw, n, dark):
    a = np.frombuffer(raw, np.uint8).reshape(n, n, 4); im = Image.fromarray(a, 'RGBA'); al = im.getchannel('A')
    # a hair-thin dark contour keeps the piece crisp on squares of its own colour
    line = Image.fromarray((np.clip(nd.gaussian_filter(np.array(al) / 255., n / 300) * 2.6, 0, 1) * (150 if not dark else 185)).astype(np.uint8)); out = Image.new('RGBA', (n, n), (22, 18, 16, 0)); out.putalpha(line); out.alpha_composite(im); return out
if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 240; exe = TMP + '/render'
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-o', exe, HERE + '/render.c', '-lm']); knight().tofile(TMP + '/head.f32')
    for k, c in P.items():
        q = trace(c); g = HEAD[k]; q[:, 0] *= np.interp(q[:, 1], g[0], g[1]); sdf_grid(q).tofile(f'{TMP}/{k}.f32')
    jobs, res = [], {}
    only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else SETS
    for s in only:
        for ci, col in enumerate('wb'):
            for k in 'kqrbnp': jobs.append((s, col, k, SETS[s][1 + ci]))
    run = []
    def reap(j, p): p.wait(); assert p.returncode == 0; res[j[:3]] = finish(open(f'{TMP}/{j[0]}{j[1]}{j[2]}.rgba', 'rb').read(), n, j[1] == 'b')
    for j in jobs:
        if len(run) >= (os.cpu_count() or 2): reap(*run.pop(0))
        run.append((j, subprocess.Popen([exe, j[2], str(j[3]), str(n), f'{TMP}/{j[2]}.f32', TMP + '/head.f32', f'{TMP}/{j[0]}{j[1]}{j[2]}.rgba'])))
    for r in run: reap(*r)
    if '--sheet' in sys.argv:
        q = n; sh = Image.new('RGB', (q * 12, q * len(only)))
        for r, s in enumerate(only):
            for i, (c, k) in enumerate((c, k) for c in 'wb' for k in 'kqrbnp'): sh.paste((236, 239, 216) if (i + r) % 2 == 0 else (107, 149, 92), (i * q, r * q, i * q + q, r * q + q)); sh.paste(res[s, c, k], (i * q, r * q), res[s, c, k])
        sh.save(sys.argv[sys.argv.index('--sheet') + 1])
    else:
        d = HERE + '/../../docs/js/pieces'; os.makedirs(d, exist_ok=True)
        for s in only:
            o = {}
            for c in 'wb':
                for k in 'kqrbnp': b = io.BytesIO(); res[s, c, k].save(b, 'WEBP', quality=88, alpha_quality=95, method=6, exact=False); o[k + c] = base64.b64encode(b.getvalue()).decode()
            t = f'/* {SETS[s][0]} pieces, modelled and rendered for Brilliant Chess by tools/pieces3d. SPDX-License-Identifier: GPL-3.0-or-later */\nexport default {json.dumps(o, separators=(",", ":"))};\n'; open(f'{d}/{s}.js', 'w').write(t); print(s, len(t) // 1024, 'KB')
