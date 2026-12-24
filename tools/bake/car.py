# Turns the car model (art/car/executive-sedan.glb, credited in docs/CAR.md) into what the game loads: public/t/car.json, points per
# material in metres with the nose toward -z, and the number plate's picture. Parts nobody can see (springs, exhaust) are left out.
# Run: python3 tools/bake/car.py
import json, struct, base64, io, os
import numpy as np
from PIL import Image
d = open('art/car/executive-sedan.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
TY = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
SKIP = {'Exhaust', 'Chassis', 'Spring', 'Damper', 'Bolt', 'Steel', 'Cast', 'Pad', 'Caliper_Grey', 'Mesh_Square', 'Disc_Hat', 'Screens', 'Mirror'}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = W[a['type']]; t = np.dtype(TY[a['componentType']])
    return np.ndarray((a['count'], w), t, b, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', w * t.itemsize), t.itemsize)).copy()
def image(m):
    t = j['materials'][m]['pbrMetallicRoughness'].get('baseColorTexture')
    if not t: return None
    x = j['textures'][t['index']]; s = x.get('source', x.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); v = j['bufferViews'][j['images'][s]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB')
e = lambda a: base64.b64encode(a.tobytes()).decode(); out = []
for q in j['nodes']:
    if 'mesh' not in q or q['name'] in ('Wheel_FR', 'Wheel_RL', 'Wheel_RR'): continue
    part = {'Body': 'body', 'Wheel_FL': 'tyre', 'Steering_Wheel': 'wheel'}[q['name']]
    for p in j['meshes'][q['mesh']]['primitives']:
        m = j['materials'][p['material']]['name']
        if m in SKIP: continue
        P, N, I = acc(p['attributes']['POSITION']), acc(p['attributes']['NORMAL']), acc(p['indices']).ravel(); f = [-1, 1, -1]
        # one point where the game cannot tell two apart
        K = np.c_[np.round(P * f * 1e4).astype('<i2'), np.round(N * f * 127).astype('<i2')]; K, inv = np.unique(K, axis=0, return_inverse=True); I = inv.ravel()[I].reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; assert len(K) < 65536
        o = {'part': part, 'kind': m, 'p': e(K[:, :3].astype('<i2')), 'n': e(K[:, 3:].astype('i1')), 'i': e(I.astype('<u2'))}
        if m == 'Plate': o = {'part': part, 'kind': m, 'p': e(np.round(P * f * 1e4).astype('<i2')), 'n': e(np.round(N * f * 127).astype('i1')), 'u': e(np.round(acc(p['attributes']['TEXCOORD_0']).clip(0, 1) * 65535).astype('<u2')), 'i': e(acc(p['indices']).ravel().astype('<u2'))}; image(p['material']).resize((512, 512 * image(p['material']).height // image(p['material']).width)).save('public/t/car_plate_c.webp', quality=85)
        out.append(o); im = image(p['material']); c = j['materials'][p['material']]['pbrMetallicRoughness'].get('baseColorFactor'); print(part, m, len(I), 'average', np.asarray(im).mean((0, 1)).round() if im else c)
json.dump(out, open('public/t/car.json', 'w'), separators=(',', ':')); print(os.path.getsize('public/t/car.json'))
