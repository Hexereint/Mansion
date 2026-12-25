"""Packs the arms for the game: python pack.py <dir with arm_* and poses_*> <public/t>. Writes arm_<id>.bin and arm_<id>_c.webp, _n.webp
The .bin, gzipped: length of the head (u32), the head as JSON, then points i16x3, normals i8x4, uv u16x2, bones u8x4, weights u8x4, corners u16, each on a multiple of 4 bytes"""
import sys, os, json, gzip; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np
from PIL import Image
from arm import BONES; from sleeve import C as SL; from poses import SHOULDER
def main(d, out):
    for id in ('rationalist', 'stranger', 'coward'):
        z = np.load(f'{d}/arm_{id}.npz'); v, n = z['v'], z['n']; k = float(np.abs(v).max()) / 32767; w = np.floor(z['w'] * 255 + .5).astype(int); w[:, 0] += 255 - w.sum(1); P = json.load(open(f'{d}/poses_{id}.json'))
        assert len(v) < 65536 and w.min() >= 0 and z['uv'].min() >= 0 and z['uv'].max() <= 1, id
        for p in P.values(): p.pop('M'); p.pop('o'); p['q'] = {b: [round(x, 5) for x in q] for b, q in p['q'].items()}
        rnd = lambda x: [rnd(y) for y in x] if isinstance(x, list) else round(x, 5) if isinstance(x, float) else {a: rnd(b) for a, b in x.items()} if isinstance(x, dict) else x
        body = [np.round(v / k).astype('<i2'), np.c_[np.round(n * 127), np.zeros(len(n))].astype('i1'), np.round(z['uv'] * 65535).astype('<u2'), z['j'].astype('u1'), w.astype('u1'), z['f'].astype('<u2')]
        head = json.dumps(dict(nv=len(v), nf=len(z['f']), hand=int(z['hand']), scale=k, bones=BONES, heads=np.round(z['heads'], 5).tolist(), up=SL[id]['up'], fore=SL[id]['fore'], shoulder=SHOULDER[id].tolist(), poses=rnd(P)), separators=(',', ':')).encode(); pad = lambda b: b + b'\0' * (-len(b) % 4); head += b' ' * (-len(head) % 4)
        open(f'{out}/arm_{id}.bin', 'wb').write(gzip.compress(len(head).to_bytes(4, 'little') + head + b''.join(pad(a.tobytes()) for a in body), 9, mtime=0))
        for t, q in (('c', 88), ('n', 92)): Image.open(f'{d}/arm_{id}_{t}.png').convert('RGB').save(f'{out}/arm_{id}_{t}.webp', quality=q, method=5)
        print(id, *(f"{x} {os.path.getsize(f'{out}/arm_{id}{x}') // 1024} KB" for x in ('.bin', '_c.webp', '_n.webp')))
if __name__ == '__main__': main(*sys.argv[1:3])
