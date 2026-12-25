"""Closes the hands round what they hold and works out how the arm has to stand for it: python poses.py <id> <dir with arm_*.npz>
Every finger bends until it touches the thing, never through it. The arm hangs from the shoulder of the figure itself, with bones of
their true length, so what is seen from the eyes and what a mirror shows is one and the same pose."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np
from scipy.optimize import minimize
import handshape as H; from sleeve import C as SL; from arm import LOOK, BONES
unit = H.unit; D = np.pi / 180
def rot(k, a): k = unit(k); c, s = np.cos(a), np.sin(a); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def quat(m):
    K = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3; w, v = np.linalg.eigh(K); q = v[:, w.argmax()]; return q if q[3] >= 0 else -q
# the things, as distances. Each stands the way its own model does
def rod(p, a, b, lo, hi, e=2.): r = ((np.abs(p[..., 0]) / a) ** e + (np.abs(p[..., 2]) / b) ** e) ** (1 / e); d = (r - 1) * min(a, b); return np.maximum(d, np.maximum(lo - p[..., 1], p[..., 1] - hi))
def lantern(p): return np.minimum(rod(p, .0132, .0148, -.075, .030, 2.6), np.maximum(.046 - p[..., 2], np.abs(p[..., 1]) - .12))
def dynamo(p): return rod(p, .0325, .0205, -.108, .069, 3.2)
def cheap(p): y = p[..., 1]; r = np.hypot(p[..., 0], p[..., 2]); return np.maximum(r - np.interp(y, [.020, .038], [.0166, .0255]), np.maximum(-.093 - y, y - .088)) * .9
def rim(p): q = np.hypot(p[..., 0], p[..., 1] + .185) - .185; return np.hypot(q, p[..., 2]) - .0135     # the steering wheel, seen where the hand is: along x, its middle below
def slab(p): q = np.abs(p) - [.038, .0775, .0045]; return np.linalg.norm(np.clip(q, 0, None), axis=-1) + np.minimum(q.max(-1), 0)
CAM = lambda *y: np.array(y, float)
class Hand:
    def __init__(s, id, d):
        z = np.load(f'{d}/arm_{id}.npz'); n = int(z['hand']); s.id, s.v, s.j, s.w, s.heads, s.backs, s.tips = id, z['v'][:n], z['j'][:n], z['w'][:n], z['heads'], z['backs'], z['tips']; s.nrm = z['n'][:n]; s.S = LOOK[id]['size']; W = np.zeros((n, len(BONES))); np.put_along_axis(W, s.j, s.w, 1); s.W = W; s.ax = {}; s.chain = {}
        for i, f in enumerate(('thumb',) + H.FINGERS):
            b = [BONES.index(f'{f}{k}') for k in (1, 2, 3)]; P = np.vstack([s.heads[b], s.tips[i]]); s.chain[f] = (b, P); s.ax[f] = [unit(np.cross(s.backs[i][k], P[k + 1] - P[k])) for k in range(3)]
            s.ax[f].append(unit(np.cross(P[1] - P[0], s.ax[f][0])))
        s.pick = {f: [np.where((s.W[:, b[k]] > .5))[0] for k in range(3)] for f, (b, P) in s.chain.items()}; s.palm = np.where((s.W[:, 3] > .85) & (s.v[:, 1] > .02) & (s.nrm[:, 0] < -.3))[0]
    def rots(s, f, a):   # turn of each bone in the frame of the hand. a: splay, then the three bends; the thumb also turns about itself
        A = s.ax[f]; R = rot(A[3], a[0]) @ rot(A[0], a[1]); 
        if len(a) > 4: P = s.chain[f][1]; R = R @ rot(P[1] - P[0], a[4])
        o = [R]; R = R @ rot(A[1], a[2]); o.append(R); R = R @ rot(A[2], a[3]); o.append(R); return o
    def move(s, f, a, idx):
        b, P = s.chain[f]; R = s.rots(f, a); t = [P[0]]; t.append(t[0] + R[0] @ (P[1] - P[0])); t.append(t[1] + R[1] @ (P[2] - P[1])); tip = t[2] + R[2] @ (P[3] - P[2]); x = s.v[idx]; W = s.W[idx]; o = x * (1 - W[:, b].sum(1))[:, None]
        for k in range(3): o = o + W[:, [b[k]]] * ((x - P[k]) @ R[k].T + t[k])
        return o, tip, R, t
    def close(s, f, sdf, start, want=(1, 1, 1), axial=None, prior=None, lim=((-14, 14), (-45, 72), (-32, 78), (-18, 52)), pull=.0002, facing=None):
        """bends one finger onto the thing. sdf is given in the frame of the hand"""
        idx = [i[::max(1, len(i) // 90)] for i in s.pick[f]]; cat = np.concatenate(idx); cut = np.cumsum([len(i) for i in idx])[:-1]; start = np.array(start, float) * D; prior = start if prior is None else np.array(prior, float) * D; lim = np.array(lim[:len(start)] if len(start) < 5 else lim) * D
        def cost(a):
            p, tip, R, t = s.move(f, a, cat); d = sdf(p); q = np.split(d, cut); c = sum(w * (max(0, x.min() + .0004) * 1000) ** 2 for w, x in zip(want, q)); c += (np.clip(-d - .0009, 0, None) ** 2).sum() * 2.5e6 + pull * ((a - prior) ** 2).sum() / D ** 2 * .05; c += (np.clip(lim[:, 0] - a, 0, None) ** 2 + np.clip(a - lim[:, 1], 0, None) ** 2).sum() * 4e3
            if axial is not None: c += axial(tip, R[2])
            return c
        best = None
        for da in ((0, 0), (25, 0), (0, 25), (-20, 10), (25, 25), (-25, -10)):
            a = start.copy(); a[1] += da[0] * D; a[2] += da[1] * D; r = minimize(cost, a, method='Nelder-Mead', options=dict(maxiter=260, xatol=.002, fatol=1e-3)); best = r if best is None or r.fun < best.fun else best
        r = minimize(cost, best.x, method='Nelder-Mead', options=dict(maxiter=400, xatol=.0005, fatol=1e-4)); p, *_ = s.move(f, r.x, cat); return r.x, sdf(p).min(), [float(x.min()) for x in np.split(sdf(p), cut)]
    def grip(s, sdf0, dh, back, at, press=.0012, thumb=None, fingers=None, pinch=False, start=None, d=None):
        """dh: the way the thing's own y runs in the hand; back: the way its z runs; at: where in the hand its origin lies"""
        S = s.S; y = unit(dh); z = unit(np.array(back, float) - y * (np.array(back) @ y)); M = np.array([np.cross(y, z), y, z]).T; o = np.array(at, float) * S
        if not pinch:   # the thing is laid against the palm
            for _ in range(40): e = sdf0((s.v[s.palm] - o) @ M).min(); o[0] -= (-press - e) * .9
        f = lambda p: sdf0((p - o) @ M); A = {}; E = {}
        for i, n in enumerate(H.FINGERS):
            k = (fingers or {}).get(n, {}); st = k.pop('start', start or [-H.SPREAD[i] / D * .8, 25, 35, 20]) if k else (start or [-H.SPREAD[i] / D * .8, 25, 35, 20]); a, m, q = s.close(n, f, st, **k); A[n] = a; E[n] = q
        t = dict(thumb or {}); want = t.pop('y', None); ax = None; st = t.pop('start', [0, 0, 0, 0, 0]); side = t.pop('side', None); w = t.pop('hold', (0, .15, 1))
        if want is not None:
            def ax(tip, R, want=want): q = (tip - o) @ M; c = ((q[1] - want) * 250) ** 2; pad = -(R @ s.backs[0][2]); g = unit(np.array([q[0], 0, q[2]])) @ M.T; c += 1.2 * (1 + pad @ g) * 2; return c + (0 if side is None else 6 * (1 - unit([q[0], 0, q[2]]) @ unit(side)))
        A['thumb'], m, E['thumb'] = s.close('thumb', f, st, want=w, axial=ax, lim=((-38, 38), (-38, 42), (-28, 50), (-28, 62), (-45, 45))); s.log = {k: [round(x * 1000, 1) for x in v] for k, v in E.items()}; q = {}
        for n, a in A.items():
            R = s.rots(n, a); b = s.chain[n][0]; q[BONES[b[0]]] = quat(R[0]); q[BONES[b[1]]] = quat(R[0].T @ R[1]); q[BONES[b[2]]] = quat(R[1].T @ R[2])
        return dict(q=q, M=M, o=o)      # the thing in the frame of the hand
# ---- the arm
SHOULDER = {'rationalist': CAM(.164, 1.383 - 1.68, .133), 'stranger': CAM(.187, 1.390 - 1.62, .133), 'coward': CAM(.152, 1.276 - 1.47, .118)}   # from the eyes, as the figure stands under them
def arm(id, wrist, Rh, swivel, shoulder):
    """upper arm, forearm and wrist for a hand that is at `wrist` and turned Rh. swivel: how far the elbow leans out from straight down"""
    u, f = SL[id]['up'], SL[id]['fore']; d = wrist - shoulder; L = np.linalg.norm(d); n = d / L; L = min(L, (u + f) * .995); a = (u * u + L * L - f * f) / (2 * L); h = np.sqrt(max(0, u * u - a * a)); dn = np.array([0, -1., 0]); dn = unit(dn - n * (dn @ n)); si = np.cross(n, dn); si = si * np.sign(si[0] or 1); e = shoulder + n * a + (dn * np.cos(swivel) + si * np.sin(swivel)) * h; yf = unit(wrist - e); yu = unit(e - shoulder)
    zf = -yu - yf * (-yu @ yf); zf = unit(zf); Rf = np.array([np.cross(yf, zf), yf, zf]).T    # thumb side toward the shoulder: how a forearm lies untwisted
    B = Rf.T @ Rh; y = B[:, 1]; ax = np.cross([0, 1, 0], y); s = np.linalg.norm(ax); Sw = np.eye(3) if s < 1e-6 else rot(ax, np.arctan2(s, y[1])); Tw = Sw.T @ B; tw = np.arctan2(Tw[0, 2], Tw[0, 0]); w = Tw @ Sw.T @ y if 0 else Tw.T @ y; return dict(elbow=e, L=np.linalg.norm(d), twist=tw, flex=np.arctan2(-w[0], w[1]), dev=np.arctan2(w[2], w[1]), bend=np.arccos(np.clip(yu @ yf, -1, 1)))
# A relaxed arm hangs from the shoulder and only the forearm reaches out. That is lower than the eyes see when they look ahead, so the view
# from the eyes draws the very same arm moved by VIEW, all of a piece. The figure in the mirrors stands without it
VIEW = {'rationalist': CAM(0, .235, -.125), 'stranger': CAM(0, .235, -.125), 'coward': CAM(0, .215, -.120)}
# the lantern hangs from its handle, so the Rationalist carries it at the belt, and other small things a little lower than the others do
LOW, BELT = CAM(0, .335, -.125), CAM(0, .440, -.125)
def stand(id, g, item_at, fwd, up, rolls, sw=(0, 50), shoulder=None, view=None):
    """how the thing is held: its y along fwd, its z as near `up` as the turn allows. Finds the easiest arm"""
    sh = SHOULDER[id] if shoulder is None else shoulder; view = VIEW[id] if view is None else view; item_at = np.array(item_at) - view; y = unit(fwd); z = unit(np.array(up, float) - y * (np.array(up) @ y)); best = None
    for r in rolls:
        Z = rot(y, r * D) @ z; I = np.array([np.cross(y, Z), y, Z]).T; Rh = I @ g['M'].T; w = np.array(item_at) - Rh @ g['o']
        for s in np.arange(sw[0], sw[1] + 1, 10):
            a = arm(id, w, Rh, s * D, sh); c = (a['flex'] / (42 * D)) ** 2 + (a['dev'] / (24 * D)) ** 2 + (a['twist'] / (62 * D)) ** 4 * .8 + ((s - 12) / 40) ** 2 + (max(0, a['L'] / (SL[id]['up'] + SL[id]['fore']) - .90) * 30) ** 2 + (r / 90) ** 2 * .3
            if best is None or c < best[0]: best = (c, r, s, a, Rh, w, I)
    c, r, s, a, Rh, w, I = best; print(f"  arm: cost {c:.2f} roll {r} swivel {s} reach {a['L'] / (SL[id]['up'] + SL[id]['fore']):.2f} elbow bent {a['bend'] / D:.0f} wrist flex {a['flex'] / D:.0f} side {a['dev'] / D:.0f} twist {a['twist'] / D:.0f}"); return dict(wrist=w, R=Rh, swivel=s * D, item=I, at=np.array(item_at, float), elbow=a['elbow'], view=view)
SEAT, HUB, TILT = CAM(-.37, 1.17, .20), CAM(-.37, .7995, -.27), -1.955      # the car, as world/car.js has it: hands at ten to two
def wheel(id, g, a=1.0, R=.185):
    c, s = np.cos(TILT), np.sin(TILT); X = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); out, up, near = X @ [np.sin(a), 0, np.cos(a)], X @ [-np.cos(a), 0, np.sin(a)], X @ [0, -1, 0]
    at = HUB - SEAT + out * R; sh = SHOULDER[id]; best = None
    # the thing's y runs up along the rim to the thumb, its x points out from the middle, its z to the driver
    I = np.array([out, up, near]).T; Rh = I @ g['M'].T; w = at - Rh @ g['o']; sh = sh + [0, -.02, -.12]
    while np.linalg.norm(w - sh) > .80 * (SL[id]['up'] + SL[id]['fore']): sh = sh + [0, 0, -.005]      # sitting, the shoulders come forward to the wheel
    for s in range(0, 71, 5):
        q = arm(id, w, Rh, s * D, sh); c = abs(q['flex']) + 2 * abs(q['dev']) + abs(q['twist']) * .5 + abs(s - 25) * .004 + 9 * max(0, q['L'] / (SL[id]['up'] + SL[id]['fore']) - .95)
        if best is None or c < best[0]: best = (c, s, q, Rh, w, I)
    c, s, q, Rh, w, I = best; print(f"  wheel arm: swivel {s} reach {q['L'] / (SL[id]['up'] + SL[id]['fore']):.2f} flex {q['flex'] / D:.0f} side {q['dev'] / D:.0f} twist {q['twist'] / D:.0f}"); return dict(wrist=w, R=Rh, swivel=s * D, item=I, at=at, elbow=q['elbow'], shoulder=sh)
def main(id, d):
    h = Hand(id, d); out = {}
    def put(n, g, st, item=None): out[n] = dict(q={k: [round(float(x), 5) for x in v] for k, v in g['q'].items()}, M=g['M'].tolist(), o=g['o'].tolist(), **({k: np.asarray(v).tolist() for k, v in st.items()} if st else {})); print(id, n, h.log)
    TA = {'rationalist': CAM(.245, -.152, -.395), 'stranger': CAM(.185, -.180, -.395), 'coward': CAM(.175, -.170, -.375)}[id]; F = CAM(-.06, .02, -1)
    if id == 'rationalist': g = h.grip(lantern, [0, np.sin(62 * D), np.cos(62 * D)], [-1, 0, 0], [-.032, .074, -.002], thumb=dict(y=.030, side=[.5, 0, -1], start=[0, 5, 0, 0, 0])); put('torch', g, stand(id, g, TA, CAM(-.06, .13, -1), [-.45, -1, 0], range(-10, 11, 5), (0, 70), view=BELT))
    if id == 'stranger': tg = g = h.grip(dynamo, [0, np.sin(66 * D), np.cos(66 * D)], [1, 0, 0], [-.040, .078, .002], thumb=dict(y=.030, start=[0, -10, 0, 0, 0])); put('torch', g, stand(id, g, TA, F, [0, -1, 0], range(-70, 71, 5)))
    if id == 'coward': g = h.grip(cheap, [0, np.sin(60 * D), np.cos(60 * D)], [1, 0, 0], [-.036, .078, .002], thumb=dict(y=.022, start=[0, -5, 0, 0, 0])); put('torch', g, stand(id, g, TA, F, [0, -1, 0], range(-180, 180, 5)))
    small = LOW if id == 'rationalist' else VIEW[id]
    # something small and upright between the fingertips
    HA = CAM(.165, -.165, -.42) if id != 'coward' else CAM(.155, -.165, -.39); four = {n: dict(want=(0, 0, 1), start=[-H.SPREAD[i] / D * .9, [2, 0, 6, 12][i], [22, 26, 32, 36][i], [10, 10, 14, 16][i]], pull=.002) for i, n in enumerate(H.FINGERS)}
    for n, r in (('candle', .0088), ('match', .0019)):
        g = h.grip(lambda p, r=r: rod(p, r, r, -.05, .15), [.10, .10, .97], [0, 1, 0], [-.0605, .0985, .018], pinch=True, fingers={k: dict(v) for k, v in four.items()}, thumb=dict(y=.004, hold=(0, 0, 1), start=[0, 5, 5, 5, 0])); put(n, g, stand(id, g, HA, [0, 1, 0], [0, 0, 1], range(-180, 180, 10), view=small))
    g = h.grip(lambda p: rod(p, .0085, .0085, -.2, .2), [0, .16, .98], [0, 1, 0], [-.030, .073, -.012], thumb=dict(y=.016, start=[0, 10, 10, 10, 0])); put('glow', g, stand(id, g, HA, [0, 1, 0], [0, 0, 1], range(-180, 180, 10), view=small))
    # something flat, a letter or a key or the ring of a saucer: its face to the eyes, the rest of it reaching in toward the middle
    g = h.grip(lambda p: rod(p, .0022, .0022, -.05, .15), [.10, .10, .97], [0, 1, 0], [-.0605, .0985, .018], pinch=True, fingers={k: dict(v) for k, v in four.items()}, thumb=dict(y=.004, hold=(0, 0, 1), start=[0, 5, 5, 5, 0])); put('show', g, stand(id, g, HA, [0, 1, 0], [-1, 0, 0], range(-50, 51, 5), view=small))
    # the wheel: along the rim, thumb up along it; its middle lies below, on the palm's far side
    g = h.grip(lambda p: rim(p[..., [1, 0, 2]] * [1, 1, 1]), [0, .22, .97], [.35, -.94, 0], [-.034, .073, -.002], thumb=dict(y=.040, start=[0, -5, 0, 0, 0])); put('wheel', g, wheel(id, g))
    if id == 'rationalist': g = h.grip(slab, [0, .95, .31], [-1, 0, 0], [-.030, .092, .006], press=-.002, fingers={n: dict(want=(0, .2, 1), start=[0, -8, 8, 8]) for n in H.FINGERS}, thumb=dict(y=.02, start=[0, -20, 0, 0, 0])); put('phone', g, stand(id, g, CAM(.0, -.03, -.30), [0, 1, .0], [0, 0, 1], [0]))
    if id == 'stranger':
        g = h.grip(lambda p: rod(p, .0064, .0064, -.008, .008), [.35, .25, .90], [0, 1, 0], [-.0605, .1000, .024], pinch=True, fingers={k: dict(v) for k, v in four.items()}, thumb=dict(y=.0, hold=(0, 0, 1), start=[0, 5, 5, 5, 0]))
        # to wind, the torch comes in front of the chest. The left hand winds: worked out as a right hand in a world the other way round
        put('wind', tg, stand(id, tg, CAM(.055, -.165, -.38), CAM(.30, .10, -1), [0, -1, 0], range(-45, -24, 5))); T = np.array(out['wind']['item']); k = np.array(out['wind']['at']) + VIEW[id] + T @ [0, .0132, -.0286]; m = np.array([-1, 1, 1]); put('crank', g, stand(id, g, k * m, -T[:, 2] * m, [0, 1, 0], range(-180, 180, 10)))
    # nothing in the hand: the arm hangs, a little bent, the fingers half open
    q = {}
    for i, n in enumerate(('thumb',) + H.FINGERS):
        R = h.rots(n, np.array([0, 4, 8, 8, 0] if i == 0 else [-H.SPREAD[i - 1] / D * .6, 14 + 3 * i, 20 + 3 * i, 12]) * D); b = h.chain[n][0]; q[BONES[b[0]]] = quat(R[0]); q[BONES[b[1]]] = quat(R[0].T @ R[1]); q[BONES[b[2]]] = quat(R[1].T @ R[2])
    sh = SHOULDER[id]; L = SL[id]['up'] + SL[id]['fore']; w = sh + unit([.17, -1, -.16]) * L * .972; y = unit([.02, -1, -.12]); z = unit(CAM(-.35, 0, -1) - y * (CAM(-.35, 0, -1) @ y)); Rh = np.array([np.cross(y, z), y, z]).T; a = arm(id, w, Rh, 150 * D, sh); print(f"  hanging: elbow bent {a['bend'] / D:.0f} flex {a['flex'] / D:.0f} side {a['dev'] / D:.0f} twist {a['twist'] / D:.0f}"); put('rest', dict(q=q, M=np.eye(3), o=np.zeros(3)), dict(wrist=w, R=Rh, swivel=150 * D, item=Rh, at=w, elbow=a['elbow']))
    json.dump(out, open(f'{d}/poses_{id}.json', 'w'))
if __name__ == '__main__': main(*sys.argv[1:3])
