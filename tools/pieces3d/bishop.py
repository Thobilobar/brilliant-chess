"""The bishop of the Classic set: the shape of the 3D sets with a slimmer body, as large PNG files for tools/import_art.py.
Usage: python3 tools/pieces3d/bishop.py <folder> <folder with the painted king>   SPDX-License-Identifier: GPL-3.0-or-later"""
import subprocess, sys
import numpy as np
from PIL import Image
import make as M
exe = M.TMP + '/render'; subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-o', exe, M.HERE + '/render.c', '-lm'])
q = M.trace(M.P['b']); q[:, 0] *= np.interp(q[:, 1], [0, .12, .30, .44, .50, .72, .80], [.93, .86, .74, .94, 1.24, 1.20, 1.16]); M.sdf_grid(q).tofile(M.TMP + '/b.f32')
for name, mat in (('white', 0), ('black', 1)):
    subprocess.check_call([exe, 'b', str(mat), '1024', M.TMP + '/b.f32', '-', M.TMP + '/o.rgba']); a = np.frombuffer(open(M.TMP + '/o.rgba', 'rb').read(), np.uint8).reshape(1024, 1024, 4).astype(np.float32).copy()
    # the light and dark tones follow those of the painted king, so the bishop looks like one of the family
    k = np.array(Image.open(f'{sys.argv[2]}/piece_{name}_king.png').convert('RGBA')).astype(np.float32); W = np.array([.3, .59, .11]); L = a[..., :3] @ W; on = a[..., 3] > 200; ref = np.sort((k[..., :3] @ W)[k[..., 3] > 200])
    v = np.sort(L[on]); L2 = np.interp(np.interp(L, v, np.linspace(0, 1, len(v))), np.linspace(0, 1, len(ref)), ref); L2 = L2 * .8 + .2 * (L / max(1, L[on].mean()) * ref.mean()); a[..., :3] = np.clip(L2[..., None] * (np.array([1.05, .98, .82]) if mat == 0 else 1), 0, 255); # ivory is warm Image.fromarray(a.astype(np.uint8), 'RGBA').save(f'{sys.argv[1]}/piece_{name}_bishop.png')
