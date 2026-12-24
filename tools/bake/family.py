#!/usr/bin/env python3
"""Paints the people in the house's picture frames, and spoils them: hollowed out, scribbled over, torn away. Writes public/t/fm_*_c.webp
   python3 tools/bake/family.py <checkout of github.com/makehumancommunity/makehuman> [names]      needs numpy, scipy, pillow
The heads and bodies are made-up people shaped from MakeHuman's base mesh and morphs (CC0). Everything else is drawn here."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import mhfig as M, anomfig as A
from mhfig import noise, ss, Mesh, join
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/t/'); W, H = 900, 1176; hx = A.H
arm = A.arm
def fbm(w, h, f, seed, o=4): # smooth noise over a picture, 0..1; f: patches over its width
    r = np.random.default_rng(seed); s = 0; t = 0; k = 1.
    for i in range(o): n = max(2, int(f * 2 ** i)); g = r.random((max(2, round(n * h / w)) + 3, n + 3)); z = nd.zoom(g, (h / (g.shape[0] - 3), w / (g.shape[1] - 3)), order=3, mode='nearest')[:h, :w]; s = s + np.pad(z, ((0, h - z.shape[0]), (0, w - z.shape[1])), 'edge') * k; t += k; k *= .5
    return np.clip((s / t - .5) * 1.5 + .5, 0, 1)
class Buf: # what is nearest at every point of the picture: where it is on the body, which way it faces, its colour
    def __init__(s): s.z = np.full(W * H, -1e9); s.n = np.zeros((W * H, 3)); s.q = np.zeros((W * H, 3)); s.c = np.zeros((W * H, 3)); s.k = np.zeros(W * H, int)
    def add(s, kind, p, n, q, c, tri, at):
        x0, y0, sc = at; X = np.stack([x0 + p[:, 0] * sc, y0 - p[:, 1] * sc], 1); T = X[tri]; d = [np.linalg.norm(T[:, a] - T[:, b], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))]; m = np.clip(np.ceil(np.maximum.reduce(d) * 1.5), 1, 200).astype(int); At = np.concatenate([p, n, q, c], 1)
        for g in np.unique(m):
            i = tri[m == g]; u, v = np.meshgrid(np.arange(g + 1) / g, np.arange(g + 1) / g); o = u + v <= 1.0001; b = np.stack([1 - u[o] - v[o], u[o], v[o]], 1); st = max(1, 1500000 // len(b))
            for a in range(0, len(i), st):
                V = np.einsum('bk,tkc->tbc', b, At[i[a:a + st]]).reshape(-1, 12); x = np.floor(x0 + V[:, 0] * sc).astype(int); y = np.floor(y0 - V[:, 1] * sc).astype(int); o = (x >= 0) & (x < W) & (y >= 0) & (y < H); V = V[o]; j = y[o] * W + x[o]
                if not len(j): continue
                e = np.lexsort((V[:, 2], j)); j2 = j[e]; l = np.r_[j2[1:] != j2[:-1], True]; e = e[l]; j2 = j2[l]; w = V[e, 2] > s.z[j2]; e = e[w]; j2 = j2[w]; s.z[j2] = V[e, 2]; s.n[j2] = V[e, 3:6]; s.q[j2] = V[e, 6:9]; s.c[j2] = V[e, 9:12]; s.k[j2] = kind
SKIN, HAIR, CLOTH, WHITE, EYE = 1, 2, 3, 4, 5
# one person. o: sex, age, more morphs, hair (style, colour), dress, colours, turn of the head
class Person:
    def __init__(s, sex, age, mix=(), hair='short', hc=0x2a1c12, dress='coat', cc=0x1c1a1e, turn=.2, lean=.0, beard=0, skin=0xc09a7c, tie=0x2a1416, seed=1, tall=1.):
        s.o = dict(hair=hair, hc=hx(hc), dress=dress, cc=hx(cc), beard=beard, tie=hx(tie), seed=seed); s.f = f = A.Fig(M.human(sex, age, **dict(mix)), False); A.R = np.random.default_rng(seed); s.sc = tall
        J = f.J; s.neck = J['neck'][1]; s.pose = {'uarm.L': (.06, 0, -.62), 'uarm.R': (.06, 0, .62), 'farm.L': (-.25, 0, .1), 'farm.R': (-.25, 0, -.1), 'neck': (0, turn * .35, lean * .4), 'head': (.02, turn * .65, lean * .6)}; P = []
        sk = hx(skin); hd = A.head(f, sk, hx(0x96524a), .55, 1, low=J['spine3'][1] + .06); s.eye = (f.v[M.JO[M.BO['eye.L']['head']]].mean(0) + f.v[M.JO[M.BO['eye.R']['head']]].mean(0)) / 2; P.append((SKIN, hd)); P.append((EYE, A.eyes(f, (.12, .09, .06), (.62, .57, .5)))); P.append((SKIN, A.tone(A.hands(f), sk, .1)))
        e = s.eye; h = f.top - e[1]; hm = f.part('body'); hm.keep(f.fw(hm, 'head', 'jaw') > .3); hm.split(2); y = (hm.p[:, 1] - e[1]) / h; z = hm.p[:, 2] - J['head'][2]; x = abs(hm.p[:, 0]); n0 = noise(hm.p, 70, seed) * .1
        ear = np.exp(-((x - .075) / .012) ** 2 - ((hm.p[:, 1] - e[1] + .01) / .034) ** 2 - ((z - .0) / .03) ** 2); line = ss(.50, .66, y + n0 - .10 * ss(.03, .06, x)); side = ss(.034, .016, z) * ss(-.55 if hair != 'short' else -.35, -.05, y + n0 + .4 * ss(0, -.05, z)); K = np.maximum(line, side) * (1 - ear * .97)
        an = np.arctan2(hm.p[:, 0] - (.018 if hair in ('short', 'boy') else 0), hm.p[:, 2] - J['head'][2] + .02); strand = noise(np.stack([an * 9, y * .8, an * 0], 1), 7, seed) * .6 + noise(np.stack([an * 22, y * 1.5, an * 0], 1), 7, seed + 3) * .4; part = np.exp(-((hm.p[:, 0] - (.03 if hair in ('short', 'boy') else 0)) / .004) ** 2) * ss(.6, .8, y) * ss(-.02, .03, z)
        th = {'short': .011, 'boy': .015, 'up': .017, 'long': .013, 'bald': .010}[hair]; vol = th * (.65 + .5 * strand) * (1 - part * .8) * (1 + (.8 * np.exp(-((y - .35) / .4) ** 2) * ss(.04, .07, x) if hair == 'up' else 0)); 
        if hair == 'bald': K = np.maximum(ss(.060, .040, z) * ss(-.40, -.15, y + n0 + .5 * ss(0, -.05, z)), 0) * ss(.62, .42, y) * (1 - ear * .97)
        hm.p = hm.p + hm.normals() * (vol * K - .003 * (K < .35))[:, None]; hm.c = s.o['hc'] * (.35 + 1.15 * strand)[:, None] * (1 - .5 * part)[:, None]; kk = K[hm.f].mean(1) > .36; hm.keep(kk); P.append((HAIR, hm))
        if hair == 'up':
            g = A.lathe([(.001, 0), (.030, .004), (.046, .020), (.044, .040), (.026, .056), (.001, .060)], 40); g = Mesh(g[0], g[1], np.zeros((len(g[0]), len(f.n)))); w = np.zeros((len(g.p), len(f.n))); w[:, f.n.index('head')] = 1; g.w = w; a = np.arctan2(g.p[:, 0], g.p[:, 2]); q = noise(np.stack([a * 5 + g.p[:, 1] * 60, a * 0, a * 0], 1), 3, seed); g.c = s.o['hc'] * (.35 + 1.1 * q)[:, None]; g.p = g.p * (1 + .10 * q[:, None]) + [0, f.top - .014, J['head'][2] - .012]; P.append((HAIR, g))
        if hair == 'long': P.append((HAIR, A.hair(f, s.o['hc'], .52, 3, .012)))
        if beard:
            b = f.part('body'); b.keep(f.fw(b, 'head', 'jaw', 'neck') > .3); b.split(2); mo = f.v[np.unique(M.F[np.isin(M.GRP, ['helper-upper-teeth', 'helper-lower-teeth'])])].mean(0); d = b.p - mo; n0 = noise(b.p * [1, .4, 1], 90, seed); k = ss(.004, -.012, d[:, 1] + .02 * ss(.02, .06, abs(d[:, 0])) * -1 + (n0 - .5) * .01) * ss(-.075, -.05, d[:, 1]) * ss(-.055, -.03, d[:, 2]); k = np.maximum(k, ss(.030, .022, abs(d[:, 0])) * ss(.006, .010, d[:, 1]) * ss(.022, .016, d[:, 1]) * ss(-.02, 0, d[:, 2])); k = np.maximum(k, ss(.045, .055, abs(d[:, 0])) * ss(.075, .05, d[:, 1]) * ss(-.03, 0, d[:, 1]) * ss(-.075, -.06, d[:, 2]) * ss(-.02, -.035, d[:, 2])); k *= 1 - np.exp(-((d[:, 1] + .001) / .006) ** 2) * ss(.026, .020, abs(d[:, 0])) * ss(-.01, 0, d[:, 2]); b.p = b.p + b.normals() * (k * (.008 + .010 * n0) * beard)[:, None] + np.array([0, -1, 0]) * (k * .02 * beard * ss(-.02, -.05, d[:, 1]))[:, None]; b.c = s.o['hc'] * (.5 + 1.0 * n0)[:, None]; b.keep(k[b.f].mean(1) > .4); P.append((HAIR, b))
        t = A.bodice(f, 1.93, .009 if dress == 'coat' else .006); t.smooth(.5, 14 if dress == 'coat' else 5); A.fat(t, .003 if dress == 'coat' else .004); A.folds(t, .0025, 9, seed=seed); P.append((CLOTH, t))
        if dress == 'coat': l = f.part('helper-tights'); l.keep(l.p[l.f].mean(1)[:, 1] < f.waist + .02); l.smooth(.5, 12); l.split(1); A.fat(l, .018); A.folds(l, .003, 6, seed=seed); P.append((CLOTH, l))
        else: P.append((CLOTH, A.skirt(f, f.J['foot.L'][1] * (.6 if age != 'child' else 3.2), 1.7, .02, 12)))
        c = f.part('body'); m = c.p[c.f].mean(1); c.keep((f.fw(c, 'neck', 'spine3', 'head', 'jaw', *arm('clav')) > .9) & (m[:, 1] < s.neck + .052 + .22 * (m[:, 2] - J['neck'][2]) * -1) & (m[:, 1] > s.neck - .03) & (abs(m[:, 0]) < .075)); c.split(1); A.fat(c, .0055); c.c[:] = hx(0xcfc6b0) if dress != 'dark' else s.o['cc']; P.append((WHITE, c)); s.parts = P
    def draw(s, B, at):
        x0, y0, sc = at; sc = sc * s.sc
        for k, m in s.parts: q = m.p.copy(); r = m.copy(); r.p = A.skinned(s.f, m, s.pose); r.c = np.broadcast_to(m.c, m.p.shape); B.add(k, r.p, r.normals(), q, r.c, r.tri(), (x0, y0, sc))
    # colours of the clothes, from where on the body it is; and small heights that catch the light
    def dress(s, k, q, c):
        o = s.o; x, y = q[:, 0], q[:, 1]; d = s.neck - y; ax = abs(x); z = q[:, 2] > s.f.J['neck'][2] - .01; h = np.zeros(len(q)); cl = k == CLOTH; c = c.copy(); g = noise(q, 40, 5); base = o['cc'] * (.85 + .3 * g)[:, None]; c[cl] = base[cl]
        if o['dress'] == 'coat':
            v = .066 * np.clip(1 - d / .20, 0, 1); inn = cl & z & (ax < v) & (d < .20); c[inn] = hx(0xc9c0a8); tie = inn & (ax < .011 + .012 * np.clip(d / .2, 0, 1)); c[tie] = o['tie'] * (.8 + .5 * (np.sin((y + x) * 700) > 0))[tie, None]; lap = cl & z & ~inn & (d < .20) & (ax < v + .042 * ss(-.02, .08, d)); h += lap * .5; c[lap] = (base * 1.25)[lap]; seam = cl & z & (d > .20) & (d < .62) & (abs(x + .004) < .003); c[seam] *= .4
            for i in range(3): b = cl & z & (np.hypot(x - .012, d - .235 - i * .10) < .0085); c[b] = hx(0x584a34); h += b * .8
        elif o['dress'] in ('dress', 'dark'):
            pl = np.sin(x * 260) * ss(.10, .03, ax) * ss(.24, .16, d); h += cl * z * pl * .35; bib = cl & z & (d < .035 + .02 * np.cos(ax * 60)) & (ax < .085) & (o['dress'] == 'dress'); c[bib] = hx(0xc6bb9e) * (.85 + .3 * (noise(q, 160, 2) > .5))[bib, None]; br = z & (np.hypot(x, d - .012) < .0105) & (k != SKIN); c[br] = hx(0x9a7a3a); h += br
            for i in range(5): b = cl & z & (np.hypot(x, d - .07 - i * .045) < .005); c[b] = hx(0x8a8068); h += b * .8
        elif o['dress'] == 'sailor': b = cl & (d < .055 + .05 * ss(.10, 0, ax)) & (ax < .13); c[b] = hx(0xc9c2ae); st = b & (abs(d - (.055 + .05 * ss(.10, 0, ax)) + .010) < .003); c[st] = o['cc']; kn = cl & z & (np.hypot(x * .7, d - .125) < .018); c[kn] = o['tie']
        return c, h
# everybody in one picture. who: [(person, x of the feet, y of the feet, pixels to a metre)]; back to front
def stage(who, bg, light=(-.55, .62, .72), amb=.20, seed=1):
    img = np.zeros((W * H, 3)); u, v = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, H)); g = fbm(W, H, 3, seed); b = hx(bg) ** 2.2; wash = .30 + 1.0 * np.exp(-(((u - .62) / .42) ** 2 + ((v - .34) / .40) ** 2)); img[:] = (b * (wash * (.65 + .7 * g))[..., None]).reshape(-1, 3); L = np.array(light) / np.linalg.norm(light); faces = []
    for P, x, y, sc in who:
        B = Buf(); P.draw(B, (x, y, sc)); on = B.k > 0; n = B.n / np.maximum(np.linalg.norm(B.n, axis=1, keepdims=True), 1e-9); c, h = P.dress(B.k, B.q, B.c); c = np.clip(c, 0, 1) ** 2.2; hg = nd.gaussian_filter(h.reshape(H, W), 1.2); n[:, 0] -= np.gradient(hg, axis=1).ravel() * 1.6; n[:, 1] += np.gradient(hg, axis=0).ravel() * 1.6; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); z = np.where(on, B.z, np.nan).reshape(H, W); far = np.where(on.reshape(H, W), B.z.reshape(H, W), -.3); r = sc * .03
        occ = np.clip((nd.gaussian_filter(far, r) - far) * 9, 0, .75).ravel(); sh = np.zeros(W * H) # a cast shadow, stepping towards the light
        for i in range(1, 16): t = i * .013; dx = int(round(-L[0] / L[2] * t * sc)); dy = int(round(L[1] / L[2] * t * sc)); q = np.full((H, W), -1e9); q[max(0, dy):, max(0, dx):] = far[:H - max(0, dy) if dy > 0 else H, :W - max(0, dx) if dx > 0 else W]; sh = np.maximum(sh, ss(.004, .016, q.ravel() - far.ravel() - t))
        sh = nd.gaussian_filter(sh.reshape(H, W), 2.5).ravel(); nl = np.clip(n @ L, 0, 1); wrap = np.clip(n @ L * .75 + .25, 0, 1); d = np.where(B.k == SKIN, .6 * nl + .4 * wrap, nl) * (1 - sh * .85); spec = np.clip(n @ ((L + [0, 0, 1]) / np.linalg.norm(L + [0, 0, 1])), 0, 1); s = np.select([B.k == SKIN, B.k == HAIR, B.k == EYE], [.10 * spec ** 18, .16 * spec ** 14, .5 * spec ** 60], .03 * spec ** 8) * (1 - sh); lit = c * ((amb * (.6 + .4 * n[:, 1]) + 1.9 * d) * (1 - occ))[:, None] * [1.04, 1., .92] + s[:, None]
        a = nd.gaussian_filter(on.reshape(H, W).astype(float), .8).ravel()[:, None]; shade = nd.gaussian_filter(on.reshape(H, W).astype(float), sc * .03).ravel()[:, None]; img = img * (1 - shade * .45); full = nd.gaussian_filter(np.where(on[:, None], lit, 0).reshape(H, W, 3), (.7, .7, 0)).reshape(-1, 3) / np.maximum(nd.gaussian_filter(on.reshape(H, W).astype(float), .7).ravel()[:, None], .05); img = np.where(a > .02, img * (1 - a) + np.clip(full, 0, 1.2) * a, img)
        e = P.eye; q = B.q; h = P.f.top - e[1]; ry = (q[:, 1] - (e[1] - h * .22)); f = np.maximum(ss(1.10, .92, np.hypot(q[:, 0] / (h * .66), ry / np.where(ry > 0, h * .80, h * .98))), 0) * (q[:, 2] > P.f.J['head'][2] + .012) * ((B.k == SKIN) | (B.k == EYE) | ((B.k == HAIR) & (q[:, 1] < e[1] - h * .25) & (q[:, 2] > P.f.J['head'][2] + .03))); m = nd.gaussian_filter(nd.binary_closing(np.pad(f.reshape(H, W) > .5, 12), iterations=8)[12:-12, 12:-12].astype(float), 2)
        hide = nd.gaussian_filter(on.reshape(H, W).astype(float), 1); faces = [(fm * (1 - hide * (m * 0 + 1)), *r) for fm, *r in faces]; ys, xs = np.nonzero(m > .5); faces.append((m, xs.mean(), ys.mean(), np.ptp(xs) / 2, np.ptp(ys) / 2))
    return np.clip(img, 0, 1).reshape(H, W, 3), faces
def kuwahara(im, r):
    n = 2 * r + 1; l = im.mean(2); best = np.full((H, W), 9.); out = im.copy(); mu = np.stack([nd.uniform_filter(im[..., k], r + 1) for k in range(3)], -1); ml = nd.uniform_filter(l, r + 1); v = nd.uniform_filter(l * l, r + 1) - ml * ml; o = r // 2 + r % 2
    for dx in (-o, o):
        for dy in (-o, o): vv = np.roll(v, (dy, dx), (0, 1)); w = vv < best; best = np.where(w, vv, best); out = np.where(w[..., None], np.roll(mu, (dy, dx), (0, 1)), out)
    return out
lin = lambda c: np.asarray(c) ** 2.2
def oil(im, seed): # strokes, canvas, old varnish and its cracks
    im = np.clip(im, 0, 1) ** (1 / 2.2); im = kuwahara(im, 4); im = kuwahara(im, 2); a = fbm(W, H, 5, seed + 5, 2) * 7; st = nd.gaussian_filter(np.random.default_rng(seed).random((H, W)), (1, 7)); st2 = nd.gaussian_filter(np.random.default_rng(seed + 1).random((H, W)), (7, 1)); t = ss(.4, .6, fbm(W, H, 7, seed + 9, 2)); s = (st * t + st2 * (1 - t) - .5) * 1.6; im = im * (1 + s[..., None] * .9) + s[..., None] * .025; yy, xx = np.mgrid[0:H, 0:W]; im *= 1 + (.025 * np.sin(xx * 1.6) + .025 * np.sin(yy * 1.6))[..., None]
    c = np.minimum(abs(fbm(W, H, 16, seed + 20, 3) - .5), abs(fbm(W, H, 13, seed + 21, 3) - .5)); im *= 1 - (.30 * ss(.008, .002, c) * ss(.35, .65, fbm(W, H, 3, seed + 22, 2)))[..., None]; u, v = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H)); vg = 1 - .45 * ss(.7, 1.45, np.hypot(u, v)); dirt = 1 - .16 * fbm(W, H, 4, seed + 30); im = im * np.array([1.04, .96, .76]) + np.array([.030, .020, .004]); return np.clip(im * (vg * dirt)[..., None], 0, 1)
def photo(im, seed): # a print that has been in the light for eighty years
    g = np.clip(im, 0, 1) @ [.36, .52, .12]; g = nd.gaussian_filter(g, 1.6) ** (1 / 2.0); g = .13 + .72 * np.clip((g - .06) / .86, 0, 1) ** .95; r = np.random.default_rng(seed); g += (nd.gaussian_filter(r.random((H, W)), 1) - .5) * .13; u, v = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H)); f = fbm(W, H, 3, seed + 3); e = ss(.75, 1.35, np.hypot(u, v) + (f - .5) * .5); g = g * (1 - e * .5) + .62 * e * .5; im = np.stack([g * 1.02 + .02, g * .90 + .005, g * .70 - .01], -1); sp = ss(.975, 1., fbm(W, H, 46, seed + 6, 2)) * .34 + ss(.60, .85, fbm(W, H, 3, seed + 7)) * .14; im = im * (1 - sp[..., None] * np.array([.5, .7, .9])); y = np.arange(H)[:, None]; x = np.arange(W)[None]; cr = np.exp(-((y - H * .61 - 8 * np.sin(x / 130 + seed)) / 1.6) ** 2) * .35; return np.clip(im + cr[..., None] * np.array([1, .93, .8]) * .4, 0, 1)
# ---- what was done to them
def hollow(im, F, seed): # the face is a hole. Hair, ears and collar go on round it
    for i, (m, cx, cy, rx, ry) in enumerate(F):
        n = (fbm(W, H, 26, seed + i, 3) - .5); d = nd.distance_transform_edt(m > .5) - nd.distance_transform_edt(m <= .5); d = nd.gaussian_filter(d, 3) + n * rx * .16 - rx * .035; yy, xx = np.mgrid[0:H, 0:W]; k = ss(-1.5, 1.5, d)[..., None]; dep = ss(0, rx * .62, d); wall = np.clip(((xx - cx) * .7 + (yy - cy) * .55) / rx, 0, 1) * ss(rx * .42, rx * .05, d); rim = np.exp(-((d + 2.5) / 2.6) ** 2); col = np.array([.105, .058, .034]) * (wall * (1.4 + n * 3) + .12 * (1 - dep))[..., None] + np.array([.010, .007, .006]); im = im * (1 - k) + np.clip(col, 0, 1) * k; im = im * (1 - .38 * ss(-rx * .28, 0, d) * (d < 0))[..., None]; im = im + rim[..., None] * np.array([.17, .11, .07]) * np.clip(((xx - cx) * .7 + (yy - cy) * .6) / rx + .35, 0, 1)[..., None] * (1 - k)
        dr = np.zeros((H, W)); r = np.random.default_rng(seed + 50 + i) # a little of the dark has run out of it
        for _ in range(4): x = cx + r.uniform(-.5, .5) * rx; y0 = cy + ry * .6; l = ry * r.uniform(.5, 1.1); w = r.uniform(1.6, 3.4) * rx / 130; t = np.clip((yy - y0) / l, 0, 1); dr = np.maximum(dr, (yy > y0) * (t < 1) * ss(w * (1.2 - t * .5), w * .4, abs(xx - x - np.sin(yy / 21 + x) * 1.6)) * (1 - t ** 3 * .6))
        im = im * (1 - dr[..., None] * .82)
    return im
def path(r, cx, cy, rx, ry, turns, slant, tight): # a hand going round and to and fro, never twice the same
    t = np.linspace(0, turns * 6.283, int(turns * 70)); wob = lambda s, a: np.interp(t, np.linspace(0, t[-1], max(4, int(turns * s))), r.normal(0, a, max(4, int(turns * s)))); a = t + wob(1.5, .35); k = .55 + .45 * np.sin(t * .137 + r.uniform(0, 6)); X = np.cos(a) * (tight * k + (1 - tight)) * 1.0 + wob(2.2, .17); Y = np.sin(a * 1.0 + .5 + wob(1, .3)) * (.45 + .55 * abs(np.sin(t * .071 + r.uniform(0, 6)))) + wob(1.6, .22); c, s = np.cos(slant), np.sin(slant); return np.stack([cx + (X * c - Y * s * .9) * rx * 1.12, cy + (X * s * .8 + Y * c) * ry * 1.05], 1), t
def zigzag(r, cx, cy, rx, ry, n, ang): # hard to and fro strokes working down the face
    P = []; c, s = np.cos(ang), np.sin(ang)
    for i in range(n): v = (i / (n - 1) * 2 - 1) * r.uniform(.96, 1.04); w = np.sqrt(max(.18, 1 - (v * .86) ** 2)) * r.uniform(.95, 1.32); u = w * (1 if i % 2 else -1); P.append([cx + (u * c - v * s) * rx, cy + (u * s * .9 + v * c) * ry])
    P = np.array(P); t = np.linspace(0, n - 1, n * 40); j = np.minimum(t.astype(int), n - 2); f = t - j; f = f * f * (3 - 2 * f); q = P[j] * (1 - f[:, None]) + P[j + 1] * f[:, None]; q[:, 1] += np.sin(f * np.pi) * ry * .05 * r.choice([-1, 1]); return nd.gaussian_filter1d(q, 3, axis=0), t
def lay(P, w, a=None): # a line of changing width
    S = 2; im = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(im); w = np.broadcast_to(w, len(P)) * S
    for i in range(len(P) - 1):
        x, y = P[i] * S; X, Y = P[i + 1] * S; v = 255 if a is None else int(255 * a[i])
        if v > 8: d.line([x, y, X, Y], fill=v, width=max(1, int(round(w[i])))); r = w[i] / 2; (r > 1.4) and d.ellipse([x - r, y - r, x + r, y + r], fill=v)
    return np.asarray(im.resize((W, H), Image.BOX), float) / 255
def pencil(im, F, seed): # soft black pencil, pressed so hard that the paper shines
    r = np.random.default_rng(seed)
    for m, cx, cy, rx, ry in F:
        if rx < 4: continue
        big = rx / 130; inks = np.zeros((H, W)); n = 5 if big > .75 else 4
        for i in range(n): P, t = path(r, cx + r.normal(0, .07) * rx, cy + r.normal(0, .08) * ry, rx * r.uniform(.75, 1.12), ry * r.uniform(.7, 1.05), r.uniform(9, 15), r.uniform(-.7, .3), .5) if i % 2 == 0 else zigzag(r, cx, cy, rx * r.uniform(.9, 1.12), ry * r.uniform(.85, 1.05), int(r.uniform(22, 34)), r.uniform(-.7, .2)); pr = .72 + .28 * np.sin(t * 1.0 + r.uniform(0, 6)) * r.uniform(.4, 1); inks = 1 - (1 - inks) * (1 - lay(P, max(1.5, 4.4 * big ** .7) * (.65 + .5 * pr), np.clip(pr + .1, .3, 1)))
        for ex, ey in ((-.42, -.16), (.42, -.16), (0, .55)): P, t = path(r, cx + ex * rx, cy + ey * ry, rx * .30, ry * .17, 13, 0, .75); inks = 1 - (1 - inks) * (1 - lay(P, max(1.5, 5 * big ** .7))) # the eyes and the mouth had the worst of it
        gr = .80 + .25 * nd.gaussian_filter(r.random((H, W)), .7); k = np.clip(inks * gr, 0, .97); sh = np.gradient(nd.gaussian_filter(inks, 1.0)); im = im * (1 - k[..., None]) + np.array([.040, .037, .038]) * k[..., None] + np.clip((sh[0] + sh[1]) * .30, -.05, .09)[..., None]
    return np.clip(im, 0, 1)
def brush(im, F, seed): # a wide brush and black paint: it thins out along the stroke and runs
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:H, 0:W]
    for m, cx, cy, rx, ry in F:
        if rx < 4: continue
        big = rx / 130; ink = np.zeros((H, W)); wide = 44 * big
        for i in range(4):
            P, t = zigzag(r, cx + r.normal(0, .05) * rx, cy, rx * r.uniform(1.0, 1.22), ry * r.uniform(1.0, 1.14), int(r.uniform(7, 10)), r.uniform(-.55, .25)) if i < 3 else path(r, cx, cy, rx * .95, ry * .92, 2.4, r.uniform(-.5, .5), .2); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1); N = nd.gaussian_filter1d(N, 6, axis=0); nb = 22; s = np.linspace(0, 1, len(P))
            for b in range(nb): o = (b / (nb - 1) - .5) * wide + r.normal(0, .8); dry = np.interp(s, np.linspace(0, 1, 60), r.random(60)); a = np.clip(1.35 - s * 1.0 - (abs(b / (nb - 1) - .5) * 2) ** 3 * .35 + (dry - .5) * 1.0, 0, 1); ink = np.maximum(ink, lay(P + N * o, wide / nb * r.uniform(1.0, 2.2), (a > .35) * np.clip(a + .25, 0, 1)))
        for _ in range(7): x = cx + r.uniform(-1, 1) * rx; y0 = cy + r.uniform(.2, .9) * ry; l = ry * r.uniform(.25, 1.0); w = r.uniform(2.2, 5) * big; t = np.clip((yy - y0) / l, 0, 1); ink = np.maximum(ink, (yy > y0) * ss(w * (1.1 - .35 * t), w * .5, abs(xx - x - np.sin(yy / 19 + x) * 1.2)) * ss(1, .985, t)); ink = np.maximum(ink, ss(w * 1.35, w * .9, np.hypot(xx - x, yy - y0 - l)))
        g = np.gradient(nd.gaussian_filter(ink, 1.5)); k = np.clip(ink * 1.04, 0, .985); im = im * (1 - k[..., None]) + np.array([.026, .023, .024]) * k[..., None] + np.clip(-(g[0] + g[1]) * .42, -.02, .16)[..., None] * k[..., None]
    return np.clip(im, 0, 1)
def tear(im, F, seed, pull=None): # ripped off to the board behind; the paper splits, so a white torn edge is left
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:H, 0:W].astype(float); n1 = (fbm(W, H, 14, seed + 1, 5) - .5); n2 = (fbm(W, H, 20, seed + 2, 5) - .5); D = np.full((H, W), 1e9)
    for i, (m, cx, cy, rx, ry) in enumerate(F):
        if rx < 4: continue
        c = np.hypot((xx - cx) / 1.22, (yy - cy) / (1.12 * ry / rx)) - rx * 1.10; a = (pull[i % len(pull)] if pull else r.uniform(-2.6, -.5)); dx, dy = np.cos(a), np.sin(a); u = (xx - cx) * dx + (yy - cy) * dy; v = (xx - cx) * -dy + (yy - cy) * dx; l = rx * r.uniform(1.5, 2.8); tail = np.maximum(abs(v + np.sin(u / rx * 1.7) * rx * .16) - rx * np.clip(.95 - u / l * .80, .0, 1), np.maximum(-u, u - l)); D = np.minimum(D, np.minimum(c, tail) + n1 * rx * .70)
    e = D + n2 * 16; k = ss(1.2, -1.2, D)[..., None]; wd = 3 + 17 * fbm(W, H, 5, seed + 3, 2); core = ss(1.2, -1.2, D + wd + n2 * 16)[..., None]; fib = nd.gaussian_filter(r.random((H, W)), (1.2, 3)); paper = np.array([.80, .755, .655]) * (.84 + (fib - .5) * 1.5 + n2 * .35)[..., None]; bn = fbm(W, H, 5, seed + 7, 5); board = np.array([.36, .262, .165]) * (.72 + .45 * bn + (nd.gaussian_filter(r.random((H, W)), (1, 5)) - .5) * 1.1)[..., None]; glue = ss(.55, .62, fbm(W, H, 9, seed + 8, 3)) * .22; board = board * (1 - glue[..., None]) + np.array([.62, .55, .42]) * glue[..., None]
    sh = ss(26, 0, -(D + wd + n2 * 16)); board = board * (1 - .45 * sh[..., None]); lift = np.exp(-((D - 2.5) / 3.) ** 2) * .16; im = im * (1 + lift[..., None]) ; out = im * (1 - k) + paper * k; return np.clip(out * (1 - core) + board * core, 0, 1)
# ---- the people and the pictures
Mx = lambda **k: {a.replace('__', '/').replace('_', '-'): b for a, b in k.items()}
def cast(n):
    P = Person
    return {
        'gent': lambda: P('male', 'old', hair='bald', hc=0x7d766a, beard=1.2, dress='coat', cc=0x17161a, turn=.30, skin=0xb08c70, seed=3),
        'wife': lambda: P('female', 'old', hair='up', hc=0x6e665c, dress='dress', cc=0x23202a, turn=-.28, skin=0xb8967c, seed=5),
        'son': lambda: P('male', 'young', hair='short', hc=0x24170e, dress='coat', cc=0x20262c, turn=-.24, tie=0x4a1a1c, seed=8),
        'bride': lambda: P('female', 'young', hair='up', hc=0x4a2c18, dress='dress', cc=0x3c181b, turn=.26, skin=0xc8a48a, seed=11),
        'maiden': lambda: P('female', 'young', hair='long', hc=0x2c1a10, dress='dress', cc=0x222f29, turn=.12, skin=0xc6a68c, seed=13),
        'uncle': lambda: P('male', 'old', hair='short', hc=0x4a4038, beard=.9, dress='coat', cc=0x241c15, turn=-.32, tie=0x1c2a24, skin=0xa8846a, seed=17),
        'boy': lambda: P('male', 'child', hair='boy', hc=0x5a3a1c, dress='sailor', cc=0x1c2840, turn=.16, tie=0x5a1a1c, skin=0xc8a68c, seed=19),
        'girl': lambda: P('female', 'child', hair='long', hc=0x6a4824, dress='dress', cc=0x625a4c, turn=-.14, skin=0xccaa92, seed=23),
        'white': lambda: P('female', 'young', hair='up', hc=0x3a2414, dress='dress', cc=0x6c6556, turn=.18, skin=0xc8a48a, seed=29),
        'boy2': lambda: P('male', 'child', hair='boy', hc=0x2c1c12, dress='coat', cc=0x2a2824, turn=-.2, tie=0x141414, skin=0xc8a68c, seed=31),
    }[n]()
_c = {}
def who(n): _c.setdefault(n, cast(n)) if n not in _c else 0; return _c[n]
def one(n, bg, seed, dx=0, sc=1500, cy=.39): p = who(n); s = sc * (1.12 if 'boy' in n or n == 'girl' else 1); return stage([(p, W / 2 + dx, H * cy + p.eye[1] * s * p.sc, s)], bg, seed=seed)
def many(L, bg, seed, sc=760, floor=1.62): # [(name, x in metres from the middle, how much nearer)]
    return stage([(who(n), W / 2 + x * sc, H * .20 + floor * sc * k + dy * sc, sc * k) for n, x, k, dy in L], bg, seed=seed, light=(-.45, .6, .85), amb=.30)
PICS = {
    'hole1': lambda: hollow(oil(*lead(one('gent', 0x3a2c1c, 1), 1)), last(), 1), 'hole2': lambda: hollow(oil(*lead(one('bride', 0x2c3024, 2), 2)), last(), 2), 'hole3': lambda: hollow(oil(*lead(one('boy', 0x40361f, 3), 3)), last(), 3), 'hole4': lambda: hollow(oil(*lead(one('wife', 0x33261e, 4), 4)), last(), 4),
    'ink1': lambda: brush(oil(*lead(one('son', 0x3a3024, 5), 5)), last(), 5), 'ink2': lambda: brush(oil(*lead(one('maiden', 0x3c2e20, 6), 6)), last(), 6), 'ink3': lambda: brush(oil(*lead(one('uncle', 0x2c2e26, 7), 7)), last(), 7),
    'lead1': lambda: pencil(photo(*lead(one('white', 0x6a6458, 8), 8)), last(), 8), 'lead2': lambda: pencil(photo(*lead(one('gent', 0x58544a, 9), 9)), last(), 9), 'lead3': lambda: pencil(photo(*lead(one('girl', 0x746c5e, 10), 10)), last(), 10),
    'kin1': lambda: pencil(photo(*lead(many([('gent', -.21, 1, 0), ('wife', .21, 1, 0), ('boy', -.13, 1.03, .10), ('girl', .16, 1.03, .10)], 0x6a6254, 11), 11)), last(), 11), 'kin2': lambda: tear(photo(*lead(many([('son', -.2, 1.05, 0), ('white', .2, 1.05, 0)], 0x746c5c, 12, 820), 12)), last(), 12), 'kin3': lambda: brush(oil(*lead(many([('uncle', -.24, 1, 0), ('maiden', .2, 1, 0), ('boy2', 0, 1.05, .12)], 0x3c3222, 13), 13)), last(), 13),
    'kin4': lambda: tear(photo(*lead(many([('boy', -.24, 1.3, -.02), ('girl', .22, 1.3, -.02), ('boy2', 0, 1.36, .06)], 0x6a6456, 14, 860, 1.30), 14)), last(), 14), 'kin5': lambda: tear(oil(*lead(many([('bride', -.12, 1.08, 0), ('girl', .22, 1.12, .06)], 0x383020, 15, 860), 15)), last(), 15, [-2.3, -.6]),
}
_l = [None]
def lead(r, seed): _l[0] = r[1]; return r[0], seed
last = lambda: _l[0]
if __name__ == '__main__':
    M.use(sys.argv[1])
    for n in sys.argv[2:] or PICS: im = np.clip(PICS[n](), 0, 1); q = Image.fromarray((im * 255 + .5).astype('u1')).resize((640, 640), Image.LANCZOS); p = OUT + 'fm_' + n + '_c.webp'; q.save(p, quality=84, method=6); print(n, os.path.getsize(p) // 1024, 'KB', flush=True)
