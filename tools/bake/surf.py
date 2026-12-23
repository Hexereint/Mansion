# Surfaces drawn from scratch as height, colour and roughness maps. Every one tiles.
import numpy as np, json, os, sys, math, time
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/t')) + '/'; SRC = '/tmp/art/'
info = json.load(open(OUT + 'mats.json')) if os.path.exists(OUT + 'mats.json') else {}
clip = np.clip; lerp = lambda a, b, t: a + (b - a) * t
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clip((x - a) / (b - a), 0, 1))
def grid(px, w, h):
    H = round(px * h / w); v, u = np.mgrid[0:H, 0:px].astype('f4'); return (u + .5) / px, (v + .5) / H
def vn(U, V, fx, fy, seed):
    L = np.random.default_rng(seed).random((fy, fx)).astype('f4'); x, y = U * fx, V * fy; i, j = np.floor(x).astype('i4'), np.floor(y).astype('i4'); a, b = x - i, y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); i0, i1, j0, j1 = i % fx, (i + 1) % fx, j % fy, (j + 1) % fy
    return (L[j0, i0] * (1 - a) + L[j0, i1] * a) * (1 - b) + (L[j1, i0] * (1 - a) + L[j1, i1] * a) * b
def fbm(U, V, fx, fy, o, seed, g=.5):
    s = 0; w = 0; k = 1
    for q in range(o): s = s + vn(U, V, fx << q, fy << q, seed * 31 + q) * k; w += k; k *= g
    return clip((s / w - .5) * 1.6 + .5, 0, 1)
def worley(U, V, fx, fy, seed, jit=.9):
    r = np.random.default_rng(seed); P = r.random((fy, fx, 2)).astype('f4') * jit + (1 - jit) / 2; I = r.random((fy, fx)).astype('f4'); x, y = U * fx, V * fy; i, j = np.floor(x).astype('i4'), np.floor(y).astype('i4'); d1 = np.full(U.shape, 9., 'f4'); d2 = d1.copy(); ID = np.zeros(U.shape, 'f4')
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            p = P[(j + b) % fy, (i + a) % fx]; d = np.hypot(i + a + p[..., 0] - x, j + b + p[..., 1] - y); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); ID = np.where(m, I[(j + b) % fy, (i + a) % fx], ID); d1 = np.where(m, d, d1)
    return d1, d2, ID
blur = lambda a, s: nd.gaussian_filter(a, s if a.ndim == 2 else (s, s, 0), mode='wrap')
hx = lambda h: np.array([h >> 16 & 255, h >> 8 & 255, h & 255], 'f4') / 255
C = lambda *a: np.stack(np.broadcast_arrays(*a), -1).astype('f4')
mix = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
def save(name, w, h, col=None, hgt=None, rough=.8, a=None, q=80, qn=80, k=1., nrm=None):
    t0 = time.time(); m = info.setdefault(name, {}); m.update(w=w, h=h)
    if col is not None:
        c = clip(col, 0, 1); lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); m['av'] = [float(x) for x in lin.reshape(-1, 3).mean(0)]; m['a'] = int(a is not None); m.setdefault('met', 0.)
        A = c if a is None else np.dstack([c, .4 + .6 * clip(a, 0, 1)]); Image.fromarray((A * 255 + .5).astype('u1')[::-1]).save(OUT + name + '_c.webp', quality=q, method=6, alpha_quality=90, exact=True)
    if hgt is not None:
        dx = w / hgt.shape[1]; gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / (2 * dx) * k; gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / (2 * dx) * k; l = np.maximum(1, np.hypot(gx, gy) / .95); D = np.dstack([.5 - gx / l * .5, .5 - gy / l * .5, np.broadcast_to(np.asarray(rough, 'f4'), hgt.shape)]); Image.fromarray((clip(D, 0, 1) * 255 + .5).astype('u1')[::-1]).save(OUT + name + '_n.webp', quality=qn, method=6)
    json.dump(info, open(OUT + 'mats.json', 'w')); print(name, [os.path.getsize(OUT + name + e) // 1024 for e in ('_c.webp', '_n.webp') if os.path.exists(OUT + name + e)], round(time.time() - t0, 1), flush=True)
# ---- drawing with wrap-around, in metres
class Pat:
    def __init__(s, px, w, h=None, ss=2): s.w = w; s.h = h or w; s.k = px * ss / w; s.W = px * ss; s.H = round(px * s.h / w) * ss; s.im = Image.new('L', (s.W, s.H), 0); s.d = ImageDraw.Draw(s.im); s.ss = ss
    def poly(s, P, v=255):
        P = np.asarray(P); x0, y0 = P.min(0); x1, y1 = P.max(0)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                if x1 + a * s.w < 0 or x0 + a * s.w > s.w or y1 + b * s.h < 0 or y0 + b * s.h > s.h: continue
                s.d.polygon([((x + a * s.w) * s.k, (y + b * s.h) * s.k) for x, y in P], fill=v)
    def line(s, P, r, v=255):
        P = np.asarray(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; n = np.stack([-T[:, 1], T[:, 0]], 1); R = np.broadcast_to(np.asarray(r, float), len(P))[:, None]; s.poly(np.concatenate([P + n * R, (P - n * R)[::-1]]), v)
    def dot(s, x, y, r, v=255): t = np.linspace(0, 6.283, 20)[:-1]; s.poly(np.stack([x + np.cos(t) * r, y + np.sin(t) * r], 1), v)
    def out(s): return np.asarray(s.im.resize((s.W // s.ss, s.H // s.ss), Image.BOX), 'f4') / 255
def leaf(x, y, a, L, W, bend=0., lob=0, n=36, dep=.28):
    t = np.linspace(0, 1, n); an = a + bend * t; dx = np.cos(an) * L / n; dy = np.sin(an) * L / n; P = np.stack([x + np.cumsum(dx), y + np.cumsum(dy)], 1); N = np.stack([-np.sin(an), np.cos(an)], 1); r = W * np.sin(np.pi * t ** .75) ** .85 * (1 - (dep * np.abs(np.sin(lob * np.pi * t)) ** .6 if lob else 0)); return np.concatenate([P + N * r[:, None], (P - N * r[:, None])[::-1]]), P
def arc(p0, p1, p2, n=30): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * np.array(p0) + 2 * t * (1 - t) * np.array(p1) + t * t * np.array(p2)
def damask(p, x, y, s):
    for k in (-1, 1):
        P = lambda q: np.stack([x + k * (q[:, 0]), y + q[:, 1]], 1)
        for (a, b, an, L, W, be, lo) in [(.02, -.05, .2, .62, .13, 1.15, 6), (.02, .1, .55, .52, .11, 1.0, 5), (.03, -.32, -.25, .46, .10, 1.2, 5), (.02, .42, .95, .34, .08, .7, 4), (.02, -.55, -.75, .30, .07, .9, 3)]:
            g, r = leaf(a * s, b * s, an, L * s, W * s, be, lo); p.poly(P(g)); p.line(P(r[3:-4]), .006 * s, 0)
        p.line(P(arc((.0, -.96 * s), (.62 * s, -.72 * s), (.66 * s, 0))), np.linspace(.012, .034, 30) * s); p.line(P(arc((.66 * s, 0), (.62 * s, .72 * s), (0, .96 * s))), np.linspace(.034, .012, 30) * s)
        for t in np.linspace(.12, .88, 9): q = arc((.0, -.96 * s), (.62 * s, -.72 * s), (.66 * s, 0)) if t < .5 else arc((.66 * s, 0), (.62 * s, .72 * s), (0, .96 * s)); z = q[int((t * 2 % 1) * 29)]; p.dot(x + k * z[0] * 1.09, y + z[1] * 1.04, .022 * s)
    for i, (yy, r) in enumerate([(-.42, .10), (-.24, .15), (-.03, .18), (.18, .15), (.36, .10)]):
        for k in ((-.5, .5) if i % 2 else (-1, 0, 1)): g, r2 = leaf(x + k * r * .75 * s, y + (yy - .11) * s, math.pi / 2 - k * .3, .26 * s, .062 * s); p.poly(g, 255); p.line(r2[4:-6], .007 * s, 0)
    for a in np.linspace(0, math.pi, 7): g, _ = leaf(x + math.cos(a) * .03 * s, y + .52 * s, a, .22 * s, .035 * s); p.poly(g)
    p.dot(x, y + .53 * s, .05 * s, 0); p.dot(x, y + .53 * s, .03 * s); p.dot(x, y - .62 * s, .045 * s); p.dot(x, y - .74 * s, .03 * s)
def rose(P, x, y, r, a0, r_):
    for ring, (rr, n, v) in enumerate([(1., 6, 120), (.78, 6, 160), (.56, 5, 200), (.34, 4, 235)]):
        for i in range(n): a = a0 + ring * .5 + i / n * 6.283; g, _ = leaf(x + math.cos(a) * r * rr * .12, y + math.sin(a) * r * rr * .12, a, r * rr * .92, r * rr * .42, .25); P.poly(g, int(v - 26 * (i % 2)))
    P.dot(x, y, r * .10, 90)
# ---- wear shared by everything on a wall
def stains(U, V, seed, k=1.): n = fbm(U, V, 3, 3, 8, seed, .62); r = fbm(U, V, 5, 5, 5, seed + 1); ring = np.exp(-((n - .60) / .012) ** 2) * ss(.35, .6, r); drip = ss(.55, .9, fbm(U, V, 26, 2, 4, seed + 2)) * ss(.4, .7, fbm(U, V, 4, 3, 3, seed + 3)); return clip(ss(.45, .95, n) * .55 + ring * .5 + drip * .35, 0, 1) * k
def paper(name, w, px, base, layers, emb=None, tear=1, nname=None, seed=3):
    U, V = grid(px, w, w); fib = fbm(U, V, 90, 200, 3, 5); col = np.broadcast_to(hx(base), U.shape + (3,)).copy(); 
    for m, c in layers: col = mix(col, hx(c) if isinstance(c, int) else c, m)
    col = col * (1 + (fib - .5) * .10)[..., None]; fade = fbm(U, V, 2, 2, 4, 40); col = mix(col, np.array([.62, .55, .42]), (fade * .16).astype('f4')); s = stains(U, V, 11); col = col * (1 - s[..., None] * np.array([.30, .40, .52])); spk = ss(.84, .95, fbm(U, V, 110, 110, 3, 8)) * ss(.6, .85, fbm(U, V, 5, 5, 3, 9)); col *= (1 - .45 * spk)[..., None]
    sx = np.abs((U * w / (w / 3) + .5) % 1 - .5) * (w / 3); seam = np.exp(-(sx / .0011) ** 2); lift = np.exp(-(sx / .012) ** 2) * ss(.45, .7, fbm(U, V, 1, 7, 3, 21)); col *= (1 - seam * .35)[..., None]
    T = fbm(U, V, 5, 4, 7, 77, .6); th = .86; tm = ss(th, th + .006, T) * tear; edge = ss(th - .035, th, T) * (1 - tm) * tear; pl = np.array([.50, .45, .37]) * (.75 + .5 * fbm(U, V, 14, 14, 5, 61))[..., None]; col = mix(col, np.array([.70, .65, .54]), edge * ss(th - .012, th, T) * .8); col = mix(col, pl, tm)
    bub = ss(.55, .95, fbm(U, V, 9, 7, 3, 31)) * .0011; h = (0 if emb is None else blur(emb, .8) * .00035) + fib * .00012 + bub + lift * .0012 + edge ** 2 * .0016 - seam * .0004; h = h * (1 - tm) + tm * (-.0010 + fbm(U, V, 30, 30, 4, 62) * .0009); r = .80 - (0 if emb is None else emb * .10) + (fib - .5) * .1 + s * .06; r = r * (1 - tm) + tm * .94
    save(name, w, w, col, None if nname else h, r, qn=76)
def planks(name, w, h, px, n, tones, wear, gap=.0022, seed=1, L=(1.1, 2.2), cup=.0006):
    U, V = grid(px, w, h); r = np.random.default_rng(seed); row = np.floor(V * n).astype('i4'); fv = V * n - row; pw = h / n; X = U * w; col = np.zeros(U.shape + (3,), 'f4'); H = np.zeros(U.shape, 'f4'); R = np.zeros(U.shape, 'f4')
    for j in range(n):
        m = row == j; k = max(1, round(w / r.uniform(*L))); cuts = np.sort((np.arange(k) + r.random() + r.uniform(-.18, .18, k)) / k % 1) * w; x = X[m]; i = np.searchsorted(cuts, x) % k; d = np.min([np.abs((x - c + w / 2) % w - w / 2) for c in cuts], 0); f = fv[m]; ed = np.minimum(np.minimum(f, 1 - f) * pw, d); seeds = r.integers(1, 9999, k); T = r.random(k); y = f * pw; c = np.zeros((m.sum(), 3), 'f4'); hh = np.zeros(m.sum(), 'f4')
        for q in range(k):
            z = i == q; 
            if not z.any(): continue
            rr = np.random.default_rng(seeds[q]); xx, yy = x[z], y[z]; Ux, Vx = (xx / w) % 1, (yy / pw * .97) % 1; wob = vn(Ux, Vx * .5, 5, 2, seeds[q]) * .055 + vn(Ux, Vx * .5, 13, 3, seeds[q] + 1) * .014; cx = rr.uniform(-.06, .10 + pw); ring = np.abs(yy + wob - cx) * 1.; ka = rr.uniform(0, 1); cath = np.sqrt((ring) ** 2 + (((xx - rr.uniform(0, w) + w / 2) % w - w / 2) * .06) ** 2 * (ka > .55)); g = .5 + .5 * np.sin(cath * 6.283 * rr.uniform(130, 210) + vn(Ux, Vx, 9, 4, seeds[q] + 2) * 3); g = g ** 1.6; fine = vn(Ux, Vx, 40, 60, seeds[q] + 3) * .5 + vn(Ux, Vx, 110, 90, seeds[q] + 4) * .5; pore = ss(.70, .86, vn(Ux, Vx, 160, 70, seeds[q] + 5)); t = clip(.18 + g * .42 + fine * .38 + (T[q] - .5) * .55, 0, 1); cc = mix(mix(hx(tones[0]), hx(tones[1]), ss(0, .5, t)), hx(tones[2]), ss(.45, 1, t)); cc *= (1 - pore * .38)[:, None]; cc *= np.array([1, 1 + rr.uniform(-.05, .03), 1 + rr.uniform(-.10, .06)])
            if rr.random() < .5: kx, ky = rr.uniform(0, w), rr.uniform(.2, .8) * pw; kd = np.hypot((xx - kx + w / 2) % w - w / 2, (yy - ky) * 1.35); kn = ss(.016, .009, kd); cc = mix(cc, hx(tones[0]) * .55, kn * .9); g = np.where(kd < .03, .5 + .5 * np.sin(kd * 1900), g)
            c[z] = cc; hh[z] = (g - .5) * .00012 + fine * .00010 - pore * .00022 + rr.uniform(-.0005, .0005) + cup * (4 * (yy / pw - .5) ** 2) 
        gp = ss(gap * 1.9, gap * .55, ed); c *= (1 - gp * .88)[:, None]; hh = hh - ss(gap * 2.2, 0, ed) * .0032
        for q in cuts:  # nails either side of a joint
            for s in (-.022, .022):
                for e in (.2, .8): dn = np.hypot((x - q - s + w / 2) % w - w / 2, (f - e) * pw); z = ss(.0034, .0026, dn); c *= (1 - z * .72)[:, None]; hh -= z * .0005
        col[m] = c; H[m] = hh; R[m] = gp
    wr = ss(.42, .72, fbm(U, V, 3, 3, 5, seed + 50)); scr = np.zeros(U.shape, 'f4'); P = Pat(px, w, h, 1)
    for _ in range(int(150 * w * h * (.4 + wear))): x, y, a, l = r.random() * w, r.random() * h, r.normal(0, .8), r.uniform(.02, .25); P.line(arc((x, y), (x + math.cos(a) * l / 2 + r.normal(0, .01), y + math.sin(a) * l / 2 + r.normal(0, .01)), (x + math.cos(a) * l, y + math.sin(a) * l), 10), r.uniform(.0003, .0008), int(r.uniform(60, 220)))
    scr = P.out() * (1 - R); dirt = fbm(U, V, 6, 6, 6, seed + 60); col = mix(col, np.array([.47, .42, .35]), clip(wr * wear * .55 + scr * .30, 0, 1) * (1 - R)); col *= (1 - ss(.5, .9, dirt) * .36)[..., None]; h2 = blur(R.astype('f4'), 5); col *= (1 - clip(h2, 0, 1) * .5)[..., None]
    save(name, w, h, col, H - scr * .00022, clip(.50 + wr * wear * .42 + (dirt - .5) * .26 + R * .4 + scr * .12, .25, 1))
def tiles(name, w, px, n, cols, grout, gw, bev=.0028, chip=.5, gloss=.22, seed=1, pat=None, bow=.0006):
    U, V = grid(px, w, w); r = np.random.default_rng(seed); s = w / n; x, y = U * n, V * n; i, j = np.floor(x).astype('i4'), np.floor(y).astype('i4'); fx, fy = (x - i - .5) * s, (y - j - .5) * s; I = r.random((n, n)); TX = r.normal(0, .010, (n, n)); TY = r.normal(0, .010, (n, n)); id = I[j, i]; e = s / 2 - gw / 2 - np.maximum(np.abs(fx), np.abs(fy)); e = e - ss(.62, .9, fbm(U, V, n * 9, n * 9, 3, seed + 2)) * ss(.55, .8, fbm(U, V, n * 2, n * 2, 3, seed + 3)) * chip * .009; g = ss(0, -.0006, e); c = np.array([hx(q) for q in cols])[((i + j) % len(cols)) if pat is None else pat(i, j, r)]; c = c * (.91 + .18 * id)[..., None]; mott = fbm(U, V, n * 3, n * 3, 5, seed + 4); c = c * (.88 + .24 * mott)[..., None]; gc = hx(grout) * (.7 + .5 * fbm(U, V, 40, 40, 4, seed + 5))[..., None]
    chipm = ss(.0012, .0, np.abs(e - .0008)) * ss(.6, .8, fbm(U, V, n * 2, n * 2, 3, seed + 3)); c = mix(c, c * .6 + .25, chipm * .5); cr = np.zeros(U.shape, 'f4'); P = Pat(px, w, w, 2)
    for a in range(n):
        for b in range(n):
            if r.random() < .13:
                p = [(b + r.random()) * s, a * s] if r.random() < .5 else [b * s, (a + r.random()) * s]; an = r.uniform(.3, 1.2); L = [p]
                for _ in range(26): an += r.normal(0, .3); L.append([L[-1][0] + math.cos(an) * s / 18, L[-1][1] + math.sin(an) * s / 18])
                L = [q for q in L if b * s <= q[0] <= (b + 1) * s and a * s <= q[1] <= (a + 1) * s]; 
                if len(L) > 3: P.line(L, .00045)
    cr = P.out() * (1 - g); c = mix(c, hx(grout) * .5, cr); col = mix(c, gc, g); d = fbm(U, V, 4, 4, 6, seed + 6); film = ss(.4, .85, d); col = mix(col, col * np.array([.70, .66, .58]), film * .6); near = blur(g.astype('f4'), 6) * (1 - g); col *= (1 - near * .35)[..., None]
    H = ss(0, bev, e) * .0022 + (TX[j, i] * fx + TY[j, i] * fy) - bow * (fx ** 2 + fy ** 2) / s ** 2 * 4 - cr * .0008 + mott * .0002 + g * fbm(U, V, 90, 90, 3, seed + 7) * .0008; save(name, w, w, col, H, clip(gloss + film * .34 + g * .6 + mott * .10 + cr * .3, .06, 1))
def blocks(name, w, h, px, rows, per, cols, mortar, mw, rnd, depth, seed, tone=.5, soot=.3, hk=1.):
    U, V = grid(px, w, h); wx = (fbm(U, V, 6, 6, 4, seed) - .5) * rnd; wy = (fbm(U, V, 6, 6, 4, seed + 1) - .5) * rnd; u, v = (U + wx / w) % 1, (V + wy / h) % 1; r = np.random.default_rng(seed); j = np.floor(v * rows).astype('i4') % rows; x = u * per + (j % 2) * .5; off = r.uniform(-.12, .12, rows) if rnd > .01 else np.zeros(rows); x = (x + off[j]) % per; i = np.floor(x).astype('i4'); fx, fy = (x - i - .5) * w / per, (v * rows - np.floor(v * rows) - .5) * h / rows; I = r.random((rows, per)); id = I[j, i]; bx, by = w / per / 2 - mw / 2, h / rows / 2 - mw / 2; rad = min(bx, by) * (.10 + min(.5, rnd * 9)); q = np.stack([np.maximum(np.abs(fx) - bx + rad, 0), np.maximum(np.abs(fy) - by + rad, 0)]); e = rad - np.hypot(*q); e = np.minimum(e, np.minimum(bx - np.abs(fx), by - np.abs(fy))); rough_ = fbm(U, V, 18, 18, 6, seed + 2); e = e - (rough_ - .5) * .010 * (1 + rnd * 20) * .5; g = ss(.0008, -.0008, e)
    pal = np.array([hx(c) for c in cols]); c = pal[np.minimum((I[j, i] * len(cols)).astype('i4'), len(cols) - 1)]; pits = ss(.80, .92, fbm(U, V, 110, 110, 3, seed + 3)); n2 = fbm(U, V, 9, 9, 6, seed + 4); c = c * (.72 + .55 * n2 * tone + .28 * ((id * 7.7) % 1))[..., None] * (1 - pits * .35)[..., None]; mo = hx(mortar) * (.62 + .7 * fbm(U, V, 60, 60, 4, seed + 5))[..., None]; col = mix(c, mo, g); st = ss(.45, .95, fbm(U, V, 3, 3, 6, seed + 6)); col = col * (1 - st[..., None] * np.array([.8, .85, .95]) * soot); ef = ss(.62, .9, fbm(U, V, 7, 4, 6, seed + 7)); col = mix(col, np.array([.55, .54, .50]), ef * .18); near = blur(g.astype('f4'), 5) * (1 - g); col *= (1 - near * .30)[..., None]
    H = ss(0, depth * 1.6 + .001, e) * depth + rough_ * depth * .5 + n2 * depth * .5 - pits * .0010 + (id - .5) * depth * .5 + g * fbm(U, V, 90, 90, 3, seed + 8) * .0012; save(name, w, h, col, H * hk, clip(.86 + (n2 - .5) * .16 + g * .08 - ef * .02, 0, 1))
def tuft(U, V, n, seed): d1, d2, _ = worley(U, V, n, n, seed); return 1 - clip(d1, 0, 1), fbm(U, V, n * 2, n * 2, 2, seed + 1)
S = {}
def surf(f): S[f.__name__] = f; return f
@surf
def floor_oak(): planks('floor_oak', 2.4, 1.92, 1536, 14, (0x2b1d12, 0x574028, 0x7d6140), .45, seed=3)
@surf
def floor_dark(): planks('floor_dark', 2.4, 1.92, 1536, 14, (0x150c07, 0x332012, 0x5a3c22), .28, seed=8)
@surf
def floor_worn(): planks('floor_worn', 2.4, 2.1, 1536, 13, (0x2a2119, 0x5c4d3a, 0x857459), .85, gap=.0042, seed=15, cup=.0013)
@surf
def parquet():
    w, px, n = 1.44, 1280, 8; U, V = grid(px, w, w); r = np.random.default_rng(5); x, y = U * n, V * n; i, j = np.floor(x).astype('i4'), np.floor(y).astype('i4'); fx, fy = x - i, y - j; s = (i + j) % 2 == 1; a, b = np.where(s, fy, fx), np.where(s, fx, fy); k = np.floor(b * 5).astype('i4'); fb = b * 5 - k; T = r.random((n, n, 5)); t0 = T[j, i, k]; off = (t0 * 37) % 1; cell = w / n
    g = vn((a * .25 + off) % 1, ((b + off * 3) * .5) % 1, 6, 60, 1) * .5 + vn((a * .5 + off) % 1, ((b * .5 + off)) % 1, 5, 130, 2) * .3 + vn((a * .5 + off) % 1, (b * .5 + off) % 1, 60, 160, 3) * .2; ring = .5 + .5 * np.sin((np.abs(b - t0) + vn((a * .3 + off) % 1, (b * .3) % 1, 4, 3, 4) * .16) * 150); t = clip(g * .75 + ring * .25 + (t0 - .5) * .7, 0, 1); c = mix(mix(hx(0x2e1a0c), hx(0x68431f), ss(0, .55, t)), hx(0x966a38), ss(.5, 1, t)); e = np.minimum(np.minimum(fb, 1 - fb) * cell / 5, np.minimum(a, 1 - a) * cell); gp = ss(.0013, .0003, e); c *= (1 - gp * .8)[..., None]; wr = ss(.45, .8, fbm(U, V, 3, 3, 5, 7)); d = fbm(U, V, 5, 5, 6, 9); c = mix(c, np.array([.45, .39, .31]), wr * .24); c *= (1 - ss(.5, .95, d) * .35)[..., None]; save('parquet', w, w, c, ss(0, .0022, e) * .0009 + g * .00016 + (t0 - .5) * .0007 + ring * .00006, clip(.44 + wr * .26 + (d - .5) * .25 + gp * .4, .2, 1))
@surf
def tile_green(): tiles('tile_green', 1.2, 1152, 8, (0x55776a, 0x618070), 0x55534a, .0032, seed=21, gloss=.16, bow=.0010)
@surf
def tile_terra(): tiles('tile_terra', 1.5, 1152, 5, (0x7d4329, 0x8f5535, 0x74402c), 0x5a5346, .008, seed=23, gloss=.62, chip=1.1, bev=.005)
@surf
def tile_mosaic():
    def pat(i, j, r): q = (i % 8, j % 8); d = np.abs(i % 8 - 3.5) + np.abs(j % 8 - 3.5); return np.where(d < 1.5, 2, np.where((d > 3) & (d < 4.4), 1, np.where(r.random(d.shape[:1] + (1,)) < 0, 1, 0)))
    tiles('tile_mosaic', .8, 1152, 32, (0xa9a18c, 0x38545a, 0x7a3c2a), 0x55503f, .0026, seed=25, gloss=.3, chip=.5, bev=.0014, pat=pat)
def carpet(name, bg, fg, n=0):
    w, px = 1.2, 1280; U, V = grid(px, w, w); P = Pat(px, w)
    for a in range(4):
        for b in range(2): damask(P, .15 + a * .3, .3 + b * .6 + .3 * (a % 2), .225)
    m = P.out(); t, f = tuft(U, V, 300, 3); m2 = ss(.3, .7, blur(m, .7) + (f - .5) * .5); wr = ss(.5, .85, fbm(U, V, 3, 3, 5, 9)); c = mix(hx(bg), hx(fg), m2 * .75) * (.50 + t * .75 + (f - .5) * .45)[..., None]; c = mix(c, np.array([.42, .37, .31]), wr * .30); c *= (1 - stains(U, V, 17)[..., None] * np.array([.4, .45, .5])); save(name, w, w, c, None if n else t * .0011 + f * .0009 - wr * t * .0006 + blur(m, 1) * .0005, .97)
@surf
def carpet_red(): carpet('carpet_red', 0x46120f, 0x73302a)
@surf
def carpet_green(): carpet('carpet_green', 0x1c3024, 0x3a5542, 1)
@surf
def carpet_blue(): carpet('carpet_blue', 0x1c2638, 0x3a4b63, 1)
@surf
def carpet_grey():
    U, V = grid(1024, .8, .8); a = .5 + .5 * np.sin(U * 6.283 * 80) * np.sin(V * 6.283 * 80); f = fbm(U, V, 200, 200, 2, 3); s = stains(U, V, 19); c = hx(0x6a6154) * (.55 + a * .35 + f * .4)[..., None]; c *= (1 - s[..., None] * .45); save('carpet_grey', .8, .8, c, a * .0014 + f * .0007, .97)
def rug(name, a, b, c, d, n=0):
    px = 1280; U, V = grid(px, 1., 1.); X, Y = (U - .5) * 3.2, (V - .5) * 2.5; q = np.array([hx(v) for v in (a, b, c, d)]); P = [Pat(px, 1.) for _ in range(3)]; r = np.random.default_rng(4); K = 1 / 3.2
    def put(k, x, y, f): f(P[k], .5 + x / 3.2, .5 + y / 2.5)
    for k in (-1, 1):
        for i in range(15):
            x = (i - 7) * .205; put(0, x, k * 1.08, lambda p, x, y: [p.poly(leaf(x, y, t, .030, .009)[0]) for t in np.arange(6) * 1.047]); put(1, x + .1, k * 1.08, lambda p, x, y: p.dot(x, y, .008))
        for i in range(11): y = (i - 5) * .195; put(0, k * 1.42, y, lambda p, x, y: [p.poly(leaf(x, y, t, .030, .009)[0]) for t in np.arange(6) * 1.047]); put(1, k * 1.42, y + .1, lambda p, x, y: p.dot(x, y, .008))
    for sx in (-1, 1):
        for sy in (-1, 1):
            for i in range(9): x, y, t = r.uniform(.25, 1.12) * sx, r.uniform(.2, .8) * sy, r.uniform(0, 6.28); g, l = leaf(.5 + x / 3.2, .5 + y / 2.5, t, .07, .012, .8, 4); P[2].poly(g); P[1].dot(*l[-1], .010); P[0].poly(leaf(*l[12], t + 1.2, .035, .008, .5)[0])
    an = np.arctan2(Y, X); R = np.hypot(X * .8, Y) * (1 + .05 * np.cos(an * 16)); ed = np.minimum(1.6 - np.abs(X), 1.25 - np.abs(Y)); I = np.zeros(U.shape, 'i4') + 1; I[ed > .30] = 0; I[(ed > .055) & (ed < .30)] = 1; I[(ed > .075) & (ed < .088) | (ed > .272) & (ed < .285) | (ed > .30) & (ed < .318)] = 2; I[ed < .055] = 0; col = q[I].copy(); f0, f1, f2 = (blur(p.out(), .8) for p in P); inner = ed > .32; col = mix(col, q[3], f0); col = mix(col, q[2], f1); col = mix(col, q[1] * 1.35, f2 * inner)
    for rr, k in ((.74, 2), (.715, 1), (.53, 3), (.505, 0), (.31, 2), (.29, 1)): col = mix(col, q[k], ss(rr + .004, rr - .004, R))
    M = Pat(px, 1.); damask(M, .5, .5, .085); 
    for t in np.arange(16) * .3927: g, _ = leaf(.5 + math.cos(t) * .41 * K * 1.25, .5 + math.sin(t) * .41 / 2.5, t, .05, .012, 0, 3); M.poly(g)
    col = mix(col, q[3], blur(M.out(), .7)); kn = .5 + .5 * np.sin(U * 6.283 * 400) * np.sin(V * 6.283 * 320); f = fbm(U, V, 200, 160, 2, 3); wr = ss(.45, .85, fbm(U, V, 3, 3, 5, 5)); ab = .90 + .20 * vn(U, V, 2, 90, 6); col = col * (.62 + kn * .28 + f * .36)[..., None] * ab[..., None]; col = mix(col, np.array([.45, .39, .32]), wr * .34); col *= (1 - stains(U, V, 23)[..., None] * .5); save(name, 1., 1., col, None if n else kn * .0004 + f * .0005, .97)
@surf
def rug_red(): rug('rug_red', 0x5a1814, 0x20283a, 0xb08a50, 0xc7ab78)
@surf
def rug_green(): rug('rug_green', 0x24382c, 0x4e2a1a, 0xb79a60, 0xd0bd90, 1)
@surf
def rug_blue(): rug('rug_blue', 0x27324a, 0x6a5232, 0xa3946e, 0xcfc3a0, 1)
WP = 1.6
def wdamask(name, a, b, n=0):
    P = Pat(1280, WP)
    for i in range(2):
        for j in range(2): damask(P, .2 + i * .4 + .4 * 0, .4 + j * .8 + .4 * (i % 2), .30); damask(P, 1.0 + i * .4, .4 + j * .8 + .4 * (i % 2), .30)
    m = blur(P.out(), .6); paper(name, WP, 1280, a, [(m, b)], emb=m, nname=n)
@surf
def wp_green(): wdamask('wp_green', 0x3b4a3a, 0x5c6c54)
@surf
def wp_red(): wdamask('wp_red', 0x4a1f1b, 0x72382e, 1)
@surf
def wp_gold(): wdamask('wp_gold', 0x75603a, 0x9a8250, 1)
def wstripe(name, a, b, c, n, nn, motif):
    U, V = grid(1280, WP, WP); x = U * n % 1; s = ss(.02, .03, x) * ss(.52, .51, x); th = np.exp(-((np.minimum(np.abs(x - .0), np.abs(x - .54)) - .0) / .012) ** 2) + np.exp(-(np.abs(x - .58) / .008) ** 2); P = Pat(1280, WP); w = WP / n
    for i in range(n):
        for j in range(16):
            y = (j + (i % 2) * .5) * WP / 16; X = (i + .78) * w
            if motif: [P.poly(leaf(X, y, t, .016, .0045)[0]) for t in np.arange(5) * 1.2566]; P.line(arc((X, y - .02), (X + .008, y - .035), (X, y - .06)), .0009); P.poly(leaf(X, y - .04, -.6, .02, .004)[0]); P.poly(leaf(X, y - .05, 3.7, .02, .004)[0])
    m = P.out(); paper(name, WP, 1280, a, [(s, b), (clip(th, 0, 1), c), (m, c)], emb=clip(s * .3 + m, 0, 1), nname=nn)
@surf
def wp_blue(): wstripe('wp_blue', 0x4f5f69, 0x63747d, 0x99957c, 14, 0, 1)
@surf
def wp_cream(): wstripe('wp_cream', 0xa2967a, 0xb3a88c, 0x7d6e52, 18, 1, 1)
def wfloral(name, bg, stem, pet, dens, seed, big):
    px = 1280; r = np.random.default_rng(seed); ST = Pat(px, WP); L = Pat(px, WP); F = [Pat(px, WP) for _ in pet]; pts = []
    for _ in range(4000):
        x, y = r.random() * WP, r.random() * WP
        if all(np.hypot((x - a + WP / 2) % WP - WP / 2, (y - b + WP / 2) % WP - WP / 2) > dens for a, b in pts): pts.append((x, y))
    for x, y in pts:
        a = r.uniform(-2.2, -.9); l = dens * r.uniform(.7, 1.); p2 = (x + math.cos(a) * l, y + math.sin(a) * l); c = arc((x, y), (x + r.normal(0, .03), y - l * .5), p2); ST.line(c, .0018)
        for t in (8, 13, 18, 23, 27):
            for k in (-1, 1): g, m = leaf(*c[t], a + k * r.uniform(.6, 1.2), dens * r.uniform(.18, .30), dens * .055, k * .5, 3, dep=.2); L.poly(g, int(r.uniform(150, 255))); L.line(m[2:-4], .0006, 90)
        rose(F[r.integers(len(pet))], x, y, big * r.uniform(.75, 1.15), r.random() * 6, r)
        for k in range(2): b = c[r.integers(16, 29)]; s = r.uniform(.25, .4) * big; q = F[r.integers(len(pet))]; ex, ey = b[0] + r.normal(0, .04), b[1] + r.normal(0, .04); ST.line([b, ((b[0] + ex) / 2, (b[1] + ey) / 2 + .01), (ex, ey)], .0010); rose(q, ex, ey, s, r.random() * 6, r)
    lv = L.out(); lay = [(ST.out(), stem), ((lv > .05) * ss(0, .3, lv), hx(stem)[None, None] * (.55 + lv * .8)[..., None])]
    for f, c in zip(F, pet): v = f.out(); lay.append((ss(.02, .25, v), hx(c)[None, None] * (.45 + .85 * v)[..., None]))
    paper(name, WP, px, bg, lay, nname=1)
@surf
def wp_floral(): wfloral('wp_floral', 0xa59a7e, 0x56654a, (0x9a5048, 0xb48458, 0x82708c), .23, 5, .050)
@surf
def wp_rose(): wfloral('wp_rose', 0x8b766f, 0x4a5642, (0x86323a, 0xae6662), .19, 9, .055)
@surf
def wp_ivy(): wfloral('wp_ivy', 0x696c58, 0x3a4a31, (0x4f6240, 0x5c6d44), .15, 14, .030)
@surf
def wp_nursery():
    px = 1280; r = np.random.default_rng(3); P = [Pat(px, WP) for _ in range(4)]; n = 8
    for i in range(n):
        for j in range(n):
            x, y = (i + .5 * (j % 2) + .25) * WP / n, (j + .5) * WP / n; k = (i + 2 * j) % 4
            if k == 0: t = np.arange(10) * .6283 + r.normal(0, .15); P[0].poly(np.stack([x + np.cos(t) * np.where(np.arange(10) % 2, .016, .034), y + np.sin(t) * np.where(np.arange(10) % 2, .016, .034)], 1))
            elif k == 1: t = np.linspace(-1.9, 1.9, 24); P[1].poly(np.concatenate([np.stack([x + np.cos(t) * .034, y + np.sin(t) * .034], 1), np.stack([x + .017 + np.cos(t[::-1]) * .030 - .012, y + np.sin(t[::-1]) * .030], 1)]))
            elif k == 2: P[2].dot(x, y + .012, .026); P[2].poly([(x - .008, y - .018), (x + .008, y - .018), (x + .006, y - .032), (x - .006, y - .032)]); P[3].line([(x - .014, y - .008), (x - .007, y - .02)], .001); P[3].line([(x + .014, y - .008), (x + .007, y - .02)], .001); P[3].dot(x, y - .036, .008)
            else: P[3].poly(np.stack([x + np.linspace(-.036, .036, 20), y - .012 + np.where(np.arange(20) < 0, 0, 0) + .0 * np.arange(20)], 1).tolist() + [(x + .024, y - .026), (x - .024, y - .026)]); P[0].poly([(x, y - .010), (x, y + .036), (x + .028, y - .006)]); P[2].poly([(x - .004, y - .010), (x - .004, y + .028), (x - .024, y - .006)])
    U, V = grid(px, WP, WP); d = ss(.9, 1, np.cos(U * 6.283 * 32) * np.cos(V * 6.283 * 32)); paper('wp_nursery', WP, px, 0xa3ab9a, [(d * .7, 0xc4c6ae)] + [(p.out(), c) for p, c in zip(P, (0xc9ad68, 0xd0c49a, 0xa8645a, 0x5f7889))], nname=1)
@surf
def plaster():
    U, V = grid(1536, 2.4, 2.4); n = fbm(U, V, 4, 4, 7, 3); t = fbm(U, V, 22, 9, 5, 4); w1 = np.abs(fbm(U, V, 4, 4, 6, 5, .55) - .5); w2 = np.abs(fbm(U, V, 7, 7, 5, 6) - .5); cr = clip(ss(.0045, .001, w1) * ss(.5, .62, fbm(U, V, 3, 3, 3, 7)) + ss(.004, .001, w2) * ss(.6, .75, fbm(U, V, 4, 4, 3, 8)), 0, 1); T = fbm(U, V, 4, 4, 7, 12, .58); th = .80; m = ss(th, th + .006, T); s = stains(U, V, 13); c = mix(hx(0x8a8270), hx(0xb4aa94), n * .7 + t * .3); c = c * (1 - s[..., None] * np.array([.36, .44, .52])); c *= (1 - cr * .6)[..., None]; un = hx(0x6d5b45) * (.6 + .7 * fbm(U, V, 40, 40, 5, 9))[..., None]; c = mix(c, un, m); save('plaster', 2.4, 2.4, c, (t * .0011 + n * .0012 - cr * .0016) * (1 - m) + m * (-.0035 + fbm(U, V, 60, 60, 4, 10) * .0016), .90 + m * .06, qn=74)
@surf
def concrete():
    U, V = grid(1280, 2.4, 2.4); n = fbm(U, V, 4, 4, 7, 23); pit = ss(.84, .95, fbm(U, V, 110, 110, 3, 24)); cr = ss(.004, .001, np.abs(fbm(U, V, 3, 3, 6, 25, .55) - .5)) * ss(.45, .6, fbm(U, V, 2, 2, 3, 26)); s = stains(U, V, 27); c = mix(hx(0x55534c), hx(0x858178), n) * (1 - pit * .4)[..., None] * (1 - cr * .6)[..., None] * (1 - s[..., None] * .5); save('concrete', 2.4, 2.4, c, n * .0016 + fbm(U, V, 90, 90, 3, 28) * .0005 - pit * .0012 - cr * .0018, clip(.88 - s * .15, 0, 1), qn=74)
@surf
def brick(): blocks('brick', 1.8, 1.2, 1536, 16, 8, (0x5a2e22, 0x693a2b, 0x4a2921, 0x71442f, 0x3b2620), 0x6a6458, .010, .006, .0045, 31)
@surf
def stone(): blocks('stone', 2.4, 1.8, 1536, 7, 5, (0x6a665c, 0x5b5850, 0x767168, 0x635f55), 0x47443b, .012, .022, .009, 33)
@surf
def stone_dark(): blocks('stone_dark', 2.4, 1.92, 1536, 6, 4, (0x3d3d3a, 0x484743, 0x343433), 0x211f1c, .014, .030, .011, 35, soot=.2)
@surf
def slate(): blocks('slate', 1.6, 1.6, 1280, 8, 5, (0x2c3035, 0x373b41, 0x25282c, 0x3c3a3c), 0x121314, .003, .004, .0035, 37, soot=.2)
@surf
def marble():
    w = 1.6; U, V = grid(1280, w, w); a = fbm(U, V, 3, 3, 6, 41); b = fbm(U, V, 4, 4, 6, 42); v1 = np.exp(-np.abs(a - .5) / .012); v2 = np.exp(-np.abs(b - .47) / .006) * ss(.4, .7, a); c = mix(hx(0xb4aea2), hx(0x8e887e), ss(.3, .8, fbm(U, V, 5, 5, 6, 43))); c = mix(c, hx(0x4c4844), clip(v1 * .7 + v2 * .55, 0, 1)); s = np.abs(U * 2 % 1 - .5), np.abs(V * 2 % 1 - .5); j = ss(.4985, .4995, np.maximum(*s)); c *= (1 - j * .6)[..., None]; d = fbm(U, V, 4, 4, 6, 44); c *= (1 - ss(.5, .95, d) * .35)[..., None]; save('marble', w, w, c, -j * .001 + fbm(U, V, 30, 30, 4, 45) * .00012, clip(.16 + ss(.4, .9, d) * .36 + j * .4, .1, 1))
def weave(U, V, n, k=1): a = .5 + .5 * np.sin(U * 6.283 * n); b = .5 + .5 * np.sin(V * 6.283 * n); ch = ((np.floor(U * n * 2) + np.floor(V * n * 2)) % 2); wa = np.abs(np.sin(U * 6.283 * n)); wb = np.abs(np.sin(V * 6.283 * n)); return np.where(ch > 0, wa ** .6 * (.55 + .45 * wb), wb ** .6 * (.55 + .45 * wa))
@surf
def fabric(): U, V = grid(768, .20, .20); h = weave(U, V, 40); f = fbm(U, V, 100, 100, 3, 51); s = fbm(U, V, 4, 4, 5, 52); sl = vn(U, V, 3, 80, 53) * .5 + vn(U, V, 80, 3, 54) * .5; c = np.array([.92, .91, .88]) * (.52 + h * .36 + (f - .5) * .25 + (sl - .5) * .22)[..., None] * (1 - ss(.5, .95, s) * .22)[..., None]; save('fabric', .20, .20, c, h * .00055 + f * .0003, .95, np.ones_like(h))
@surf
def linen(): U, V = grid(768, .16, .16); h = weave(U, V, 48); sl = vn(U, V, 3, 96, 55) * .5 + vn(U, V, 96, 3, 56) * .5; f = fbm(U, V, 100, 100, 3, 57); s = fbm(U, V, 3, 3, 5, 58); c = np.array([.86, .84, .77]) * (.62 + h * .26 + (sl - .5) * .30 + (f - .5) * .16)[..., None] * (1 - ss(.5, .95, s) * .2)[..., None]; save('linen', .16, .16, c, h * .00035 + sl * .0002, .93, np.ones_like(h))
@surf
def leather(): U, V = grid(1024, .36, .36); d1, d2, _ = worley(U, V, 90, 90, 61); g = ss(.0, .30, d2 - d1); cz = ss(.022, .0, np.abs(fbm(U, V, 7, 7, 5, 62) - .5)) * ss(.45, .7, fbm(U, V, 4, 4, 3, 63)); w = ss(.55, .85, fbm(U, V, 5, 5, 5, 64)); c = np.array([.80, .78, .75]) * (.62 + g * .24)[..., None]; c = mix(c, np.array([.95, .86, .74]), w * .30); c *= (1 - cz * .42)[..., None]; save('leather', .36, .36, c, g * .00030 - cz * .0009, clip(.40 + w * .26 + (1 - g) * .22 + cz * .25, .2, 1), 1 - w * .35)
@surf
def tartan():
    U, V = grid(1024, .6, .6); n = 160; ch = (np.floor(U * n) + np.floor(V * n)) % 2; B = [(0, .30, 0x46201d), (.30, .42, 0x1b2a22), (.42, .50, 0x46201d), (.50, .515, 0xb4965a), (.515, .60, 0x46201d), (.60, .72, 0x1b2a22), (.72, .985, 0x4d2521), (.985, 1., 0xa99a80)]
    def th(x): x = x * 3 % 1; c = np.zeros(x.shape + (3,), 'f4'); [c.__setitem__((x >= a) & (x < b), hx(q)) for a, b, q in B]; return c
    c = np.where((ch > 0)[..., None], th(U), th(V)); c = blur(c, .6); h = weave(U, V, 80); f = fbm(U, V, 200, 200, 3, 65); c = c * (.55 + h * .5 + f * .4)[..., None]; save('tartan', .6, .6, c, h * .0005 + f * .0005, .96)
@surf
def fur():
    U, V = grid(1024, .4, .4); wx = (fbm(U, V, 6, 6, 3, 66) - .5) * .06; a = vn((U + wx) % 1, V, 150, 7, 67) * .5 + vn((U + wx * 1.4) % 1, V, 260, 12, 68) * .5; b = fbm(U, V, 6, 6, 4, 69); c = mix(hx(0x2b2118), hx(0x8a7354), clip(a * .8 + b * .4 - .1, 0, 1)); save('fur', .4, .4, c, a * .0030, .9, np.ones_like(a))
@surf
def dustsheet():
    w = 1.2; U, V = grid(1280, w, w); d = fbm(U, V, 2, 2, 3, 70); f = np.sin((U * 7 + d * 2.2) * 6.283) * .5 + .5; f2 = np.sin((U * 4 + V * 3 + d * 3) * 6.283) * .5 + .5; cr = np.abs(fbm(U, V, 5, 5, 4, 71) - .5) * 2; h = weave(U, V, 300); s = stains(U, V, 72); c = np.array([.66, .63, .56]) * (.80 + .16 * f + .1 * cr + (h - .5) * .10)[..., None] * (1 - s[..., None] * np.array([.30, .36, .46])); save('dustsheet', w, w, c, f ** 1.5 * .012 + f2 * .006 + cr * .004 + h * .0002, .95, np.ones_like(f))
@surf
def rust(): U, V = grid(1024, .8, .8); n = fbm(U, V, 5, 5, 7, 74); p = fbm(U, V, 40, 40, 4, 75); m = ss(.38, .62, n + (p - .5) * .3); c = mix(hx(0x3b3835), mix(hx(0x6b3216), hx(0x9a5a2a), p), m); save('rust', .8, .8, c, m * .0008 + p * m * .0012, .55 + m * .4, 1 - m)
@surf
def wood_grey():
    w = 1.2; U, V = grid(1280, w, w); wob = fbm(U, V, 3, 4, 4, 80) * .12; g = vn(U, (V + wob) % 1, 4, 90, 81) * .4 + vn(U, (V + wob) % 1, 9, 260, 82) * .35 + vn(U, (V + wob * .5) % 1, 40, 420, 83) * .25; ck = ss(.74, .86, vn(U, (V + wob) % 1, 5, 150, 84)) * ss(.4, .7, vn(U, V, 6, 12, 85)); c = mix(hx(0x3a342d), hx(0x8b8171), clip(g * 1.25 - .1, 0, 1)) * (1 - ck * .62)[..., None]; d = fbm(U, V, 4, 4, 6, 86); c *= (1 - ss(.5, .95, d) * .35)[..., None]; save('wood_grey', w, w, c, g * .0011 - ck * .0018, .93, np.ones_like(g))
@surf
def books():
    W, Hh = 2048, 512; r = np.random.default_rng(12); im = Image.new('RGB', (W, Hh), (8, 6, 5)); d = ImageDraw.Draw(im); hg = np.zeros((Hh, W), 'f4'); ro = np.full((Hh, W), .9, 'f4'); pal = [0x3d1613, 0x1e3024, 0x232a40, 0x4b3a1e, 0x2f1d12, 0x55482e, 0x1a1818, 0x4a2626, 0x62563c, 0x2a2433, 0x5a4a38]; fs = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', s); words = 'THE VALE|WINTER|OF RIVERS|HISTORY|SERMONS|POEMS|ANNALS|LETTERS|HERBS|THE LAMP|JOURNEYS|ATLAS|MEMOIR|TALES|THE WOOD|GEOLOGY|BIRDS|HOUSES|TIDES|A LIFE'.split('|'); x = 0; gold = np.zeros((Hh, W), 'f4')
    while x < W:
        w = int(r.integers(34, 92)); w = W - x if W - x < 60 else w; h = int(r.uniform(.70, .965) * Hh); c = (hx(pal[r.integers(len(pal))]) * r.uniform(.8, 1.35) * 255).astype(int); y0 = Hh - h; d.rectangle((x, y0, x + w - 3, Hh), fill=tuple(int(v) for v in np.minimum(c, 255))); g = Image.new('L', (w, h), 0); q = ImageDraw.Draw(g); bands = r.random() < .6
        for f in ((.10, .13, .27, .30, .72, .75, .90) if bands else (.08, .92)): q.rectangle((3, h * f, w - 6, h * f + 3), fill=int(r.uniform(120, 220)))
        if r.random() < .8:
            t = words[r.integers(len(words))]; L = Image.new('L', (int(h * .42), w - 8), 0); z = min(int((w - 8) * .55), int(h * .36 / max(4, len(t)) * 1.25)); 
            if z > 7: ImageDraw.Draw(L).text((L.width / 2, L.height / 2), t, font=fs(z), fill=210, anchor='mm'); L = L.rotate(90, expand=1); g.paste(L, (int((w - L.width) / 2) - 1, int(h * .5 - L.height / 2)), L)
        a = np.asarray(g, 'f4') / 255; gold[y0:Hh, x:x + w] = a[:, :min(w, W - x)]; u = (np.arange(w) + .5) / w * 2 - 1; hump = np.sqrt(clip(1 - (u * .93) ** 2, 0, 1)) * .010 + r.uniform(-.006, .006); H = np.repeat(hump[None], h, 0)
        if bands: 
            for f in (.12, .285, .735, .89): yy = np.arange(h); H += (np.exp(-((yy - h * f) / 5) ** 2) * .0022)[:, None]
        hg[y0:Hh, x:x + w] = H[:, :min(w, W - x)]; hg[y0:Hh, max(x, x + w - 3):x + w] = -.02; ro[y0:Hh, x:x + w] = r.uniform(.5, .85); x += w
    a = np.asarray(im, 'f4') / 255; U, V = grid(W, 4, 1); wear = ss(.5, .85, fbm(U, V, 40, 10, 5, 90)); e = np.minimum(1, np.abs(nd.gaussian_gradient_magnitude(hg, 2, mode='wrap')) * 60); a = mix(a, np.array([.72, .55, .27]), clip(gold * (1 - wear * .75), 0, 1)); a = mix(a, a * .6 + np.array([.24, .20, .15]), clip(wear * .5 + e * .35, 0, 1) * (hg > -.015)); a *= (.7 + .5 * fbm(U, V, 80, 20, 4, 91))[..., None]; save('books', 1., 1., a[::-1], hg[::-1] * 8, ro[::-1], k=.10)
@surf
def oil():  # canvas weave and brushwork, shared by every painting
    U, V = grid(768, .5, .5); h = weave(U, V, 130) * .00022; a = fbm(U, V, 5, 5, 3, 95) * 6.283; b = .5 + .5 * np.sin((U * np.cos(a) + V * np.sin(a)) * 700); d1, d2, _ = worley(U, V, 26, 26, 96); cr = ss(.05, .0, d2 - d1) * ss(.4, .7, fbm(U, V, 4, 4, 3, 97)); save('oil', 1., 1., None, (h + b * .0003 - cr * .0005) * 2, clip(.34 + fbm(U, V, 6, 6, 4, 98) * .28 + cr * .3, 0, 1))
def kuwahara(a, r):
    H, W, _ = a.shape; best = None; sg = None
    for ox in (-r // 2, r // 2):
        for oy in (-r // 2, r // 2):
            m = nd.uniform_filter(a, (r, r, 1), mode='nearest'); s = nd.uniform_filter((a ** 2), (r, r, 1), mode='nearest') - m ** 2; m = np.roll(m, (oy, ox), (0, 1)); s = np.roll(s.sum(2), (oy, ox), (0, 1)); 
            if best is None: best, sg = m, s
            else: z = s < sg; best = np.where(z[..., None], m, best); sg = np.where(z, s, sg)
    return best
@surf
def art():
    for f in sorted(os.listdir(SRC)):
        n = f[:-4]; a = np.asarray(Image.open(SRC + f).convert('RGB'), 'f4') / 255; H, W, _ = a.shape; U, V = grid(W, 1, H / W); r = np.random.default_rng(len(n))
        if n.startswith('p_'):
            wx, wy = (fbm(U, V, 14, 14, 4, 101) - .5) * 26, (fbm(U, V, 14, 14, 4, 102) - .5) * 26; yy, xx = np.mgrid[0:H, 0:W]; b = np.stack([nd.map_coordinates(a[..., k], [yy + wy, xx + wx], order=1, mode='nearest') for k in range(3)], -1); nz = np.stack([fbm(U, V, 22, 9, 4, 103 + k) for k in range(3)], -1); b = b * (.74 + .5 * nz[..., :1]) + (nz - .5) * .07; b = kuwahara(kuwahara(b, 13), 7); st = vn(U, V, 90, 26, 107) * .5 + vn(U, V, 26, 90, 108) * .5; b = b * (.86 + .28 * st[..., None]); b = b * np.array([1.05, .96, .78]) * .92; an = np.asarray(Image.fromarray((clip(b, 0, 1) * 255).astype('u1')).resize((640, 640), 3), 'f4') / 255; Image.fromarray((clip(an, 0, 1) * 255).astype('u1')).save(OUT + n + '_c.webp', quality=84, method=6)
        else:
            s = stains(U, V, 111); f2 = fbm(U, V, 60, 60, 4, 112); a = a * (.88 + .24 * f2[..., None]) * (1 - s[..., None] * np.array([.22, .32, .46])); a = a * np.array([1, .97, .90]); im = Image.fromarray((clip(a, 0, 1) * 255).astype('u1')); im = im.resize((768, 768), 3) if n not in ('keys',) else im.resize((512, 512), 3); im.save(OUT + n + '_c.webp', quality=82, method=6)
        info[n] = dict(w=1, h=1, a=0, av=[float(x) for x in (a ** 2.2).reshape(-1, 3).mean(0)], met=0.); print(n, os.path.getsize(OUT + n + '_c.webp') // 1024)
    json.dump(info, open(OUT + 'mats.json', 'w'))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[1:] or list(S): S[n]()
