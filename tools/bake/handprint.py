#!/usr/bin/env python3
"""The print of an open wet hand on glass, as the height of the water: public/t/handprint.webp      needs numpy, scipy, pillow
Drawn from the parts of a hand that touch when it is slapped flat: finger pads with gaps at the joints, the edge and the ball of the hand, a hollow between."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
W, H = 512, 640; r = np.random.default_rng(20); y, x = np.mgrid[0:H, 0:W].astype(float); PX = W / 20.5 # pixels in a centimetre
X = (x - W * .53) / PX; Y = (H * .90 - y) / PX # centimetres, 0 at the heel of the hand
def fbm(f, s, o=4):
    q = np.random.default_rng(s); a = 0; k = 1.
    for i in range(o): n = max(2, int(f * 2 ** i)); g = q.random((round(n * H / W) + 3, n + 3)); a = a + k * nd.zoom(g, (H / (g.shape[0] - 3), W / (g.shape[1] - 3)), order=3)[:H, :W]; k *= .55
    return (a - a.mean()) / a.std()
wx, wy = fbm(7, 1) * .07, fbm(7, 2) * .07; X, Y = X + wx, Y + wy
def pad(cx, cy, a, b, t, p=2.4): # how far inside an oval pad: >0 inside. t: the way it leans
    c, s = np.cos(t), np.sin(t); u = (X - cx) * c + (Y - cy) * s; v = -(X - cx) * s + (Y - cy) * c; return (1 - (abs(u / a) ** p + abs(v / b) ** p) ** (1 / p)) * min(a, b)
F = [] # each finger: root, way it points, lengths of its three parts, half width
for (rx, ry, ang, L, w, k) in [(-3.0, 9.6, .30, (2.9, 2.2, 2.35), .86, 1), (-.95, 10.15, .08, (3.2, 2.6, 2.45), .90, 1), (1.15, 9.85, -.10, (2.9, 2.4, 2.40), .86, 1), (3.05, 8.75, -.34, (2.1, 1.7, 2.05), .74, .9)]:
    d = np.array([-np.sin(ang), np.cos(ang)]); at = np.array([rx, ry]); s = .35
    for i, l in enumerate(L): c = at + d * (s + l / 2); F.append((pad(*c, w * (1.0 if i < 2 else 1.04), l / 2 * (1.02 if i < 2 else 1.06), ang, 2.5 if i < 2 else 2.2), (.62, .74, 1.)[i] * k)); s += l + .02
t = 1.02; d = np.array([-np.sin(t), np.cos(t)]); at = np.array([-4.35, 4.55]); F.append((pad(*(at + d * 1.75), .92, 1.45, t, 2.5), .75)); F.append((pad(*(at + d * 4.6), 1.02, 1.45, t - .06, 2.2), 1.))
P = [(pad(-2.55, 3.3, 1.95, 3.3, .28, 2.2), 1.), (pad(2.35, 3.55, 1.65, 3.35, -.06, 2.3), .95), (pad(-2.55, 8.0, 1.45, 1.15, .5, 2.2), .85), (pad(-.65, 8.55, 1.35, 1.05, .1, 2.2), .85), (pad(1.3, 8.2, 1.3, 1.1, -.1, 2.2), .85), (pad(2.95, 7.2, 1.15, 1.5, -.3, 2.2), .85), (pad(0, 1.0, 2.6, .9, 0, 2.4), .7)]
h = np.zeros((H, W)); g = fbm(9, 3) * .06 + fbm(34, 4, 3) * .035; body = np.maximum.reduce([q for q, _ in F + P])
for q, k in F + P: h = np.maximum(h, k * np.clip((q + g + .06) / .34, 0, 1) ** .8)
hollow = nd.gaussian_filter(np.maximum.reduce([np.clip((q + .9) / .9, 0, 1) for q, _ in P]), 9); h = np.maximum(h, .42 * np.clip(hollow * 1.7 - .55, 0, 1) * np.clip(fbm(9, 5) * .8 + .75, 0, 1)); br = nd.gaussian_filter((body > -.02).astype(float), 11); h = np.maximum(h, .50 * np.clip((br - .42) / .14, 0, 1) * np.clip(fbm(14, 6) * .5 + .8, .2, 1)) # what little the hollow leaves
crease = lambda a, b, c, w: np.exp(-((Y - (a + b * X + c * X * X)) / w) ** 2)
h *= 1 - .75 * crease(6.9, -.22, .035, .13) * (X > -3.6) - .6 * crease(5.6, -.32, .02, .11) * (X > -3.2) * (X < 2.8); q = (X + 1.0 - .16 * (Y - 3) - .05 * (Y - 5) ** 2) / .13; h *= 1 - .65 * np.exp(-q * q) * (Y < 7) * (Y > .8)
ridges = np.sin(np.hypot(X * 5.4 + wx * 20, (Y - 14) * 5.4) * 9.5); h *= .965 + .035 * ridges; film = h.copy()
rim = np.clip(nd.gaussian_filter(film, 2.2) - nd.gaussian_filter(film, 7), 0, 1) * 1.5; h = np.clip(.58 * film * (.86 + .10 * fbm(20, 8)) + rim, 0, 1) # water stands up along the edges
s = np.zeros((H, W)) # what flew off when it struck
for _ in range(150):
    a = r.uniform(0, 6.283); d = abs(r.normal(0, 1)) * 3.2 + 6.2; cx, cy, z = np.cos(a) * d * .95, 8.2 + np.sin(a) * d * 1.05, r.uniform(.03, .16) ** 1.0; s = np.maximum(s, np.clip(1 - np.hypot(X - cx, (Y - cy)) / z, 0, 1) ** .6)
h = np.maximum(h, s * .9); e = np.clip(np.minimum(np.minimum(x, W - x), np.minimum(y, H - y)) / 12, 0, 1); h = nd.gaussian_filter(h, .8) * e
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/t/handprint.webp'); Image.fromarray((h * 255).astype('uint8')).convert('RGB').save(o, quality=88, method=6); print(os.path.getsize(o) // 1024, 'KB')
