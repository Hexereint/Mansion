# Turns the three leads (art/characters/*.glb) into what the mirrors load: public/t/body_<id>.json (skin, bones and weights in
# their resting pose) and one picture each. Run: python3 tools/bake/characters.py
import json, struct, base64, io, os
import numpy as np
from PIL import Image
SRC, OUT = 'art/characters/', 'public/t/'
TY = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
e = lambda a: base64.b64encode(a.tobytes()).decode()
for id in ('rationalist', 'stranger', 'coward'):
    d = open(f'{SRC}character-{id}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = W[a['type']]; t = np.dtype(TY[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', w * t.itemsize)
        return np.lib.stride_tricks.as_strided(np.frombuffer(b, t, offset=o, count=(s * (a['count'] - 1)) // t.itemsize + w), (a['count'], w), (s, t.itemsize)).copy()
    N, S = j['nodes'], j['skins'][0]; up = {c: i for i, q in enumerate(N) for c in q.get('children', [])}; J = S['joints']; mesh = next(q for q in N if 'mesh' in q); inv = acc(S['inverseBindMatrices'])
    # joints in an order where a parent always comes before its children; anything above the first joint must be still
    order = []; seen = set()
    def add(i):
        if i in seen: return
        if up.get(i) in J: add(up[i])
        seen.add(i); order.append(i)
    for i in J: add(i)
    for i in J:
        p = up.get(i)
        while p is not None and p not in J:
            assert not {'translation', 'rotation', 'scale', 'matrix'} & set(N[p]), N[p]; p = up.get(p)
    r = lambda v: [round(float(x), 6) for x in v]
    bones = [{'n': N[i]['name'], 'p': order.index(up[i]) if up.get(i) in J else -1, 't': r(N[i].get('translation', [0, 0, 0])), 'r': r(N[i].get('rotation', [0, 0, 0, 1])), 'b': r(inv[J.index(i)])} for i in order]
    remap = np.array([order.index(i) for i in J], 'u1'); name = [q['n'] for q in bones]; head = [k for k, q in enumerate(name) if q in ('head', 'eye_l', 'eye_r') or q.startswith(('head', 'eye'))]
    parts = []; stats = []
    for p in j['meshes'][mesh['mesh']]['primitives']:
        A = p['attributes']; P, NN, U, JI, WT = (acc(A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')); I = acc(p['indices']); assert abs(P).max() < 2.0 and len(P) < 65536
        JI = remap[JI]; w = np.round(WT / WT.sum(1, keepdims=True) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); kind = j['materials'][p['material']]['name']; T = np.full(len(P), 255, 'u1')
        if id == 'stranger': # a shadow lies on their face whatever the light does
            on = (np.isin(JI, head) * WT).sum(1); hz = P[on > .5] if (on > .5).any() else P; y0, y1 = 1.47, 1.72; f = np.clip((P[:, 2] - .015) / .05, 0, 1) * np.clip((P[:, 1] - y0) / .03, 0, 1) * np.clip((y1 - P[:, 1]) / .03, 0, 1) * (on > .5); T = np.round(255 * (1 - .86 * f)).astype('u1')
        parts.append({'kind': kind, 'p': e(np.round(P * 16000).astype('<i2')), 'n': e(np.round(NN * 127).astype('i1')), 'u': e(np.round(U.clip(0, 1) * 65535).astype('<u2')), 'j': e(JI.astype('u1')), 'w': e(w.astype('u1')), 'd': e(T), 'i': e(I.astype('<u2'))}); stats.append((kind, len(P), len(I) // 3, U.min(), U.max()))
    json.dump({'bones': bones, 'parts': parts}, open(f'{OUT}body_{id}.json', 'w'), separators=(',', ':')); v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0); Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').save(f'{OUT}body_{id}_c.webp', quality=88, method=6)
    print(id, stats, os.path.getsize(f'{OUT}body_{id}.json'), os.path.getsize(f'{OUT}body_{id}_c.webp'), name)
