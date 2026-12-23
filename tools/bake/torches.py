# Turns the three torch models (art/torches/*.glb) into what the game loads: public/t/torches.json, a list of parts per torch in
# metres, and one picture each. Run: python3 tools/bake/torches.py
import json, struct, base64, io, os
import numpy as np
from PIL import Image
SRC, OUT, all_ = 'art/torches/', 'public/t/', {}
KIND = {'plastic': 5, 'rubber': 7, 'metal': 3, 'beam': 'beam', 'bulb': 'bulb', 'lantern': 'lantern'}; TY = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
for id in ('rationalist', 'stranger', 'coward'):
    d = open(f'{SRC}torch-{id}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = W[a['type']]; t = np.dtype(TY[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', w * t.itemsize)
        return np.lib.stride_tricks.as_strided(np.frombuffer(b, t, offset=o, count=(s * (a['count'] - 1)) // t.itemsize + w), (a['count'], w), (s, t.itemsize)).copy()
    parts = []; e = lambda a: base64.b64encode(a.tobytes()).decode()
    for m in j['nodes']:
        for p in j['meshes'][m['mesh']]['primitives']:
            P, N, U = (acc(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = acc(p['indices']); assert abs(P).max() < .32 and U.min() > -.001 and U.max() < 1.001
            parts.append({'part': m['name'].split(' torch')[1].strip() or 'body', 'kind': KIND[j['materials'][p['material']]['name'].split()[-1]], 'p': e(np.round(P * 1e5).astype('<i2')), 'n': e(np.round(N * 127).astype('i1')), 'u': e(np.round(U.clip(0, 1) * 65535).astype('<u2')), 'i': e(I.astype('<u2'))})
    all_[id] = parts; v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0); Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').save(f'{OUT}torch_{id}_c.webp', quality=90, method=6)
json.dump(all_, open(OUT + 'torches.json', 'w'), separators=(',', ':')); print(os.path.getsize(OUT + 'torches.json'), [os.path.getsize(f'{OUT}torch_{i}_c.webp') for i in all_])
