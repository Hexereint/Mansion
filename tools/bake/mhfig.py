"""Figures for the anomalies, shaped from MakeHuman's base body, skeleton and morphs (all CC0). Used by anomfig.py."""
import base64, json, os, re
import numpy as np
D = None; _T = {}
def use(root):
    global D, BASE, UV, F, FT, GRP, JO, BO, WT; D = os.path.join(root, 'makehuman/data'); v = []; vt = []; F = []; FT = []; GRP = []; g = ''
    for l in open(D + '/3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(a) for a in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(a) for a in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '): q = [a.split('/') for a in l.split()[1:]]; F.append([int(a[0]) - 1 for a in q]); FT.append([int(a[1]) - 1 for a in q]); GRP.append(g)
    BASE = np.array(v); UV = np.array(vt); F = np.array(F); FT = np.array(FT); GRP = np.array(GRP)
    s = json.load(open(D + '/rigs/default.mhskel')); JO = s['joints']; BO = s['bones']; WT = json.load(open(D + '/rigs/default_weights.mhw'))['weights']
def target(p):
    if p not in _T: a = np.array([l.split() for l in open(D + '/targets/' + p + '.target') if l.strip() and l[0] != '#'], float).reshape(-1, 4); _T[p] = (a[:, 0].astype(int), a[:, 1:4])
    return _T[p]
def shape(mix): # {target: amount} -> every vertex of the base, metres, standing on y = 0
    v = BASE.copy()
    for k, a in mix.items(): i, d = target(k); np.add.at(v, i, d * a)
    v *= .1; body = np.unique(F[GRP == 'body']); v[:, 1] -= v[body, 1].min(); return v
def human(sex, age, muscle='average', weight='average', **k): return {f'macrodetails/caucasian-{sex}-{age}': 1, f'macrodetails/universal-{sex}-{age}-{muscle}muscle-{weight}weight': 1, **k}
def expr(**k): return {'expression/units/caucasian/' + a.replace('_', '-'): b for a, b in k.items()}
# the skeleton, with everything the game does not move folded into its parent
FOLD = [(r'^(root|pelvis)', 'pelvis'), (r'^spine0[45]', 'spine1'), (r'^spine03', 'spine2'), (r'^spine0[12]|^breast', 'spine3'), (r'^neck', 'neck'), (r'^(jaw|tongue|special04|oris0[1267]$|oris0[67]\.|oris0[12])', 'jaw'), (r'^clavicle|^shoulder', 'clav'), (r'^upperarm', 'uarm'), (r'^lowerarm', 'farm'), (r'^wrist|^metacarpal', 'hand'), (r'^finger(\d)-1', 'f\\1a'), (r'^finger(\d)-[23]', 'f\\1b'), (r'^upperleg', 'thigh'), (r'^lowerleg', 'calf'), (r'^foot|^toe', 'foot')]
def fold(n):
    s = '.L' if n.endswith('.L') else '.R' if n.endswith('.R') else ''
    for r, t in FOLD:
        m = re.match(r, n)
        if m: return m.expand(t) + ('' if t in ('pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'jaw') else s)
    return 'head'
HEADS = {'pelvis': 'root', 'spine1': 'spine05', 'spine2': 'spine03', 'spine3': 'spine02', 'neck': 'neck01', 'head': 'head', 'jaw': 'jaw', 'clav': 'clavicle', 'uarm': 'upperarm01', 'farm': 'lowerarm01', 'hand': 'wrist', 'thigh': 'upperleg01', 'calf': 'lowerleg01', 'foot': 'foot'}
UP = {'pelvis': None, 'spine1': 'pelvis', 'spine2': 'spine1', 'spine3': 'spine2', 'neck': 'spine3', 'head': 'neck', 'jaw': 'head', 'clav': 'spine3', 'uarm': 'clav', 'farm': 'uarm', 'hand': 'farm', 'thigh': 'pelvis', 'calf': 'thigh', 'foot': 'calf'}
def rig(v, fingers=True): # [(name, parent, world position)]
    J = lambda n: v[JO[BO[n]['head']]].mean(0); out = []
    for k in ('pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'jaw'): out.append((k, UP[k], J(HEADS[k])))
    for s in ('.L', '.R'):
        for k in ('clav', 'uarm', 'farm', 'hand', 'thigh', 'calf', 'foot'): p = UP[k]; out.append((k + s, p + s if p in ('clav', 'uarm', 'farm', 'thigh', 'calf') else p, J(HEADS[k] + s)))
        if fingers:
            for i in range(1, 6): out.append((f'f{i}a{s}', 'hand' + s, J(f'finger{i}-1{s}'))); out.append((f'f{i}b{s}', f'f{i}a{s}', J(f'finger{i}-2{s}')))
    return out
def weights(names): # dense vertex x bone
    ix = {n: i for i, n in enumerate(names)}; W = np.zeros((len(BASE), len(names)))
    for b, L in WT.items():
        n = fold(b)
        while n not in ix: n = UP.get(n.split('.')[0], 'hand') + ('.' + n.split('.')[1] if '.' in n and UP.get(n.split('.')[0], 'hand') in ('hand', 'farm', 'uarm', 'clav', 'thigh', 'calf') else '')
        a = np.array(L); np.add.at(W, (a[:, 0].astype(int), ix[n]), a[:, 1])
    s = W.sum(1, keepdims=True); W[s[:, 0] == 0, 0] = 1; return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
class Mesh: # quads or triangles with weights and a colour at every corner
    def __init__(s, p, f, w, uv=None): s.p = np.asarray(p, float); s.f = np.asarray(f); s.w = np.asarray(w, float); s.uv = uv; s.c = np.ones((len(s.p), 3)); s.a = np.full(len(s.p), 128.)
    def copy(s): m = Mesh(s.p.copy(), s.f.copy(), s.w.copy(), None if s.uv is None else s.uv.copy()); m.c = s.c.copy(); m.a = s.a.copy(); return m
    def tri(s): return s.f if s.f.shape[1] == 3 else np.concatenate([s.f[:, [0, 1, 2]], s.f[:, [0, 2, 3]]])
    def normals(s): t = s.tri(); a, b, c = s.p[t[:, 0]], s.p[t[:, 1]], s.p[t[:, 2]]; n = np.cross(b - a, c - a); N = np.zeros_like(s.p); [np.add.at(N, t[:, k], n) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    def keep(s, m): # keep the faces for which m is true
        s.f = s.f[m]; u, i = np.unique(s.f, return_inverse=True); s.f = i.reshape(s.f.shape); s.p = s.p[u]; s.w = s.w[u]; s.c = s.c[u]; s.a = s.a[u]; s.uv = None if s.uv is None else s.uv[u]; return s
    def at(s, fn): return fn(s.p[s.f].mean(1))
    def smooth(s, k=.5, n=1, mask=None): # hold the open edges
        E = s.edges(); e, c = np.unique(np.sort(E, 1), axis=0, return_counts=True); rim = np.zeros(len(s.p), bool); rim[e[c == 1].ravel()] = True
        for _ in range(n):
            q = np.zeros_like(s.p); d = np.zeros(len(s.p)); 
            for a, b in ((0, 1), (1, 0)): np.add.at(q, e[:, a], s.p[e[:, b]]); np.add.at(d, e[:, a], 1)
            t = np.where(rim, 0, k) * (1 if mask is None else mask); s.p += (q / np.maximum(d, 1)[:, None] - s.p) * t[:, None]
        return s
    def edges(s): n = s.f.shape[1]; return np.concatenate([s.f[:, [i, (i + 1) % n]] for i in range(n)])
    def split(s, n=1): # Catmull-Clark, a face into four
        for _ in range(n):
            if s.f.shape[1] == 3: raise ValueError('quads only')
            V = len(s.p); E = np.sort(s.edges(), 1); e, inv, cnt = np.unique(E, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); nf = len(s.f); fid = np.tile(np.arange(nf), 4)
            def up(x, soft):
                fp = x[s.f].mean(1); mid = x[e].mean(1); acc = np.zeros((len(e),) + x.shape[1:]); np.add.at(acc, inv, fp[fid]); inn = cnt == 2; ep = mid.copy()
                if soft: ep[inn] = (x[e[inn]].sum(1) + acc[inn]) / 4
                q = x.copy()
                if soft:
                    val = np.zeros(V); np.add.at(val, s.f.ravel(), 1); fa = np.zeros_like(x); [np.add.at(fa, s.f[:, k], fp) for k in range(4)]; ea = np.zeros_like(x); en = np.zeros(V)
                    for k in (0, 1): np.add.at(ea, e[:, k], mid); np.add.at(en, e[:, k], 1)
                    b = np.zeros(V, bool); b[e[~inn].ravel()] = True; i = ~b & (val > 0); n_ = val[i][:, None]; q[i] = (fa[i] / n_ + 2 * ea[i] / en[i][:, None] + (n_ - 3) * x[i]) / n_
                    ba = np.zeros_like(x); bn = np.zeros(V); eb = e[~inn]
                    for k in (0, 1): np.add.at(ba, eb[:, k], x[eb[:, 1 - k]]); np.add.at(bn, eb[:, k], 1)
                    j = b & (bn == 2); q[j] = x[j] * .75 + ba[j] * .125
                return np.concatenate([q, ep, fp])
            ei = inv.reshape(4, nf).T + V; fi = np.arange(nf) + V + len(e); nf_ = np.concatenate([np.stack([s.f[:, k], ei[:, k], fi, ei[:, (k + 3) % 4]], 1) for k in range(4)])
            s.p = up(s.p, True); s.w = up(s.w, False); s.c = up(s.c, False); s.a = up(s.a[:, None], False)[:, 0]; s.uv = None if s.uv is None else up(s.uv, False); s.f = nf_
        return s
def piece(v, W, *groups): m = np.isin(GRP, groups); f = F[m]; u, i = np.unique(f, return_inverse=True); q = Mesh(v[u], i.reshape(f.shape), W[u]); q.src = u; q.src0 = u; return q
def join(*L):
    o = 0; P = []; Fc = []; W = []; C = []; A = []
    for m in L: P.append(m.p); Fc.append(m.tri() + o); W.append(m.w); C.append(m.c); A.append(m.a); o += len(m.p)
    r = Mesh(np.concatenate(P), np.concatenate(Fc), np.concatenate(W)); r.c = np.concatenate(C); r.a = np.concatenate(A); r.nn = np.concatenate([getattr(m, 'nn', None) if getattr(m, 'nn', None) is not None else m.normals() for m in L]); return r
def noise(p, f, seed=0): # smooth value noise, 0..1
    q = np.asarray(p, float) * f + seed * 17.31 + 100; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[..., 0] + dx) * 374761393 ^ (i[..., 1] + dy) * 668265263 ^ (i[..., 2] + dz) * 1274126177; h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff; r = r + ((h ^ (h >> 16)) & 0xffff) / 65535 * (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
    return r
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def pack(bones, parts, **extra): # parts: {material: Mesh}
    ix = {b[0]: i for i, b in enumerate(bones)}; b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    o = {'bones': [{'n': n, 'p': -1 if p is None else ix[p], 't': [round(float(x), 5) for x in (q - (0 if p is None else bones[ix[p]][2]))]} for n, p, q in bones], 'parts': [], **extra}
    for k, m in parts.items():
        n = getattr(m, 'nn', None); n = m.normals() if n is None else n; w4 = np.argsort(-m.w, 1)[:, :4]; w = np.take_along_axis(m.w, w4, 1); w = w / w.sum(1, keepdims=True); wi = np.floor(w * 255 + .5); wi[:, 0] += 255 - wi.sum(1); t = m.tri(); big = len(m.p) > 65535
        o['parts'].append({'k': k, 'p': b64(np.round(m.p * 12000).astype('<i2')), 'n': b64(np.round(n * 127).astype('i1')), 'c': b64(np.concatenate([np.clip(m.c, 0, 1) * 255, m.a[:, None]], 1).round().astype('u1')), 'j': b64(w4.astype('u1')), 'w': b64(wi.astype('u1')), 'i': b64(t.astype('<u4' if big else '<u2')), 'big': big})
    return o
