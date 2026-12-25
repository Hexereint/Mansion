# The hands in view: the right arm of each lead (art/characters/*.glb, Hexen's own models), taken apart into palm, thumb, four fingers,
# cuff and sleeve, and written to public/t/arms.bin. src/gfx/arms.js bends them round whatever is held; the left hand is the right one
# mirrored. The points, the corners and the picture they wear are those of the figure in the mirrors, at the same size.
# The hand's own space: wrist at the origin, fingers along -y, thumb toward +z, palm toward +x, the arm going up +y.
# Run: python3 tools/bake/arms.py
from pack import save
import json, struct, base64
import numpy as np
SRC, OUT = 'art/characters/', 'public/t/'
TY = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
e = lambda a: base64.b64encode(a.tobytes()).decode(); unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def frame(Y, z): Y = unit(Y); Z = unit(np.asarray(z, float) - Y * (Y @ z)); return np.array([np.cross(Y, Z), Y, Z])
out = {}
for id in ('rationalist', 'stranger', 'coward'):
    d = open(f'{SRC}{id.capitalize()}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = W[a['type']]; t = np.dtype(TY[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', w * t.itemsize)
        return np.lib.stride_tricks.as_strided(np.frombuffer(b, t, offset=o, count=(s * (a['count'] - 1)) // t.itemsize + w), (a['count'], w), (s, t.itemsize)).copy()
    N, S = j['nodes'], j['skins'][0]; J = [N[i]['name'] for i in S['joints']]; inv = acc(S['inverseBindMatrices']); pos = {q: np.linalg.inv(inv[k].reshape(4, 4).T)[:3, 3] for k, q in enumerate(J)}
    prim = max(j['meshes'][next(q for q in N if 'mesh' in q)['mesh']]['primitives'], key=lambda p: j['accessors'][p['attributes']['POSITION']]['count']); A = prim['attributes']
    V, NN, U, JI, WT = (acc(A[k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')); I = acc(prim['indices']).reshape(-1, 3).astype(int)
    arm = sum((WT * (JI == J.index('Right' + k))).sum(1) for k in ('Arm', 'ForeArm', 'Hand', 'HandFingers')); T = I[(arm[I] > .5).all(1)]
    key = {}; C = np.array([key.setdefault(tuple(np.round(v, 5)), len(key)) for v in V]); par = list(range(len(key)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for x, y, z in C[T]: par[f(x)] = f(y); par[f(y)] = f(z)
    root = np.array([f(C[t[0]]) for t in T]); O, K, E, H = (pos['Right' + k] for k in ('Hand', 'HandFingers', 'ForeArm', 'Arm')); M = frame(O - K, (0, 0, 1)); P = (V - O) @ M.T
    parts = {}; pieces = [T[root == r] for r in set(root)]; bylen = lambda n: [t for t in pieces if len(t) == n]
    # palm and digits
    def raw(t, Q): u, ix = np.unique(t, return_inverse=True); return u, {'p': e(np.round(Q[u] * 5e4).astype('<i2')), 'u': e(np.round(U[u].clip(0, 1) * 65535).astype('<u2')), 'i': e(ix.reshape(-1).astype('<u2'))}
    palm = bylen(110)[0]; q = P[np.unique(palm)]; _, parts['palm'] = raw(palm, P)
    fingers = sorted(bylen(63), key=lambda t: -P[t].reshape(-1, 3)[:, 2].mean()); info = []
    for i, t in enumerate(fingers + [bylen(72)[0]]): # rings from the open end to the tip, each with its own frame: along, across, and up to the nail
        E_ = {}; adj = {}
        for a in C[t]:
            for k in range(3): x, y = a[k], a[(k + 1) % 3]; h = tuple(sorted((x, y))); E_[h] = E_.get(h, 0) + 1; adj.setdefault(x, set()).add(y); adj.setdefault(y, set()).add(x)
        first = sorted({v for h, c in E_.items() if c == 1 for v in h}); lev = {v: 0 for v in first}; cur = first
        while cur:
            nxt = sorted({u for v in cur for u in adj[v] if u not in lev})
            for u in nxt: lev[u] = lev[cur[0]] + 1
            cur = nxt
        at = {}; [at.__setitem__(C[v], P[v]) for v in np.unique(t)]; n = max(lev.values()); ring = [np.array([at[v] for v in lev if lev[v] == k]) for k in range(n + 1)]; mid = [r.mean(0) for r in ring]
        if len(ring[-1]) == 1: mid[-1] = mid[-2] + 0 # the point at the very tip belongs to the last ring
        want = np.array([-1, 0, 0]) if i < 4 else np.array([-.55, -.1, .85]); F = []
        L = n - 1
        for k in range(L + 1): d_ = unit(unit(mid[min(L, k + 1)] - mid[k] if k < L else mid[k] - mid[k - 1]) + unit(mid[k] - mid[k - 1] if k else mid[1] - mid[0])); lat = unit(np.cross(want, d_)); F.append((mid[k], np.array([d_, lat, np.cross(d_, lat)])))
        u = np.unique(t); lv = np.array([min(L, lev[C[v]]) for v in u]); Q = P.copy(); Q[u] = [F[l][1] @ (P[v] - F[l][0]) for v, l in zip(u, lv)]; _, r = raw(t, Q); r['j'] = e(lv.astype('u1')); parts[f'd{i}'] = r
        rad = [float(np.linalg.norm(g - g.mean(0), axis=1).max()) for g in ring[:L + 1]]; low = [float(-min((F[k][1] @ (x - F[k][0]))[2] for x in ring[k])) for k in range(L + 1)]
        info.append({'c': [[round(float(x), 5) for x in m] for m in mid[:L + 1]], 'r': [round(x, 5) for x in rad], 'low': [round(x, 5) for x in low]})
    # cuff and sleeve, the elbow straightened: up the forearm, then on along the upper arm
    F1, F2 = frame(E - O, M[2]), frame(H - E, M[2]); l1 = np.linalg.norm(E - O); rest = [t for t in pieces if len(t) not in (63, 72, 110) and len(t) > 20]; Q = np.zeros_like(P)
    def straight(v): p1 = F1 @ (v - O); p2 = F2 @ (v - E) + [0, l1, 0]; k = np.clip((p1[1] - l1 + .05) / .10, 0, 1); return p1 * (1 - k) + p2 * k
    for t in rest: u = np.unique(t); Q[u] = [straight(V[v]) for v in u]
    for n_, t in zip(('sleeve', 'cuff'), sorted(rest, key=lambda t: -len(t))): t = t[(Q[t][:, :, 1] < .46).any(1)]; _, parts[n_] = raw(t, Q); g = Q[np.unique(t)]; print(id, n_, len(t), g.min(0).round(3), g.max(0).round(3))
    inner = q[(abs(q[:, 1] - .68 * info[1]['c'][0][1]) < .018) & (abs(q[:, 2]) < .034)]; out[id] = {'parts': parts, 'digits': info, 'gap': round(float(inner[:, 0].max()), 5), 'back': round(float(-inner[:, 0].min()), 5)}
    print(id, 'gap', out[id]['gap'], 'back', out[id]['back'], 'palm', q.min(0).round(3), q.max(0).round(3)); [print('  ', d_) for d_ in info]
save(out, OUT + 'arms.bin')
