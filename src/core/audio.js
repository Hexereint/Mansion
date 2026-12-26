// Recorded sounds, cut and levelled by tools/bake/sound.py (docs/SOUNDS.md says whose they are). A few hums, the telephone and
// the music are made here in code.
import { rng } from './util.js'; import { unpack } from './pack.js';
// how loud each sound is played, on top of what the caller asks for. The clips themselves are already levelled
const GAIN = { wood: .48, stone: .55, carpet: .48, gravel: .46, forest: .44, grass: .62, asphalt: .44, creak: .42, timber: .55, door: .75, doorShut: .7, slam: 1, locked: .8, unlock: .8, grille: .8, steps: .8, stall: .75, starter: .9, cough: .9, catch: 1, relay: .7, carDoor: .85, carOpen: .8, gasp: 1, sigh: 1, whisper: .9, wake: 1, bird: .32, crow: .30, glass: 1, thud: 1, trip: .8, click: .7, crank: .8, pick: .8, keys: .8, drawerOpen: .7, drawerShut: .7, match: 1, puff: .5, shutter: .9, beep: 7, dial: 6 };
// beds: which loops, how loud, and how wide they sit
const BEDS = { wind: ['wind', .85, .8], howl: ['howl', .55, .5], leaves: ['leaves', .45, .9], crickets: ['crickets', .42, .8], rain: ['rain', 1.3, .9], rainIn: ['rainIn', 1.1, .7], rainCar: ['rainCar', 1, .5], fire: ['fire', 1, 0], engine: ['engine', 1.5, 0], idle: ['idle', 1.2, 0], tyres: ['road', 2.0, .5], pant: ['pant', 1.2, 0], breath: ['breath', .7, 0], falling: ['fall', 2.2, .7] };
// some of the clips do double duty, faster or slower
const RATE = { tap: 1.45, knock: .82, clink: 1.9, tink: 1.5, smack: 1.25, cupboard: 1.25, cupShut: 1.3 };
const ALIAS = { tick: 'relay', flick: 'click', tap: 'drawerShut', knock: 'drawerShut', clink: 'click', tink: 'crank', groan: 'sigh', moan: 'sigh', sob: 'sigh', scream: 'gasp', smack: 'thud', cupboard: 'door', cupShut: 'doorShut' }, SURFACE = { tile: 'stone', dirt: 'forest', leaves: 'forest' };
// the spoken lines, over the wind and the rain
const VOICE = 1.5;
const hear = unpack('./s/sounds.bin').catch(() => null);
export class Audio {
  static alias(k) { return ALIAS[k] || k; }
  constructor() { this.on = false; this.vol = .8; this.loops = {}; this.R = rng(5); this.B = {}; this.last = {}; this.who = 'm'; this.loaded = this.load(); }
  // unpack ahead of time, so the first door already has its sound
  async load() {
    const d = await hear, X = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!d || !X) return 0; const c = new X(1, 1, 44100), one = b => new Promise((f, r) => c.decodeAudioData(b.buffer, f, r)?.catch?.(r)); let n = 0;
    await Promise.all(Object.entries(d.clips).map(async ([k, v]) => { try { const a = await Promise.all(v.map(one)); this.B[k] = d.loops.includes(k) ? a.map(b => this.ring(c, b)) : a; n += a.length; } catch (e) { console.warn('sound', k, e); } })); return n;
  }
  // make a clip run round without a seam: its end is faded into its beginning
  ring(c, b) { const r = b.sampleRate, x = b.getChannelData(0), t = r * .06 | 0, f = r * .55 | 0, n = x.length - 2 * t - f, o = c.createBuffer(1, n, r), y = o.getChannelData(0); for (let i = 0; i < n; i++) { const k = i / f; y[i] = k < 1 ? x[t + i] * Math.sin(k * Math.PI / 2) + x[t + n + i] * Math.cos(k * Math.PI / 2) : x[t + i]; } return o; }
  start(ctx) {
    if (this.on) { this.ctx.resume(); return; } const C = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); this.on = true; if (!ctx) C.resume?.();
    this.master = C.createGain(); this.master.gain.value = this.vol; const cmp = C.createDynamicsCompressor(); cmp.threshold.value = -12; cmp.knee.value = 12; cmp.ratio.value = 4; cmp.attack.value = .004; cmp.release.value = .22; this.master.connect(cmp); cmp.connect(C.destination);
    this.world = C.createGain(); this.world.connect(this.master); this.dry = C.createGain(); this.dry.connect(this.world); this.rev = C.createConvolver(); this.rev.buffer = this.impulse(2.1, 3.2); this.wet = C.createGain(); this.wet.gain.value = .1; this.rev.connect(this.wet); this.wet.connect(this.world); this.send = C.createGain(); this.send.connect(this.dry); this.send.connect(this.rev);
    const n = C.sampleRate * 4, b = this.nb = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const pb = this.pb = C.createBuffer(1, n, C.sampleRate), e = pb.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .985 + d[i] * .12; e[i] = l * 1.6; }
    this.beds(); this.loaded.then(() => this.recorded());
  }
  impulse(s, k) { const C = this.ctx, n = C.sampleRate * s | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l = l * .55 + (Math.random() * 2 - 1) * .45; d[i] = l * Math.pow(1 - i / n, k); } } return b; }
  noise(pink) { const s = this.ctx.createBufferSource(); s.buffer = pink ? this.pb : this.nb; s.loop = true; s.start(0, Math.random() * 3); return s; }
  filt(t, f, q = .7) { const x = this.ctx.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
  beds() {
    const B = (k, build, dest = this.world) => { const g = this.gain(0); g.connect(dest); build(g); this.loops[k] = { g, v: 0 }; };
    B('fridge', g => { for (const [f, a] of [[50, .10], [100, .07], [150, .03], [200, .012]]) { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f * 1.01; this.chain(o, this.gain(a), g); o.start(); } this.chain(this.noise(1), this.filt('lowpass', 300), this.gain(.08), g); });
    B('tv', g => { this.chain(this.noise(), this.filt('bandpass', 2400, .4), this.gain(.12), g); const o = this.ctx.createOscillator(); o.frequency.value = 9200; this.chain(o, this.gain(.004), g); o.start(); });
    B('lift', g => { const lp = this.filt('lowpass', 420); for (const [f, a, t] of [[37, .30, 'sawtooth'], [74.6, .13, 'triangle'], [149, .05, 'square']]) { const o = this.ctx.createOscillator(); o.type = t; o.frequency.value = f; this.chain(o, this.gain(a), lp); o.start(); } this.chain(this.noise(1), this.filt('bandpass', 260, .8), this.gain(.35), lp); lp.connect(g); }); /* a motor somewhere above, and the ropes */
    B('room', g => { this.chain(this.noise(1), this.filt('lowpass', 150), this.gain(.075), g); });
    for (const k of [...Object.keys(BEDS), 'meadow']) B(k, () => { });
  }
  // the recorded beds join in when they are ready. Two copies, started apart and at slightly different speeds, keep a short loop from being noticed
  recorded() {
    const put = (k, list, level, wide, r0 = 1) => { const L = this.loops[k]; L.src ??= []; const n = wide ? 2 : 1; for (let i = 0; i < n; i++) { const b = list[i % list.length], s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; const r = r0 * (i ? .93 : 1); s.playbackRate.value = r; const g = this.gain(level * (n > 1 ? .75 : 1)); let o = g; s.connect(g); if (wide && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = i ? wide : -wide; g.connect(p); o = p; } o.connect(L.g); s.start(0, Math.random() * b.duration); L.src.push([s, r]); } };
    for (const [k, [n, level, wide]] of Object.entries(BEDS)) { const l = this.B[n] || this.B[n + '_' + this.who]; if (l) put(k, l, level, wide); } if (this.B.wind) { put('meadow', this.B.wind, .5, .8, 1.12); put('meadow', this.B.leaves, .22, .9, .9); } this.sex(this.who);
  }
  // whose breath it is
  sex(w) { this.who = w; for (const k of ['pant', 'breath']) { const L = this.loops[k], b = this.B[k + '_' + w]; if (!L?.src?.length || !b || L.src[0][0].buffer === b[0]) continue; const [o] = L.src[0], s = this.ctx.createBufferSource(), g = this.gain(BEDS[k][1]); o.stop(); s.buffer = b[0]; s.loop = true; s.connect(g); g.connect(L.g); s.start(); L.src = [[s, 1]]; } }
  speed(k, r, t = .12) { for (const [s, r0] of this.loops[k]?.src || []) s.playbackRate.setTargetAtTime(r0 * r, this.ctx.currentTime, t); }
  bed(k, v, t = .6) { if (!this.on) return; const l = this.loops[k]; if (!l || Math.abs(l.v - v) < .002) return; l.v = v; l.g.gain.cancelScheduledValues(this.ctx.currentTime); l.g.gain.setTargetAtTime(v, this.ctx.currentTime, t / 3); }
  mute(keep = [], t = .1) { for (const k in this.loops) if (!keep.includes(k)) this.bed(k, 0, t); }
  engine(rpm, load) { if (!this.on) return; this.speed('engine', .72 + rpm * .62 + load * .1); this.speed('idle', .8 + rpm * .9); }
  volume(v) { this.vol = v; if (this.on) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  reverb(v) { if (this.on) this.wet.gain.setTargetAtTime(v, this.ctx.currentTime, .3); }
  listener(p, f) { if (!this.on) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  out(pos, ref = 2) { if (!pos) return this.send; const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.4; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z); p.connect(this.send); return p; }
  // building blocks: noise burst and tone
  nz(o, { t = 0, d = .2, a = .005, v = .3, f = 1000, q = .7, type = 'bandpass', f2, pink, atk }) { const C = this.ctx, T = C.currentTime + t, s = C.createBufferSource(); s.buffer = pink ? this.pb : this.nb; const x = this.filt(type, f, q); if (f2) x.frequency.exponentialRampToValueAtTime(f2, T + d); x.frequency.setValueAtTime(f, T); const g = this.gain(0); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + (atk ?? a)); g.gain.exponentialRampToValueAtTime(.0005, T + d); this.chain(s, x, g, o); s.start(T, Math.random() * 3); s.stop(T + d + .05); }
  tn(o, { t = 0, d = .3, v = .2, f = 440, f2, type = 'sine', a = .004 }) { const C = this.ctx, T = C.currentTime + t, s = C.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, T); if (f2) s.frequency.exponentialRampToValueAtTime(f2, T + d); const g = this.gain(0); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(.0005, T + d); this.chain(s, g, o); s.start(T); s.stop(T + d + .05); }
  // one recorded clip: never the same one twice running, never quite the same pitch
  clip(name, o, { v = 1, r = 1, vary = .05, t = 0 } = {}) { const L = this.B[name]; if (!L?.length) return null; let i = Math.random() * L.length | 0; if (L.length > 1 && i === this.last[name]) i = (i + 1) % L.length; this.last[name] = i; const s = this.ctx.createBufferSource(); s.buffer = L[i]; s.playbackRate.value = r * (1 + (Math.random() * 2 - 1) * vary); const g = this.gain(v); s.connect(g); g.connect(o); s.start(this.ctx.currentTime + t); return s; }
  play(name, pos, v = 1) {
    if (!this.on) return; const o = this.gain(v), slam = name === 'slam'; o.connect(this.out(pos, slam ? 7 : 2)); if (slam) { this.clip('slam', o, { v: 1.5, r: .78, vary: .03 }); this.clip('thud', o, { v: 1.3, r: .62 }); this.tn(o, { d: .55, v: .8, f: 74, f2: 34, a: .003 }); } /* heard through the whole room, and felt */ if (this[`s_${name}`]) { o.gain.value = v * (GAIN[name] ?? 1); return this[`s_${name}`](o); } const k = ALIAS[name] || name, n = this.B[k] ? k : this.B[`${k}_${this.who}`] ? `${k}_${this.who}` : `${k}_f`, body = /^(gasp|sigh|whisper|wake|catch|stall|starter)/.test(k); this.clip(n, o, { v: (GAIN[k] ?? 1) * (name === 'flick' ? .35 : 1), r: RATE[name] ?? 1, vary: body ? .02 : .06 });
  }
  step(surf, v = 1) { if (!this.on) return; const o = this.gain(v * (.85 + Math.random() * .3)); o.connect(this.send); const k = SURFACE[surf] || (this.B[surf] ? surf : 'wood'); this.clip(k, o, { v: GAIN[k], vary: .09 }); if (surf === 'wood' && Math.random() < .07) this.clip('timber', o, { v: .22, vary: .2, t: .06 }); }
  // the recorded lines of whoever is being played. They are fetched when the character is chosen and unpacked as they are spoken;
  // where one has not arrived, the caller falls back on the plain gasps and whispers
  cast(id, list) { if (this.castId === id) return; this.castId = id; this.hush(); const V = this.V = {}; this.casting = Promise.all(list.map(async k => { try { const r = await fetch(`./s/voice/${id}/${k}.mp3`); if (r.ok) V[k] = await r.arrayBuffer(); } catch { } })); }
  has(k) { return !!(this.on && k && this.V?.[k]); }
  async voice(k) { this.hush(); const V = this.V, me = this.saying = {}; if (!this.has(k)) return; try { const b = await this.ctx.decodeAudioData(V[k].slice(0)); if (this.saying !== me) return; const s = me.s = this.ctx.createBufferSource(), g = me.g = this.gain(VOICE); s.buffer = b; s.connect(g); g.connect(this.send); s.onended = () => { if (this.saying === me) this.saying = null; }; s.start(); me.k = k; } catch (e) { console.warn('voice', k, e); } }
  hush() { const q = this.saying; this.saying = null; if (q?.s) { q.g.gain.setTargetAtTime(0, this.ctx.currentTime, .02); q.s.stop(this.ctx.currentTime + .12); } }
  // near: 0 far away .. 1 overhead
  thunder(near, inside) { if (!this.on) return; const o = this.filt('lowpass', inside ? 380 + near * 900 : 900 + near * 9000); o.connect(this.send); if (near > .5) this.clip('thunderNear', o, { v: (.55 + near * .75) * (inside ? .85 : 1), r: .92, vary: .1 }); this.clip('thunderFar', o, { v: (.5 + near * .5) * (inside ? .9 : 1), vary: .12, t: near > .5 ? .5 : 0 }); if (Math.random() < .6) this.clip('thunderFar', o, { v: .4 + near * .2, r: .8, vary: .1, t: 1.6 + Math.random() * 1.6 }); }
  // two dull thumps in the chest, straight to the ears: no room around them. dull: how far up they reach, in Hz
  heart(v, dull) { if (!this.on || v < .004) return; const o = this.gain(v), f = this.filt('lowpass', dull, .5); this.chain(o, f, this.master); for (const [t, a, p] of [[0, 1, 1], [.17, .62, 1.18]]) { this.tn(o, { t, f: 74 * p, f2: 38 * p, d: .19, v: a, a: .008 }); this.tn(o, { t, f: 148 * p, f2: 70 * p, d: .10, v: a * .45, a: .005 }); this.nz(o, { t, d: .07, v: a * .5, f: 190, q: .6, type: 'lowpass', pink: 1 }); } }
  // the frame of the old house giving under its own weight: a slow, low groan of heavy timber that sticks and slips, and now and then lets go
  s_settle(o) {
    const R = Math.random, lp = this.filt('lowpass', 560 + R() * 380, .6), body = this.filt('peaking', 78 + R() * 40, 1.1); body.gain.value = 9; this.chain(body, lp, o); this.clip('timber', body, { v: 1.5, r: .44, vary: .16 }); this.clip('timber', body, { v: .9, r: .33, vary: .12, t: .25 + R() * .5 });
    const n = 12 + R() * 16 | 0, up = R() < .5, f = 92 + R() * 60; let t = .05 + R() * .25; for (let i = 0; i < n; i++) { const k = i / n, a = Math.sin(Math.PI * (k * .9 + .05)) * (.6 + R() * .4), g = up ? 1 - k * .55 : .45 + k * .55; this.nz(body, { t, d: .05 + .03 * g, a: .003, v: .75 * a, f: f * (1.9 + k * .5), q: 3.5, pink: 1 }); this.tn(body, { t, d: .10, v: .16 * a, f: f * (up ? 1 + k * .22 : 1.2 - k * .2), f2: f * .72, a: .006 }); t += (.045 + .075 * g) * (.75 + R() * .5); }
    if (R() < .35) this.tn(o, { t: t + .05 + R() * .3, d: .42, v: .38, f: 58, f2: 34, a: .010 });
  }
  s_beep(o) { this.tn(o, { f: 1320, d: .06, v: .05 }); }
  s_dial(o) { for (let i = 0; i < 5; i++) this.nz(o, { t: i * .11, f: 1900, q: 5, d: .03, v: .25 }); }
  s_owl(o) { for (const [t, d] of [[0, .3], [.5, .16], [.72, .5]]) this.tn(o, { t, f: 390, f2: 350, d, v: .16, a: .07 }); }
  // offline music on the Rationalist's phone: three short generative pieces
  music(i) { this.musicStop(); if (!this.on || i == null) return; const out = this.gain(.34); const bp = this.filt('highpass', 320), lp = this.filt('lowpass', 4200); this.chain(out, bp, lp, this.master); this.chain(lp, this.gain(.25), this.rev); const S = [{ bpm: 66, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], sc: [69, 72, 74, 76, 79, 81] }, { bpm: 84, ch: [[50, 57, 62, 65], [55, 58, 62, 65], [48, 55, 58, 64], [53, 57, 60, 65]], sc: [74, 77, 79, 81, 84] }, { bpm: 54, ch: [[52, 59, 63, 68], [49, 56, 61, 64], [45, 52, 57, 61], [47, 54, 59, 63]], sc: [71, 73, 76, 78, 80, 83] }][i]; let b = 0; const R = rng(i * 7 + 3); const hz = m => 440 * Math.pow(2, (m - 69) / 12); const beat = 60 / S.bpm; const key = (m, t, v, d = 2.2) => { this.tn(out, { t, f: hz(m), d, v }); this.tn(out, { t, f: hz(m) * 2.003, d: d * .5, v: v * .3 }); this.tn(out, { t, f: hz(m) * 3.01, d: d * .2, v: v * .1 }); }; const tick = () => { const c = S.ch[(b >> 2) % 4]; if (b % 4 === 0) { key(c[0] - 12, .02, .3, 3.4); } key(c[1 + b % 3], .02, .13); key(c[1 + (b + 1) % 3], .02 + beat / 2, .10); if (R() < .55) key(R.pick(S.sc), .02 + (R() < .4 ? beat / 2 : 0), .2, 2.6); b++; }; tick(); this.mus = { id: setInterval(tick, beat * 1000), out, i }; }
  musicStop() { if (this.mus) { clearInterval(this.mus.id); this.mus.out.gain.setTargetAtTime(0, this.ctx.currentTime, .1); this.mus = null; } }
}
