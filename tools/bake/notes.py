#!/usr/bin/env python3
"""Writes the notes of data/notes.json, by hand: public/t/nt_*_c.webp      python3 tools/bake/notes.py [id ...]     needs numpy, scipy, pillow
Without ids all of them. Also the strokes of what is written beside the lift: data/scrawls.json
Both handwritings are drawn stroke by stroke from the letters below. No font is used."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/t/'); S = 2
# a small letter is 1 high, tall ones 2. Strokes are smoothed; those that begin with 'L' keep their corners. '.' is a dot
G = {
 'a': (1.08, [[(.88,.82),(.55,1.02),(.14,.72),(.12,.25),(.42,0),(.74,.25),(.9,.92),(.88,.28),(1.08,.02)]]), 'b': (1.0, [[(.15,2),(.14,1),(.15,.05)], [(.15,.55),(.5,1),(.9,.6),(.58,.02),(.15,.15)]]),
 'c': (.9, [[(.84,.8),(.5,1),(.12,.55),(.4,0),(.9,.2)]]), 'd': (1.08, [[(.86,.78),(.5,1),(.1,.5),(.4,0),(.84,.4)], [(.92,2),(.88,.9),(.89,.25),(1.06,.02)]]),
 'e': (.94, [[(.12,.48),(.5,.52),(.8,.66),(.6,1),(.3,.94),(.1,.5),(.4,0),(.92,.2)]]), 'f': (.8, [[(.86,1.82),(.6,2),(.42,1.5),(.38,.7),(.36,0)], ['L',(.06,1),(.76,1.05)]]),
 'g': (1.0, [[(.84,.85),(.5,1),(.1,.55),(.4,.05),(.84,.4)], [(.9,1),(.88,.1),(.76,-.6),(.42,-.85),(.08,-.6)]]), 'h': (.98, [[(.15,2),(.14,1),(.14,0)], [(.15,.55),(.5,1),(.8,.72),(.8,.25),(.94,0)]]),
 'i': (.45, [[(.18,1),(.18,.3),(.36,0)], '.', (.24,1.48)]), 'j': (.5, [[(.36,1),(.34,.1),(.26,-.6),(-.08,-.8)], '.', (.4,1.48)]), 'k': (.92, [[(.15,2),(.14,1),(.14,0)], ['L',(.74,1.02),(.2,.45),(.88,0)]]),
 'l': (.42, [[(.2,2),(.17,1),(.18,.25),(.36,0)]]), 'm': (1.5, [[(.12,1),(.13,.5),(.12,0)], [(.13,.55),(.4,1),(.64,.75),(.64,0)], [(.64,.55),(.95,1),(1.2,.75),(1.22,.2),(1.4,0)]]),
 'n': (1.0, [[(.12,1),(.13,.5),(.12,0)], [(.13,.55),(.5,1),(.8,.72),(.82,.22),(.98,0)]]), 'o': (.98, [[(.55,1),(.1,.6),(.42,0),(.88,.5),(.52,1),(.62,.92)]]), 'p': (1.0, [[(.14,1),(.12,0),(.08,-.9)], [(.14,.6),(.5,1),(.9,.6),(.55,.02),(.14,.25)]]),
 'r': (.72, [[(.14,1),(.14,.5),(.14,0)], [(.14,.5),(.4,.96),(.72,.88)]]), 's': (.8, [[(.72,.84),(.42,1),(.16,.76),(.64,.36),(.46,0),(.08,.14)]]), 't': (.74, [[(.34,1.75),(.32,.9),(.36,.15),(.66,.04)], ['L',(.04,1.08),(.68,1.14)]]),
 'u': (1.02, [[(.12,1),(.14,.3),(.44,0),(.8,.4),(.84,1),(.84,.25),(1.02,0)]]), 'v': (.86, [['L',(.06,1),(.42,0),(.82,1.04)]]), 'w': (1.2, [['L',(.05,1),(.32,0),(.6,.82),(.88,0),(1.16,1.04)]]), 'y': (.95, [[(.1,1),(.18,.42),(.5,.3),(.82,.7)], [(.88,1),(.76,-.1),(.4,-.82),(.02,-.66)]]),
 "'": (.3, [['L',(.18,2.05),(.1,1.62)]]), '.': (.38, ['.', (.14,.05)]), ',': (.38, [[(.18,.12),(.2,-.05),(.06,-.38)]]), '2': (1.0, [[(.12,1.42),(.45,1.82),(.82,1.4),(.5,.7),(.08,.04)], ['L',(.08,.04),(.92,.08)]]),
 'K': (1.12, [['L',(.16,1.9),(.13,0)], ['L',(.94,1.92),(.2,.9),(1.0,-.02)]]), 'I': (.6, [['L',(.3,1.9),(.26,0)], ['L',(.06,1.9),(.54,1.92)], ['L',(.02,.0),(.5,.03)]]), 'D': (1.2, [['L',(.18,1.9),(.16,0)], [(-.02,1.88),(.7,1.76),(1.08,1.0),(.66,.12),(-.02,0)]]),
 'T': (1.05, [['L',(0,1.84),(1.12,1.92)], [(.56,1.88),(.52,.9),(.5,0)]]), 'G': (1.18, [[(1.0,1.6),(.58,1.92),(.1,1.05),(.5,0),(1.0,.4),(1.0,.9)], ['L',(.62,.88),(1.16,.92)]]),
}
# the older hand was taught to write: loops where they belong, and every letter runs into the next
O = {
 'b': (.86, [[(.0,.15),(.42,1.25),(.44,1.95),(.24,1.9),(.18,.9),(.24,.1),(.56,.05),(.72,.55),(.6,.95),(.86,.88)]]), 'f': (.7, [[(.0,.1),(.45,1.3),(.5,1.95),(.32,1.95),(.24,.9),(.18,-.5),(.3,-.85),(.42,-.5),(.3,.05),(.7,.18)]]), 'h': (1.0, [[(.0,.1),(.42,1.25),(.44,1.95),(.26,1.9),(.16,.9),(.13,0),(.2,.5),(.52,1),(.74,.75),(.72,.2),(.98,.08)]]),
 'k': (.95, [[(.0,.1),(.42,1.25),(.44,1.95),(.26,1.9),(.16,.9),(.13,0),(.2,.5),(.55,1),(.6,.62),(.24,.48),(.6,.04),(.95,.12)]]), 'l': (.5, [[(.0,.1),(.4,1.25),(.42,1.95),(.24,1.9),(.16,.6),(.26,.02),(.5,.14)]]), 'r': (.75, [[(.0,.1),(.22,.98),(.3,1.12),(.36,.92),(.56,.9),(.46,.25),(.75,.1)]]), 's': (.72, [[(.0,.08),(.34,1.02),(.38,.8),(.56,.35),(.3,0),(.12,.16),(.4,.02),(.72,.12)]]),
 'c': (.86, [[(.0,.12),(.40,.80),(.62,.86),(.56,1.02),(.30,.92),(.13,.45),(.34,0),(.86,.14)]]), 'e': (.78, [[(.0,.12),(.42,.5),(.52,.92),(.32,1),(.14,.5),(.34,0),(.78,.14)]]), 'g': (.95, [[(.72,.85),(.42,1),(.1,.5),(.36,.03),(.7,.55),(.74,.98),(.66,-.4),(.4,-.88),(.2,-.6),(.95,.12)]]), 'y': (.95, [[(.02,.9),(.14,1),(.18,.35),(.4,.05),(.7,.5),(.74,1),(.66,-.4),(.4,-.88),(.2,-.6),(.95,.12)]]),
 'n': (1.02, [[(.0,.85),(.14,1),(.12,0),(.2,.5),(.52,1),(.74,.75),(.72,.2),(1.02,.08)]]), 'm': (1.45, [[(.0,.85),(.14,1),(.12,0),(.2,.5),(.46,1),(.62,.75),(.6,0),(.68,.5),(.95,1),(1.12,.75),(1.1,.2),(1.45,.08)]]), 'o': (.9, [[(.5,1),(.1,.6),(.38,0),(.76,.5),(.5,1),(.6,.84),(.9,.86)]]),
}
def curve(p):
    if p[0] == 'L': p = np.array(p[1:], float); return np.concatenate([np.linspace(a, b, 24) for a, b in zip(p[:-1], p[1:])])
    p = np.array(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, 1, 20)[:, None]; o = []
    for i in range(len(p) - 1): a, b, c, d = q[i:i + 4]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(o)
def fbm(w, h, n, r, o=4):
    s = 0; k = 1.
    for i in range(o): m = max(2, int(n * 2 ** i)); g = r.random((max(2, round(m * h / w)) + 3, m + 3)); s = s + k * nd.zoom(g, (h / (g.shape[0] - 3), w / (g.shape[1] - 3)), order=1)[:h, :w]; k *= .5
    s = s[:h, :w]; return (s - s.mean()) / s.std()
def paper(kind, w, h, r):
    base = {'ruled': (222, 214, 192), 'brown': (186, 158, 118), 'plain': (212, 205, 188), 'diary': (216, 198, 158)}[kind]; a = np.ones((h, w, 3)) * base; y, x = np.mgrid[0:h, 0:w]
    a *= (1 + .035 * fbm(w, h, 4, r) + .02 * fbm(w, h, 90, r, 2))[..., None]
    if kind in ('ruled', 'diary'):
        st = h / (6.4 if kind == 'ruled' else 9.2); d = abs((y - st * .72) % st - st / 2); a = a * (1 - .20 * np.exp(-(d / 1.6) ** 2)[..., None] * (np.array([1, .75, .45]) if kind == 'ruled' else np.array([.7, .8, 1.])))
    for (ang, off) in ({'ruled': [(.06, .5), (1.52, .47)], 'brown': [(1.4, .35), (.3, .55)], 'plain': [(.12, .55), (1.6, .62)], 'diary': [(.02, .5)]}[kind]): # folds
        d = (x - w * off) * np.sin(ang) - (y - h * off) * np.cos(ang) + 3 * fbm(w, h, 6, r, 2); a *= (1 - .20 * np.exp(-(d / 2.4) ** 2) + .08 * np.exp(-((d - 5) / 5) ** 2))[..., None]
    if kind != 'diary': # crumpled in a pocket
        c = r.random((46, 2)) * (w, h); t = r.normal(0, .036, (46, 3)); q = np.stack([(x - cx + 9 * np.sin(y / 41)) ** 2 + (y - cy) ** 2 for cx, cy in c]); o = np.argpartition(q, 1, axis=0)[:2]; d0, d1 = np.sort(np.sqrt(np.take_along_axis(q, o, 0)), axis=0); i = np.argmin(q, axis=0); lit = t[i, 0] + t[i, 1] * (x - c[i, 0]) / 120 + t[i, 2] * (y - c[i, 1]) / 120; a *= (1 + nd.gaussian_filter(np.clip(lit, -.09, .09), 3) - .07 * np.exp(-((d1 - d0) / 3.2) ** 2))[..., None]
    st = np.clip(fbm(w, h, 2.2, r) * .5 - .45, 0, 1); a *= 1 - st[..., None] * np.array([.18, .26, .36]) * (1.5 if kind in ('diary', 'brown') else 1)
    e = np.minimum(np.minimum(x, w - x) / w * 1.2, np.minimum(y, h - y) / h); a *= 1 - (.34 * np.exp(-e / .035))[..., None] * np.array([.7, .9, 1.1]); return a
def write(N):
    r = np.random.default_rng(sum(map(ord, N['id'])) * 7); kev = N['hand'] == 'kev'; W, H = N['size']; w = 768 * S if W >= H else int(768 * S * W / H); h = int(w * H / W); a = paper(N['paper'], w, h, r); ink = np.zeros((h, w)); I = Image.new('L', (w, h), 0); D = ImageDraw.Draw(I); rows = N['rows']
    wide = lambda t: sum((((O.get(c) if not kev else None) or G[c])[0] + (.09 if kev else .02)) if c != ' ' else (.62 if kev else .7) for c in t); m = .07 if kev else .12; step = h * (1 - m * 1.6) / (len(rows) + .1); u = min(w * (1 - 2 * m) / max(map(wide, rows)), step / 2.75 if kev else step / 2.7); sl = .24 if kev else .34; pen = u * (.098 if kev else .08)
    for n, t in enumerate(rows):
        x = w * m + (r.normal(0, .25) * u if kev else 0); y0 = h * m + step * (n + .74); tilt = r.normal(-.035, .02) if kev else -.004; last = None
        for c in t:
            if c == ' ': x += u * ((.62 + r.normal(0, .10)) if kev else .7); last = None; continue
            wd, ks = (None if kev else O.get(c)) or G[c]; k = u * (1 + (r.normal(0, .085) if kev else r.normal(0, .012))); dy = r.normal(0, .10) * u if kev else r.normal(0, .015) * u; it = iter(ks); L = []
            for s in it: L.append(np.array([next(it)], float)) if s == '.' else L.append(curve(s))
            end = None
            for s in L:
                j = r.normal(0, .062 if kev else .010, (3, 2)); q = s.copy(); f = np.linspace(0, 1, len(q))[:, None]; q += (1 - f) * j[0] + f * j[1] + np.sin(f * np.pi) * j[2]; X = x + (q[:, 0] + q[:, 1] * sl) * k; Y = y0 - q[:, 1] * k + dy + (x - w * m) * tilt
                if last is not None and not kev and len(q) > 1 and end is None and c.islower(): X = np.r_[np.linspace(last[0], X[0], 14), X]; Y = np.r_[np.linspace(last[1], Y[0], 14), Y]
                if len(q) > 1: end = (X[-1], Y[-1])
                # the pen: a nib that is broad on the way down, or a ball point pressed far too hard
                dx = np.gradient(X) if len(X) > 1 else np.zeros(1); ddy = np.gradient(Y) if len(X) > 1 else np.ones(1); v = np.hypot(dx, ddy) + 1e-6; b = np.ones(len(X)) * 1.15 if kev else .55 + .95 * np.clip(ddy / v, 0, 1); b = nd.gaussian_filter1d(b, 3) if len(b) > 3 else b * 1.4
                if kev and len(X) > 20: b *= .85 + .3 * np.linspace(1, .55, len(X))
                for i in range(len(X)):
                    c2 = 6 if len(X) > 1 and i < len(X) - 1 else 1
                    for e in range(c2): px = X[i] + (X[min(i + 1, len(X) - 1)] - X[i]) * e / c2; py = Y[i] + (Y[min(i + 1, len(X) - 1)] - Y[i]) * e / c2; z = pen * b[i] / 2; D.ellipse([px - z, py - z, px + z, py + z], fill=255)
            last = end if c.islower() else None; x += k * (wd + (.09 + r.normal(0, .05) if kev else .02))
    ink = np.asarray(I.filter(ImageFilter.GaussianBlur(1.0 if kev else 1.6)), float) / 255; g = np.clip(1.0 + .10 * fbm(w, h, 60, r, 3), .55, 1.1) if kev else np.clip(.82 + .16 * fbm(w, h, 14, r, 3), .45, 1); col = np.array([24, 26, 48]) if kev else np.array([62, 38, 22]); k = np.clip(ink * g, 0, 1)[..., None] * (.96 if kev else .90)
    if kev: a *= 1 - .10 * nd.gaussian_filter(ink, 5)[..., None]
    a = a * (1 - k) + col * k; im = Image.fromarray(np.clip(a, 0, 255).astype('uint8')).resize((w // S, h // S), Image.LANCZOS); im.save(OUT + f"nt_{N['id']}_c.webp", quality=86, method=6); print(N['id'], im.size, os.path.getsize(OUT + f"nt_{N['id']}_c.webp") // 1024, 'KB')
# large, with a thick marker, standing up: every stroke as a line of points in tenths of a millimetre, from the middle of the door and the floor
def scrawl(N):
    r = np.random.default_rng(sum(map(ord, N['text'])) * 7); u = N['u']; out = []; y0 = N['high']
    for t in N['rows']:
        w = u * sum(G[c][0] + .09 if c != ' ' else .62 for c in t); x0 = x = -w / 2 + r.normal(0, .3) * u; tilt = r.normal(.02, .02)
        for c in t:
            if c == ' ': x += u * (.62 + r.normal(0, .10)); continue
            wd, ks = G[c]; k = u * (1 + r.normal(0, .085)); dy = r.normal(0, .10) * u; it = iter(ks)
            for s in it:
                q = np.array([next(it), ], float) if s == '.' else curve(s); j = r.normal(0, .062, (3, 2)); f = np.linspace(0, 1, len(q))[:, None]; q = q + (1 - f) * j[0] + f * j[1] + np.sin(f * np.pi) * j[2]; X = x + (q[:, 0] + q[:, 1] * .16) * k; Y = y0 + q[:, 1] * k + dy + (x - x0) * tilt
                if len(X) > 1: d = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]; n = max(2, round(d[-1] / .006)); e = np.linspace(0, d[-1], n + 1); X, Y = np.interp(e, d, X), np.interp(e, d, Y)
                out.append([int(round(v * 1e4)) for p in zip(X, Y) for v in p])
            x += k * (wd + .09 + r.normal(0, .05))
        y0 -= u * 3.05
    lo = min(min(l[::2]) for l in out); hi = max(max(l[::2]) for l in out); print('floor', N['floor'], 'from', lo / 1e4, 'to', hi / 1e4, 'metres', len(out), 'strokes'); return dict(floor=N['floor'], at=N['at'], text=N['text'], pen=round(u * .21, 4), lines=out)
D = json.load(open(os.path.join(HERE, '../../data/notes.json')))
for N in D['notes'] + D['scrawls']: assert ' '.join(N['rows']) == N['text'], N['text']
for N in D['notes']:
    if len(sys.argv) < 2 or N['id'] in sys.argv[1:]: write(N)
json.dump([scrawl(N) for N in D['scrawls']], open(os.path.join(HERE, '../../data/scrawls.json'), 'w'), separators=(',', ':'))
