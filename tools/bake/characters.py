# Turns the three leads (art/characters/*.glb, Hexen's own models) into what the mirrors load: public/t/body_<id>.json (skin,
# bones and weights) and one picture each. The files stand with their arms out; here the arms come down, the right one forward
# to hold a torch, and each hand gets a point that whatever it holds is hung from. Run: python3 tools/bake/characters.py
import json, struct, base64, io, os
import numpy as np
from PIL import Image
SRC, OUT = 'art/characters/', 'public/t/'
TY = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
SIDE = {'Shoulder': 'clavicle', 'Arm': 'upperarm', 'ForeArm': 'lowerarm', 'Hand': 'hand', 'HandFingers': 'fingers', 'UpLeg': 'thigh', 'Leg': 'calf', 'Foot': 'foot', 'ToeBase': 'ball'}
NAME = {'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_03', 'Neck': 'neck_01', 'Head': 'head', **{S + k: v + '_' + s for S, s in (('Left', 'l'), ('Right', 'r')) for k, v in SIDE.items()}}
KIND = {'Mat': 'matt', 'FaceShadow': 'shade', 'HairRim': 'rim'}
# which way each part of the arms points (x out from the body, y up, z forward), and how the hand turns about its own length
POSE = {'l': {'upperarm': (.20, -.98, -.02), 'lowerarm': (.13, -.97, .20), 'hand': (.02, -.98, .20)}, 'r': {'upperarm': (.26, -.96, .06), 'lowerarm': (.10, -.76, .64), 'hand': (-.02, -.96, .28)}}
GRIP = (.034, .012, .006) # from the knuckles toward the body, up, and ahead
if __name__ == '__main__' and os.environ.get('POSE'): exec(os.environ['POSE'])
e = lambda a: base64.b64encode(a.tobytes()).decode(); unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def quat(M):
    m = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0); K = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
    w, v = np.linalg.eigh(K); return v[:, w.argmax()]
def rot(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def about(a, t): return rot([*(unit(a) * np.sin(t / 2)), np.cos(t / 2)])
def arc(a, b): a, b = unit(a), unit(b); c = np.cross(a, b); return about(c, np.arctan2(np.linalg.norm(c), a @ b)) if np.linalg.norm(c) > 1e-6 else np.eye(3)
for id in ('rationalist', 'stranger', 'coward'):
    d = open(f'{SRC}{id.capitalize()}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = W[a['type']]; t = np.dtype(TY[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', w * t.itemsize)
        return np.lib.stride_tricks.as_strided(np.frombuffer(b, t, offset=o, count=(s * (a['count'] - 1)) // t.itemsize + w), (a['count'], w), (s, t.itemsize)).copy()
    N, S = j['nodes'], j['skins'][0]; up = {c: i for i, q in enumerate(N) for c in q.get('children', [])}; J = S['joints']; mesh = next(q for q in N if 'mesh' in q); inv = acc(S['inverseBindMatrices'])
    order = []
    def add(i): # a parent always comes before its children
        if i in order: return
        if up.get(i) in J: add(up[i])
        order.append(i)
    for i in J: add(i)
    name = [NAME[N[i]['name']] for i in order]; par = [order.index(up[i]) if up.get(i) in J else -1 for i in order]; at = {n: k for k, n in enumerate(name)}
    bind = [np.linalg.inv(inv[J.index(i)].reshape(4, 4).T) for i in order]; pos = [m[:3, 3] for m in bind]; R = [rot(quat(m)) for m in bind]
    # the arms come down: every part swings the shortest way to where it should point
    turn = [np.eye(3)] * len(name); P = [None] * len(name)
    for k, n in enumerate(name):
        q = n[:-2]; s = n[-1]; f = {'upperarm': 'lowerarm', 'lowerarm': 'hand', 'hand': 'fingers'}.get(q); turn[k] = turn[par[k]] if par[k] >= 0 else np.eye(3)
        if f: x, y, z = POSE[s][q]; turn[k] = arc(turn[k] @ (pos[at[f + '_' + s]] - pos[k]), [x if s == 'l' else -x, y, z]) @ turn[k]
        P[k] = pos[k] if par[k] < 0 else P[par[k]] + turn[par[k]] @ (pos[k] - pos[par[k]])
    bones = []; r = lambda v: [round(float(x), 6) for x in v]; world = [turn[k] @ R[k] for k in range(len(name))]
    for k, n in enumerate(name): p = par[k]; I = np.eye(3) if p < 0 else world[p]; bones.append({'n': n, 'p': p, 't': r(I.T @ (P[k] - (0 if p < 0 else P[p]))), 'r': r(quat(I.T @ world[k])), 'b': r(np.linalg.inv(np.block([[R[k], pos[k][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])).T.ravel())})
    remap = np.array([order.index(i) for i in J], 'u1'); parts = []; stats = []; skin = []
    for p in j['meshes'][mesh['mesh']]['primitives']:
        A = p['attributes']; V, NN, U, JI, WT = (acc(A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')); I = acc(p['indices']); assert abs(V).max() < 2.0 and len(V) < 65536
        JI = remap[JI]; w = np.round(WT / WT.sum(1, keepdims=True) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); kind = KIND[j['materials'][p['material']]['name'].split('_')[1]]; skin.append((V, JI, WT))
        parts.append({'kind': kind, 'p': e(np.round(V * 16000).astype('<i2')), 'n': e(np.round(NN * 127).astype('i1')), 'u': e(np.round(U.clip(0, 1) * 65535).astype('<u2')), 'j': e(JI.astype('u1')), 'w': e(w.astype('u1')), 'i': e(I.astype('<u2'))}); stats.append((kind, len(V), len(I) // 3, float(U.min()), float(U.max())))
    # the hollow of each hand, where a handle lies along the line ahead: just inside the knuckles, with the fingers round it from below
    for s in 'lr':
        h, f = at['hand_' + s], at['fingers_' + s]; g = P[f] + np.array([-GRIP[0] if s == 'l' else GRIP[0], GRIP[1], GRIP[2]])
        bones.append({'n': 'middle_02_' + s, 'p': h, 't': r(world[h].T @ (g - P[h])), 'r': r(quat(world[h].T)), 'b': r(np.eye(4).ravel())})
        # a torch lies in it pointing ahead, its top side up
        if s == 'r': X = {'rationalist': (1, 0, 0), 'stranger': (0, -1, 0), 'coward': (1, 0, 0)}[id]; T = np.array([X, (0, 0, 1), np.cross(X, (0, 0, 1))], float).T; bones.append({'n': 'torch_socket', 'p': h, 't': r(world[h].T @ (g - P[h])), 'r': r(quat(world[h].T @ T)), 'b': r(np.eye(4).ravel())})
    json.dump({'bones': bones, 'parts': parts}, open(f'{OUT}body_{id}.json', 'w'), separators=(',', ':')); v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0); Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').save(f'{OUT}body_{id}_c.webp', quality=84, method=6)
    print(id, stats, os.path.getsize(f'{OUT}body_{id}.json'), os.path.getsize(f'{OUT}body_{id}_c.webp'))
