"""The first, flat drawings. They were replaced in 3.4 by painted ones (tools/import_art.py), so running this brings the old ones back. Adds the pictures drawn in tools/art/*.svg to the app's item pictures. Needs playwright and Pillow. SPDX-License-Identifier: GPL-3.0-or-later"""
import base64, io, json, pathlib; from PIL import Image; from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent; F = R / 'docs/js/art/items.js'; head, data = F.read_text().split('export default ', 1); d = json.loads(data.rstrip().rstrip(';'))
with sync_playwright() as p:
    b = p.chromium.launch()
    for f in sorted((R / 'tools/art').glob('*.svg')):
        g = b.new_page(viewport={'width': 444, 'height': 444}); g.set_content(f'<style>body{{margin:0}}svg{{width:444px;height:444px;display:block}}</style>{f.read_text()}'); i = Image.open(io.BytesIO(g.screenshot(omit_background=True))).resize((148, 148), Image.LANCZOS); o = io.BytesIO(); i.save(o, 'WEBP', quality=82, method=6); d[f.stem] = base64.b64encode(o.getvalue()).decode(); i.save(f'/tmp/item_{f.stem}.png')
F.write_text(head + 'export default ' + json.dumps(d, separators=(',', ':')) + ';\n')
