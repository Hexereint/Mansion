#!/usr/bin/env python3
"""Cuts the sounds of the anomalies and packs them into public/s/anomalies.json. Works like sound.py, whose tools it borrows.
   python3 tools/bake/anomsound.py <folder for the downloads> <folder of the recordings>      needs ffmpeg, numpy and scipy
The second folder holds the recordings made for the game (anomalies/<name>/<sound>.wav). The rest is CC0 (ESC-50, Kenney).
docs/ANOMALY_SOUNDS.md is written from the same list."""
import base64, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sound as s
from sound import cut, mix, one, band, rate, fade, tail, bed, SR, ROOT
REC = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else sys.exit(__doc__)
def rec(n, a=0, b=None, hp=40, lp=0, r=1, i=.004, o=.06): # one of the recordings made for the game, from a to b seconds
    x = s.pcm(f'{REC}/anomalies/{n}.wav'); return fade(rate(band(x[int(max(0, a) * SR):int(b * SR) if b else None], hp, lp), r), i, o)
def parts(n, L, level, d=.25, **k): return [one(rec(n, t - .015, t + d, **k), level) for t in L]
def even(x, level): x = x * level / np.sqrt((x * x).mean()); return np.tanh(x / .8) * .8
def talk(): # the party again and again, never twice the same way round, with a laugh or a glass now and then
    n = 'room-next-door/low-conversation'; f = .7; y = np.zeros(int(34 * SR))
    for shift, g, L in ((0, 1, [(.1, 8.4, 1), (3.2, 8.4, .97), (.3, 7.2, 1.03), (4.4, 8.4, 1), (.1, 6.4, .97), (2.0, 8.4, 1), (.1, 8.4, 1)]), (0, .5, [(4.8, 8.4, .94), (.1, 7.8, .95), (2.4, 8.4, .93), (.1, 8.0, .95), (3.6, 8.4, .94), (.1, 8.4, .95)])):
        t = shift
        for a, b, r in L:
            x = rec(n, a, b, 90, 0, r, f, f) * g; k = int(t * SR); m = min(len(x), len(y) - k)
            if m <= 0: break
            y[k:k + m] += x[:m]; t += len(x) / SR - f
    for t, g, r in ((5.4, .9, 1), (14.6, .8, .94), (21.3, 1, 1.05), (29.0, .8, .97)): x = rec('room-next-door/laughter', r=r) * g; k = int(t * SR); y[k:k + len(x)] += x
    for t, g in ((10.2, .5), (18.1, .4), (26.0, .5)): x = rec('room-next-door/glasses') * g; k = int(t * SR); y[k:k + len(x)] += x
    return even(y, .085)
def call(): # what is on the line: rain, somebody short of breath, keys that will not go in, and a few words. It breaks off
    n = int(11.5 * SR); y = np.zeros(n)
    def put(t, x, g):
        k = int(t * SR); m = min(len(x), n - k); y[k:k + m] += even(x, .1)[:m] * g
    put(0, rec('telephone/rain', 0, 11.8, 200), .62); put(.5, rec('telephone/labored-breathing', hp=120), .9); put(6.2, rec('telephone/labored-breathing', .4, hp=120, r=1.04), .95); put(7.2, rec('telephone/open', hp=120), 1.5)
    for t, r in ((1.0, 1), (3.9, 1.04), (6.0, .97), (9.1, 1.05)): put(t, rec('telephone/keys', hp=300, r=r), .8)
    y = np.tanh(band(y, 380, 3100) / .3) * .3; return np.clip(fade(y * .12 / np.sqrt((y * y).mean()), .01, .004), -.9, .9)
def drain(): # the water going, and the drain itself: once on the way, and at the end when it takes the last of it
    w = band(s.src('e:4-126046-A-18')[int(1.7 * SR):int(4.9 * SR)], 90, 1500); w = w / np.sqrt((w * w).mean()) * .05; a = rate(np.concatenate([w[:-int(.5 * SR)]] * 4), [.62, .7, .85]); a = fade(a[:int(11.5 * SR)], .7, 3.2); g = one(rec('hollow-bath/drain-gurgle'), .16)
    return one(mix((0, a), (.05, one(rec('hollow-bath/water-displacement', 0, 1.6, o=.5), .07)), (3.2, fade(g[:int(1.7 * SR)], .2, .5) * .4), (7.0, fade(g[:int(2.0 * SR)], .2, .6) * .55), (10.4, g)), .16)
def S(): return {
  # made for the game
  'talk': [talk()], 'call': [call()], 'drain': [drain()], 'bell': [one(rec('telephone/mechanical-ring', o=.3), .16)], 'rattle': [one(rec('telephone/handle'), .22)],
  'sleepIn': [one(rec('the-sleeping-beauty/soft-breathing', a, b, i=.05, o=.2), .07) for a, b in ((0, 1.6), (2.7, 4.3), (5.38, 6.9))], 'halt': [one(rec('the-sleeping-beauty/breathing-stops', 0, 1.2, o=.004), .07)],
  'stir': [one(mix((0, one(rec('the-sleeping-beauty/fabric-rustle'), .10)), (.25 + k, one(rec('the-sleeping-beauty/mattress-creak', r=r), .09))), .10) for k, r in ((0, 1), (.2, .92))], 'lunge': [one(rec('the-sleeping-beauty/awakened-shriek', o=.03), .34)],
  'shoe': parts('red-girl/leather-shoes', (.04, .72, 1.5, 2.18, 3.74, 4.5, 5.28), .10), 'heel': parts('one-behind/footsteps', (.09, .98, 1.85, 2.75, 4.48, 5.35), .10, .3), 'exhale': [one(rec('one-behind/faint-breath', o=.2), .05)],
  'drip': [one(rec('black-oil/thick-drops', r=r), .11) for r in (1, .9, 1.1)], 'ooze': [even(rec('black-oil/bubbling'), .05)], 'sticky': [one(rec('black-oil/sticky-footsteps', a, b), .12) for a, b in ((1.62, 2.1), (2.6, 3.05), (3.26, 3.7), (4.2, 4.7))], 'grab': [one(rec('black-oil/suction-grab'), .2)], 'under': [one(rec('black-oil/submerged-gasp', o=.2), .22)],
  'pour': [one(rec('potterhead/watering-can', 0, 3.7, o=.3), .09)], 'snip': parts('potterhead/pruning-shears', (.12, 1.37, 3.06), .07, .36), 'soil': parts('potterhead/soil-brushing', (.12, 1.7, 3.2), .06, .3),
  'sprint': parts('approaching-footsteps/sprinting-on-stairs', (.37, .63, 1.49, 1.82, 2.38, 2.68), .16, .22), 'joint': [one(rec('mannequin/wood-joint-clicks', a, b), .11) for a, b in ((.2, .8), (1.56, 2.1))], 'scrape': [one(rec('mannequin/base-scrape', .7, 1.7, i=.05, o=.3), .11)],
  'rock': [one(rec('rocking-chair/uneven-creaking', a, b, i=.01), .09) for a, b in ((1.63, 1.98), (3.26, 3.62), (4.25, 4.5), (4.82, 5.18), (6.61, 7.0), (8.44, 8.74))], 'bracket': [one(rec('many-faces/bracket-creaks', 0, .5, o=.1), .09), one(rec('many-faces/bracket-creaks', 1.88, 2.5, o=.1), .07)],
  'cutlery': [one(rec('dinner-for-one/cutlery'), .08)], 'bubble': [one(rec('hollow-bath/tiny-bubbles'), .09)], 'slosh': [one(rec('hollow-bath/water-displacement', o=.3), .10)],
  # moments it has no recording for
  'lift': [one(mix((0, cut('r:metal_click', .06, .3, r=.8, g=.7)), (.05, cut('r:handle_small_leather', 0, .3, g=.6)), (.1, cut('r:metal_latch', 0, .12, r=1.3, g=.3))), .12)],
  'free': [one(mix((0, cut('e:3-164595-A-15', 0, .6, hp=60, lp=2400, r=.75, o=.2)), (.02, cut('r:cloth_4', r=.7, g=.4))), .15)],
  'lap': [one(cut('e:2-91912-A-33', a, a + 1.5, hp=60, lp=1100, r=.7, i=.3, o=.8), .08) for a in (.3, 2.2)],
  'swipe': [one(mix((0, cut('r:cloth_2', r=.9, g=.4)), (.05, cut('i:impactWood_heavy_000', r=.7, g=1.2)), (.09, cut('i:impactPunch_heavy_000', lp=1200, g=1)), (.3, cut('i:impactWood_medium_001', r=.8, g=.5))), .34)],
}
LOOPS = 'talk ooze'.split()
if __name__ == '__main__':
    S_ = S(); jobs = [(k, i, x) for k, v in S_.items() for i, x in enumerate(v)]
    with ThreadPoolExecutor(8) as p: enc = list(p.map(lambda j: s.mp3(j[2], 'road' if j[0] in ('talk', 'ooze', 'call', 'drain') else j[0]), jobs))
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
        f.write('# Where the sounds of the anomalies come from\n\n`tools/bake/anomsound.py` cuts and layers these into `public/s/anomalies.json`.\n\n## Made for the game\n\nMost of them: 34 recordings supplied by the author of the game, made with a sound generator. The person on the telephone is a synthetic voice.\n')
        f.write('\n## Field recordings, from freesound.org by way of the ESC-50 collection (CC0)\n\n| Recording | By | Link |\n| --- | --- | --- |\n' + ''.join(f'| {a.replace("|", "/")} | {b} | {c.replace("http://www.", "https://")} |\n' for a, b, c in sorted(set(rows), key=lambda r: r[0].lower())) + '\n## Kenney (kenney.nl, CC0)\n\n- RPG Audio\n- Impact Sounds\n')
