#!/usr/bin/env python3
"""Sleeping Beauty asleep: she, her nightdress, the pillow that gives under her head and the blanket that lies over her, all in the measure
of her bed (x across it, + the side she looks to; y up from the floor; z from the head of the bed to its foot). Writes public/a/beauty.bin.
   python3 tools/bake/beauty.py <checkout of github.com/makehumancommunity/makehuman>      needs numpy and scipy
Body: MakeHuman's base mesh, morphs, skeleton and weights (CC0). Lashes, brows, hair and cloth are made here."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.ndimage import gaussian_filter, grey_closing, map_coordinates, minimum_filter
from scipy.spatial import cKDTree
import mhfig as M
from mhfig import noise, ss, Mesh, join
from anomfig import tone, fat, lipmask, H, OUT
from pack import save as put
R = np.random.default_rng(11); BED = .57
unit = lambda a: np.asarray(a, float) / max(np.linalg.norm(a), 1e-12)
def rot(axis, a): x, y, z = unit(axis); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def frame(d, n): d = unit(d); n = unit(np.asarray(n) - d * np.dot(n, d)); return np.stack([d, n, np.cross(d, n)], 1)
FACE = {'head/head-oval': .55, 'cheek/l-cheek-bones-incr': .45, 'cheek/r-cheek-bones-incr': .45, 'cheek/l-cheek-volume-decr': .15, 'cheek/r-cheek-volume-decr': .15, 'chin/chin-width-decr': .35, 'chin/chin-triangle': .25, 'chin/chin-bones-decr': .3, 'nose/nose-scale-horiz-decr': .35, 'nose/nose-hump-decr': .3, 'nose/nose-point-width-decr': .4, 'nose/nose-point-up': .25, 'nose/nose-flaring-decr': .3,
        'mouth/mouth-upperlip-volume-incr': .55, 'mouth/mouth-lowerlip-volume-incr': .45, 'mouth/mouth-cupidsbow-incr': .35, 'mouth/mouth-scale-horiz-decr': .1, 'mouth/mouth-angles-up': .15, 'neck/neck-scale-horiz-decr': .35, 'neck/neck-scale-depth-decr': .2, 'eyes/l-eye-scale-incr': .35, 'eyes/r-eye-scale-incr': .35, 'forehead/forehead-scale-vert-decr': .1}
def build():
    mix = M.human('female', 'young', **{'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions': .8}, **M.expr(eye_left_closure=1, eye_right_closure=1, mouth_open=.015), **FACE)
    v = M.shape(mix); names = list(M.BO); par = {n: M.BO[n]['parent'] for n in names}; J = {n: v[M.JO[M.BO[n]['head']]].mean(0) for n in names}
    W = np.zeros((len(v), len(names))); ix = {n: i for i, n in enumerate(names)}
    for b, L in M.WT.items(): a = np.array(L); np.add.at(W, (a[:, 0].astype(int), ix[b]), a[:, 1])
    W[W.sum(1) == 0, ix['root']] = 1; W /= W.sum(1, keepdims=True); return v, W, names, par, J, ix
class Pose:
    """turns: bone -> rotation about the axes of the standing body, passed on to everything that hangs from it"""
    def __init__(s, v, W, names, par, J, ix): s.v, s.W, s.n, s.par, s.J, s.ix = v, W, names, par, J, ix; s.T = {}
    def solve(s, B, at):
        s.G = {}; s.O = {}
        def go(b):
            if b in s.G: return
            p = s.par[b]
            if p is None: s.G[b] = B @ s.T.get(b, np.eye(3)); s.O[b] = np.asarray(at, float); return
            go(p); s.O[b] = s.O[p] + s.G[p] @ (s.J[b] - s.J[p]); s.G[b] = s.G[p] @ s.T.get(b, np.eye(3))
        for b in s.n: go(b)
    def world(s, b, R_): s.T[b] = s.G[s.par[b]].T @ R_ # so that this bone ends up turned like that in the bed
    def skin(s, v=None):
        v = s.v if v is None else v; out = np.zeros_like(v)
        for b, i in s.ix.items():
            w = s.W[:, i]; k = w > 0
            if k.any(): out[k] += w[k, None] * ((v[k] - s.J[b]) @ s.G[b].T + s.O[b])
        return out
    # an arm by where the wrist goes, which way the elbow points, and how the hand lies (where the fingers point, where the palm faces)
    def arm(s, S, wrist, elbow, fingers, palm, B, at, curl=(.25, .3, .2), spread=0):
        J = s.J; U, E, Wr = 'upperarm01' + S, 'lowerarm01' + S, 'wrist' + S; a, e, w = J[U], J[E], J[Wr]; l1, l2 = np.linalg.norm(e - a), np.linalg.norm(w - e); s.solve(B, at); A = s.O[U]; D = np.asarray(wrist, float) - A; L = min(np.linalg.norm(D), (l1 + l2) * .995); d = unit(D); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); h = np.asarray(elbow, float); h = unit(h - d * np.dot(h, d)); El = A + d * l1 * c + h * l1 * np.sqrt(max(0, 1 - c * c)); Wp = A + d * L
        n0 = np.cross(e - a, [0, 0, 1.]); n1 = np.cross(El - A, Wp - El); RU = frame(El - A, n1) @ frame(e - a, n0).T; RF = frame(Wp - El, n1) @ frame(w - e, n0).T
        f0 = J['finger3-1' + S] - w; pn = np.cross(J['finger2-1' + S] - w, J['finger5-1' + S] - w); pn = pn * (1 if pn[1] < 0 else -1); RH = frame(fingers, palm) @ frame(f0, pn).T
        # the hand's turn about the forearm is shared out along it
        q = RF.T @ RH; ax = unit(w - e); tw = 2 * np.arctan2(np.dot([q[2, 1] - q[1, 2], q[0, 2] - q[2, 0], q[1, 0] - q[0, 1]], ax) / 2, 1 + (np.trace(q) - 1) / 2) if np.trace(q) > -.99 else np.pi; tw = (tw + np.pi) % (2 * np.pi) - np.pi; print('arm', S, 'twist', round(tw, 2), 'reach', round(np.linalg.norm(D) / (l1 + l2), 2))
        s.world(U, RU); s.solve(B, at); s.world(E, RF @ rot(ax, tw * .3)); s.solve(B, at); s.world('lowerarm02' + S, RF @ rot(ax, tw * .75)); s.solve(B, at); s.world(Wr, RH); s.solve(B, at)
        for i in range(1, 6):
            for k in (1, 2, 3):
                b = f'finger{i}-{k}{S}'; nx = f'finger{i}-{k + 1}{S}'; dr = J[nx] - J[b] if k < 3 else J[b] - J[f'finger{i}-{k - 1}{S}']; axb = np.cross(dr, pn) if i > 1 else np.cross(dr, unit(J['finger3-1' + S] - w) * .3 + unit(pn)); s.T[b] = rot(axb, curl[k - 1] * (.45 if i == 1 else .8 + .13 * i) + (.02 * i))
        s.solve(B, at)
def bump(m, f, a, seed=0): return fat(m, (noise(m.p, f, seed) - .5) * a)
def cavity(m, k=60, lo=.45): # folds and hollows are darker, and redder
    e = m.edges(); q = np.zeros_like(m.p); d = np.zeros(len(m.p))
    for a, b in ((0, 1), (1, 0)): np.add.at(q, e[:, a], m.p[e[:, b]]); np.add.at(d, e[:, a], 1)
    c = ((q / np.maximum(d, 1)[:, None] - m.p) * m.normals()).sum(1) / np.sqrt(np.bincount(e.ravel(), np.linalg.norm(m.p[e[:, 0]] - m.p[e[:, 1]], axis=1).repeat(2), len(m.p)) / np.maximum(np.bincount(e.ravel(), minlength=len(m.p)), 1)); s = np.clip(1 - np.maximum(c, 0) * k, lo, 1); return s
def ribbons(P, N, wid, col, jitter=.0): # P, N: strands x points x 3
    n, k = P.shape[:2]; T = np.gradient(P, axis=1); T /= np.maximum(np.linalg.norm(T, axis=2, keepdims=True), 1e-9); N = N - T * (N * T).sum(2, keepdims=True); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); a = (R.random((n, 1, 1)) - .5) * jitter; S = np.cross(T, N); S2 = S * np.cos(a) + N * np.sin(a); w = np.broadcast_to(np.asarray(wid)[..., None], (n, k, 1)) / 2
    V = np.stack([P - S2 * w, P + S2 * w], 2).reshape(-1, 3); nn = np.stack([N - S * .35, N + S * .35], 2).reshape(-1, 3); i = (np.arange(n)[:, None] * k + np.arange(k - 1)[None]).ravel() * 2; f = np.stack([i, i + 1, i + 3, i + 2], 1); m = Mesh(V, f, np.zeros((len(V), 1))); m.c = np.repeat(np.broadcast_to(col, (n, k, 3)).reshape(-1, 3), 2, 0); m.nn = nn / np.linalg.norm(nn, axis=1, keepdims=True); return m
def spline(C, n): # Catmull-Rom through C (points x 3), n points
    C = np.asarray(C, float); C = np.concatenate([[2 * C[0] - C[1]], C, [2 * C[-1] - C[-2]]]); u = np.linspace(0, len(C) - 3 - 1e-9, n); i = u.astype(int); t = (u - i)[:, None]; a, b, c, d = C[i], C[i + 1], C[i + 2], C[i + 3]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
class Field: # heights over the bed
    def __init__(s, x0=-1.05, x1=1.05, z0=-.1, z1=2.3, st=.01): s.x0, s.z0, s.st = x0, z0, st; s.X, s.Z = np.meshgrid(np.arange(x0, x1, st), np.arange(z0, z1, st), indexing='ij'); s.h = np.where((abs(s.X) < .70) & (s.Z > .07) & (s.Z < 2.05), BED, 0.)
    def add(s, p): i = ((p[:, 0] - s.x0) / s.st + .5).astype(int); j = ((p[:, 2] - s.z0) / s.st + .5).astype(int); k = (i >= 0) & (j >= 0) & (i < s.h.shape[0]) & (j < s.h.shape[1]); g = np.zeros_like(s.h); np.maximum.at(g, (i[k], j[k]), p[k, 1]); g = grey_closing(g, 5); s.h = np.maximum(s.h, g); return s
    def at(s, x, z, h=None): x, z = np.atleast_1d(x), np.atleast_1d(z); return map_coordinates(s.h if h is None else h, [(np.asarray(x) - s.x0) / s.st, (np.asarray(z) - s.z0) / s.st], order=1, mode='nearest')
def tent(h, slope, n=32): # cloth does not follow a steep side: it hangs in a slope from whatever is highest near by
    o = h.copy(); a = np.arange(-n, n + 1); f = np.sqrt(a[:, None] ** 2 + a[None] ** 2) * .01 * slope
    from scipy.ndimage import grey_dilation
    return np.maximum(o, grey_dilation(h, structure=-f) * (h > 0))
def clip(m, g): # keep what lies where g > 0, cut cleanly along g = 0
    f = m.tri(); P, Wt, U_, C_ = [list(a) for a in (m.p, m.w, m.uv, m.c)]; out = []; made = {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in made: t = g[k[0]] / (g[k[0]] - g[k[1]]); made[k] = len(P); [L.append(L[k[0]] * (1 - t) + L[k[1]] * t) for L in (P, Wt, U_, C_)]
        return made[k]
    for t in f:
        q = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if g[a] > 0: q.append(a)
            if (g[a] > 0) != (g[b] > 0): q.append(cut(a, b))
        for i in range(1, len(q) - 1): out.append([q[0], q[i], q[i + 1]])
    f = np.array(out); u, i = np.unique(f, return_inverse=True); r = Mesh(np.array(P)[u], i.reshape(-1, 3), np.array(Wt)[u], np.array(U_)[u]); r.c = np.array(C_)[u]; r.rim = np.isin(u, list(made.values())); return r
def drape(F, x, z, slack=1.075, steps=700): # a cloth of balls and threads let fall on F
    nx, nz = len(x), len(z); P = np.stack(list(np.meshgrid(x, z, indexing='ij')) + [np.zeros((nx, nz))], 2)[..., [0, 2, 1]]; r0 = P.copy(); P[..., 1] = F.h.max() + .03; P[..., 0] *= .86; P[..., 1] += (noise(r0, 7, 3) - .5) * .09; V = np.zeros_like(P); dx, dz = (x[1] - x[0]) * slack, (z[1] - z[0]) * slack; dg = np.hypot(dx, dz)
    links = [((slice(1, None), slice(None)), (slice(None, -1), slice(None)), dx, 1), ((slice(None), slice(1, None)), (slice(None), slice(None, -1)), dz, 1), ((slice(1, None), slice(1, None)), (slice(None, -1), slice(None, -1)), dg, .5), ((slice(1, None), slice(None, -1)), (slice(None, -1), slice(1, None)), dg, .5), ((slice(2, None), slice(None)), (slice(None, -2), slice(None)), 2 * dx, .10), ((slice(None), slice(2, None)), (slice(None), slice(None, -2)), 2 * dz, .10)]
    for it in range(steps):
        Q = P.copy(); V = V * .97; V[..., 1] -= .0006; P = P + np.clip(V, -.01, .01)
        for _ in range(6):
            C = np.zeros_like(P); n = np.zeros(P.shape[:2] + (1,))
            for a, b, L, k in links: d = P[a] - P[b]; l = np.linalg.norm(d, axis=2, keepdims=True); c = d * (1 - L / np.maximum(l, 1e-9)) * .5 * k; c = np.where(l < L, c * .35, c); C[a] -= c; C[b] += c; n[a] += k; n[b] += k
            P = P + C / np.maximum(n, 1) * 1.6; h = F.at(P[..., 0], P[..., 2]) + .008; low = h - P[..., 1]; side = (abs(P[..., 0]) < .72) & (low > .06) & (abs(P[..., 0]) > .64) & (P[..., 1] < BED - .03); P[..., 0] = np.where(side, np.sign(P[..., 0]) * .722, P[..., 0]); P[..., 1] = np.where(~side & (low > 0), h, P[..., 1])
        V = P - Q; on = P[..., 1] < F.at(P[..., 0], P[..., 2]) + .010; V[on] *= .3
    return P
def grid(P): nx, nz = P.shape[:2]; i = (np.arange(nx - 1)[:, None] * nz + np.arange(nz - 1)[None]).ravel(); return Mesh(P.reshape(-1, 3), np.stack([i, i + 1, i + nz + 1, i + nz], 1), np.zeros((nx * nz, 1)))
def main(root):
    M.use(root); v, W, names, par, J, ix = build(); P = Pose(v, W, names, par, J, ix); T = P.T
    # ---- how she lies: on her side, turned a little on her back, her knees drawn up; the shoulders less turned than the hips, the head less again
    base = lambda a: np.stack([[np.sin(a), -np.cos(a), 0], [0, 0, -1], [np.cos(a), np.sin(a), 0]], 1) # the standing body's left, up and front, in the bed
    hip, tw = .30, .34; B = base(hip); X, Y = np.eye(3)[0], np.eye(3)[1]
    for b in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01'): T[b] = rot(X, .05) @ rot(Y, -tw / 5)
    for b in ('neck01', 'neck02', 'neck03', 'head'): T[b] = rot(X, .035) @ rot(Y, -.045) @ rot([0, 0, 1], -.035)
    T['upperleg01.L'] = rot(X, -.75); T['lowerleg01.L'] = rot(X, 1.05); T['upperleg01.R'] = rot(Y, .30) @ rot([0, 0, 1], .25) @ rot(X, -1.0); T['lowerleg01.R'] = rot(X, 1.35); T['foot.L'] = T['foot.R'] = rot(X, .5); T['clavicle.R'] = rot(Y, .10); T['clavicle.L'] = rot(Y, -.22)
    trunk = W[:, [ix[b] for b in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'root', 'pelvis.L', 'pelvis.R', 'upperleg01.L')]].sum(1) > .8; body = np.zeros(len(v), bool); body[np.unique(M.F[M.GRP == 'body'])] = True
    at = np.zeros(3); P.solve(B, at); p = P.skin(); at[1] = BED - .028 - np.percentile(p[trunk & body, 1], .3); at[2] = .235 - p[body, 2].min(); at[0] = .10 - P.O['head'][0]; P.solve(B, at)
    print('head', P.O['head'], 'shoulders', P.O['upperarm01.L'], P.O['upperarm01.R'], 'hips', P.O['root'], 'foot', P.O['foot.R'], 'knees', P.O['lowerleg01.L'], P.O['lowerleg01.R'])
    armw = lambda S: W[:, [ix[b] for b in names if b.endswith(S) and b.startswith(('upperarm', 'lowerarm', 'wrist', 'meta', 'finger'))]].sum(1)
    aL, aR = armw('.L'), armw('.R'); hd = P.O['head']; sL, sR = P.O['upperarm01.L'], P.O['upperarm01.R']
    P.arm('.L', [hd[0] + .235, hd[1] - .035, hd[2] + .075], [.5, -.6, .8], [-.12, .02, -1], [-.45, .9, .1], B, at, (.40, .45, .28))
    fin = lambda w, S, *more: w[:, [ix[b] for b in names if b.endswith(S) and b.startswith(('wrist', 'meta', 'finger') + more)]].sum(1); hy = hd[1] - .035; p = P.skin(); rest_ = p[(W[:, [ix[b] for b in names if b.startswith(('head', 'neck03'))]].sum(1) > .5) & body, 1].min() + .036
    for _ in range(4): q = p[(fin(W, '.L') > .6) & body]; hy -= np.percentile(q[:, 1], 6) - (rest_ - .010); P.arm('.L', [hd[0] + .215, hy, hd[2] + .085], [.5, -.6, .8], [-.22, .03, -1], [-.40, .92, .1], B, at, (.36, .40, .24)); p = P.skin()
    # ---- the blanket, over all of her but the arms
    p = P.skin(); tig = np.unique(M.F[M.GRP == 'helper-tights']); cov = (body | np.isin(np.arange(len(v)), tig)) & (aL < .25) & (aR < .25); top = P.O['upperarm01.R'][2] + .075; F = Field().add(p[cov & (p[:, 2] > top - .04)]); F.h = np.where(F.Z < top + .02, np.maximum(F.h, 0), F.h); F.h = gaussian_filter(F.h, 1.2); print('blanket from', round(top, 3), 'chest', [round(float(F.at(q, .80)[0]), 3) for q in (-.3, -.1, 0, .1, .3)])
    F.h = np.maximum(gaussian_filter(tent(F.h, 1.2), 1.6), F.h + .003)
    x = np.linspace(-1.04, 1.04, 106); z = np.linspace(top, 2.12, 74); C = drape(F, x, z); G2 = Field(); cl = C.reshape(-1, 3); fine = np.stack([map_coordinates(C[..., k], np.meshgrid(np.linspace(0, 105, 520), np.linspace(0, 73, 360), indexing='ij'), order=1).ravel() for k in range(3)], 1); G2.add(fine)
    # the upper arm and hand lie on it
    wr = [sR[0] + .20, 0, sR[2] + .30]; y = G2.at(wr[0], wr[2])[0] + .035
    for _ in range(3): P.arm('.R', [wr[0], y, wr[2]], [.55, .75, .35], [.75, -.15, .55], [-.1, -1, -.05], B, at, (.20, .28, .16)); p = P.skin(); q = p[(W[:, [ix[b] for b in names if b.endswith('.R') and b.startswith(('wrist', 'meta', 'finger'))]].sum(1) > .5) & body]; y -= np.percentile(q[:, 1] - G2.at(q[:, 0], q[:, 2]), 4) + .004
    low = Field(); low.h[:] = 9; q = M.piece(p, W, 'body'); q.split(1); arm = q.w[:, [ix[b] for b in names if b.endswith('.R') and b.startswith(('upperarm', 'lowerarm', 'wrist', 'meta', 'finger'))]].sum(1) > .5; a = q.p[arm]; i = ((a[:, 0] - low.x0) / .01 + .5).astype(int); j = ((a[:, 2] - low.z0) / .01 + .5).astype(int); np.minimum.at(low.h, (i, j), a[:, 1]); low.h = minimum_filter(low.h, 3); under = low.at(C[..., 0], C[..., 2]) - .004; press = np.where(under < 5, np.minimum(0, under - C[..., 1]), 0); press = np.minimum(gaussian_filter(press, 1.3), press); C[..., 1] = np.maximum(C[..., 1] + press, np.where(abs(C[..., 0]) < .70, F.at(C[..., 0], C[..., 2]) + .003, -9))
    # ---- skin
    G = list(ix); sel = lambda w, f, *pre: w[:, [ix[b] for b in names if b.startswith(pre)]].sum(1)[f].mean(1); pale = H(0xd9b49f); m = M.piece(p, W, 'body'); m0 = M.piece(v, W, 'body'); rest = m0.p; lip = lipmask(None)[m.src]; m.uv = rest.copy(); m.a = lip * 100; c = rest[m.f].mean(1); keep = (c[:, 1] > J['spine02'][1] - .02) | (sel(W[m.src], m.f, 'lowerarm', 'wrist', 'meta', 'finger', 'upperarm') > .4); m.keep(keep); m.split(1); r = m.uv; hands_ = m.w[:, [ix[b] for b in names if b.startswith(('wrist', 'meta', 'finger'))]].sum(1); lp = np.clip(m.a / 100, 0, 1); hw = m.w[:, [ix[b] for b in names if b.startswith('finger') and '-3' in b]].sum(1)
    eL, eR = J['eye.L'], J['eye.R']; mouth = v[np.unique(M.F[np.isin(M.GRP, ['helper-lower-teeth', 'helper-upper-teeth'])])].mean(0); nose = rest[np.argmax(np.where(abs(rest[:, 0]) < .01, rest[:, 2], -9))]; print('eye', eL, 'mouth', mouth, 'nose', nose); face = m.w[:, [ix[b] for b in names if b.startswith(('head', 'jaw', 'special', 'levator', 'oculi', 'orbic', 'oris', 'risor', 'tempor', 'tongue', 'eye'))]].sum(1)
    tone(m, pale, .05, 22); g = lambda c, s: np.exp(-(((r - c) / s) ** 2).sum(1))[:, None]; blush = sum(g([sx * .042, nose[1] + .006, nose[2] - .035], [.020, .017, .03]) for sx in (1, -1)); m.c *= 1 - blush * [.01, .10, .085]; m.c *= 1 - g(nose, [.012, .010, .014]) * [.0, .10, .09]; lids = sum(g(e + [0, -.002, .012], [.017, .008, .02]) for e in (eL, eR)); m.c *= 1 - lids * [.04, .13, .10]; m.c *= (1 - ss(.25, .8, lp)[:, None] * .82) + ss(.25, .8, lp)[:, None] * .82 * np.array(H(0xb8635f)) / pale
    m.c *= (1 - (1 - cavity(m, 45, .5)) * (1 - .55 * hands_))[:, None] ** np.array([.75, 1.15, 1.2]); m.c = np.clip(m.c, 0, 1); m.a = np.clip(128 + 110 * ss(.3, .75, lp), 0, 255); m.p[:, 1] = np.where((m.p[:, 1] < BED + .004) & (face < .5), BED + .004 - .15 * (BED + .004 - m.p[:, 1]), m.p[:, 1])
    parts = {}; # ---- the pillow
    hv = m.p[face > .6]; hr = r[face > .6]; Hm = P.G['head']; toBed = lambda q: (np.asarray(q) - J['head']) @ Hm.T + P.O['head']; lo = hv[:, 1].min(); PT = lo + .036; PC = np.array([hd[0] - .015, 0, .335]); print('pillow top', round(PT, 3), 'thick', round(PT - BED, 3))
    u = np.linspace(-1, 1, 61); w_ = np.linspace(-1, 1, 41); U_, V_ = np.meshgrid(u, w_, indexing='ij'); pin = lambda a, b: 1 - .07 * (1 - b ** 2) * abs(a) ** 3; px = PC[0] + U_ * .36 * pin(U_, V_); pz = PC[2] + V_ * .235 * pin(V_, U_); th = ((1 - abs(U_) ** 3.2) * (1 - abs(V_) ** 3.2)) ** .42; ht = PT - BED; yt = BED + ht * .42 + ht * .58 * th + (noise(np.stack([px, px * 0, pz], 2), 9, 4) - .5) * .012 * th
    hv = np.concatenate([hv, m.p[(m.w[:, [ix[b] for b in names if b.endswith('.L') and b.startswith(('lowerarm', 'wrist', 'meta', 'finger'))]].sum(1) > .5)]]); low = cKDTree(hv[:, [0, 2]][hv[:, 1] < lo + .06]); dd, ii = low.query(np.stack([px, pz], 2).reshape(-1, 2), k=12); hy = hv[hv[:, 1] < lo + .06][:, 1]; dent = (hy[ii] + 1.1 * np.maximum(dd - .004, 0) + 6 * np.maximum(dd - .004, 0) ** 2).min(1).reshape(px.shape) - .002; ang = np.arctan2(pz - hd[2], px - hd[0]); dist = np.hypot(px - hd[0], pz - hd[2]); wr_ = np.sin(ang * 13 + 3 * noise(np.stack([px, px * 0, pz], 2), 6, 2)) * .0035 * np.exp(-((dist - .15) / .05) ** 2); y0 = np.minimum(yt + wr_ * th, dent); y0 = np.minimum(gaussian_filter(y0, .8), dent + .002)
    topm = grid(np.stack([px, y0, pz], 2)); yb = BED + ht * .42 - ht * .40 * th; bot = grid(np.stack([px, np.maximum(yb, BED + .002), pz], 2)); bot.f = bot.f[:, ::-1]; pil = join(topm, bot); tone(pil, H(0xe0d9c9), .05, 10); PH = lambda x, z: np.where((abs(x - PC[0]) < .355) & (abs(z - PC[2]) < .23), map_coordinates(y0, [((x - PC[0]) / .36 + 1) * 30, ((z - PC[2]) / .235 + 1) * 20], order=1, mode='nearest'), BED)
    # ---- lashes and brows
    hair = H(0x4a2f1e); sk = cKDTree(r[face > .5]); fr = r[face > .5]; fn = m0.normals(); n_all = m.normals(); fp = m.p[face > .5]; fnB = n_all[face > .5]
    def onskin(q, up=.0): d, i = sk.query(q, k=4); w = 1 / (d + 1e-5); w /= w.sum(1, keepdims=True); return (fp[i] * w[..., None]).sum(1) + (fnB[i] * w[..., None]).sum(1) * up, unit_(fnB[i][:, 0])
    unit_ = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); lash = []; brow = []
    for s, e in ((1, eL), (-1, eR)):
        S = 'l' if s > 0 else 'r'; rr = []
        L = v[np.unique(M.F[M.GRP == f'helper-{S}-eyelashes-1'])] - e; L[:, 0] *= s; q = np.linspace(-.0125, .0150, 9); line = []
        for a in q: k = L[abs(L[:, 0] - a) < .0028]; line.append(k[np.argmax(k[:, 2])] if len(k) else [np.nan] * 3)
        line = np.array(line); print('lash tips', S, line[[0, 4, 8]]); rr = line
        n = 96; t = np.sort((np.arange(96) + R.random(96) * .8) / 96); base_ = np.stack([np.interp(t, np.linspace(0, 1, 9), rr[:, k]) for k in range(3)], 1); base_[:, 0] *= s; rt, nr = onskin(base_ + e, .0003); out = np.stack([s * (t - .42) * .9, np.full(n, -.55), np.full(n, 1.)], 1); out = unit_(out + R.normal(0, .055, (n, 3))) @ Hm.T; dn = (np.array([0, -1, 0]) @ Hm.T); ln = (.0056 + .0040 * ss(.2, .85, t)) * (1 - .55 * ss(.9, 1, t)) * R.uniform(.75, 1.1, n); g_ = np.linspace(0, 1, 6)
        lash.append(ribbons(rt[:, None] + (out[:, None] * g_[None, :, None] + dn * (.42 * np.sin(g_ * 2.0) ** 1)[None, :, None] * .8 - dn * (.55 * g_ ** 2)[None, :, None]) * ln[:, None, None], np.repeat(nr[:, None], 6, 1), np.broadcast_to(.00036 * (1 - .75 * g_), (n, 6)), H(0x2b1d15), .6))
        n = 380; t = R.random(n) ** .9; arch = np.stack([s * (-.0165 + .044 * t), .0195 + .0075 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi * .62) - .0075 * ss(.62, 1, t), np.full(n, .02)], 1); thick = .0030 * (1 - .72 * ss(.45, 1, t)) * ss(-.12, .10, t); arch[:, 1] += (R.random(n) - .5) * 2 * thick; ln = R.uniform(.0055, .0085, n) * (1 - .3 * t); d = np.stack([s * (.35 + .8 * t), .95 - 1.25 * t + (-.4) * (arch[:, 1] > .025), t * 0], 1); d = unit_(d + R.normal(0, .12, (n, 3)) * [1, 1, 0]); g_ = np.linspace(0, 1, 4); Q = e + arch[:, None] + d[:, None] * (g_[None, :, None] * ln[:, None, None]); Q[..., 2] = 0
        zt = cKDTree(fr[fr[:, 2] > e[2] - .02][:, :2]); zi = zt.query(Q[..., :2].reshape(-1, 2))[1]; Q[..., 2] = fr[fr[:, 2] > e[2] - .02][zi, 2].reshape(n, 4); A_, Nn = onskin(Q.reshape(-1, 3), .0004); A_ += Nn * np.tile(.0007 * np.sin(g_ * np.pi) , n)[:, None]; brow.append(ribbons(A_.reshape(n, 4, 3), Nn.reshape(n, 4, 3), np.broadcast_to(.00028 * (1 - .7 * g_), (n, 4)) * (.5 + .5 * ss(0, .22, t))[:, None], H(0x6b4a37) * R.uniform(.8, 1.15, (n, 1, 1)), .5))
        d2 = (r - e) * [s, 1, 1]; tt = (d2[:, 0] + .0165) / .044; ya = .0195 + .0075 * np.sin(np.clip(tt * 1.25, 0, 1) * np.pi * .62) - .0075 * ss(.62, 1, tt); wd = .0042 * (1 - .6 * ss(.45, 1, tt)); k = np.exp(-((d2[:, 1] - ya) / wd) ** 2) * ss(-.08, .10, tt) * ss(1.08, .9, tt) * (d2[:, 2] > -.02) * (face > .5); m.c *= 1 - k[:, None] * np.array([.40, .50, .54])
    # ---- hair: drawn back over the skull to the nape, then loose over the pillow
    c0 = np.array([0, eL[1] + .030, eL[2] - .088]); d = hr - c0; rad = np.linalg.norm(d, axis=1); dirs = d / rad[:, None]; kt = cKDTree(dirs)
    def skull(D): q, i = kt.query(D, k=10); w = np.exp(-(q / .09) ** 2) + 1e-6; return (rad[i] * w).sum(1) / w.sum(1)
    line0 = lambda ph: np.interp(ph, np.radians([0, 25, 45, 62, 76, 86, 100, 118, 135, 160, 180]), [.0655, .0640, .0555, .0400, .0120, -.004, .030, .004, -.030, -.055, -.060])
    line = lambda ph: sum(line0(abs(ph + k_)) for k_ in np.linspace(-.24, .24, 9)) / 9 # no corners in the hairline
    az = lambda q: np.arctan2(abs(q[:, 0]), q[:, 2] - c0[2]); hl = lambda q: q[:, 1] - eL[1] - line(az(q)); top_ = (face > .3); k = top_ & (hl(r) > 0) ; m.c = np.where((top_[:, None]), m.c * (1 - ss(-.004, .010, hl(r))[:, None] * .86) + hair * .55 * ss(-.004, .010, hl(r))[:, None] * .86, m.c)
    PART = .013; sd_ = lambda D: np.where(D[:, 0] * .095 > PART * np.clip(D[:, 1] * 1.6, 0, 1), 1., -1.); sr = lambda q: q + 0
    def way_(D): # the middle of the way of a strand that grows at D
        s_ = sd_(D); f_ = np.clip(D[:, 2] * 1.1 + .15, 0, 1); a_ = np.clip(abs(D[:, 0]), 0, 1); return unit_(np.stack([s_ * (.80 + .22 * f_), .34 - .30 * a_ - .16 * f_, -.62 + .86 * f_ * (1 - .75 * a_ ** 2)], 1))
    def thick_(D): q = c0 + D * skull(D)[:, None]; h = hl(q); g_ = np.exp(-((D[:, 0] * .095 - PART) / .0030) ** 2) * ss(.25, .55, D[:, 1]) * ss(-.35, .0, D[:, 2]); return (.0008 + .0125 * ss(0, .040, h) * (.80 + .4 * noise(D * [1, 1, .4], 7, 9))) * (1 - .22 * g_)
    fc = m.f; ce = r[fc].mean(1); ar = np.linalg.norm(np.cross(r[fc[:, 1]] - r[fc[:, 0]], r[fc[:, 2]] - r[fc[:, 0]]), axis=1); ok = (face[fc].mean(1) > .5) & (hl(ce) + (noise(ce, 90, 4) - .5) * .015 > .001) & (np.linalg.norm(ce - c0, axis=1) > .07); pr = ar * ok * (1 + 3.0 * np.exp(-(hl(ce) / .012) ** 2)) * (1 + 1.6 * np.exp(-((ce[:, 0] - PART) / .010) ** 2) * (ce[:, 2] > c0[2] - .02)); n = 3600; pickf = R.choice(len(fc), n, p=pr / pr.sum()); bw = R.dirichlet([1, 1, 1, 1], n); root_ = (r[fc[pickf]] * bw[..., None]).sum(1); edge = np.exp(-(hl(root_) / .012) ** 2)
    Gd = unit([0, -.052, -.085]); D0 = unit_(root_ - c0); K = 10; t = np.linspace(0, 1, K); om = np.arccos(np.clip(D0 @ Gd, -1, .9999)); Md = way_(D0); Md = unit_(Md + R.normal(0, .030, (n, 3))); off = np.stack([sd_(D0) * R.uniform(.05, 1, n), np.clip((root_[:, 1] - eL[1]) / .10, -1, 1.2)], 1); lay = R.random(n); P0 = np.zeros((n, K, 3)); N0 = np.zeros((n, K, 3))
    for i, a in enumerate(t): Di = unit_((1 - a) ** 2 * D0 + 2 * a * (1 - a) * Md + a * a * Gd); Di = unit_(Di + np.stack([off[:, 0] * .30, off[:, 1] * .20, off[:, 0] * 0], 1) * ss(.45, 1, a) + np.stack([0 * lay, np.sin(a * 7 + off[:, 1] * 3) * .010, 0 * lay], 1) * np.sin(np.pi * a)); rr = skull(Di); lift = .0004 + thick_(Di) + .0004 + .0032 * lay * ss(.0, .3, a) + .0008 * np.sin(a * 9 + lay * 40) * ss(.1, .4, a); P0[:, i] = c0 + Di * (rr + lift)[:, None]; N0[:, i] = Di
    lock = noise(np.stack([D0[:, 0] * 1.2, D0[:, 2], D0[:, 1] * .4], 1), 16, 5); sh = R.uniform(.72, 1.22, n) * (.62 + .76 * lock); fade = (edge * .22)[:, None, None] * ss(.16, 0, t)[None, :, None]; col = np.clip(hair[None, None] * sh[:, None, None] * (1 + .25 * t[None, :, None] * [1, .8, .6]), 0, 1) * (1 - fade) + pale * .7 * fade; wd = np.broadcast_to(np.interp(t, [0, .12, .5, 1], [.22, .8, 1, 1]) * .0021, (n, K)) * (1 - .45 * edge[:, None]); scalp = ribbons(toBed(P0.reshape(-1, 3)).reshape(P0.shape), (N0.reshape(-1, 3) @ Hm.T).reshape(N0.shape), wd, col, .45)
    # locks that have come loose: from the parting over the temple and past the ear, thinning to a point
    nl = 9; ns = 40; tl = np.linspace(0, 1, 14); LK = []; LN = []; LC = []; LW = []
    for s_ in (1, -1):
        for q in range(nl):
            u = q / (nl - 1); a0 = R.normal(0, .02, 3); C_ = np.array([[s_ * (.16 + .30 * u), .86 - .10 * u, .56 - .34 * u], [s_ * (.66 + .06 * u), .52 - .02 * u, .66 - .44 * u], [s_ * .90, .12, .58 - .50 * u], [s_ * .90, -.30, .44 - .54 * u], [s_ * (.78 - .1 * u), -.66, .22 - .58 * u], [s_ * (.52 - .2 * u), -.86, -.10 - .46 * u]]) + a0; way3 = spline(C_, 14); wv = np.sin(tl * 7 + q * 1.7) * .035; o_ = R.normal(0, 1, (ns, 2)); ln_ = R.uniform(.62, 1, ns) if q else R.uniform(.45, .8, ns)
            for z_ in range(ns): tt = tl * ln_[z_]; Dl = np.stack([np.interp(tt, tl, way3[:, k]) for k in range(3)], 1); spread = (.026 + .030 * u) * (1 - .45 * tl); Dl[:, 2] += wv + o_[z_, 0] * spread; Dl[:, 1] += o_[z_, 1] * spread * .4; Dl = unit_(Dl); up = np.maximum(thick_(Dl), .0016) + .0006 + .0045 * np.exp(-(o_[z_, 0]) ** 2) * np.sin(np.pi * np.clip(tl, .02, 1)) ** .6 * R.uniform(.5, 1); LK.append(c0 + Dl * (skull(Dl) + up)[:, None]); LN.append(Dl); LW.append(np.interp(tl, [0, .1, .6, 1], [.3, .9, .9, .15]) * .0017); LC.append(np.clip(hair[None] * R.uniform(.75, 1.25) * (1 + .3 * tl[:, None] * [1, .8, .6]), 0, 1))
    LK, LN = np.stack(LK), np.stack(LN); locks = ribbons(toBed(LK.reshape(-1, 3)).reshape(LK.shape), (LN.reshape(-1, 3) @ Hm.T).reshape(LN.shape), np.stack(LW), np.stack(LC), .5)
    # under the strands the hair is a closed, smooth shape: no skin between them and no loose ends against the light
    cap = m0.copy(); cap.uv = rest.copy(); cap.split(2); cq = cap.uv; cf = cap.w[:, [ix[b] for b in names if b.startswith(('head', 'jaw', 'special', 'levator', 'oculi', 'orbic', 'oris', 'risor', 'tempor', 'tongue', 'eye'))]].sum(1); cd = cq - c0; ch = hl(cq); cap.keep(((cf[cap.f].mean(1) > .5) & (ch[cap.f].min(1) > .0045) & (np.linalg.norm(cd, axis=1)[cap.f].min(1) > .07))); cq = cap.uv; cD = unit_(cq - c0); cap.p = toBed(c0 + cD * (skull(cD) + thick_(cD) - .0006)[:, None]); cs = noise(np.stack([cD[:, 0] * 1.2, cD[:, 2], cD[:, 1] * .4], 1), 16, 5); cap.c = np.clip(hair[None] * (.62 + .60 * cs)[:, None], 0, 1); cap.nn = None; print('cap', len(cap.f))
    # fine short hairs along the hairline
    ed_ = (face[fc].mean(1) > .5) & (abs(hl(ce) + .0015) < .0065) & (az(ce) < 1.75) & (np.linalg.norm(ce - c0, axis=1) > .07); n3 = 760; pk = R.choice(len(fc), n3, p=ar * ed_ / (ar * ed_).sum()); q0 = (r[fc[pk]] * R.dirichlet([1, 1, 1, 1], n3)[..., None]).sum(1); d0 = unit_(q0 - c0); md = way_(d0); go = unit_(md - d0 * (md * d0).sum(1, keepdims=True)); go = unit_(go + np.cross(d0, go) * R.normal(0, .16, (n3, 1))); ln = R.uniform(.010, .034, n3); t3 = np.linspace(0, 1, 6); W3 = []
    for a in t3: di = unit_(d0 + go * (a * ln / .095)[:, None]); W3.append(c0 + di * (skull(di) + .0006 + .0030 * np.sin(a * 2.2))[:, None])
    W3 = np.stack(W3, 1); N3 = unit_(W3 - c0); wisps = ribbons(toBed(W3.reshape(-1, 3)).reshape(W3.shape), (N3.reshape(-1, 3) @ Hm.T).reshape(W3.shape), np.broadcast_to(np.interp(t3, [0, .3, 1], [.0002, .0006, .0002]), (n3, 6)), np.clip(hair[None, None] * R.uniform(.8, 1.35, (n3, 1, 1)) * np.ones((1, 6, 1)), 0, 1) * .70 + pale * .72 * .30, .6)
    one_ = [wisps, cap, locks]
    end = toBed(P0[:, -1]); gc = end.mean(0); bk = unit(np.array([0, -.25, -1]) @ Hm.T); print('nape', gc, 'back', bk); n2 = 680; far_ = np.linalg.norm(end - gc, axis=1); idx = R.choice(np.where(far_ < np.percentile(far_, 88))[0], n2, replace=False); K2 = 16; t2 = np.linspace(0, 1, K2)
    way = np.array([gc, gc + bk * .035 + [0, .004, -.005], gc + [-.085, 0, -.030], gc + [-.150, 0, .015], gc + [-.185, 0, .095], gc + [-.170, 0, .185], gc + [-.190, 0, .270]]); way[2:, 1] = PH(way[2:, 0], way[2:, 2]) + .016; cen = spline(way, K2); cen[3:, 1] = np.maximum(cen[3:, 1], PH(cen[3:, 0], cen[3:, 2]) + .012); tan = unit_(np.gradient(cen, axis=0)); lat = unit_(np.cross(tan, [0, 1, 0])); o3 = end[idx] - gc; la = (o3 @ lat[1]) ; la = la / (abs(la).max() + 1e-6); ve = R.uniform(-1, 1, n2); la = np.clip(la * .6 + R.normal(0, .33, n2), -1, 1)
    wid = np.interp(t2, [0, .12, .5, 1], [.040, .050, .080, .098]); hei = np.interp(t2, [0, .12, .4, 1], [.024, .022, .014, .007]); wave = np.sin(t2[None] * 11 + la[:, None] * 2.2 + R.normal(0, .35, (n2, 1))) * .007 * ss(.1, .5, t2)[None]; lenk = R.uniform(.72, 1, n2); T2 = np.zeros((n2, K2, 3)); cu = lambda A, u: np.stack([np.interp(u, t2, A[:, k]) for k in range(3)], -1)
    for i, a in enumerate(t2): u = a * lenk; ca, l_ = cu(cen, u), cu(lat, u); wi, he = np.interp(u, t2, wid), np.interp(u, t2, hei); T2[:, i] = ca + l_ * (la * wi + wave[:, i])[:, None] + np.array([0, 1, 0]) * (np.sqrt(np.maximum(0, 1 - np.minimum(abs(la), 1) ** 2)) * ve * he)[:, None]
    k0 = ss(.22, 0, t2)[None, :, None]; T2 += (end[idx][:, None] - T2[:, :1]) * k0; fl = PH(T2[..., 0], T2[..., 2]) + .0025; T2[..., 1] = np.where(t2[None] > .15, np.maximum(T2[..., 1], fl), T2[..., 1]); N2 = np.zeros_like(T2); N2[:] = [0, 1, 0]; N2 += lat[None] * (la[:, None, None] * .8); tail = ribbons(T2, N2, np.broadcast_to(np.interp(t2, [0, .7, 1], [.0038, .0036, .0008]), (n2, K2)), np.clip(hair[None, None] * sh[idx][:, None, None] * (1.0 + .16 * t2[None, :, None] * [1, .9, .75]) * np.interp(ve, [-1, .3, 1], [.45, .9, 1.15])[:, None, None], 0, 1), 1.1)
    # ---- the nightdress: what the base's tights cover, cut low at the neck, with short sleeves
    b = M.piece(p, W, 'helper-tights'); b0 = v[b.src]; c = b0[b.f].mean(1); sd = J['upperarm01.L']; ed = J['lowerarm01.L']; b.uv = b0.copy(); b.keep(c[:, 1] > J['spine03'][1] - .06); b.smooth(.4, 2); b.split(1); q0 = b.uv; ax_ = abs(q0[:, 0]); tt = ((np.stack([ax_, q0[:, 1], q0[:, 2]], 1) - sd) @ (ed - sd)) / ((ed - sd) ** 2).sum(); armv = b.w[:, [ix[q] for q in names if q.startswith(('upperarm', 'lowerarm', 'wrist', 'meta', 'finger'))]].sum(1); cut = J['neck01'][1] - .045 - .060 * ss(.105, .0, ax_) * ss(-.03, .05, q0[:, 2]) + .012 * ss(.05, .11, ax_); g_c = np.minimum(np.minimum((top + .13 - b.p[:, 2]) * 1., 1), np.minimum((cut - q0[:, 1]) + .5 * ss(.115, .15, ax_), np.where(ax_ > .12, (.40 - tt) * .2, 1))); b = clip(b, g_c); ins = (r[:, 1] < J['neck01'][1] - .045 - .060 * ss(.105, .0, abs(r[:, 0])) * ss(-.03, .05, r[:, 2]) - .022) & (((np.stack([abs(r[:, 0]), r[:, 1], r[:, 2]], 1) - sd) @ (ed - sd)) / ((ed - sd) ** 2).sum() < .32) & (face < .1) & (hands_ < .1); hidden = ins[m.f].all(1);  dr = cKDTree(b.uv[b.rim]).query(b.uv)[0]; slv = b.w[:, [ix[q] for q in names if q.startswith('upperarm')]].sum(1)
    fat(b, .006 + .010 * slv * ss(0, .03, dr) + (abs(np.sin(np.arctan2(b.uv[:, 0], b.uv[:, 2]) * 34)) * .0022 + (noise(b.uv * [1, .35, 1], 38, 3) - .5) * .005) * ss(.004, .03, dr)); b.p[:, 1] = np.maximum(b.p[:, 1], BED + .004); tone(b, H(0xe6dfd0), .06, 9); b.c *= (1 - .10 * np.exp(-((dr - .010) / .0016) ** 2))[:, None]
    # ---- the blanket, and the sheet turned down over it
    bl = grid(C + 0); bl.p[:, 1] += (noise(bl.p, 30, 6) - .5) * .003; tone(bl, H(0x43322f), .10, 12); nzr = 74; edge_ = np.tile(np.arange(nzr), 106); dz_ = z[1] - z[0]; Nf = bl.normals().reshape(106, nzr, 3); Nf = np.where(Nf[..., 1:2] < 0, -Nf, Nf); 
    def lay(rows, off, back=None): return [C[:, r_] + Nf[:, r_] * o for r_, o in zip(rows, off)]
    ed0 = C[:, 0] + Nf[:, 0] * .001; for_ = np.array([0, 0, -1.]); rows = [ed0 + for_ * -.03 - Nf[:, 0] * .003, ed0 - Nf[:, 0] * .003, ed0 + for_ * .006 + Nf[:, 0] * .003] + lay(range(0, 9), [.009, .0085] + [.0075] * 6 + [.0070]) + [C[:, 8] + Nf[:, 8] * .001 + [0, 0, .003]]; sh_ = np.stack(rows, 1); sh_[..., 1] += (noise(sh_ * [1, 0, .4], 34, 8) - .5) * .006; under = Field(); sheet = grid(sh_); tone(sheet, H(0xe2dccd), .05, 9)
    if (bl.normals()[:, 1]).mean() < 0: bl.f = bl.f[:, ::-1]
    if (sheet.normals()[:, 1]).mean() < 0: sheet.f = sheet.f[:, ::-1]
    # what is left on the bed when she has got up: the blanket thrown back
    thr = C.copy(); q = np.linspace(0, 1, nzr)[None]; thr[..., 2] = C[..., 2] + .38 * (1 - q) ** 1.5; flat = np.where(abs(C[..., 0]) < .71, BED + .012, np.minimum(C[..., 1], BED)); thr[..., 1] = flat + np.where(abs(C[..., 0]) < .71, (.10 * noise(C * [1, 0, 1], 9, 2) + .05 * noise(C * [1, 0, 1], 22, 3)) * ss(1, .2, q) + .012 * noise(C * [1, 0, 1], 30, 5), 0) * ss(.71, .55, abs(C[..., 0])); th_ = grid(thr); tone(th_, H(0x43322f), .10, 12); th_.f = bl.f.copy()
    # ---- the few joints that move her: breath, a stir, a turn of the head
    bones = [('base', None, np.zeros(3)), ('chest', 'base', P.O['spine02']), ('head', 'base', P.O['neck02']), ('jaw', 'head', P.O['jaw']), ('armR', 'chest', P.O['upperarm01.R']), ('handR', 'armR', P.O['wrist.R']), ('handL', 'base', P.O['wrist.L'])]; bn = [q[0] for q in bones]; bi = {n: i for i, n in enumerate(bn)}
    def rigw(w):
        o = np.zeros((len(w), len(bn))); s_ = lambda *pre: w[:, [ix[q] for q in names if q.startswith(pre)]].sum(1); o[:, bi['chest']] = s_('spine01', 'spine02', 'breast', 'clavicle', 'shoulder') + .6 * s_('spine03') + .35 * s_('neck01'); o[:, bi['head']] = s_('head', 'special', 'levator', 'oculi', 'orbic', 'oris', 'risor', 'tempor', 'tongue', 'eye', 'neck03', 'jaw') + .7 * s_('neck02') + .3 * s_('neck01'); R_ = w[:, [ix[q] for q in names if q.endswith('.R') and q.startswith(('upperarm', 'lowerarm'))]].sum(1); o[:, bi['armR']] = R_; o[:, bi['handR']] = w[:, [ix[q] for q in names if q.endswith('.R') and q.startswith(('wrist', 'meta', 'finger'))]].sum(1); o[:, bi['handL']] = w[:, [ix[q] for q in names if q.endswith('.L') and q.startswith(('wrist', 'meta', 'finger'))]].sum(1); L_ = w[:, [ix[q] for q in names if q.endswith('.L') and q.startswith('upperarm')]].sum(1); o[:, bi['chest']] += .25 * L_; o[:, 0] = np.maximum(0, 1 - o.sum(1)); return o / o.sum(1, keepdims=True)
    def near(q, k=6): d_, i_ = tr.query(q, k=k); w = 1 / (d_ + .01) ** 2; w /= w.sum(1, keepdims=True); return (tw_[i_] * w[..., None]).sum(1), d_[:, 0]
    m.w = rigw(m.w); b.w = rigw(b.w); full = rigw(W); src = body & (aL < .3); tr = cKDTree(p[src]); tw_ = full[src].copy(); tw_[:, 0] += tw_[:, bi['armR']] * 0
    for q in (bl, sheet): w, d_ = near(q.p, 8); f_ = np.exp(-(np.maximum(d_ - .02, 0) / .09) ** 2)[:, None]; w = w * f_; w[:, bi['armR']] *= .6; w[:, bi['handR']] *= .5; w[:, 0] += 1 - w.sum(1); q.w = w
    one = lambda q, n: setattr(q, 'w', np.eye(len(bn))[np.full(len(q.p), bi[n])]); one(pil, 'base'); one(th_, 'base'); one(scalp, 'head'); [one(q, 'head') for q in one_]; [one(q, 'head') for q in lash + brow]
    tk = np.repeat(np.tile(ss(.5, 0, t2), n2), 2); tail.w = np.zeros((len(tail.p), len(bn))); tail.w[:, bi['head']] = tk; tail.w[:, 0] = 1 - tk
    fm = face[m.f].mean(1) > .35; hidden |= m.p[m.f].mean(1)[:, 2] > 9; fcm = m.copy(); fcm.nn = None; N_ = m.normals(); A, Bm = m.copy(), m.copy()
    for q, k in ((A, fm), (Bm, ~fm & ~hidden)): u_ = np.unique(q.f[k]); q.keep(k); q.nn = N_[u_]
    parts = {'fair': A, 'limb': Bm, 'lash': join(*lash, *brow), 'strand': join(scalp, tail, *one_), 'gown': b, 'pillow': pil, 'blanket': bl, 'sheet': sheet, 'thrown': th_}
    if os.environ.get('PREV'): np.savez(os.environ['PREV'], **{f'{k}.{a}': x for k, q in parts.items() for a, x in (('p', q.p), ('n', q.normals() if getattr(q, 'nn', None) is None else q.nn), ('c', q.c), ('i', q.tri()))})
    fL = toBed(nose); pth = os.path.join(OUT, 'beauty.bin'); put(M.pack(bones, parts, nose=[round(float(x), 4) for x in fL], front=[round(float(x), 4) for x in np.array([0, 0, 1]) @ Hm.T], crown=[round(float(x), 4) for x in np.array([0, 1, 0]) @ Hm.T]), pth); print('beauty', os.path.getsize(pth) // 1024, 'KB', {k: len(q.tri()) for k, q in parts.items()}, 'nose', fL)
if __name__ == '__main__': main(sys.argv[1])
