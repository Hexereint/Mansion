"""Packs a data file for the game, without losing anything: python3 -I tools/bake/pack.py <in.json> <out.bin>
In the JSON, lists of numbers are written as base64. Here they are laid end to end as they are, after a description of the rest, and
the whole is gzipped. Before that each list is put in the order that squeezes best (columns together, steps instead of values, low
bytes before high ones); src/core/pack.js puts it back."""
import base64, gzip, json, sys, zlib
import numpy as np
TWO, ONE = {'p', 'u', 'i', 'pts', 'patchRays', 'probeRays', 'map'}, {'n', 'j', 'w', 'nrm', 'alb', 'sp'}
size = lambda b: len(zlib.compress(b, 6))
def forms(b, s, key):
    a = np.frombuffer(b, '<u2' if s == 2 else 'u1'); widths = {'probeRays': [0, 128], 'patchRays': [0]}.get(key, [0, 2, 3, 4]); lags = [0] if key == 'probeRays' else [0, 1, 2, 3, 4]
    for w in widths:
        if w and len(a) % w: continue
        t = a.reshape(-1, w).T.reshape(-1) if w else a
        for l in lags:
            d = t.copy(); 
            if l: d[l:] = t[l:] - t[:-l]
            yield (d.view('u1').reshape(-1, 2).T.tobytes() if s == 2 else d.tobytes()), l, w
def pack(src, out):
    body = bytearray(); one = ONE | {'c', 'z'} if '/a/' in out else ONE  # the figures of the anomalies also have colours, and a picture its relief
    def put(b, s, key=''):
        if s == 2 and len(b) % 2: s = 1
        c, l, w = min(forms(b, s, key), key=lambda f: size(f[0])) if s and b else (b, 0, 0); o = len(body); body.extend(c); return {'@': [o, len(b), s or 1, l, w]}
    def walk(v, key='', raw=False):
        if isinstance(v, dict): return {k: x if k == 'bones' else walk(x, k, raw or k == 'clips') for k, x in v.items()}
        if isinstance(v, list): return [walk(x, key, raw) for x in v]
        if not isinstance(v, str) or not (raw or key in TWO or key in one): return v
        b = base64.b64decode(v); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
        if key == 'patchRays': b = np.sort(np.frombuffer(b, '<u2').reshape(-1, 32), 1).tobytes()  # what a patch sees is averaged, so the order is free
        return put(b, 0 if raw else 2 if key in TWO else 1, key)
    d = json.load(open(src)); j = json.dumps(walk(d, raw='hold' in out), separators=(',', ':'), ensure_ascii=False).encode()
    open(out, 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + bytes(body), 9, mtime=0))
def save(d, out):  # for the other tools here: a description straight to a packed file
    import os, tempfile
    f = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False); json.dump(d, f); f.close(); pack(f.name, out); os.unlink(f.name); return os.path.getsize(out)
if __name__ == '__main__': pack(*sys.argv[1:3])
