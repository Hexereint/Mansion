"""Turns the recorded lines into what the game plays: public/s/voice/<character>/<number>.mp3.
   python3 -I tools/bake/voice.py <folder with r_01-*.wav and c_01-*.wav>      needs ffmpeg
Prints how long each one lasts; data/dialogue.json carries that as "d" next to the line it belongs to ("a" is its number)."""
import glob, json, os, re, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WHO = {'r': 'rationalist', 'c': 'coward'}
def one(f):
    w, n = re.match(r'([rc])_(\d+)', os.path.basename(f)).groups(); o = f'{ROOT}/public/s/voice/{WHO[w]}'; os.makedirs(o, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '3', f'{o}/{n}.mp3'], check=True); q = wave.open(f); return f'{WHO[w]}/{n}', round(q.getnframes() / q.getframerate(), 2)
with ThreadPoolExecutor(4) as p: print(json.dumps(dict(sorted(p.map(one, glob.glob(sys.argv[1] + '/*.wav'))))))
