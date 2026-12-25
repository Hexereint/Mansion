#!/usr/bin/env python3
"""Cuts the game's sounds out of public-domain (CC0) recordings and packs them into public/s/sounds.bin.
   python3 tools/bake/sound.py [folder for the downloads]      needs ffmpeg, numpy and scipy
Every source is listed below with its author; docs/SOUNDS.md is written from the same list."""
from pack import save
import base64, io, json, os, re, subprocess, sys, urllib.request, urllib.parse, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.signal import butter, sosfiltfilt, fftconvolve
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); DL = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'node_modules/.sounds')); os.makedirs(DL, exist_ok=True)
SR = 44100; ESC = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/'; RPG = 'https://raw.githubusercontent.com/Boyquotes/kenney-rpg-audio-for-godot/HEAD/addons/kenney%20rpg%20audio/'; IMP = 'https://raw.githubusercontent.com/mge372585-png/kenney-audio-packs/HEAD/kenney_impact-sounds.zip'
USED = set(); CACHE = {}
def get(url, name):
    p = os.path.join(DL, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(url, timeout=60) as r, open(p + '.part', 'wb') as f: f.write(r.read())
        os.rename(p + '.part', p)
    return p
def pcm(path): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def src(s):
    if s in CACHE: return CACHE[s]
    USED.add(s); k, n = s.split(':')
    if k == 'e': p = get(ESC + 'audio/' + n + '.wav', n + '.wav')
    elif k == 'r': p = get(RPG + n + '.ogg', 'rpg_' + n + '.ogg')
    else:
        p = os.path.join(DL, 'imp_' + n + '.ogg')
        if not os.path.exists(p): open(p, 'wb').write(zipfile.ZipFile(get(IMP, 'impact.zip')).read('Audio/' + n + '.ogg'))
    CACHE[s] = pcm(p); return CACHE[s]
def band(x, hp=0, lp=0):
    if hp: x = sosfiltfilt(butter(3, hp, 'high', fs=SR, output='sos'), x)
    if lp: x = sosfiltfilt(butter(2, lp, 'low', fs=SR, output='sos'), x)
    return x
def rate(x, r):
    if isinstance(r, (int, float)) and r == 1: return x
    n = len(x); r = np.interp(np.linspace(0, 1, 64), np.linspace(0, 1, len(np.atleast_1d(r))), np.atleast_1d(r)); m = int(n / r.mean()); pos = np.cumsum(np.interp(np.linspace(0, 1, m), np.linspace(0, 1, 64), r)); return np.interp(pos[pos < n - 1], np.arange(n), x)
def fade(x, a=.004, b=.05):
    x = x.copy(); i, j = min(int(a * SR), len(x) // 3), min(int(b * SR), len(x) // 2); x[:i] *= np.linspace(0, 1, i) ** 1.2; x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2; return x
def loud(x, w=.05): n = int(w * SR); return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same').max()) if len(x) > n else np.sqrt((x * x).mean())
def cut(s, a=0, b=None, hp=45, lp=0, r=1, i=.004, o=.06, g=1): x = src(s); x = x[int(a * SR):int(b * SR) if b else None]; x = fade(rate(band(x, hp, lp), r), i, o); return x / max(loud(x), 1e-6) * g
def mix(*L):
    n = max(int(t * SR) + len(x) for t, x in L); y = np.zeros(n)
    for t, x in L: k = int(t * SR); y[k:k + len(x)] += x
    return y
def tone(d, f0, f1, g=1, tau=.12): t = np.arange(int(d * SR)) / SR; f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * g
def tail(x, d=1.6, k=.35, lp=1600): # a little of the open air or a large room behind the sound
    R = np.random.default_rng(3); n = int(d * SR); h = band(R.standard_normal(n) * np.exp(-np.arange(n) / SR / (d / 5)), 0, lp); h /= np.sqrt((h * h).sum()); w = fftconvolve(x, h); w[:len(x)] = w[:len(x)] * k + x; w[len(x):] *= k; return fade(w, .001, .3)
def one(x, level=.22, peak=.93):
    x = x * level / max(loud(x), 1e-6); over = abs(x).max()
    if over > peak: x = np.tanh(x / peak * 1.0) * peak if over < peak * 2.2 else np.tanh(x * (2.2 / over)) * peak / np.tanh(2.2)
    return x
def bed(s, a=.02, b=4.98, hp=40, lp=0, r=1, level=.10):
    x = rate(band(src(s)[int(a * SR):int(b * SR)], hp, lp), r); x = x * level / np.sqrt((x * x).mean()); m = abs(x).max(); return np.tanh(x / .9) * .9 if m > .9 else x
C = lambda s, L, **k: [one(cut(s, a, b, **k)) for a, b in L]
def starter(n=11): # solenoid, then the motor dragging the engine over its compressions
    m = band(src('e:5-207811-A-35'), 160, 3200)[:int(3.4 * SR)]; m = m / np.sqrt((m * m).mean()) * .10; T = 1.75; t = np.arange(int(T * SR)) / SR; f = 6.6; w = 1 + .16 * np.sin(2 * np.pi * f * t); y = np.interp(np.cumsum(w * 1.25), np.arange(len(m)), m) * (.62 + .38 * np.sin(2 * np.pi * f * t - .6)); y = fade(y, .03, .09); e = src('e:4-186936-A-44'); L = [(0, cut('r:metal_latch', 0, .2, r=.7, g=.16)), (.05, y)]
    for i in range(n): p = band(e, 45, 700)[int((.07 + i * .1155) * SR):][:int(.16 * SR)]; L.append((.10 + i / f, fade(p, .012, .08) * .42))
    return one(mix(*L), .20)
def stall(): # the engine note sags, misses and gives up
    d = cut('e:4-186938-A-44', .15, 2.8, hp=40, lp=1500, r=[1.0, .78, .55, .42], o=.5); t = np.arange(len(d)) / SR; miss = 1 - .85 * np.clip(np.interp(t, [.0, .55, .60, .72, .78, 1.15, 1.2, 1.38, 1.44, 1.9, 1.96, 2.25, 2.3, 9], [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0]), 0, 1); return one(mix((0, d * miss), (len(d) / SR - .25, cut('i:impactSoft_heavy_001', lp=400, r=.8, g=.5)), (len(d) / SR + .1, cut('e:3-103401-A-33', 1.0, 1.2, g=.05))), .24)
S = lambda: {
  # driving
  'road': [bed('e:3-143929-A-10', hp=32, lp=1100)], 'engine': [bed('e:5-243773-B-44', hp=40, lp=1400)], 'idle': [bed('e:4-186936-A-44', hp=38, lp=2600)], 'rainCar': [bed('e:2-73260-A-10', hp=90)],
  'stall': [stall()], 'starter': [starter()], 'cough': [one(mix((0, cut('e:4-186962-A-44', .1, .62, lp=900, r=[.75, .5], o=.25)), (.02, cut('i:impactSoft_heavy_002', lp=300, g=.6))), .22)],
  'catch': [one(cut('e:3-141240-A-44', 3.55, 4.98, hp=40, o=.7), .2)], 'relay': C('e:3-155556-A-31', [(0, 5)], hp=300)[:0] + [one(cut('r:metal_click', .06, .2, r=.8, hp=200), .10), one(cut('r:metal_click', .22, .36, r=.75, hp=200), .10)],
  'carDoor': [one(mix((0, cut('e:2-118625-A-30', .47, .8, hp=38, lp=1500, g=.9, o=.2)), (.004, cut('r:door_close_4', .08, .4, g=.45)), (.012, cut('r:metal_latch', .02, .2, r=.62, g=.28)), (.0, tone(.22, 92, 58, .5, .07))), .26)],
  'carOpen': [one(mix((0, cut('r:metal_latch', .02, .25, r=.68, g=.7)), (.05, cut('r:door_close_1', .0, .15, g=.25)), (.16, cut('e:1-51805-F-33', 2.0, 2.7, r=.62, lp=2200, g=.16, i=.1, o=.3))), .16)],
  # outdoors
  'wind': [bed('e:3-117504-A-16', hp=60), bed('e:3-117504-B-16', hp=60)], 'howl': [bed('e:5-179496-A-16', hp=140, r=.86)], 'leaves': [bed('e:3-157149-A-10', hp=1500, lp=9000)], 'crickets': [bed('e:3-129678-A-13', hp=2600), bed('e:4-202749-A-13', hp=2800, lp=6500)],
  'rain': [bed('e:1-21189-A-10', hp=120), bed('e:4-180380-A-10', hp=120)], 'rainIn': [bed('e:5-188655-A-10', hp=70, lp=2600), bed('e:2-72970-A-10', hp=90, lp=2000)], 'fire': [bed('e:4-182369-A-12', hp=70)], 'fall': [bed('e:5-179496-B-16', hp=60)],
  'bird': C('e:2-122616-A-14', [(0, 1.3), (2.45, 2.95), (3.05, 4.5)], hp=1500, o=.2) + C('e:4-187769-B-14', [(.2, 1.6)], hp=1500, o=.3), 'crow': [one(tail(x, 1.8, .5, 2600), .14) for x in C('e:1-56234-A-9', [(0, 1.5)], hp=400, o=.3) + C('e:5-214869-A-9', [(.2, 2.4)], hp=400, i=.2, o=.6)],
  'thunderNear': [one(cut('e:5-156999-A-19', 1.0, 4.98, hp=30, o=1.8), .34), one(cut('e:3-144891-B-19', .84, 4.98, hp=30, o=1.8), .34), one(cut('e:4-156993-A-19', .35, 4.98, hp=30, o=1.2), .34)],
  'thunderFar': [one(cut('e:4-161519-A-19', .5, 4.98, hp=28, lp=700, i=.6, o=1.8), .28), one(cut('e:1-101296-B-19', 0, 4.98, hp=28, lp=600, i=.8, o=1.8), .28), one(cut('e:3-144891-A-19', 0, 4.98, hp=28, lp=520, i=.5, o=1.8), .28), one(cut('e:5-156999-C-19', .3, 4.9, hp=30, lp=380, i=1.0, o=2.2), .28)],
  # feet
  'wood': C('e:4-198962-B-25', [(.03, .5), (.58, 1.05), (1.19, 1.65), (1.82, 2.3), (2.42, 2.9), (3.09, 3.6), (3.73, 4.2), (4.36, 4.8)], hp=50, o=.2) + [one(mix((0, cut('e:1-223162-A-25', 0, .35, g=.7)), (0, cut('i:footstep_wood_00%d' % i, g=.35)))) for i in (0, 2)],
  'stone': C('e:1-155858-E-25', [(.37, .72), (.92, 1.3), (1.47, 1.85), (2.54, 2.95), (3.09, 3.45), (3.63, 4.0), (4.17, 4.55)], hp=70, o=.18),
  'carpet': C('e:5-234855-A-25', [(2.42, 2.75), (2.78, 3.05), (3.11, 3.4), (3.43, 3.75), (3.8, 4.1), (4.15, 4.5)], hp=60, lp=2600, o=.12),
  'gravel': C('e:3-94344-A-25', [(.45, .95), (1.2, 1.7), (1.93, 2.5), (3.38, 3.78), (4.1, 4.6)], hp=140, i=.02, o=.18) + C('e:4-117627-A-25', [(.35, .7), (1.38, 1.75), (3.62, 4.1)], hp=120, i=.02, o=.12),
  'forest': C('e:3-94342-A-25', [(.3, .92), (1.18, 1.62), (1.95, 2.5), (2.68, 3.2), (3.3, 3.85), (3.95, 4.5)], hp=170, i=.03, o=.2), 'grass': [one(cut('i:footstep_grass_00%d' % i, r=.85, hp=120)) for i in range(5)],
  'asphalt': C('e:3-94343-A-25', [(.22, .6), (.78, 1.15), (1.32, 1.7), (1.92, 2.3), (4.13, 4.5), (4.68, 4.98)], hp=130, i=.012, o=.16),
  # house
  'creak': C('e:1-51805-A-33', [(2.3, 4.85)], o=.4) + C('e:1-51805-D-33', [(2.2, 3.3)], o=.2) + C('e:1-51805-F-33', [(1.85, 2.95)], o=.2) + C('e:3-94355-A-33', [(.6, 2.95)], i=.15, o=.3),
  'timber': C('e:3-103401-A-33', [(.28, .7), (1.95, 2.55), (3.55, 4.3)], r=.72, lp=3200, o=.15) + C('e:5-191497-A-33', [(.08, .8), (3.02, 4.05)], r=.66, lp=2600, o=.2),
  'door': [one(mix((0, cut('r:door_open_%d' % k, 0, .5, g=.55)), (.22, cut(*a, i=.12, o=.4, g=g, r=.85))), .2) for k, a, g in ((1, ('e:1-51805-B-33', .45, 1.85), .30), (2, ('e:1-51805-E-33', 3.72, 4.7), .30), (1, ('e:3-94355-A-33', .9, 2.9), .22))],
  'doorShut': [one(tail(cut('r:door_close_%d' % k), .7, .25), .24) for k in (1, 2, 4)], 'slam': [one(tail(mix((0, cut('e:2-118625-A-30', .47, 1.0, hp=32, g=1, o=.3)), (0, cut('r:door_close_3', .0, .6, g=.6)), (0, cut('i:impactWood_heavy_00%d' % k, g=.7)), (.0, tone(.5, 70, 38, .7, .16))), 1.9, .5, 1400), .38) for k in (0, 3)],
  'locked': [one(mix((0, cut('r:metal_latch', .02, .2, g=.6)), (.13, cut('r:door_close_1', .0, .16, g=.5)), (.27, cut('r:metal_latch', .02, .2, r=.9, g=.7)), (.36, cut('r:door_close_1', .16, .34, g=.45))), .17)],
  'unlock': [one(mix((0, cut('r:handle_coins', .1, .5, g=.3)), (.28, cut('r:metal_click', .05, .4, g=.6)), (.62, cut('r:metal_latch', .02, .27, r=.74, g=1)), (.64, cut('r:door_open_1', .1, .4, g=.35))), .2)],
  # a sliding grille: the bars run together on their rail, one clank after the other, and hit the post
  'grille': [one(tail(mix(*[(.02 + 1.12 * (j / 13) ** .92, cut('i:impactMetal_light_00%d' % (j % 5), 0, .16, r=.62 + .05 * (j * 7 % 4), hp=140, lp=5200, o=.1, g=.30 + .03 * (j * 5 % 3))) for j in range(13)], (0, cut('r:metal_latch', .02, .25, r=.6, g=.5)), (.05, cut('e:1-51805-F-33', 1.85, 2.95, r=1.35, hp=300, lp=4200, i=.1, o=.3, g=.16)), (1.20, cut('i:impactMetal_heavy_000', 0, .5, r=.7, lp=3600, o=.3, g=.9)), (1.27, cut('i:impactMetal_medium_001', 0, .3, r=.8, g=.35))), .8, .3, 2200), .22)],
  'steps': [one(tail(mix(*[(j * .63, cut('e:4-198962-B-25', a, a + .45, hp=45, lp=420, o=.2)) for j, a in enumerate((.03, .58, 1.19, 1.82, 2.42))]), 1.0, .4, 500), .2)], 'glass': C('e:2-112213-A-39', [(.53, 2.6)], hp=40, o=.5) + C('e:5-233605-A-39', [(0, 1.2)], o=.3),
  'thud': [one(mix((0, cut('i:impactSoft_heavy_000', g=1)), (0, cut('e:2-118625-A-30', .47, .8, hp=32, lp=500, g=.8))), .4)], 'trip': [one(mix((0, cut('e:1-51147-A-25', .1, .5, lp=3000, g=.0)), (0, cut('r:cloth_2', g=.4)), (.05, cut('i:impactPunch_heavy_000', lp=900, g=.8)), (.2, cut('r:cloth_4', g=.35)), (.27, cut('i:impactSoft_medium_001', lp=700, g=.6))), .22)],
  # things in the hand
  'click': [one(cut('r:metal_click', .06, .4, hp=250), .10)], 'crank': [one(cut('i:impactTin_medium_00%d' % i, 0, .09, r=1.5, hp=500, o=.05), .07) for i in range(4)], 'pick': [one(cut('r:handle_small_leather'), .12), one(cut('r:handle_small_leather_2'), .12)], 'keys': [one(cut('r:handle_coins'), .12), one(cut('r:handle_coins_2'), .12)], 'paper': [one(cut('r:book_flip_1'), .10)],
  'drawerOpen': [one(mix((0, cut('r:book_open', 0, .5, r=[.7, .85], lp=5000, g=.8)), (.05, cut('r:cloth_1', .02, .5, r=.55, hp=90, lp=3200, i=.08, o=.2, g=.7)), (.36, cut('r:book_place_1', 0, .18, r=.8, g=.35))), .12)], 'drawerShut': [one(mix((0, cut('r:cloth_2', .02, .4, r=.6, hp=90, lp=3200, i=.05, o=.1, g=.55)), (.24, cut('r:book_place_2', 0, .3, r=.72, g=1.2)), (.25, cut('r:door_close_2', .02, .25, r=1.5, hp=120, g=.5))), .14)],
  'match': [one(mix((0, cut('r:draw_knife_1', .05, .4, r=1.5, hp=1400, g=.9)), (.13, cut('e:4-182369-A-12', 1.4, 2.3, hp=500, i=.05, o=.6, g=.45)), (.1, cut('e:3-157149-A-10', 1, 1.8, hp=900, lp=6000, i=.03, o=.65, g=.4))), .12)], 'puff': [one(cut('e:4-205526-B-23', 2.72, 3.2, hp=250, i=.03, o=.25), .12)], 'shutter': [one(mix((0, cut('r:metal_click', .06, .2, hp=600, r=1.3, g=1)), (.07, cut('r:metal_click', .22, .36, hp=600, r=1.2, g=.9))), .09)],
  # people: m and f
  'gasp_f': [one(cut('e:3-112557-A-23', 2.48, 3.02, hp=180, i=.03, o=.12), .17), one(cut('e:3-112557-A-23', 3.2, 3.68, hp=180, i=.03, o=.12), .15)], 'gasp_m': [one(cut('e:4-205526-B-23', 4.62, 4.99, hp=150, i=.03, o=.1), .13), one(cut('e:4-205526-B-23', .68, 1.1, hp=150, i=.03, o=.15), .13)],
  'sigh_f': [one(cut('e:1-18631-A-23', 1.0, 1.75, hp=260, i=.06, o=.4, r=.8), .10)], 'sigh_m': [one(cut('e:2-54961-A-23', .5, 2.7, hp=200, i=.12, o=1.2), .09)], 'whisper_f': [one(cut('e:3-112557-A-23', .25, 2.42, hp=220, i=.05, o=.2), .09)], 'wake_f': [one(mix((0, cut('e:3-112557-A-23', 2.48, 4.98, hp=160, i=.02, o=.4))), .19)], 'wake_m': [one(cut('e:1-30709-A-23', 1.72, 3.1, hp=110, i=.05, o=.5), .15)],
  'pant_f': [bed('e:3-112557-A-23', a=2.95, b=4.95, hp=200, level=.06)], 'pant_m': [bed('e:4-205526-B-23', a=1.0, b=4.6, hp=150, r=1.25, level=.06)], 'breath_f': [bed('e:1-18631-A-23', a=1.6, b=4.95, hp=300, level=.05)], 'breath_m': [bed('e:1-30709-C-23', hp=250, level=.05)],
}
LOOPS = 'road engine idle rainCar wind howl leaves crickets rain rainIn fire fall pant_f pant_m breath_f breath_m'.split()
def mp3(x, k):
    x = np.concatenate([np.zeros(0), np.clip(x, -.99, .99)]).astype(np.float32); q = ['-ar', '32000', '-b:a', '64k'] if k in ('road', 'engine', 'idle', 'thunderFar', 'steps') else ['-b:a', '80k']
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', *q, '-f', 'mp3', '-'], input=x.tobytes(), capture_output=True, check=True).stdout
if __name__ == '__main__':
    s = S(); jobs = [(k, i, x) for k, v in s.items() for i, x in enumerate(v)]
    with ThreadPoolExecutor(8) as p: enc = list(p.map(lambda j: mp3(j[2], j[0]), jobs))
    out = {}; tot = 0
    for (k, i, x), b in zip(jobs, enc): out.setdefault(k, []).append(base64.b64encode(b).decode()); tot += len(b)
    os.makedirs(ROOT + '/public/s', exist_ok=True); save({'loops': LOOPS, 'clips': out}, ROOT + '/public/s/sounds.bin'); print(len(out), 'sounds', len(jobs), 'clips', tot // 1024, 'KB', round(sum(len(x) for _, _, x in jobs) / SR), 's')
    lic = open(get(ESC + 'LICENSE', 'ESC_LICENSE.txt'), encoding='utf-8', errors='replace').read(); rows = []
    for u in sorted(USED):
        k, n = u.split(':')
        if k == 'e':
            m = re.search(r'\[' + re.escape('-'.join(n.split('-')[:3])) + r'\.ogg\]: clip derived from (.*?) \((\S+)\) by (.*) \[(.*)\]', lic)
            if not m or m[4] != 'CC0': raise SystemExit(f'{n} is not marked CC0')
            rows.append((m[1], m[3], m[2]))
    rows = sorted(set(rows), key=lambda r: r[0].lower()); ken = sorted({('RPG Audio' if u[0] == 'r' else 'Impact Sounds') for u in USED if u[0] in 'ri'})
    with open(ROOT + '/docs/SOUNDS.md', 'w') as f:
        f.write('# Where the sounds come from\n\nEvery recording below was released by its author as CC0 (public domain), so it may be used for anything without asking. They are credited here with thanks. `tools/bake/sound.py` downloads, cuts and layers them into `public/s/sounds.bin`.\n\n## Field recordings, from freesound.org by way of the ESC-50 collection\n\nOnly clips whose own source is marked CC0 are used.\n\n| Recording | By | Link |\n| --- | --- | --- |\n'); f.writelines(f'| {a.replace("|", "/")} | {b} | {c.replace("http://www.", "https://")} |\n' for a, b, c in rows)
        f.write('\nThe laughter behind the nursery door (`tools/bake/nurserysound.py`), from the same collection:\n\n| Recording | By | Link |\n| --- | --- | --- |\n| Young girl laughing uncontrollably.mp3 | caculo | https://freesound.org/people/caculo/sounds/164243/ |\n')
        f.write('\n## Kenney (kenney.nl)\n\n' + ''.join(f'- {k}\n' for k in ken) + '\nThe telephone, refrigerator hum, television static, owl and the phone\'s music are made in code.\n')
