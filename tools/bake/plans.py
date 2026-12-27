#!/usr/bin/env python3
"""Draws the old floor plans that are bolted to the walls beside the stairs, out of data/layout.json: public/t/pl_*_c.webp
      python3 tools/bake/plans.py     needs numpy, scipy, pillow; run it again after a change to the layout
All of them hang on walls that are looked at with the front of the house ahead, so ahead is up: +z is up and +x is on the left."""
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter
HERE = os.path.dirname(os.path.abspath(__file__)) + '/../../'; L = json.load(open(HERE + 'data/layout.json')); BAL = json.load(open(HERE + 'data/balance.json')); P = BAL['pickups']
W, H, S, K = 1024, 1120, 3, 25.0; TOP = 104; M = 19.6; INK = 1.0
F1 = '/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'
# names nobody can read any more: every room that always holds a key, and the broken chamber
GONE = {q['in'] for q in P['keys']} | {q['opens'] for q in P['supply']} | {q['opens'] for q in P['extra']} | {'1:Central kitchen', "5:Lady's chamber", '5:Broken chamber'}
px = lambda x, z: ((W / 2 - x * K) * S, (TOP + (M - z) * K) * S)
def rect(r): a, b = px(r['x0'], r['z0']), px(r['x1'], r['z1']); return [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])]
def noise(R, s): a = gaussian_filter(R.standard_normal((H, W)), s); return (a - a.min()) / (a.max() - a.min())
for f, fl in enumerate(L['floors']):
    R = np.random.default_rng(700 + f); ink = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(ink); t = max(2, int(.15 * K * S)); names = []
    d.rectangle(rect(dict(x0=-19.075, z0=-19.075, x1=19.075, z1=19.075)), outline=255, width=int(t * 1.5))
    def hatch(q, step, a=110):
        x0, y0, x1, y1 = map(int, q); n = Image.new('L', (x1 - x0, y1 - y0), 0); g = ImageDraw.Draw(n)
        for o in range(-(y1 - y0), x1 - x0, step): g.line([(o, y1 - y0), (o + y1 - y0, 0)], fill=a, width=3)
        ink.paste(Image.fromarray(np.maximum(np.array(ink.crop((x0, y0, x1, y1))), np.array(n))), (x0, y0))
    for q in fl.get('solid') or []: r = rect(dict(x0=q[0], z0=q[1], x1=q[2], z1=q[3])); hatch(r, 18, 150); d.rectangle(r, outline=255, width=t)
    def steps(q, across, n=9):
        for i in range(1, n):
            if across: x = q[0] + (q[2] - q[0]) * i / n; d.line([(x, q[1]), (x, q[3])], fill=150, width=3)
            else: y = q[1] + (q[3] - q[1]) * i / n; d.line([(q[0], y), (q[2], y)], fill=150, width=3)
    for r in fl['rooms']:
        if r.get('gone'): continue
        q = rect(r); n = r['name']
        if r.get('stair'):
            lift = n.lower().startswith('lift') or r.get('lift'); 
            if lift: d.line([(q[0], q[1]), (q[2], q[3])], fill=170, width=4); d.line([(q[0], q[3]), (q[2], q[1])], fill=170, width=4)
            else:
                m = (q[1] + q[3]) / 2; steps([q[0] + (q[2] - q[0]) * .22, q[1], q[2] - (q[2] - q[0]) * .22, q[3]], True); d.line([(q[0] + (q[2] - q[0]) * .2, m), (q[2] - (q[2] - q[0]) * .2, m)], fill=230, width=6)
            names.append((q, 'Lift' if lift else n, 1))
        elif n not in ('Hall', 'Store', 'Landing'): names.append((q, n, 0))
        d.rectangle(q, outline=255, width=t)
    if f == 0 and fl.get('kitchen'):
        pts = [px(*p) for p in fl['kitchen']]; d.line(pts + [pts[0]], fill=255, width=t); names.append(([px(6, 4)[0], px(6, 1)[1], px(-6, 1)[0], px(6, -3)[1]], 'Central kitchen', 0))
    g = L['grandStairs']; g = g.get('rect', g) if isinstance(g, dict) else dict(zip(('x0', 'z0', 'x1', 'z1'), g))
    if f < 2: q = rect(g); steps(q, False, 14); d.rectangle(q, outline=230, width=5)
    for o in fl['doors']:  # gaps in the walls, with a thin line for the leaf
        a, b, at = o['a'], o['b'], o['at']; e = .16
        q = rect(dict(x0=a, z0=at - e, x1=b, z1=at + e) if o['axis'] == 'x' else dict(x0=at - e, z0=a, x1=at + e, z1=b)); d.rectangle(q, fill=0)
        if o.get('lift'): d.rectangle([q[0], (q[1] + q[3]) / 2 - 3, q[2], (q[1] + q[3]) / 2 + 3] if o['axis'] == 'x' else [(q[0] + q[2]) / 2 - 3, q[1], (q[0] + q[2]) / 2 + 3, q[3]], fill=200)
    txt = Image.new('L', ink.size, 0); g = ImageDraw.Draw(txt); worn = []
    for q, n, big in names:
        w, h = q[2] - q[0] - 24, q[3] - q[1] - 20; best = None
        for lines in {(n,), tuple(n.split(' ')), *(tuple([' '.join(n.split(' ')[:i]), ' '.join(n.split(' ')[i:])]) for i in range(1, len(n.split(' '))))}:
            for z in range((17 if big else 15) * S, 7 * S, -1):
                ft = ImageFont.truetype(F1 % ('Bold' if big else 'Regular'), z)
                if max(ft.getlength(l) for l in lines) < w and len(lines) * z * 1.05 < h: best = max(best or (0,), (z, lines), key=lambda v: v[0]); break
        if not best: continue
        z, lines = best; ft = ImageFont.truetype(F1 % ('Bold' if big else 'Regular'), z); cx, cy = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2 - len(lines) * z * .52; box = [1e9, 1e9, 0, 0]
        for i, l in enumerate(lines): b = [cx - ft.getlength(l) / 2, cy + i * z * 1.05]; g.text((b[0], b[1]), l, font=ft, fill=255, stroke_width=1 if big else 0, stroke_fill=255); box = [min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[0] + ft.getlength(l)), max(box[3], b[1] + z * 1.2)]
        if not big: worn.append((box, f"{fl['id']}:{n}" in GONE or R.random() < .22, n))
    ft = ImageFont.truetype(F1 % 'Bold', 44 * S); s = f'FLOOR {f + 1}'; g.text(((W * S - ft.getlength(s)) / 2, 34 * S), s, font=ft, fill=255); d.rectangle([22 * S, 22 * S, (W - 22) * S, (H - 22) * S], outline=200, width=5)
    small = lambda im: np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255
    line, word = small(ink), small(txt); line *= 1 - np.clip(gaussian_filter(word, 3) * 4, 0, 1); fade = .42 + .5 * noise(R, 60); word = word * np.clip(fade + .1, 0, 1)
    for box, bad, n in worn:
        x0, y0, x1, y1 = [int(v / S) for v in box]; x0, y0, x1, y1 = max(0, x0 - 4), max(0, y0 - 3), min(W, x1 + 4), min(H, y1 + 3)
        if bad:  # rubbed away: what is left are smears, with the shape of the letters gone from it
            c = word[y0:y1, x0:x1]; k = gaussian_filter(R.random(c.shape), 1.6); k = (k - k.min()) / (np.ptp(k) + 1e-6); word[y0:y1, x0:x1] = gaussian_filter(c, (4.5, 9)) * (.35 + .5 * k)
    a = np.clip(np.maximum(line * fade, word) * (1 - .55 * (noise(R, 2.2) > .60)), 0, 1)
    paper = np.array([198, 178, 132.]) * (.80 + .26 * noise(R, 90))[..., None] * (.94 + .10 * noise(R, .8))[..., None]
    for _ in range(5):  # water, with a darker rim
        cx, cy, r = R.uniform(0, W), R.uniform(0, H), R.uniform(70, 230); y, x = np.mgrid[:H, :W]; q = np.hypot(x - cx, (y - cy) * R.uniform(.7, 1.3)) + 60 * noise(R, 30); e = np.exp(-((q - r) / 7) ** 2) * .20 + (q < r) * .09; paper *= (1 - e)[..., None] * np.array([1, .97, .90]) ** (e[..., None] * 3)
    y, x = np.mgrid[:H, :W]; m = np.minimum.reduce([x, y, W - 1 - x, H - 1 - y]) + 26 * noise(R, 12); paper *= np.clip(.52 + m / 70, 0, 1)[..., None]; a *= np.clip(m / 30, .2, 1)
    for u in (W / 2, None):  # where it was once folded
        v = np.exp(-((x - u) / 1.6) ** 2) if u else np.exp(-((y - H / 2) / 1.6) ** 2); a *= 1 - v * .8; paper *= (1 - v * .22)[..., None]
    im = paper * (1 - a[..., None] * .86) + np.array([44, 36, 30.]) * a[..., None] * .86; o = HERE + f'public/t/pl_{f}_c.webp'
    Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(o, quality=80, method=6); print(f + 1, os.path.getsize(o) // 1024, 'KB; not to be read:', ', '.join(n for _, b, n in worn if b))
