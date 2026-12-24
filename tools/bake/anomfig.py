#!/usr/bin/env python3
"""Shapes the figures of the anomalies and writes them to public/a/*.bin.
   python3 tools/bake/anomfig.py <checkout of github.com/makehumancommunity/makehuman> [names]      needs numpy
MakeHuman's base mesh, morphs and skeleton are CC0 (docs/ANOMALIES.md)."""
import gzip, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import save as put
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mhfig as M
from mhfig import noise, ss, Mesh, join, piece
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/a'); R = np.random.default_rng(7)
H = lambda h: np.array([(h >> 16 & 255), (h >> 8 & 255), h & 255]) / 255
def tone(m, c, vary=.12, f=14): m.c = np.clip(np.asarray(c) * (1 - vary / 2 + vary * noise(m.p, f)[:, None] + (noise(m.p, f * 5, 2)[:, None] - .5) * vary), 0, 1); return m
def fat(m, d): m.p = m.p + m.normals() * (np.asarray(d)[:, None] if np.ndim(d) else d); return m
class Fig:
    def __init__(s, mix, fingers=True): s.v = M.shape(mix); s.b = M.rig(s.v, fingers); s.n = [b[0] for b in s.b]; s.W = M.weights(s.n); s.J = {b[0]: b[2] for b in s.b}; s.body = s.v[np.unique(M.F[M.GRP == 'body'])]; s.top = s.body[:, 1].max(); s.waist = s.part('helper-skirt').p[:, 1].max()
    def part(s, *g): return piece(s.v, s.W, *g)
    def bone(s, m, *names): return m.w[:, [s.n.index(n) for n in names if n in s.n]].sum(1)
    def fw(s, m, *names): return s.bone(m, *names)[m.f].mean(1)
def arm(*k): return [a + b for a in k for b in ('.L', '.R')]
FING = [f'f{i}{a}{s}' for i in range(1, 6) for a in 'ab' for s in ('.L', '.R')]
def eyes(f, col=(.16, .10, .06), white=(.80, .76, .72), pupil=.30, iris=.62):
    L = []
    for g, s in (('helper-l-eye', 1), ('helper-r-eye', -1)):
        m = f.part(g).split(1); c = (m.p.max(0) + m.p.min(0)) / 2; d = m.p - c; r = np.linalg.norm(d, axis=1).max(); q = np.hypot(d[:, 0], d[:, 1]) / r; fr = d[:, 2] > 0; m.c[:] = white; m.c[(q < iris) & fr] = col; m.c[(q < pupil) & fr] = (.01, .01, .01); L.append(m)
    return join(*L)
def face(f, m, base, lips=(.55, .30, .28), hollow=.5, vein=0): # colours of a head: lips, tired eyes, uneven skin
    tone(m, base, .10, 30); e = [f.v[M.JO[M.BO['eye' + s]['head']]].mean(0) for s in ('.L', '.R')]
    for c in e: d = np.linalg.norm((m.p - c) * [1, 1.25, .8], axis=1); m.c *= 1 - hollow * np.exp(-(d / .020) ** 2)[:, None] * np.array([.55, .72, .62])
    g = f.v[np.unique(M.F[np.isin(M.GRP, ['helper-upper-teeth', 'helper-lower-teeth'])])]; mo = g.mean(0); return m, mo, e
def lipmask(f): # vertices of the lips: the ring round the mouth that MakeHuman moves for lip volume
    i = np.concatenate([M.target('mouth/mouth-upperlip-volume-incr')[0], M.target('mouth/mouth-lowerlip-volume-incr')[0]]); d = np.concatenate([M.target('mouth/mouth-upperlip-volume-incr')[1], M.target('mouth/mouth-lowerlip-volume-incr')[1]]); w = np.zeros(len(M.BASE)); np.maximum.at(w, i, np.linalg.norm(d, axis=1)); return np.clip(w / (w.max() * .55), 0, 1)
def head(f, base, lips, hollow, split=1, low=None, **k):
    m = f.part('body'); src = m.src; L = lipmask(f)[src]; m.a = L * 100; keep = f.fw(m, 'head', 'jaw', 'neck') > .35
    if low is not None: keep |= (m.p[m.f].mean(1)[:, 1] > low) & (f.fw(m, 'spine3', 'neck', *arm('clav')) > .6)
    m.keep(keep); m.split(split); lp = m.a / 100; m.a[:] = 128; face(f, m, base, lips, hollow, **k); m.c = m.c * (1 - lp[:, None] * .8) + np.asarray(lips) * lp[:, None] * .8; return m
def hair(f, col, length=1, extra=2, wild=.012, split=False): # the loose strips of the base's hair helper, more of them, and never quite tidy
    base = f.part('helper-hair'); L = []; Fr = []; t = f.top; cx = f.J['head']
    # split into its strips
    lab = np.arange(len(base.p)); 
    for _ in range(60):
        n = lab.copy()
        for k in range(4): np.minimum.at(n, base.f[:, k], lab[base.f].min(1))
        if (n == lab).all(): break
        lab = n
    for r in range(extra):
        for s in np.unique(lab):
            m = base.copy(); m.keep((lab[m.f] == s).all(1))
            if len(m.f) < 2: continue
            m.split(2); q = R.random(3) - .5; n = m.normals(); y = (t - m.p[:, 1]); low = ss(.02, .55, y); c = m.p.mean(0)
            rad = m.p - [cx[0], 0, cx[2] + .01]; rad[:, 1] = 0; rl = np.linalg.norm(rad, axis=1, keepdims=True); m.p += rad / np.maximum(rl, .01) * (r * .0045 + .002 + .006 * low[:, None] * r)
            wv = (noise(m.p * [1, .35, 1], 9, s * 3 + r * 11) - .5)[:, None] * wild * 2.4 * low[:, None]; m.p += rad / np.maximum(rl, .01) * wv; m.p[:, 0] += (noise(m.p * [1, .3, 1], 7, s + r * 7 + 50) - .5) * wild * 2 * low + q[0] * .03 * low * r
            if length < 1: end = t - (t - m.p[:, 1].min()) * length * (1 + q[1] * .16); cut = m.p[:, 1] < end; m.p[cut, 1] = end + (m.p[cut, 1] - end) * .05
            cy = m.p[:, 1]; e0, e1 = cy.min(), cy.max(); u = (cy - e0) / max(e1 - e0, 1e-6); bins = np.round(u * 24).astype(int); mid = np.zeros((25, 3)); cnt = np.zeros(25); np.add.at(mid, bins, m.p); np.add.at(cnt, bins, 1); mid /= np.maximum(cnt, 1)[:, None]; nar = 1 - (.85 if r else .55) * ss(.42, .0, u); m.p[:, 0] = mid[bins, 0] + (m.p[:, 0] - mid[bins, 0]) * nar; m.p[:, 2] = mid[bins, 2] + (m.p[:, 2] - mid[bins, 2]) * nar; m.p[:, 1] -= q[2] * .05 * ss(.4, 0, u)
            strand = noise(np.stack([np.arctan2(rad[:, 0], rad[:, 2]) * 3, y * .4, rad[:, 0] * 0], 1), 26, r); m.c = np.clip(np.asarray(col) * (.45 + 1.1 * strand)[:, None], 0, 1); c = m.p.mean(0) - cx; (Fr if c[2] > .055 and abs(c[0]) < .062 and m.p[:, 1].min() > f.J['spine3'][1] + .12 else L).append(m)
    if split: return join(*L), join(*Fr)
    return join(*L, *Fr)
def scalp(f, m, col, front=.0): # darken the skin where hair grows
    e = f.v[M.JO[M.BO['eye.L']['head']]].mean(0); h = f.top - e[1]; z = m.p[:, 2] - f.J['head'][2]; y = m.p[:, 1] - e[1]; k = ss(h * .42, h * .60, y + front * h) ; k = np.maximum(k, ss(.012, -.012, z - .02) * ss(-.05, -.02, y)); m.c = m.c * (1 - k[:, None]) + np.asarray(col) * .6 * k[:, None]; return m
def folds(m, amp, f=11, axis=None, seed=0): # hanging cloth: long upright ripples
    c = np.array([0, 0, 0.]) if axis is None else axis; a = np.arctan2(m.p[:, 0] - c[0], m.p[:, 2] - c[2]); r = np.sin(a * f + 2.4 * noise(m.p * [1, .5, 1], 4, seed)) * .6 + np.sin(a * f * 1.9 + 1 + 3 * noise(m.p, 3, seed + 3)) * .4; return fat(m, r * amp)
def skirt(f, hem, flare=1, rip=.012, f_=11): # hung from the waist, over whatever of her is widest above
    v = f.body; top = f.waist + .015; rows = 15; n = 56; A = np.arange(n) * 2 * np.pi / n; c = np.array([0, f.J['pelvis'][2]]); D_ = np.stack([np.sin(A), np.cos(A)], 1); leg = np.abs(v[:, 0]) < np.abs(f.J['uarm.L'][0]) * 1.25; P = []; prev = None; Wt = []; T_ = []
    for i in range(rows):
        t = i / (rows - 1); y = top - (top - hem) * t; q = v[(abs(v[:, 1] - y) < (.012 if i < 2 else .03)) & leg][:, [0, 2]] - c; r = (D_ @ q.T).max(1) + .010 if len(q) else prev; r = r if prev is None else np.maximum(r, prev); g = r * (1 + (flare - 1) * t); prev = r; g = np.stack([g * D_[:, 0] + np.gradient(np.concatenate([g[-1:], g, g[:1]]))[1:-1] / (2 * np.pi / n) * D_[:, 1], g * D_[:, 1] - np.gradient(np.concatenate([g[-1:], g, g[:1]]))[1:-1] / (2 * np.pi / n) * D_[:, 0]], 1)
        for j in range(n): fo = (np.sin(A[j] * f_ + 1.3 * np.sin(A[j] * 2 + 1)) * .6 + np.sin(A[j] * f_ * 1.7 + 2 + t) * .4) * rip * ss(.06, .7, t); P.append([g[j, 0] + D_[j, 0] * fo, y + .006 * np.sin(A[j] * 5) * t, c[1] + g[j, 1] + D_[j, 1] * fo]); T_.append(t)
    P = np.array(P); T_ = np.array(T_); w = np.zeros((len(P), len(f.n))); s = ss(-.10, .10, P[:, 0]); g = .78 * ss(.10, .75, T_); w[:, f.n.index('thigh.L')] = g * s; w[:, f.n.index('thigh.R')] = g * (1 - s); w[:, f.n.index('pelvis')] = 1 - g
    return Mesh(P, [[i * n + j, i * n + n + j, i * n + n + (j + 1) % n, i * n + (j + 1) % n] for i in range(rows - 1) for j in range(n)], w).split(1)
def bodice(f, sleeve, puff, low=0): # sleeve: how far down the arm (0 shoulder .. 2 wrist)
    m = f.part('helper-tights'); c = m.p[m.f].mean(1); a = f.fw(m, *arm('uarm', 'farm')); y0 = f.waist; k = c[:, 1] > y0 - .03; S, E, W = f.J['uarm.L'], f.J['farm.L'], f.J['hand.L']; d = np.linalg.norm(E - S); q = c.copy(); q[:, 0] = abs(q[:, 0]); t = ((q - S) @ (E - S)) / d ** 2; dw = np.linalg.norm(W - E); t2 = ((q - E) @ (W - E)) / dw ** 2; t = np.where(t > 1, 1 + t2, t); k |= a > .5; k &= (a < .5) | (t < sleeve); k &= f.fw(m, 'pelvis', *arm('thigh', 'calf', 'foot')) < .75
    m.keep(k); m.smooth(.5, 2); m.split(1); a = f.bone(m, *arm('uarm', 'farm')); return fat(m, puff + a * puff * .8)
def feet(f, h, d): m = f.part('body'); m.keep(m.p[m.f].mean(1)[:, 1] < h); m.keep(f.fw(m, *arm('foot', 'calf', 'thigh')) > .8); return fat(m, d)
def hands(f, h=.03): m = f.part('body'); m.keep(f.fw(m, *arm('hand'), *FING) > h); return m
def blank(f, m, soft=.30): # every direction from the middle of the head gets the average of what lies around it
    h = f.bone(m, 'head', 'jaw'); c = f.J['head'] + [0, (f.top - f.J['head'][1]) * .42, .015]; i = np.where(h > .05)[0]; d = m.p[i] - c; r = np.linalg.norm(d, axis=1); u = d / r[:, None]; out = r.copy()
    for a in range(0, len(i), 500): g = u[a:a + 500] @ u.T; near = np.where(g > np.cos(.10), r[None], 0).max(1); w = np.exp((g - 1) / (soft ** 2 / 2)) * (r > near.min() * .1); hi = np.where(g > np.cos(soft), r[None], 0); w = w * (r[None] > hi.max(1, keepdims=True) * .72); out[a:a + 500] = (w * r[None]).sum(1) / w.sum(1)
    k = ss(.3, .85, h[i]) * ss(-.105, -.06, d[:, 1]); m.p[i] = c + u * (r + (out - r) * k)[:, None]; return m
def shoes(f, col): m = feet(f, f.J['foot.L'][1] * .98, .004); m.smooth(.6, 70); m.p[:, 1] = np.maximum(m.p[:, 1], 0); fat(m, .009); m.p[:, 1] = np.maximum(m.p[:, 1], 0); tone(m, col, .2); return m
def save(name, f, parts, **k): os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, name + '.bin'); put(M.pack(f.b, parts, **k), p); print(name, os.path.getsize(p) // 1024, 'KB', {a: len(m.tri()) for a, m in parts.items()}, 'height', round(float(f.top), 2))
E_ = M.expr
def lower(m, y): m.p[:, 1] += y; return m
def teeth(f, col): return tone(f.part('helper-upper-teeth', 'helper-lower-teeth'), col, .5, 60)
def ghoul(mix): # what she looks like when she turns round
    k = dict(mix); k.update(E_(mouth_open=1.2, mouth_depression_retraction=.9, mouth_upward_retraction=.9, eye_left_opened_up=1, eye_right_opened_up=1, eyebrows_left_down=1, eyebrows_right_down=1, eyebrows_left_inner_up=.6, nose_compression=1, neck_platysma=1, nose_left_dilatation=1, nose_right_dilatation=1)); k['mouth/mouth-scale-vert-incr'] = .8; k['mouth/mouth-scale-horiz-incr'] = .8; k['cheek/l-cheek-volume-decr'] = 1.6; k['cheek/r-cheek-volume-decr'] = 1.6; k['cheek/l-cheek-bones-incr'] = 1; k['cheek/r-cheek-bones-incr'] = 1; return k
def sleeper():
    mix = M.human('female', 'young', weight='min', **E_(eye_left_closure=1, eye_right_closure=1)); f = Fig(mix); pale = H(0xc9aa98); dark = H(0x1d1613); body = head(f, pale, H(0x9a6058), .35, low=f.J['spine3'][1] + .10); scalp(f, body, dark); hn = tone(hands(f), pale, .1); ft = tone(feet(f, .46, 0), pale, .1)
    g = Fig(ghoul(M.human('female', 'young', weight='min')), True); g.v += f.J['head'] - g.J['head']; bad = head(g, H(0xb9a596), H(0x3a1210), 1.25, low=f.J['spine3'][1] + .10); scalp(g, bad, dark); mo = g.v[np.unique(M.F[np.isin(M.GRP, ['helper-lower-teeth', 'helper-upper-teeth'])])].mean(0); d = np.linalg.norm((bad.p - mo) * [.9, .8, 1], axis=1); vein = abs(noise(bad.p, 26, 5) * 2 - 1); bad.c *= (1 - .75 * ss(.10, .0, vein) * ss(.12, .03, d))[:, None] ** np.array([1, 1, .8]); bad.c *= (1 - .55 * ss(.055, .02, d) * noise(bad.p, 60, 8))[:, None]
    mt = g.v[np.unique(M.F[M.GRP == 'helper-tongue'])]; tk = join(teeth(g, H(0x8a7a50)), tone(g.part('helper-tongue'), H(0x2a0c0c), .3, 60)); ey = eyes(g, (.55, .52, .46), (.50, .44, .38), .09, .30)
    linen = H(0xb9b3a4); b = bodice(f, 1.86, .010); folds(b, .003, 9); s = skirt(f, .13, 1.12, .012, 9); gown = join(tone(b, linen, .14), tone(s, linen, .14)); stain = ss(.60, .72, noise(gown.p, 5, 9)); gown.c *= (1 - stain[:, None] * np.array([.18, .26, .38]))
    hr, fr = hair(f, dark, .92, 3, .016, split=True)
    save('sleeper', f, {'skin': join(hn, ft), 'face': body, 'ghoul': bad, 'ghoulEye': ey, 'ghoulTeeth': tk, 'cloth': gown, 'hair': hr, 'fringe': fr})
def girl():
    mix = M.human('female', 'child', weight='min'); f = Fig(mix, False); k = 1.17 / f.top; f.v *= k; f.b = [(a, p, q * k) for a, p, q in f.b]; f.J = {a: q for a, p, q in f.b}; f.top *= k; f.waist *= k; f.body = f.body * k
    pale = H(0xc8b3a4); dark = H(0x18110e); fc = head(f, pale, H(0x8a5a54), .8, 0, low=f.J['neck'][1] - .02); scalp(f, fc, dark, .1); red = H(0x7d0f12); b = tone(bodice(f, .46, .008), red, .2); y0 = f.waist; s = tone(skirt(f, y0 - (y0 - f.J['calf.L'][1]) * 1.04, 1.42, .013, 8), red, .2)
    m = f.part('body'); c = m.p[m.f].mean(1); m.keep((f.fw(m, *arm('uarm', 'farm', 'hand')) > .5)); skin = [fc, tone(m, pale, .1)]; leg = f.part('body'); c = leg.p[leg.f].mean(1); an = f.J['foot.L'][1]; kn = f.J['calf.L'][1]; leg.keep((f.fw(leg, *arm('calf', 'thigh')) > .5) & (c[:, 1] < kn + .12) & (c[:, 1] > an + (kn - an) * .42)); skin.append(tone(leg, pale, .1)); so = f.part('body'); c = so.p[so.f].mean(1); so.keep((f.fw(so, *arm('calf', 'foot')) > .8) & (c[:, 1] < an + (kn - an) * .46) & (c[:, 1] > an * .8)); tone(fat(so, .004), H(0xc9c3b6), .12)
    save('girl', f, {'skin': join(*skin), 'cloth': join(b, s, so), 'eye': eyes(f), 'shoe': shoes(f, H(0x141010)), 'hair': hair(f, dark, .74, 3, .010)})
def behind(): # the one in the mirrors: never lit well enough to be anyone
    f = Fig(M.human('female', 'young', weight='min', **{'macrodetails/proportions/female-young-averagemuscle-minweight-idealproportions': .5}), True); blk = H(0x0b0a0b); m = f.part('body'); m.keep(f.fw(m, 'head', 'jaw', 'neck', 'spine3', *arm('hand', 'farm'), *FING) > .4); blank(f, m, .2); b = bodice(f, 1.9, .012); s = skirt(f, .10, 1.06, .012, 9)
    save('behind', f, {'dark': join(tone(m, blk, .2), tone(b, blk, .2), tone(s, blk, .2)), 'darkhair': hair(f, blk, 1, 3, .02)})
def shade(): # the walker without feet
    f = Fig(M.human('male', 'young', muscle='min', weight='min'), True); k = 1.98 / f.top; f.v *= k; f.b = [(a, p, q * k) for a, p, q in f.b]; f.J = {a: q for a, p, q in f.b}; f.top *= k; m = f.part('body'); hd = f.bone(m, 'head', 'jaw', 'neck'); blank(f, m, .24); m.smooth(.6, 20, .3 + .5 * ss(.2, .6, hd)); an = f.J['calf.L'][1]; m.keep(m.p[m.f].mean(1)[:, 1] > an * .52)
    y = m.p[:, 1]; t = ss(an * 1.5, an * .52, y); hn = f.bone(m, *arm('hand'), *FING); hang = (t > 0) & (hn < .1) # the shins thin out and hang in shreds
    for s, S in ((1, '.L'), (-1, '.R')): q = hang & (m.p[:, 0] * s > 0); c = f.J['calf' + S]; m.p[q, 0] = c[0] + (m.p[q, 0] - c[0]) * (1 - .72 * t[q]); m.p[q, 2] = c[2] + (m.p[q, 2] - c[2]) * (1 - .72 * t[q])
    m.p[:, 1] -= hang * t * .20 * noise(m.p * [1, 0, 1], 60, 4); m.p[:, 0] += (noise(m.p, 7, 3) - .5) * .012; b = m.p[:, 1].min(); save('shade', f, {'dark': tone(m, H(0x080808), .2)}, floor=round(float(b), 3))
def ring(f, bone, P, n): # a sheet of rings of n points each, hung on one bone
    P = np.asarray(P, float).reshape(-1, 3); w = np.zeros((len(P), len(f.n))); w[:, f.n.index(bone)] = 1; r = len(P) // n; return Mesh(P, [[i * n + j, i * n + n + j, i * n + n + (j + 1) % n, i * n + (j + 1) % n] for i in range(r - 1) for j in range(n)], w)
def maid(): # the one in the kitchen: a shape between the tables. A long skirt, sleeves puffed at the shoulder, a frilled cap over a knot of hair, the bow of an apron
    f = Fig(M.human('female', 'young', weight='min'), True); blk = H(0x090909); m = f.part('body'); m.keep(f.fw(m, 'head', 'jaw', 'neck', 'spine3', *arm('hand', 'farm'), *FING) > .4); blank(f, m, .2); b = bodice(f, 1.9, .010); h = f.bone(b, *arm('uarm')); fat(b, .030 * h * ss(f.J['farm.L'][1] + .10, f.J['uarm.L'][1] - .02, b.p[:, 1])); s = skirt(f, .05, 1.42, .020, 12); s.p[:, 2] -= .10 * ss(f.waist, f.waist - .5, s.p[:, 1]) * ss(.02, -.14, s.p[:, 2])
    c = np.array([0, f.top - .052, f.J['head'][2] - .012]); A = np.arange(40) * 2 * np.pi / 40; cap = []
    for y, r in ((.082, .004), (.080, .040), (.066, .078), (.036, .100), (.006, .104), (-.006, .101), (-.004, .118), (.004, .134)): fr = (.010 if r > .11 else 0) * np.sin(A * 13); cap += [[np.sin(a) * (r * .86 + q), c[1] + y + (.03 * np.cos(a) if y < .05 else 0) + q * .6, c[2] + np.cos(a) * (r + q)] for a, q in zip(A, fr)]
    bun = [[np.sin(t) * np.cos(a) * .040, c[1] - .035 + np.cos(t) * .036, c[2] - .098 + np.sin(t) * np.sin(a) * .036] for t in np.linspace(.01, 3.13, 9) for a in -A]; y0 = f.waist + .01; z0 = f.body[(abs(f.body[:, 1] - y0) < .02) & (abs(f.body[:, 0]) < .1)][:, 2].min() - .02; bow = []
    for e in (1, -1): bow.append(ring(f, 'pelvis', [[e * (.004 + .125 * t), y0 - .02 * t + np.cos(a * e) * (.008 + .034 * np.sin(t * 2.2)), z0 - .012 + np.sin(a * e) * .014] for t in np.linspace(0, 1, 8) for a in A], 40)); bow.append(ring(f, 'pelvis', [[e * (.012 + .05 * t) + np.cos(a * e) * (.014 + .010 * t), y0 - .30 * t, z0 - .02 - .05 * t + np.sin(a * e) * .004] for t in np.linspace(1, 0, 8) for a in A], 40))
    save('maid', f, {'dark': join(*[tone(q, blk, .2) for q in (m, b, s, ring(f, 'head', cap, 40), ring(f, 'head', bun, 40), *bow)])})
def dummy(): # the sewing room's mannequin: a body in hard sections with balls for joints
    f = Fig(M.human('female', 'young', **{'breast/nipple-size-decr': 1, 'breast/nipple-point-decr': 1}), True); S = f.n; SEG = {'pelvis': ['pelvis'], 'spine3': ['spine1', 'spine2', 'spine3', *arm('clav')], 'head': ['neck', 'head', 'jaw']}
    for s in ('.L', '.R'): SEG['uarm' + s] = ['uarm' + s]; SEG['farm' + s] = ['farm' + s]; SEG['hand' + s] = ['hand' + s] + [x for x in FING if x.endswith(s)]; SEG['thigh' + s] = ['thigh' + s]; SEG['calf' + s] = ['calf' + s]; SEG['foot' + s] = ['foot' + s]
    g = f.part('body'); blank(f, g, .20); g.smooth(.7, 60, .05 + .9 * ss(.3, .7, f.bone(g, 'spine3', 'pelvis', 'spine2')) * ss(.05, .02, abs(g.p[:, 1] - f.J['spine3'][1] + .04) * .3)); keys = list(SEG); L = []; ivory = H(0xb5a78e); J = f.J
    P = {'head': (J['neck'] + [0, .022, .01], [0, -1, -.42]), 'pelvis': (J['spine1'] + [0, .075, 0], [0, 1, 0])} # a point on the cut and the way out of the section
    for s, x in (('.L', 1), ('.R', -1)): ax = lambda a, b: (J[a + s] - J[b + s]); P['uarm' + s] = (J['uarm' + s] + ax('farm', 'uarm') * .10, -ax('farm', 'uarm')); P['farm' + s] = (J['farm' + s], -ax('hand', 'uarm')); P['hand' + s] = (J['hand' + s], -ax('hand', 'farm')); P['thigh' + s] = (J['thigh' + s] + [0, -.045, 0], [-.62 * x, .78, 0]); P['calf' + s] = (J['calf' + s], [0, 1, 0]); P['foot' + s] = (J['foot' + s] + [0, .012, 0], [0, 1, 0])
    P = {k: (a, np.array(n_, float) / np.linalg.norm(n_)) for k, (a, n_) in P.items()}; inside = lambda k, p: (p - P[k][0]) @ P[k][1] < 0; c = g.p[g.f].mean(1); lab = np.full(len(g.f), keys.index('spine3')); own = {'head': f.fw(g, 'head', 'jaw', 'neck', 'spine3') > .7, 'pelvis': f.fw(g, 'pelvis', 'spine1', 'spine2', 'spine3', *arm('thigh')) > .7}
    lab[inside('pelvis', c) & own['pelvis']] = keys.index('pelvis'); lab[inside('head', c) & own['head'] & (abs(c[:, 0]) < .12)] = keys.index('head')
    for s in ('.L', '.R'):
        sd = c[:, 0] > 0 if s == '.L' else c[:, 0] < 0; ar = f.fw(g, *[k + s for k in ('uarm', 'farm', 'hand', 'clav')], *[x for x in FING if x.endswith(s)]) > .5; lg = f.fw(g, *[k + s for k in ('thigh', 'calf', 'foot')]) + f.fw(g, 'pelvis') > .5
        for k in ('uarm', 'farm', 'hand'): lab[sd & ar & inside(k + s, c)] = keys.index(k + s)
        for k in ('thigh', 'calf', 'foot'): lab[sd & lg & (c[:, 1] < J['thigh' + s][1] + .12) & inside(k + s, c)] = keys.index(k + s)
    for i, k in enumerate(keys):
        m = g.copy(); m.keep(lab == i); e = m.edges(); u, cn = np.unique(np.sort(e, 1), axis=0, return_counts=True); rim = np.unique(u[cn == 1])
        for r in rim: # onto the nearest cut
            best = min(P.items(), key=lambda q: abs((m.p[r] - q[1][0]) @ q[1][1]) + (0 if np.linalg.norm(m.p[r] - q[1][0]) < .17 else 9)); a, n_ = best[1]; o = (m.p[r] - a) @ n_; m.p[r] -= n_ * o * (abs(o) < .04)
        if not k.startswith(('hand', 'foot')): m.split(1)
        mw = m.w * 0
        if k.startswith('hand'): src = m.w.copy(); ow = [S.index(x) for x in SEG[k]]; mw[:, ow] = src[:, ow]; mw[mw.sum(1) == 0, ow[0]] = 1; mw /= mw.sum(1, keepdims=True)
        else: mw[:, S.index(k)] = 1
        m.w = mw; e = m.edges(); u, cn = np.unique(np.sort(e, 1), axis=0, return_counts=True); rim = np.unique(u[cn == 1]); d = np.full(len(m.p), 9.)
        if len(rim):
            for a in range(0, len(m.p), 4000): d[a:a + 4000] = np.linalg.norm(m.p[a:a + 4000, None] - m.p[rim][None], axis=2).min(1)
        n = m.normals(); m.p -= n * (.006 * np.exp(-(d / .006) ** 2))[:, None]; tone(m, ivory, .16, 9); crack = abs(noise(m.p * [1, .7, 1], 13, 21 + i) * 2 - 1); grime = ss(.45, .8, noise(m.p, 6, 31)); m.c *= (1 - .35 * grime * noise(m.p, 40, 33))[:, None]; m.c *= (1 - .7 * ss(.035, .0, crack) * ss(.5, .62, noise(m.p, 4, 7)))[:, None]; m.c *= (1 - .75 * np.exp(-(d / .005) ** 2))[:, None]; L.append(m)
    def ball(k, r, off=(0, 0, 0)):
        c = f.J[k] + off; t = np.linspace(0, np.pi, 9); a = -np.linspace(0, 2 * np.pi, 15)[:-1]; p = np.array([[np.sin(u) * np.cos(w), np.cos(u), np.sin(u) * np.sin(w)] for u in t for w in a]) * r + c; q = [[i * 14 + j, i * 14 + (j + 1) % 14, i * 14 + 14 + (j + 1) % 14, i * 14 + 14 + j] for i in range(8) for j in range(14)]; w = np.zeros((len(p), len(S))); w[:, S.index(k)] = 1; m = Mesh(p, q, w); return tone(m, H(0x6d5a40), .2)
    for s in ('.L', '.R'): L += [ball('uarm' + s, .040, (f.J['farm' + s] - f.J['uarm' + s]) * .08), ball('farm' + s, .031), ball('hand' + s, .021), ball('thigh' + s, .066, (0, -.035, 0)), ball('calf' + s, .044), ball('foot' + s, .029, (0, .012, 0))]
    w = ball('spine1', .105, (0, .05, .0)); w.p[:, 1] = f.J['spine1'][1] + .05 + (w.p[:, 1] - f.J['spine1'][1] - .05) * .8; L += [w, ball('neck', .040, (0, .022, .012))]; save('mannequin', f, {'plaster': join(*L)})
def lathe(prof, n=24, at=(0, 0, 0)):
    a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; p = np.array([[r * np.sin(t), y, r * np.cos(t)] for r, y in prof for t in a]) + at; q = [[i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j] for i in range(len(prof) - 1) for j in range(n)]; return p, q
def potter(): # a gentleman to the collar; above it, a geranium
    f = Fig(M.human('male', 'young', weight='min')); S = f.n; t = f.part('helper-tights'); c = t.p[t.f].mean(1); wst = f.J['spine1'][1] + .05; hip = f.J['thigh.L'][1]; legs = f.fw(t, *arm('thigh', 'calf', 'foot')); arms = f.fw(t, *arm('uarm', 'farm', 'hand')); cloth = H(0x17181d); ch = f.J['spine3'][2]
    tr = t.copy(); tr.keep((c[:, 1] < wst + .03) & (c[:, 1] > f.J['foot.L'][1] * .75) & (arms < .4)); tr.smooth(.5, 6); tr.split(1); y = tr.p[:, 1]; an = f.J['foot.L'][1]; fat(tr, .012 + .014 * ss(.5, .12, y)); folds(tr, .0025, 3, seed=4); tone(tr, H(0x24252b), .2); s = ss(.4, .5, np.sin(tr.p[:, 0] * 420)); tr.c = np.clip(tr.c + s[:, None] * .03, 0, 1)
    jk = t.copy(); c = jk.p[jk.f].mean(1); jk.keep(((c[:, 1] > hip - .06) & (legs < .9) | (arms > .4)) & (f.fw(jk, *arm('hand'), *FING) < .6)); jk.smooth(.5, 5); jk.split(1); ar = f.bone(jk, *arm('uarm', 'farm')); fat(jk, .020 + .004 * ar + .012 * ss(wst, hip - .06, jk.p[:, 1])); jk.p += jk.normals() * ((noise(jk.p, 16, 3) - .5) * .008 * ar)[:, None]; tone(jk, cloth, .2)
    top = f.J['neck'][1]; x = abs(jk.p[:, 0]); y = jk.p[:, 1]; front = (jk.p[:, 2] > ch + .02) & (ar < .3); u = (y - wst) / (top - wst); v = .012 + .062 * np.clip(u, 0, 1.15); sh = front & (u > 0) & (x < v); wc = front & (u > -.10) & (u < .62) & (x < v); jk.c[sh] = H(0xcfc9ba); jk.c[wc] = H(0x5c2a2a); lap = front & (u > .02) & (x >= v) & (x < v + .034 * np.clip(u * 2.2, 0, 1)); jk.c[lap] = H(0x2c2d34); jk.p -= jk.normals() * (.010 * (sh | wc))[:, None]
    # tails of the coat
    n = 14; rows = 12; P = []; Wt = []
    for i in range(rows):
        for j in range(n + 1): a = (j / n - .5) * 1.9; k = i / (rows - 1); yy = hip + .02 - k * .52; w = .175 * (1 - .22 * k); P.append([np.sin(a) * w, yy, f.J['pelvis'][2] + .0 - np.cos(a) * (.118 + .045 * k) + .006 * np.sin(j * 1.7 + i * .3)]); q = np.zeros(len(S)); g = .45 * k; q[S.index('pelvis')] = 1 - g; q[S.index('thigh.L' if P[-1][0] > 0 else 'thigh.R')] = g; Wt.append(q)
    Q = [[i * (n + 1) + j, i * (n + 1) + n + 1 + j, i * (n + 1) + n + 2 + j, i * (n + 1) + j + 1] for i in range(rows - 1) for j in range(n) if not (j in (6, 7) and i > 3 and False)]; tl = Mesh(P, Q, Wt); tone(tl, cloth, .2)
    def solid(p, q, bone, col, vary=.15): w = np.zeros((len(p), len(S))); w[:, S.index(bone)] = 1; return tone(Mesh(p, q, w), col, vary, 20)
    nk = f.J['neck']; base = top + .035; at = (nk[0], base, nk[2] + .012); parts = [tr, jk, tl]; col, q = lathe([(.066, -.030), (.070, .0), (.069, .022), (.062, .024), (.058, 0)], 24, at); parts.append(solid(col, q, 'neck', H(0xd6d0c0), .05))
    for s in (1, -1): p = np.array([[0, .012, .078], [s * .058, .030, .068], [s * .058, -.012, .068], [0, -.004, .078], [0, .012, .066], [s * .056, .030, .056], [s * .056, -.012, .056], [0, -.004, .066]]) + at; q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5]]; q = q if s < 0 else [a[::-1] for a in q]; parts.append(solid(p, q, 'neck', H(0x5c1616), .1))
    prof = [(.004, .012), (.072, .012), (.078, .020), (.108, .185), (.112, .186), (.126, .188), (.130, .194), (.131, .232), (.127, .238), (.116, .238), (.111, .222), (.004, .222)]; p, q = lathe(prof, 32, at); pot = solid(p, q, 'head', H(0x9a5030), .22); y = pot.p[:, 1] - at[1]; pot.c[(y > .215) & (np.hypot(pot.p[:, 0] - at[0], pot.p[:, 2] - at[2]) < .114)] = H(0x20150e); lime = ss(.5, .75, noise(pot.p, 18, 5)); pot.c += (H(0xb9a896) - pot.c) * (lime * .35)[:, None]
    G = np.random.default_rng(21); leaf = []; stem = []; flower = []; W1 = lambda n: np.eye(len(S))[[S.index('head')] * n]
    def tube(a, b, r):
        d = b - a; d = d / np.linalg.norm(d); u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); p = [c + (u * np.cos(t) + w * np.sin(t)) * k for c, k in ((a, r), (b, r * .7)) for t in np.arange(5) * 1.2566]; return p, [[j, (j + 1) % 5, 5 + (j + 1) % 5, 5 + j] for j in range(5)]
    def disc(c, n_, r, kind): # a scalloped, cupped leaf or a petal
        n_ = n_ / np.linalg.norm(n_); u = np.cross(n_, [0, 1, .1]); u /= np.linalg.norm(u); w = np.cross(n_, u); k = 14 if kind else 5; ring = [c + (u * np.cos(a) + w * np.sin(a)) * r * (1 + (.09 * np.cos(a * 7) if kind else 0)) + n_ * r * (.28 if kind else .15) for a in np.arange(k) * 2 * np.pi / k]; mid = [c + (u * np.cos(a) + w * np.sin(a)) * r * .5 + n_ * r * .04 for a in np.arange(k) * 2 * np.pi / k]; P = [c] + mid + ring; T = [[0, 1 + j, 1 + (j + 1) % k, 1 + (j + 1) % k] for j in range(k)] + [[1 + j, 1 + k + j, 1 + k + (j + 1) % k, 1 + (j + 1) % k] for j in range(k)]; return P, T
    o = np.array(at) + [0, .222, 0]
    for i in range(46):
        a = G.random() * 6.283; r = G.uniform(.05, .20); h = G.uniform(.03, .26) * (1.15 - r * 2.2); e = o + [np.sin(a) * r, h, np.cos(a) * r]; s0 = o + [np.sin(a) * .03, 0, np.cos(a) * .03]; stem.append(tube(s0, e, .0035)); n_ = np.array([np.sin(a) * .7, .8, np.cos(a) * .7]) + G.normal(0, .25, 3); P, T = disc(e, n_, G.uniform(.030, .052), 1); leaf.append((P, T, H([0x2f4a24, 0x3b5a2a, 0x27401f, 0x5a5a26][G.integers(4)])))
    for i in range(7):
        a = i * .9 + G.random() * .4; r = G.uniform(.02, .13); h = G.uniform(.27, .36); e = o + [np.sin(a) * r, h, np.cos(a) * r]; stem.append(tube(o + [np.sin(a) * .02, 0, np.cos(a) * .02], e, .004))
        for j in range(26): d = G.normal(0, 1, 3); d /= np.linalg.norm(d); d[1] = abs(d[1]) * .8; P, T = disc(e + d * .036, d, .015, 0); flower.append((P, T, H([0x8c1218, 0xa31a1e, 0x6e0c12][G.integers(3)])))
    L = [solid(np.array(p), q, 'head', H(0x4a5a2c)) for p, q in stem] + [solid(np.array(p), q, 'head', c_) for p, q, c_ in leaf + flower]
    gl = tone(hands(f, .1), H(0xbdb6a4), .1); fat(gl, .0025); save('potter', f, {'cloth': join(*parts), 'plaster': pot, 'leaf': join(*L), 'glove': gl, 'shoe': shoes(f, H(0x0d0b0a))})
def oilhand(): # an arm to just past the elbow; what is below runs down into the pool
    f = Fig(M.human('male', 'young', muscle='min', weight='min')); m = f.part('body'); m.keep(f.fw(m, 'farm.L', 'hand.L', *[x for x in FING if x.endswith('.L')]) > .5); m.smooth(.5, 1); m.split(1); e = f.J['farm.L']; h = f.J['hand.L']; d = h - e; L = np.linalg.norm(d); d /= L; t = (m.p - e) @ d / L; c = e + d * (t * L)[:, None]; r = m.p - c; low = ss(.30, -.05, t); m.p = c + r * (1 + .1 + 1.5 * low ** 2)[:, None]; m.p += m.normals() * ((noise(m.p * [1, 1, 1], 45, 3) - .4) * .005)[:, None]; tone(m, H(0x070606), .3)
    f.b = [b for b in f.b if b[0] in ('farm.L', 'hand.L') or (b[0][0] == 'f' and b[0][1].isdigit() and b[0].endswith('.L'))]; ix = [f.n.index(b[0]) for b in f.b]; m.w = m.w[:, ix]; m.w[m.w.sum(1) < 1e-6, 0] = 1; m.w /= m.w.sum(1, keepdims=True)
    # stand it up: elbow at the origin, hand towards +y, palm towards +z
    y = d; pal = f.J['f2a.L'] - f.J['f5a.L']; z = np.cross(pal, y); z /= np.linalg.norm(z); x = np.cross(y, z); Rm = np.stack([x, y, z]); m.p = (m.p - e) @ Rm.T; f.b = [(n, None if n == 'farm.L' else p, Rm @ (q - e)) for n, p, q in f.b]; f.top = m.p[:, 1].max(); save('oilhand', f, {'oil': m})
def skinned(f, m, pose): # the same sum as the graphics card does. pose: {bone: (rx, ry, rz)}
    n = f.n; T = {}; out = np.zeros_like(m.p)
    def rot(r): (a, b, c) = r; X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]]); return X @ Y @ Z
    for i, (b, p, q) in enumerate(f.b): r = rot(pose.get(b, (0, 0, 0))); T[b] = (r, q) if p is None else (T[p][0] @ r, T[p][0] @ (q - f.J[p]) + T[p][1]); out += m.w[:, i:i + 1] * ((m.p - q) @ T[b][0].T + T[b][1])
    return out
def canvas(): # a screaming man pressed against the back of a picture: the cloth stretched over him, as heights
    f = Fig(M.human('male', 'young', **E_(mouth_open=1.25, mouth_depression_retraction=.6, eyebrows_left_down=.5, eyebrows_right_down=.5, eye_left_closure=.3, eye_right_closure=.3, nose_compression=.6))); m = f.part('body'); m.split(1); ps = {'width': .60, 'at': (0, -.07), 'depth': .125}; p = skinned(f, m, solve(f, SCREAM)); eye = p[f.bone(m, 'head') > .9].mean(0)
    nx, ny = 96, 124; w = ps['width']; h = w * ny / nx; cx, cy = ps['at']; X = (p[:, 0] - cx) / w * nx + nx / 2; Y = (p[:, 1] - eye[1] - cy) / h * ny + ny / 2; D_ = np.full((ny, nx), -9.); t = m.tri()
    for a, b, c in t:
        x0, x1 = int(max(0, np.floor(min(X[a], X[b], X[c])))), int(min(nx - 1, np.ceil(max(X[a], X[b], X[c])))); y0, y1 = int(max(0, np.floor(min(Y[a], Y[b], Y[c])))), int(min(ny - 1, np.ceil(max(Y[a], Y[b], Y[c]))))
        if x1 < x0 or y1 < y0: continue
        A = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a])
        if A <= 0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((X[b] - gx) * (Y[c] - gy) - (Y[b] - gy) * (X[c] - gx)) / A; v = ((X[c] - gx) * (Y[a] - gy) - (Y[c] - gy) * (X[a] - gx)) / A; k = 1 - u - v; ok = (u >= -.02) & (v >= -.02) & (k >= -.02); z = u * p[a, 2] + v * p[b, 2] + k * p[c, 2]; s = D_[y0:y1 + 1, x0:x1 + 1]; s[ok] = np.maximum(s[ok], z[ok])
    top = D_.max(); lim = ps['depth']; O = np.where(D_ > -8, D_ - (top - lim), -9); O = np.maximum(O, -.05); U = np.zeros((ny, nx))
    for it in range(900): # a skin that wants to lie flat, held up wherever he touches it
        q = U.copy(); q[1:-1, 1:-1] = (U[2:, 1:-1] + U[:-2, 1:-1] + U[1:-1, 2:] + U[1:-1, :-2]) / 4; q[1:-1, 1:-1] = np.maximum(q[1:-1, 1:-1], O[1:-1, 1:-1]); U = q * .9975
    G_ = f.J['head']; yy = ((np.arange(ny) - ny / 2) / ny * h + cy)[:, None]; xx = ((np.arange(nx) - nx / 2) / nx * w + cx)[None]; fc = np.exp(-((xx / .10) ** 2 + ((yy + .02) / .13) ** 2) ** 2); dip = np.maximum(U - O, 0); U = U - dip * .66 * fc * ss(.085, .055, dip) # drawn into the open mouth and the eyes
    for _ in range(2): U[1:-1, 1:-1] = U[1:-1, 1:-1] * .5 + (U[2:, 1:-1] + U[:-2, 1:-1] + U[1:-1, 2:] + U[1:-1, :-2]) / 8
    U = np.clip(U, 0, lim); os.makedirs(OUT, exist_ok=True); import base64; put({'w': nx, 'h': ny, 'depth': round(float(U.max()), 4), 'width': w, 'z': base64.b64encode(np.round(U / U.max() * 255).astype('u1').tobytes()).decode()}, OUT + '/canvas.bin'); print('canvas', U.max(), (U > .01).mean()); return U
def fk(f, pose):
    T = {}
    for b, p, q in f.b: r = rot3(pose.get(b, (0, 0, 0))); T[b] = (r, q) if p is None else (T[p][0] @ r, T[p][0] @ (q - f.J[p]) + T[p][1])
    return T
def rot3(r): (a, b, c) = r; X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]]); return X @ Y @ Z
def solve(f, spec): # spec: fixed: {bone: angles}, reach: {side: (wrist, palm direction, finger direction, elbow hint)}, curl
    from scipy.optimize import least_squares
    pose = {k: list(v) for k, v in spec.get('fixed', {}).items()}; H_ = f.top
    for s, (wr, palm, fing, hint) in spec.get('reach', {}).items():
        wr = np.array(wr) * H_ if spec.get('rel', True) else np.array(wr); nz = lambda a: np.array(a, float) / np.linalg.norm(a); y0 = f.J['f3a' + s] - f.J['hand' + s]; y0 = y0 / np.linalg.norm(y0); pa = np.cross(f.J['f2a' + s] - f.J['f5a' + s], y0); pa = pa / np.linalg.norm(pa) * (1 if s == '.L' else -1); L = ['uarm' + s, 'farm' + s, 'hand' + s]
        up = fk(f, pose)['clav' + s]; ax = [nz(f.J['farm' + s] - f.J['uarm' + s]), nz(f.J['hand' + s] - f.J['farm' + s]), y0]
        def er(x):
            T = {'clav' + s: up}; par = 'clav' + s
            for i, b in enumerate(L): r = rot3(x[i * 3:i * 3 + 3]); A = T[par]; T[b] = (A[0] @ r, A[0] @ (f.J[b] - f.J[par]) + A[1]); par = b
            e = [np.array([x[3:6] @ ax[1] * .30, x[6:9] @ ax[1] * .45]), (T['hand' + s][1] - wr) * 12]
            if palm is not None: e.append((T['hand' + s][0] @ pa - nz(palm)) * .8)
            if fing is not None: e.append((T['hand' + s][0] @ y0 - nz(fing)) * .8)
            if hint is not None: e.append((nz(T['farm' + s][1] - T['uarm' + s][1]) - nz(hint)) * .35)
            return np.concatenate(e + [x * [.06, .06, .06, .05, .05, .05, .22, .22, .22]])
        best = min((least_squares(er, np.array(x0, float), max_nfev=60) for x0 in ([0] * 9, [-.8, 0, 0, -1, 0, 0, 0, 0, 0], [0, 0, -.8 if s == '.L' else .8, -.6, 0, 0, 0, 0, 0], [-1.5, 0, .5 if s == '.L' else -.5, -.5, 0, 0, 0, 0, 0])), key=lambda r: r.cost)
        for i, b in enumerate(L): pose[b] = [float(x) for x in best.x[i * 3:i * 3 + 3]]
    for s, c in spec.get('curl', {}).items(): # fingers close round the line of the knuckles
        ax = f.J['f2a' + s] - f.J['f5a' + s]; ax = ax / np.linalg.norm(ax)
        for i in range(2, 6):
            for a, k in (('a', 1), ('b', 1.25)):
                w = c * k * (1 if s == '.L' else -1); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); m = np.eye(3) + np.sin(w) * K + (1 - np.cos(w)) * K @ K; pose[f'f{i}{a}{s}'] = [float(np.arctan2(-m[1, 2], m[2, 2])), float(np.arcsin(np.clip(m[0, 2], -1, 1))), float(np.arctan2(-m[0, 1], m[0, 0]))]
    return pose
SCREAM = {'fixed': {'spine2': [.12, 0, 0], 'neck': [.10, 0, 0], 'head': [-.20, .06, .05], 'jaw': [.12, 0, 0]}, 'curl': {'.L': .18, '.R': .10}, 'reach': {'.L': ((.112, .845, .150), (0, 0, 1), (.10, 1, .06), (.6, -.9, .3)), '.R': ((-.104, .815, .150), (0, 0, 1), (-.22, 1, .06), (-.6, -.9, .3))}}
D1 = (0, -1, .08) # a hand hanging
HANG = {'.L': ((.135, .47, .04), (-1, 0, .1), D1, (.18, -1, -.10)), '.R': ((-.135, .47, .04), (1, 0, .1), D1, (-.18, -1, -.10))}
POSES = {
  'sleeper': {
    'sleep': {'fixed': {'spine1': [.16, 0, 0], 'spine2': [.12, 0, 0], 'spine3': [.12, 0, 0], 'neck': [.14, 0, 0], 'head': [.10, 0, 0], 'thigh.L': [-.95, 0, -.10], 'calf.L': [1.25, 0, 0], 'thigh.R': [-.62, 0, .10], 'calf.R': [.95, 0, 0], 'foot.L': [.5, 0, 0], 'foot.R': [.5, 0, 0]}, 'curl': {'.L': .5, '.R': .5}, 'reach': {'.L': ((.05, .80, .24), (0, -.2, -1), (-.5, .6, .2), (.2, -1, .7)), '.R': ((-.03, .85, .20), (.6, 0, -.8), (.2, 1, .1), (-.1, -.7, .8))}},
    'stir': {'fixed': {'spine1': [.06, 0, 0], 'spine2': [.04, .10, 0], 'spine3': [.03, .22, 0], 'neck': [.02, .16, 0], 'head': [-.04, .22, .06], 'thigh.L': [-.55, 0, -.14], 'calf.L': [.95, 0, 0], 'thigh.R': [-.45, 0, .06], 'calf.R': [.8, 0, 0], 'foot.L': [.5, 0, 0], 'foot.R': [.5, 0, 0]}, 'curl': {'.L': .25, '.R': .5}, 'reach': {'.L': ((.17, .60, .16), (-.4, 0, -1), (-.3, -1, .3), (.6, -1, .2)), '.R': ((-.03, .85, .20), (.6, 0, -.8), (.2, 1, .1), (-.1, -.7, .8))}},
    'turn': {'fixed': {'spine1': [-.06, .30, .05], 'spine2': [-.06, .35, .05], 'spine3': [-.10, .40, .08], 'neck': [-.10, .35, 0], 'head': [-.12, .55, .16], 'thigh.L': [-.5, 0, -.2], 'calf.L': [.9, 0, 0], 'thigh.R': [-.4, 0, .1], 'calf.R': [.7, 0, 0]}, 'curl': {'.L': .5, '.R': .3}, 'reach': {'.L': ((.30, .72, .02), (0, -.3, -1), (.8, .3, .2), (.9, -.4, -.4)), '.R': ((-.05, .62, .24), (0, -1, 0), (.4, .2, .8), (-.4, -.8, .5))}},
    'lunge': {'fixed': {'spine1': [.22, 0, 0], 'spine2': [.12, 0, 0], 'spine3': [.02, 0, 0], 'neck': [-.22, 0, .1], 'head': [-.30, .08, .22], 'jaw': [.12, 0, 0]}, 'curl': {'.L': .55, '.R': .45}, 'reach': {'.L': ((.12, .86, .34), (0, -.4, 1), (-.1, .7, .8), (.8, -.3, .6)), '.R': ((-.10, .83, .36), (0, -.4, 1), (.1, .7, .8), (-.8, -.3, .6))}}},
  'girl': {'stand': {'fixed': {}, 'reach': {'.L': ((.120, .43, .02), (-1, 0, .1), D1, (.35, -1, -.05)), '.R': ((-.120, .43, .02), (1, 0, .1), D1, (-.35, -1, -.05))}}},
  'behind': {'stand': {'fixed': {'neck': [.10, 0, 0], 'head': [.16, 0, .16]}, 'curl': {'.L': .2, '.R': .25}, 'reach': HANG}},
  'maid': {'stand': {'fixed': {'neck': [.12, 0, 0], 'head': [.14, 0, .04]}, 'curl': {'.L': .4, '.R': .4}, 'reach': {'.L': ((.030, .565, .150), (-.5, 0, -1), (-1, -.15, .2), (.9, -.6, -.2)), '.R': ((-.030, .575, .165), (.5, 0, -1), (1, -.15, .2), (-.9, -.6, -.2))}}},
  'shade': {'stand': {'fixed': {'spine3': [.10, 0, 0], 'neck': [.10, 0, 0], 'head': [.05, 0, .06]}, 'curl': {'.L': .3, '.R': .25}, 'reach': {'.L': ((.155, .46, .03), (-1, 0, .2), D1, (.3, -1, -.1)), '.R': ((-.155, .46, .03), (1, 0, .2), D1, (-.3, -1, -.1))}}},
  'mannequin': {
    'sew': {'fixed': {'spine1': [.10, 0, 0], 'neck': [.12, 0, 0], 'head': [.22, .1, 0], 'thigh.L': [-.05, 0, .07], 'thigh.R': [.05, 0, -.07]}, 'reach': {'.L': ((.10, .60, .24), (0, -1, 0), (-.1, 0, 1), (.4, -1, .2)), '.R': HANG['.R']}},
    'listen': {'fixed': {'spine1': [0, .15, 0], 'head': [0, .5, .22], 'thigh.L': [0, 0, .07], 'thigh.R': [0, 0, -.07]}, 'reach': {'.L': HANG['.L'], '.R': ((-.06, .82, .10), (.8, 0, .5), (.2, 1, 0), (-.8, -.6, .3))}},
    'hip': {'fixed': {'spine1': [0, 0, .07], 'spine3': [0, -.1, -.10], 'head': [.08, -.35, .1], 'thigh.L': [-.12, .1, .05], 'calf.L': [.2, 0, 0], 'thigh.R': [0, 0, -.07]}, 'reach': {'.L': ((.115, .58, .02), (-1, 0, -.2), (-.3, -.6, .7), (.9, -.5, -.3)), '.R': HANG['.R']}},
    'offer': {'fixed': {'spine1': [.06, 0, 0], 'head': [-.1, 0, -.25], 'thigh.L': [0, 0, .07], 'thigh.R': [-.15, 0, -.07], 'calf.R': [.15, 0, 0]}, 'reach': {'.L': HANG['.L'], '.R': ((-.09, .64, .27), (.1, 1, 0), (.1, 0, 1), (-.4, -1, .3))}},
    'block': {'fixed': {'spine3': [0, 0, .03], 'neck': [.1, 0, 0], 'head': [.12, 0, -.2], 'thigh.L': [0, 0, .04], 'thigh.R': [0, 0, -.04]}, 'reach': {'.L': ((.245, .74, .03), (0, 0, 1), (.35, 1, .1), (.9, -.4, -.1)), '.R': ((-.245, .70, .03), (0, 0, 1), (-.35, 1, .1), (-.9, -.5, -.1))}},
    'attack': {'fixed': {'spine1': [.20, 0, 0], 'spine3': [.10, 0, 0], 'neck': [-.1, 0, 0], 'head': [-.15, 0, .30], 'thigh.L': [-.5, 0, .05], 'calf.L': [.5, 0, 0], 'thigh.R': [.25, 0, -.05], 'calf.R': [.25, 0, 0]}, 'curl': {'.L': .45, '.R': .45}, 'reach': {'.L': ((.09, .80, .33), (0, -.5, 1), (0, .8, .7), (.7, -.2, .6)), '.R': ((-.09, .86, .31), (0, -.5, 1), (0, .8, .7), (-.7, -.1, .6))}}},
  'potter': {
    'stand': {'fixed': {'thigh.L': [0, 0, .06], 'thigh.R': [0, 0, -.06]}, 'reach': HANG},
    'water': {'fixed': {'spine1': [.12, 0, 0], 'spine2': [.08, 0, 0], 'neck': [.05, 0, 0], 'head': [.12, -.2, 0], 'thigh.L': [-.2, 0, .06], 'calf.L': [.2, 0, 0], 'thigh.R': [.08, 0, -.06]}, 'curl': {'.R': 1.1}, 'reach': {'.L': ((.02, .60, -.10), (0, 0, -1), (-1, .1, 0), (.8, -1, -.6)), '.R': ((-.11, .60, .26), (1, -.1, 0), (0, -.5, 1), (-.4, -1, .1))}},
    'tend': {'fixed': {'spine1': [.30, 0, 0], 'spine2': [.20, 0, 0], 'spine3': [.12, 0, 0], 'neck': [.05, 0, 0], 'head': [.12, .15, 0], 'thigh.L': [-.12, 0, .06], 'thigh.R': [.05, 0, -.06]}, 'curl': {'.L': .5, '.R': .6}, 'reach': {'.L': ((.06, .58, .36), (-.8, 0, .4), (-.2, -.2, 1), (.6, -1, .4)), '.R': ((-.05, .60, .36), (.8, 0, .4), (.2, -.2, 1), (-.6, -1, .4))}}},
  'oilhand': {'open': {'fixed': {'hand.L': [-.45, 0, .1]}, 'curl': {'.L': -.10}}, 'reach': {'fixed': {'hand.L': [.35, 0, -.1]}, 'curl': {'.L': .30}}, 'grip': {'fixed': {'hand.L': [.75, 0, 0]}, 'curl': {'.L': 1.05}}}}
def poses():
    FIGS = {'sleeper': M.human('female', 'young', weight='min'), 'girl': M.human('female', 'child', weight='min'), 'behind': M.human('female', 'young', weight='min'), 'maid': M.human('female', 'young', weight='min'), 'shade': M.human('male', 'young', muscle='min', weight='min'), 'mannequin': M.human('female', 'young'), 'potter': M.human('male', 'young', weight='min'), 'oilhand': M.human('male', 'young', muscle='min', weight='min')}; out = {}
    for k, L in POSES.items():
        f = Fig(FIGS[k]); out[k] = {}
        if k == 'oilhand': # the hand was stood upright when it was baked
            z = gzip.decompress(open(OUT + '/oilhand.bin', 'rb').read()); d = json.loads(z[4:4 + int.from_bytes(z[:4], 'little')]); T = {}; f.b = []
            for b in d['bones']: q = np.array(b['t']) + (T[f.b[b['p']][0]] if b['p'] >= 0 else 0); T[b['n']] = q; f.b.append((b['n'], f.b[b['p']][0] if b['p'] >= 0 else None, q))
            f.J = T
        for n, sp in L.items(): out[k][n] = {b: [round(x, 3) for x in r] for b, r in solve(f, sp).items() if any(abs(x) > .002 for x in r)}
    put(out, OUT + '/poses.bin'); print('poses', os.path.getsize(OUT + '/poses.bin') // 1024, 'KB')
ALL = dict(sleeper=sleeper, girl=girl, behind=behind, shade=shade, maid=maid, mannequin=dummy, potter=potter, oilhand=oilhand, canvas=canvas, poses=poses)
if __name__ == '__main__':
    M.use(sys.argv[1])
    for k in sys.argv[2:] or ALL: ALL[k]()
