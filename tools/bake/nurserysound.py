"""The laughter of a small child behind the nursery door, cut from one CC0 recording and added to public/s/anomalies.bin; every other
clip in it stays as it is. The muffling is done in the game (src/world/nursery.js).
   python3 tools/bake/nurserysound.py      needs numpy, scipy, ffmpeg and curl"""
import base64, gzip, json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pack
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); SR = 44100; R = np.random.default_rng(50)
# "Young girl laughing uncontrollably.mp3" by caculo, https://freesound.org/people/caculo/sounds/164243/ (CC0)
URL = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/4-164243-A-26.wav'
raw = subprocess.run(['curl', '-sfL', URL], capture_output=True, check=True).stdout
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=raw, capture_output=True, check=True).stdout, '<f4').astype(float)
x = sosfilt(butter(2, 160, 'high', fs=SR, output='sos'), x)
t = np.arange(int(.9 * SR)) / SR; room = R.normal(size=len(t)) * np.exp(-t / .16) * .035; room[0] = 1; room = sosfilt(butter(1, 5000, 'low', fs=SR, output='sos'), room)
def cut(a, b, pitch): # pitched up a little: a smaller child
    y = x[int(a * SR):int(b * SR)].copy(); f = int(.02 * SR); g = int(.09 * SR); y[:f] *= np.linspace(0, 1, f); y[-g:] *= np.linspace(1, 0, g) ** 2; y = resample(y, int(len(y) / pitch)); y = fftconvolve(np.concatenate([y, np.zeros(int(.5 * SR))]), room)[:len(y) + int(.5 * SR)]; return y / np.abs(y).max() * .7
NEW = {'giggle': [cut(.05, 2.34, 1.14), cut(2.36, 4.28, 1.14), cut(1.28, 2.34, 1.20), cut(3.12, 4.28, 1.20)]}
def mp3(x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-write_xing', '0', '-b:a', '64k', '-f', 'mp3', '-'], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), capture_output=True, check=True).stdout
P = ROOT + '/public/s/anomalies.bin'; d = gzip.decompress(open(P, 'rb').read()); n = int.from_bytes(d[:4], 'little'); j = json.loads(d[4:4 + n]); body = d[4 + n:]
for k, v in j['clips'].items():
    for i, q in enumerate(v): o, l, s, lag, w = q['@']; assert s == 1 and not lag and not w; v[i] = base64.b64encode(body[o:o + l]).decode()
for k, v in NEW.items(): j['clips'][k] = [base64.b64encode(mp3(x)).decode() for x in v]; print(k, [round(len(x) / SR, 2) for x in v])
print(pack.save(j, P) // 1024, 'KB', len(j['clips']), 'sounds')
