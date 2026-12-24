#!/usr/bin/env python3
"""Cuts the sounds of the anomalies and packs them into public/s/anomalies.json. Works like sound.py, whose tools it borrows.
   python3 tools/bake/anomsound.py [folder for the downloads]      needs ffmpeg, numpy and scipy
Sources: CC0 recordings (ESC-50, Kenney) and, for the voices behind the wall, three LibriVox readers from LibriSpeech (CC BY 4.0).
docs/ANOMALY_SOUNDS.md is written from the same list."""
import base64, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sound as s
from sound import cut, mix, one, band, rate, fade, tail, bed, SR, ROOT
VOX = 'https://raw.githubusercontent.com/librosa/data/main/audio/'
READERS = {'5703-47212-0000': ('Sense and Sensibility, chapter 18', 'Heather Barnett'), '3436-172162-0000': ('The Age of Chivalry, chapter 18', 'Anders Lankford'), '198-209-0000': ('Ashiel Mystery, chapter 2', 'Garth Comira')}
def voice(n, r=1):
    x = s.pcm(s.get(VOX + n + '.ogg', n + '.ogg')); x = band(x, 90, 5000); return rate(x / np.sqrt((x * x).mean()) * .1, r)
def phrases(x, lo=.6, hi=3.2): # cut where the reader draws breath
    h = int(.05 * SR); e = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x) - h, h)]); q = e < e.max() * .06; L = []; a = 0
    for i in range(len(q)):
        if q[i] or (i - a) * .05 > hi:
            if (i - a) * .05 > lo: L.append(fade(x[a * h:i * h], .02, .06))
            a = i + 1
    return L
def talk(T=46): # three people being pleased with each other. Nobody can follow it, and nobody is meant to
    R = np.random.default_rng(11); V = [phrases(voice(n, r)) for n, r in zip(READERS, (1.07, 1.04, 1.02))]
    laugh = [cut('e:1-72695-A-26', .3, 2.4, hp=150, o=.3), cut('e:3-118487-A-26', 0, 2.6, hp=150, o=.4), cut('e:1-73123-A-26', 0, 2.1, hp=120, o=.3), cut('e:3-119459-A-26', 0, 1.9, hp=100, o=.3), cut('e:5-263775-B-26', .8, 2.6, hp=100, o=.3), cut('e:1-36164-B-26', 0, 1.0, hp=120, o=.2)]
    L = []; t = .1; w = 0; k = 0
    while t < T - 4:
        w = (w + 1 + int(R.random() * 2)) % 3; v = V[w]; p = v[int(R.random() * len(v))]; L.append((t, p * R.uniform(.8, 1.15))); t += len(p) / SR + R.uniform(-.12, .45); k += 1
        if k % 4 == 3:
            for j in range(1 + int(R.random() * 2.6)): q = laugh[int(R.random() * len(laugh))]; L.append((t + j * .22 + R.random() * .2, q * R.uniform(.12, .2)))
            t += R.uniform(.9, 1.9)
    y = tail(mix(*L), 1.1, .5, 2600)[:int(T * SR)]; y = np.tanh(y / .5) * .5; return y * .085 / np.sqrt((y * y).mean())
def ring(): # one burst of an old bell telephone: two gongs and the hammer between them
    return one(tail(cut('e:3-132340-A-37', .4, 2.5, hp=380, lp=5200, r=.80, i=.01, o=.5), 1.4, .35, 3000), .16)
def call(): # what is on the line: rain, somebody short of breath, keys that will not go in
    T = 11.5; n = int(T * SR); y = np.zeros(n)
    def put(t, x):
        k = int(t * SR); m = min(len(x), n - k); y[k:k + m] += x[:m]
    for j in range(3): put(j * 4.2, fade(bed('e:4-164206-A-10', level=.10), .4 if j else .02, .5))
    R = np.random.default_rng(5); keys = [('r:handle_coins', 0, .5), ('r:handle_coins_2', 0, .5), ('r:metal_click', .05, .4), ('r:metal_latch', .02, .27), ('r:handle_coins', .1, .45)]
    t = .7
    while t < T - .4:
        k, a, b = keys[int(R.random() * len(keys))]; put(t, cut(k, a, b, hp=300, g=R.uniform(.20, .42))); t += R.uniform(.16, .5) * (1.25 - t / T * .75)
    for t in (2.6, 5.1, 7.4, 8.6, 9.9, 10.7): put(t, cut('e:2-118625-A-30', .47, .8, hp=60, g=.34 + t * .02)); put(t + .02, cut('r:metal_latch', 0, .2, r=.8, g=.3))
    for t in (.9, 3.6, 6.1, 8.9): put(t, cut('e:3-112557-A-23', 2.48, 4.9, hp=200, i=.02, o=.3, g=.30 + t * .015))
    y = band(y, 420, 2900); y = np.tanh(y / .28) * .28; y = y * .12 / np.sqrt((y * y).mean()); return np.clip(fade(y, .01, .004), -.9, .9)
def rattle(): # the handle of a door that is locked, tried from the other side
    L = []; t = 0
    for i, d in enumerate((.16, .13, .15, .34, .12, .12, .13, .12, .5, .1, .11, .1, .12, .1)):
        L += [(t, cut('r:metal_latch', .0, .2, r=.8 + (i % 3) * .07, g=.55)), (t + .02, cut('r:door_open_1', .05, .25, r=1.1, hp=90, lp=2400, g=.30)), (t + .03, cut('e:2-118625-A-30', .47, .7, hp=45, lp=700, g=.35))]; t += d
    return one(tail(mix(*L), .9, .3, 1500), .22)
def drain(): # the plug comes out, the water goes, the pipe swallows the last of it
    w = band(s.src('e:4-126046-A-18')[int(1.7 * SR):int(4.9 * SR)], 90, 1500); w = w / np.sqrt((w * w).mean()) * .07; a = np.concatenate([w[:-int(.5 * SR)]] * 4); a = rate(a, [.62, .7, .85])
    a = fade(a[:int(11.5 * SR)], .7, 3.2); g = cut('e:2-122763-A-29', .05, .75, hp=50, lp=1800, r=.8, o=.3); h = cut('e:2-122763-B-29', 0, 2.8, hp=60, lp=1500, r=.72, o=.6)
    return one(tail(mix((0, cut('r:cloth_2', 0, .3, r=.6, g=.25)), (.08, cut('e:4-188293-A-15', .05, .5, r=.55, g=.8)), (.12, a), (3.4, h * .35), (7.2, h * .7), (10.6, g * .8), (11.7, g * .5)), .9, .3, 1500), .16)
def loops(k, a, b, hp, lp, r, level): return bed(k, a, b, hp, lp, r, level)
D = [('e:4-188293-A-15', .02, .5), ('e:3-156907-A-15', .28, .8), ('e:3-156907-A-15', 1.38, 1.9), ('e:2-139749-A-15', .55, 1.1), ('e:4-188293-B-15', .1, .6)]
def S(): return {
  'talk': [talk()], 'bell': [ring()], 'call': [call()], 'rattle': [rattle()], 'drain': [drain()],
  'lift': [one(mix((0, cut('r:metal_click', .06, .3, r=.8, g=.7)), (.05, cut('r:handle_small_leather', 0, .3, g=.6)), (.1, cut('r:metal_latch', 0, .12, r=1.3, g=.3))), .12)],
  'drip': [one(tail(cut(k, a, b, hp=60, lp=2600, r=.62 + i * .04, o=.15), .7, .3, 1200), .11) for i, (k, a, b) in enumerate(D)],
  'ooze': [loops('e:2-122763-B-29', 0, 3.1, 50, 700, .5, .05)], 'pourOil': [loops('e:3-108451-A-17', .3, 4.6, 60, 900, .55, .06)],
  'grab': [one(mix((0, cut('e:' + k, 0, .8, hp=50, lp=1900, r=.62, o=.3)), (.05, cut('r:handle_small_leather', 0, .4, r=.6, g=.5))), .2) for k in ('3-164592-A-15', '3-164593-A-15', '3-164594-A-15')],
  'free': [one(mix((0, cut('e:3-164595-A-15', 0, .6, hp=60, lp=2400, r=.75, o=.2)), (.02, cut('r:cloth_4', r=.7, g=.4))), .15)],
  'under': [one(tail(mix((0, cut('e:3-164593-A-15', 0, 1, hp=35, lp=1300, r=.45, o=.4)), (.5, cut('e:2-122763-A-29', .05, .75, hp=40, lp=900, r=.5, o=.5, g=.9)), (1.5, cut('e:2-122763-B-29', 0, 2.2, hp=40, lp=700, r=.5, o=1.2, g=.7))), 1.2, .4, 700), .22)],
  'lap': [one(cut('e:2-91912-A-33', a, a + 1.5, hp=60, lp=1100, r=.7, i=.3, o=.8), .08) for a in (.3, 2.2)],
  # the sleeper. Inward and outward breaths are kept apart so that the game can pace them
  'sleepIn': [one(cut('e:1-18631-A-23', a, a + .62, hp=280, lp=5200, i=.14, o=.2, r=.74), .07) for a in (.98, 3.0)], 'sleepOut': [one(cut('e:1-18631-A-23', a, a + .66, hp=200, lp=3600, i=.12, o=.34, r=.62), .07) for a in (2.02, 4.1)],
  'stir': [one(mix((0, cut('r:cloth_%d' % k, r=.6, hp=90, lp=4200, i=.05, o=.2, g=.8)), (.35, cut('r:cloth_%d' % (k + 1), r=.55, hp=90, lp=3800, i=.05, o=.3, g=.6)), (.2, cut('e:3-112557-A-23', 2.48, 3.0, hp=200, r=.7, i=.1, o=.3, g=.35))), .10) for k in (1, 3)],
  'lunge': [one(mix((0, cut('r:cloth_4', r=.8, g=.7)), (0, cut('e:3-112557-A-23', 2.48, 4.6, hp=120, r=[.55, 1.25], i=.01, o=.1, g=1.4)), (.0, cut('e:3-112557-A-23', 2.48, 4.6, hp=100, r=[.4, .9], i=.01, o=.1, g=1.1)), (.55, cut('i:impactPunch_heavy_000', lp=900, r=.8, g=1.1))), .32)],
  'rock': [one(mix((0, cut('e:5-191497-A-33', a, a + .5, hp=90, lp=3000, r=.9, i=.09, o=.22)), (.1, cut('i:impactWood_medium_000', lp=500, r=.6, g=.25))), .09) for a in (.15, .42, 3.0, 3.35)],
  'joint': [one(mix((0, cut('i:impactWood_light_00%d' % i, r=.75, lp=3200, g=.7)), (.06, cut('e:2-123712-A-33', .05, .35, r=.8, hp=200, lp=3000, o=.12, g=.4))), .11) for i in range(3)],
  'swipe': [one(mix((0, cut('r:cloth_2', r=.9, g=.4)), (.05, cut('i:impactWood_heavy_000', r=.7, g=1.2)), (.09, cut('i:impactPunch_heavy_000', lp=1200, g=1)), (.3, cut('i:impactWood_medium_001', r=.8, g=.5))), .34)],
  'water': [loops('e:3-108451-B-17', .3, 4.7, 350, 7000, 1.15, .05)], 'snip': [one(cut('r:metal_click', .05, .3, r=1.5, hp=700, o=.1), .07), one(cut('r:draw_knife_2', 0, .25, r=1.6, hp=900, o=.1), .06)],
}
LOOPS = 'talk ooze pourOil water'.split()
if __name__ == '__main__':
    S_ = S(); jobs = [(k, i, x) for k, v in S_.items() for i, x in enumerate(v)]
    with ThreadPoolExecutor(8) as p: enc = list(p.map(lambda j: s.mp3(j[2], 'road' if j[0] in ('talk', 'ooze', 'pourOil', 'call', 'drain') else j[0]), jobs))
    out = {}
    for (k, i, x), b in zip(jobs, enc): out.setdefault(k, []).append(base64.b64encode(b).decode())
    json.dump({'loops': LOOPS, 'clips': out}, open(ROOT + '/public/s/anomalies.json', 'w'), separators=(',', ':')); print(len(out), 'sounds', sum(map(len, enc)) // 1024, 'KB', {k: [round(len(x) / SR, 1) for x in v] for k, v in S_.items()})
    lic = open(s.get(s.ESC + 'LICENSE', 'ESC_LICENSE.txt'), encoding='utf-8', errors='replace').read(); rows = []
    for u in sorted(s.USED):
        k, n = u.split(':')
        if k != 'e': continue
        m = re.search(r'\[' + re.escape('-'.join(n.split('-')[:3])) + r'\.ogg\]: clip derived from (.*?) \((\S+)\) by (.*) \[(.*)\]', lic)
        if not m or m[4] != 'CC0': raise SystemExit(f'{n} is not marked CC0')
        rows.append((m[1], m[3], m[2]))
    with open(ROOT + '/docs/ANOMALY_SOUNDS.md', 'w') as f:
        f.write('# Where the sounds of the anomalies come from\n\n`tools/bake/anomsound.py` downloads, cuts and layers these into `public/s/anomalies.json`.\n\n## The voices behind the wall (CC BY 4.0)\n\nThree readers from LibriVox, by way of the LibriSpeech collection (openslr.org/12, V. Panayotov, G. Chen, D. Povey and S. Khudanpur), licence https://creativecommons.org/licenses/by/4.0/. The readings were cut into short phrases, shuffled, changed a little in pitch and muffled, so that no words can be made out.\n\n| Recording | Read by |\n| --- | --- |\n' + ''.join(f'| {a} | {b} |\n' for a, b in READERS.values()))
        f.write('\n## Field recordings, from freesound.org by way of the ESC-50 collection (CC0)\n\n| Recording | By | Link |\n| --- | --- | --- |\n' + ''.join(f'| {a.replace("|", "/")} | {b} | {c.replace("http://www.", "https://")} |\n' for a, b, c in sorted(set(rows), key=lambda r: r[0].lower())) + '\n## Kenney (kenney.nl, CC0)\n\n- RPG Audio\n- Impact Sounds\n')
