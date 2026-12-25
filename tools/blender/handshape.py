"""The shape of a right hand, as a distance field: no hand of anybody else's was used. Wrist at the origin, y toward the
fingertips, x out of the back of the hand, z toward the thumb, in metres. It is shaped with the fingers a little bent, half way
between open and closed, so that neither a flat hand nor a fist has to stretch it far."""
import numpy as np
D = np.pi / 180
MCP = np.array([[.0035, .0925, .0265], [.0055, .0955, .0045], [.0030, .0895, -.0165], [-.0030, .0800, -.0355]])
LEN = np.array([[.0435, .0255, .0215], [.0475, .0295, .0225], [.0440, .0275, .0225], [.0345, .0205, .0205]])
RAD = np.array([[.0100, .0094, .0086, .0075], [.0102, .0096, .0088, .0077], [.0097, .0091, .0083, .0073], [.0086, .0080, .0073, .0064]])
BEND = np.array([[24, 30, 16], [26, 32, 18], [28, 33, 18], [28, 32, 18]]) * D
SPREAD = np.array([5.5, 0, -5.5, -12]) * D
TH = np.array([[-.0060, .0190, .0190], [-.0170, .0580, .0445], [-.0225, .0900, .0585], [-.0290, .1185, .0650]])  # thumb: base, knuckle, joint, tip
TR = np.array([.0140, .0123, .0114, .0092])
FINGERS = ('index', 'middle', 'ring', 'pinky')
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v, axis=-1, keepdims=True)
def joints():
    """name -> (points along the chain, direction of the back of each bone)"""
    o = {}
    for i, n in enumerate(FINGERS):
        p = [MCP[i]]; a = 0; up = []; s = SPREAD[i]
        for k in range(3):
            a += BEND[i, k]; d = np.array([-np.sin(a), np.cos(a) * np.cos(s), np.cos(a) * np.sin(s)]); u = np.array([np.cos(a), np.sin(a) * np.cos(s), np.sin(a) * np.sin(s)]); p.append(p[-1] + d * LEN[i, k]); up.append(u)
        o[n] = (np.array(p), np.array(up))
    t = TH; up = []
    for k in range(3): d = unit(t[k + 1] - t[k]); w = np.array([[.55, -.25, .80], [.52, -.25, .82], [.50, -.2, .84]][k]); up.append(unit(w - d * (w @ d)))
    o['thumb'] = (t.copy(), np.array(up)); return o
def smin(a, b, k): h = np.clip(k - np.abs(a - b), 0, None) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def cone(p, a, b, ra, rb, up=None, flat=1.):
    """a rod with round ends, thicker at one end. flat < 1 presses it down along `up`"""
    ba = b - a; L = np.linalg.norm(ba); d = ba / L; q = p - a
    if up is not None and flat != 1: q = q + up * ((q @ up) * (1 / flat - 1))[..., None]
    t = np.clip((q @ d) / L, 0, 1); t = np.clip(t + (ra - rb) / L * np.linalg.norm(q - d * (q @ d)[..., None], axis=-1) / L * -1, 0, 1); return np.linalg.norm(q - ba * t[..., None], axis=-1) - (ra + (rb - ra) * t)
def egg(p, c, r, R=None):
    q = p - c; q = q if R is None else q @ np.asarray(R).T; r = np.asarray(r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
G = lambda x, w: np.exp(-(x / w) ** 2)
def digit(p, P, U, R, thumb=False):
    """one finger: three bones, a little thicker at the joints, a soft pad under each bone, skin folds over and under the joints, and a nail"""
    d = None
    for k in range(3):
        a, b = P[k], P[k + 1]; f = unit(b - a); u = U[k]; L = np.linalg.norm(b - a); end = b - f * R[k + 1] * (.95 if k == 2 else 0); B = [f, u, np.cross(f, u)]
        c = cone(p, a, end, R[k] * .97, R[k + 1] * (1. if k == 2 else .97), u, .95)
        c = smin(c, egg(p, a + f * L * (.62 if k == 2 else .50) - u * R[k] * .30, [L * (.44 if k == 2 else .42), R[k] * .82, R[k] * (.95 if k == 2 else .93)], B), .003)
        d = c if d is None else smin(d, c, .0016)
    for k in (1, 2):   # folds: fine ones across the back of a joint, one deep one on the inside
        a = P[k]; f = unit(unit(P[k + 1] - P[k]) + unit(P[k] - P[k - 1])); u = unit(U[k - 1] + U[k]); q = p - a; y, x = q @ f, q @ u; r = R[k]; z = q @ np.cross(f, u)
        w = np.clip(x / r, 0, 1); bow = y + (z / r) ** 2 * .0012; d = d + w * (.00024 * np.cos(bow * 3300) * G(bow, r * .42) * (1 if k == 1 else .7)) - w * .0004 * G(y, r * .8)
        w = np.clip(-x / r, 0, 1); d = d + w * (.0007 * G(y, .0008) + .0003 * G(y - .0028, .0007) * (k == 1))
    f = unit(P[3] - P[2]); u = U[2]; s = np.cross(f, u); r = R[3]; q = p - (P[3] - f * r * (1.12 if thumb else 1.05)); y, x, z = q @ f, q @ u, q @ s
    w, h = r * (.80 if thumb else .76), r * (1.30 if thumb else 1.18); e = ((np.abs(z) / w) ** 3.2 + (np.abs(y) / h) ** 3.2) ** (1 / 3.2); up = np.clip(x / r * 3 - .3, 0, 1); d = smax(d, x - r * (.93 - .16 * np.clip(y / h, -1, 1)) + (z / r) ** 2 * r * .30, .0016)  # the end of a finger is a little flat on top
    m = (e - 1) * w; d = d - up * .00030 * (1 / (1 + np.exp(np.clip(m / .00012, -40, 40)))) + up * .00055 * G(m - .0002, .00030) * (y < h * .80) - up * .00035 * G(m - .0013, .0007) * (y < h * .7)
    return d
def field(p):
    J = joints(); parts = {n: digit(p, *J[n], RAD[i]) for i, n in enumerate(FINGERS)}; th = digit(p, *J['thumb'], TR, True)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    # palm: the bones of the hand, filled between
    palm = None; root = np.array([[-.0005, .012, .0150], [.0010, .012, .0050], [.0005, .012, -.0050], [-.0020, .012, -.0140]])
    for i in range(4): c = cone(p, root[i], MCP[i] - [.0045, .004, 0], .0130, [.0105, .0108, .0103, .0094][i]); palm = c if palm is None else smin(palm, c, .013)
    palm = smin(palm, egg(p, np.array([-.0045, .052, -.003]), [.0125, .046, .036]), .012)
    palm = smin(palm, egg(p, np.array([-.0135, .0420, .0230]), [.0130, .0300, .0165], [[1, 0, .15], [.10, .90, .43], [-.15, -.43, .90]]), .012)   # ball of the thumb
    palm = smin(palm, egg(p, np.array([-.0125, .0380, -.0230]), [.0125, .0330, .0140]), .012)   # heel of the hand
    palm = smin(palm, egg(p, np.array([-.0110, .0790, -.0030]), [.0085, .0120, .0330]), .009)   # the pads under the fingers
    # wrist and forearm
    t = np.clip(-y / .10, 0, 1); a, b = .0275 + .0080 * t, .0195 + .0085 * t; r = np.sqrt((z / a) ** 2 + ((x + .001) / b) ** 2); arm = (r - 1) * np.minimum(a, b); arm = smax(arm, y - .016, .012); arm = smax(arm, -y - .115, .002)
    arm = smin(arm, egg(p, np.array([.0125, -.012, -.0185]), [.0085, .0110, .0085]), .008)     # the knob of the wrist
    palm = smin(palm, arm, .022)
    for i in range(4): palm = smin(palm, cone(p, np.array([.0085, .020, [.006, .002, -.003, -.007][i]]), MCP[i] + [.0045, -.010, 0], .0022, .0030), .0075)    # tendons
    for i in range(4): palm = smin(palm, egg(p, MCP[i] + [.0012, .000, 0], [.0092, .0125, .0088]), .0070)     # knuckles
    # web between thumb and hand
    palm = smin(palm, cone(p, np.array([-.0075, .055, .0330]), np.array([-.0060, .070, .0290]), .0070, .0050), .014)
    d = smin(palm, th, .0085)
    f = np.stack([parts[n] for n in FINGERS]); fi = f.min(0); fi = np.where(True, np.minimum.reduce([smin(f[i], f[i + 1], .0012) for i in range(3)]), fi); d = smin(d, fi, .0062)
    return d, f, th
def surface(step=.0008, block=12):
    """the skin as a fine mesh. Only the blocks of space that the skin runs through are worked out"""
    from skimage.measure import marching_cubes
    lo, hi = np.array([-.078, -.106, -.060]), np.array([.032, .194, .090]); n = np.ceil((hi - lo) / step / block).astype(int); half = block * step / 2
    C = np.stack(np.meshgrid(*[lo[e] + (np.arange(n[e]) + .5) * block * step for e in range(3)], indexing='ij'), -1).astype('f4'); near = np.abs(field(C)[0]) < half * 1.7321 * 1.25 + .002
    V = np.repeat(np.repeat(np.repeat(np.sign(field(C)[0]).astype('f4') * .01, block, 0), block, 1), block, 2); I = np.argwhere(near); o = (np.arange(block) + .5) * step; g = np.stack(np.meshgrid(o, o, o, indexing='ij'), -1).astype('f4')
    for k in range(0, len(I), 128):
        q = I[k:k + 128]; d = field((lo + q * block * step).astype('f4')[:, None, None, None] + g)[0]
        for (x, y, z), v in zip(q * block, d): V[x:x + block, y:y + block, z:z + block] = v
    v, f, _, _ = marching_cubes(V, 0, spacing=(step,) * 3); return v + lo + step / 2, f
