"""Sounds worked out from nothing but numbers, for the anomalies that came later: utensils falling, a pebble on a window, a wet hand on
the glass, somebody climbing over a crash barrier. They are added to public/s/anomalies.bin; every other clip in it stays as it is.
   python3 tools/bake/hauntsound.py [names]      only those named, or all of them. needs numpy, scipy and ffmpeg"""
import base64, gzip, json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pack
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); SR = 44100; R = np.random.default_rng(18)
def f_(x, lo=0, hi=0): 
    if lo: x = sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    return sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x) if hi else x
def modes(fs, ds, gs, n): t = np.arange(n) / SR; return sum(g * np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / d) for f, d, g in zip(fs, ds, gs))
def put(y, t, x, g=1): k = int(t * SR); m = min(len(x), len(y) - k); y[k:k + m] += x[:m] * g
def level(x, v): return np.tanh(x * v / np.abs(x).max() * 1.05)
def thing(big): # one piece of steel, struck: always the same tones, however it is hit
    f0 = R.uniform(700, 1300) if big else R.uniform(1900, 3400); k = np.array([1, 2.32, 2.76, 4.1, 5.4, 6.9]) * R.uniform(.97, 1.03, 6); return f0 * k, (.20 if big else .085) * np.array([1, .8, .6, .42, .3, .2])
def hit(th, hard): n = int(.7 * SR); g = np.array([1, .8, .7, .55, .4, .3]) * R.uniform(.3, 1, 6) * np.array([1] * 3 + [hard] * 3); x = modes(th[0], th[1], g, n); c = f_(R.normal(size=n), 2500) * np.exp(-np.arange(n) / SR / .002); return x + c * .9 * hard
def clatter(pieces, big): # each lands, bounces quicker and quicker, and rings out flat on the tiles
    y = np.zeros(int(2.3 * SR))
    for i in range(pieces):
        th = thing(i < big); t = .01 + i * R.uniform(.03, .13); gap = R.uniform(.16, .26); g = R.uniform(.7, 1)
        while gap > .012 and t < 1.7: put(y, t, hit(th, min(1, g)), g); t += gap * R.uniform(.85, 1.1); gap *= R.uniform(.56, .72); g *= .74
    d = np.zeros_like(y); [put(d, a, y, b) for a, b in ((.031, .16), (.053, .12), (.087, .09), (.131, .06))]; return level(y + f_(d, 0, 3500), .5)
def pebble(): # a stone as big as a walnut: the crack of it, the pane ringing in its putty, and the sash knocking after
    n = int(.5 * SR); t = np.arange(n) / SR; f = R.uniform(1900, 2700); x = modes([f, f * 1.47, f * 2.21, f * 2.9], [.022, .016, .010, .006], [1, .75, .6, .4], n) + modes([148, 236, 391, 640, 905], [.085, .070, .050, .036, .026], [1.0, .95, .7, .5, .35], n)
    x += f_(R.normal(size=n), 1400) * np.exp(-t / .0018) * 2.2; k = R.uniform(.045, .075); put(x, k, modes([f * 1.1, f * 1.62], [.012, .009], [.4, .3], int(.1 * SR)) + modes([190, 420], [.04, .03], [.25, .2], int(.1 * SR))); return level(x, .72)
def slap(k): # flat palm on a wet pane: the smack, the pane in its frame, the water squeezed out
    n = int(.9 * SR); t = np.arange(n) / SR; x = f_(R.normal(size=n), 350, 3800) * (np.exp(-t / .013) + .35 * np.exp(-((t - .014) / .006) ** 2)) * 3; x += modes([96, 143, 212, 345], [.09, .07, .06, .04], [1.6, 1.1, .8, .5], n); z = f_(R.normal(size=n), 900, 5200); x += z * np.exp(-((t - .10) / .07) ** 2) * .16 * (1 + np.sin(2 * np.pi * (38 + 30 * k) * t)); r = np.zeros(n)
    for i in range(5): put(r, .035 + i * .029, modes([1240, 2110, 3300], [.012] * 3, [1, .7, .5], int(.1 * SR)), .22 * .7 ** i)
    return level(x + r, .75)
def climb(): # cloth over steel, a knee against the rail, and two feet on the road
    n = int(1.9 * SR); t = np.arange(n) / SR; y = f_(R.normal(size=n), 500, 4200) * .05 * (np.exp(-((t - .35) / .2) ** 2) + np.exp(-((t - .95) / .22) ** 2))
    for at, g in ((.12, .5), (.62, .8), (1.02, .4)): put(y, at, modes([118, 187, 263, 431, 702], [.22, .2, .16, .1, .06], [1, .7, .6, .35, .2], int(.8 * SR)), g * .28)
    for at, g in ((1.42, 1), (1.55, .7)): m = int(.16 * SR); put(y, at, f_(R.normal(size=m), 90, 1300) * np.exp(-np.arange(m) / SR / .022), g * .7)
    return level(y, .45)
NEW = {'utensil': [clatter(1, 0), clatter(3, 1), clatter(2, 0), clatter(4, 1)], 'pebble': [pebble() for _ in range(5)], 'slap': [slap(0), slap(1)], 'climb': [climb()]}
def mp3(x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-write_xing', '0', '-b:a', '72k', '-f', 'mp3', '-'], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), capture_output=True, check=True).stdout
P = ROOT + '/public/s/anomalies.bin'; d = gzip.decompress(open(P, 'rb').read()); n = int.from_bytes(d[:4], 'little'); j = json.loads(d[4:4 + n]); body = d[4 + n:]
for k, v in j['clips'].items():
    for i, q in enumerate(v): o, l, s, lag, w = q['@']; assert s == 1 and not lag and not w; v[i] = base64.b64encode(body[o:o + l]).decode()
for k, v in NEW.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    j['clips'][k] = [base64.b64encode(mp3(x)).decode() for x in v]; print(k, [round(len(x) / SR, 2) for x in v])
print(pack.save(j, P) // 1024, 'KB', len(j['clips']), 'sounds')
