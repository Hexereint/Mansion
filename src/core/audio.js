// All sound is synthesised at run time; there are no audio files.
import { clamp, rng, lerp } from './util.js';
export class Audio {
  constructor() { this.on = false; this.vol = .8; this.loops = {}; this.R = rng(5); }
  start() {
    if (this.on) { this.ctx.resume(); return; } const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.on = true; C.resume?.();
    this.master = C.createGain(); this.master.gain.value = this.vol; const cmp = C.createDynamicsCompressor(); cmp.threshold.value = -16; cmp.ratio.value = 5; this.master.connect(cmp); cmp.connect(C.destination);
    this.world = C.createGain(); this.world.connect(this.master); this.dry = C.createGain(); this.dry.connect(this.world); this.rev = C.createConvolver(); this.rev.buffer = this.impulse(1.9, 2.6); this.wet = C.createGain(); this.wet.gain.value = .1; this.rev.connect(this.wet); this.wet.connect(this.world); this.send = C.createGain(); this.send.connect(this.dry); this.send.connect(this.rev);
    const n = C.sampleRate * 4, b = this.nb = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const pb = this.pb = C.createBuffer(1, n, C.sampleRate), e = pb.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .985 + d[i] * .12; e[i] = l * 1.6; }
    this.beds();
  }
  impulse(s, k) { const C = this.ctx, n = C.sampleRate * s | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l = l * .55 + (Math.random() * 2 - 1) * .45; d[i] = l * Math.pow(1 - i / n, k); } } return b; }
  noise(pink) { const s = this.ctx.createBufferSource(); s.buffer = pink ? this.pb : this.nb; s.loop = true; s.start(0, Math.random() * 3); return s; }
  filt(t, f, q = .7) { const x = this.ctx.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  lfo(p, f, a) { const o = this.ctx.createOscillator(); o.frequency.value = f; const g = this.gain(a); o.connect(g); g.connect(p); o.start(); return o; }
  chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
  beds() {
    const B = (k, build, dest = this.world) => { const g = this.gain(0); g.connect(dest); build(g); this.loops[k] = { g, v: 0 }; };
    B('wind', g => { const a = this.filt('bandpass', 320, .6), m = this.gain(.8); this.chain(this.noise(1), a, m, g); this.lfo(a.frequency, .07, 160); this.lfo(m.gain, .11, .35); const h = this.filt('bandpass', 900, 3), hm = this.gain(.10); this.chain(this.noise(1), h, hm, g); this.lfo(h.frequency, .05, 260); this.lfo(hm.gain, .17, .07); });
    B('leaves', g => { const m = this.gain(.10); this.chain(this.noise(), this.filt('highpass', 2600), this.filt('lowpass', 7500), m, g); this.lfo(m.gain, .13, .07); });
    B('crickets', g => { for (const [f, r, p] of [[4200, 17, .5], [4650, 21, -.6], [3900, 13, .1]]) { const o = this.ctx.createOscillator(); o.frequency.value = f; const a = this.gain(0), b = this.gain(.5), s = this.ctx.createStereoPanner(); s.pan.value = p; this.chain(o, a, b, s, g); this.lfo(a.gain, r, .05); this.lfo(b.gain, .3 + r * .013, .5); o.start(); } });
    B('rain', g => { this.chain(this.noise(), this.filt('highpass', 900), this.filt('lowpass', 6500), this.gain(.16), g); this.chain(this.noise(1), this.filt('lowpass', 420), this.gain(.35), g); });
    B('rainIn', g => { this.chain(this.noise(), this.filt('bandpass', 1500, .5), this.gain(.10), g); this.chain(this.noise(1), this.filt('lowpass', 260), this.gain(.5), g); });
    B('room', g => { this.chain(this.noise(1), this.filt('lowpass', 150), this.gain(.55), g); const o = this.ctx.createOscillator(); o.frequency.value = 50; this.chain(o, this.gain(.012), g); o.start(); });
    B('fridge', g => { for (const [f, a] of [[50, .10], [100, .07], [150, .03], [200, .012]]) { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f * 1.01; this.chain(o, this.gain(a), g); o.start(); } this.chain(this.noise(1), this.filt('lowpass', 300), this.gain(.08), g); });
    B('tv', g => { this.chain(this.noise(), this.filt('bandpass', 2400, .4), this.gain(.12), g); const o = this.ctx.createOscillator(); o.frequency.value = 9200; this.chain(o, this.gain(.004), g); o.start(); });
    B('fire', g => { const m = this.gain(.25); this.chain(this.noise(1), this.filt('lowpass', 500), m, g); this.lfo(m.gain, 5.3, .08); this.lfo(m.gain, 7.9, .06); });
    B('meadow', g => { const a = this.filt('bandpass', 520, .4), m = this.gain(.5); this.chain(this.noise(1), a, m, g); this.lfo(m.gain, .12, .22); this.lfo(a.frequency, .09, 200); const h = this.gain(.07); this.chain(this.noise(), this.filt('highpass', 3000), this.filt('lowpass', 8000), h, g); this.lfo(h.gain, .16, .05); });
    B('engine', g => { this.eo = []; const lp = this.filt('lowpass', 380, 1); lp.connect(g); this.elp = lp; for (const [k, a, t] of [[1, .26, 'sawtooth'], [.5, .30, 'square'], [2, .06, 'sawtooth'], [1.5, .08, 'triangle']]) { const o = this.ctx.createOscillator(); o.type = t; o.frequency.value = 40 * k; const q = this.gain(a); this.chain(o, q, lp); o.start(); this.eo.push([o, k]); } this.chain(this.noise(1), this.filt('lowpass', 200), this.gain(.3), g); });
    B('tyres', g => { this.chain(this.noise(1), this.filt('bandpass', 420, .5), this.gain(1.1), g); });
    B('pant', g => { const f = this.filt('bandpass', 1500, .7), m = this.gain(0); this.chain(this.noise(), f, m, g); this.lfo(m.gain, 1.35, .10); });
    B('falling', g => { const f = this.filt('bandpass', 700, .5); this.chain(this.noise(1), f, this.gain(1.6), g); });
    B('breath', g => { const f = this.filt('bandpass', 1300, .8), m = this.gain(0); this.chain(this.noise(), f, m, g); this.lfo(m.gain, .42, .05); });
  }
  bed(k, v, t = .6) { if (!this.on) return; const l = this.loops[k]; if (!l || Math.abs(l.v - v) < .002) return; l.v = v; l.g.gain.cancelScheduledValues(this.ctx.currentTime); l.g.gain.setTargetAtTime(v, this.ctx.currentTime, t / 3); }
  mute(keep = [], t = .1) { for (const k in this.loops) if (!keep.includes(k)) this.bed(k, 0, t); }
  engine(rpm, load) { if (!this.on) return; const f = 18 + rpm * 52, t = this.ctx.currentTime; for (const [o, k] of this.eo) o.frequency.setTargetAtTime(f * k, t, .06); this.elp.frequency.setTargetAtTime(240 + rpm * 520 + load * 340, t, .1); }
  volume(v) { this.vol = v; if (this.on) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  reverb(v) { if (this.on) this.wet.gain.setTargetAtTime(v, this.ctx.currentTime, .3); }
  listener(p, f) { if (!this.on) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  out(pos, ref = 2) { if (!pos) return this.send; const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.4; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z); p.connect(this.send); return p; }
  // building blocks: noise burst and tone
  nz(o, { t = 0, d = .2, a = .005, v = .3, f = 1000, q = .7, type = 'bandpass', f2, pink, atk }) { const C = this.ctx, T = C.currentTime + t, s = C.createBufferSource(); s.buffer = pink ? this.pb : this.nb; const x = this.filt(type, f, q); if (f2) x.frequency.exponentialRampToValueAtTime(f2, T + d); x.frequency.setValueAtTime(f, T); const g = this.gain(0); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + (atk ?? a)); g.gain.exponentialRampToValueAtTime(.0005, T + d); this.chain(s, x, g, o); s.start(T, Math.random() * 3); s.stop(T + d + .05); }
  tn(o, { t = 0, d = .3, v = .2, f = 440, f2, type = 'sine', a = .004 }) { const C = this.ctx, T = C.currentTime + t, s = C.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, T); if (f2) s.frequency.exponentialRampToValueAtTime(f2, T + d); const g = this.gain(0); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(.0005, T + d); this.chain(s, g, o); s.start(T); s.stop(T + d + .05); }
  play(name, pos, v = 1) { if (!this.on) return; const o = this.gain(v); o.connect(this.out(pos)); (this[`s_${name}`] || (() => { })).call(this, o); }
  step(surf, v = 1) {
    if (!this.on) return; const o = this.gain(v); o.connect(this.send); const r = () => .85 + Math.random() * .3;
    if (surf === 'wood') { this.tn(o, { f: 95 * r(), f2: 55, d: .11, v: .34 }); this.nz(o, { f: 700 * r(), d: .06, v: .16 }); this.nz(o, { t: .05, f: 1500 * r(), d: .05, v: .05 }); if (Math.random() < .10) this.s_creak(o, .10); }
    else if (surf === 'stone') { this.nz(o, { f: 1900 * r(), d: .05, v: .22 }); this.tn(o, { f: 130 * r(), f2: 80, d: .06, v: .2 }); this.nz(o, { t: .06, f: 3200, d: .04, v: .05 }); }
    else if (surf === 'carpet') { this.tn(o, { f: 70 * r(), f2: 45, d: .12, v: .3 }); this.nz(o, { f: 380 * r(), d: .10, v: .12 }); }
    else if (surf === 'gravel') { for (let i = 0; i < 7; i++) this.nz(o, { t: i * .014 * r(), f: 1600 * r() * (1 + i * .1), q: 2, d: .05, v: .17 }); }
    else if (surf === 'asphalt') { this.nz(o, { f: 900 * r(), d: .07, v: .18 }); this.tn(o, { f: 85, f2: 50, d: .08, v: .22 }); }
    else if (surf === 'grass') { this.nz(o, { f: 2400 * r(), q: .5, d: .16, v: .09, atk: .04 }); }
    else { this.nz(o, { f: 1100 * r(), q: .6, d: .15, v: .16, atk: .02 }); this.nz(o, { t: .04, f: 3300 * r(), d: .07, v: .06 }); if (Math.random() < .2) this.nz(o, { t: .03, f: 2500, q: 4, d: .03, v: .22 }); }
  }
  s_creak(o, v = .16) { const C = this.ctx, T = C.currentTime, d = .5 + Math.random() * .5, s = C.createOscillator(); s.type = 'sawtooth'; const f = 130 + Math.random() * 150; s.frequency.setValueAtTime(f, T); s.frequency.linearRampToValueAtTime(f * (1.3 + Math.random() * .5), T + d); const m = this.gain(0); this.lfo(m.gain, 34 + Math.random() * 22, .5); const g = this.gain(0); g.gain.linearRampToValueAtTime(v, T + d * .3); g.gain.linearRampToValueAtTime(0, T + d); this.chain(s, this.filt('bandpass', 950, 5), m, g, o); s.start(T); s.stop(T + d + .1); }
  s_timber(o) { this.s_creak(o, .5); this.tn(o, { t: .35, f: 70, f2: 48, d: .25, v: .3 }); }
  s_door(o) { this.nz(o, { f: 1800, d: .05, v: .2 }); this.tn(o, { f: 210, f2: 140, d: .05, v: .18 }); setTimeout(() => this.s_creak(o, .2), 90); }
  s_doorShut(o) { this.tn(o, { f: 90, f2: 48, d: .22, v: .6 }); this.nz(o, { f: 420, d: .12, v: .34 }); this.nz(o, { t: .03, f: 2300, d: .04, v: .2 }); }
  s_slam(o) { this.tn(o, { f: 72, f2: 32, d: .7, v: 1.1 }); this.nz(o, { f: 260, d: .4, v: 1, type: 'lowpass' }); this.nz(o, { f: 1500, d: .1, v: .5 }); this.nz(o, { t: .1, f: 3000, d: .35, v: .10 }); }
  s_locked(o) { for (const t of [0, .09, .2, .27]) { this.nz(o, { t, f: 2600, q: 3, d: .04, v: .32 }); this.tn(o, { t, f: 190, d: .04, v: .12 }); } }
  s_click(o) { this.nz(o, { f: 3300, q: 2, d: .025, v: .3 }); this.nz(o, { t: .035, f: 2100, q: 2, d: .025, v: .2 }); }
  s_crank(o) { this.nz(o, { f: 2700 + Math.random() * 500, q: 3, d: .03, v: .22 }); this.tn(o, { f: 230 + Math.random() * 40, f2: 260, d: .09, v: .05, type: 'sawtooth' }); }
  s_match(o) { this.nz(o, { f: 3800, f2: 1800, d: .28, v: .4, atk: .03 }); this.nz(o, { t: .16, f: 900, d: .7, v: .13, pink: 1, atk: .1 }); }
  s_puff(o) { this.nz(o, { f: 700, d: .35, v: .3, atk: .05 }); }
  s_pick(o) { this.nz(o, { f: 1900, d: .06, v: .2 }); this.tn(o, { t: .03, f: 2400, d: .2, v: .05 }); this.tn(o, { t: .07, f: 3100, d: .25, v: .05 }); }
  s_unlock(o) { this.nz(o, { f: 2200, q: 4, d: .05, v: .4 }); this.tn(o, { t: .16, f: 300, f2: 170, d: .09, v: .4 }); this.nz(o, { t: .17, f: 1300, d: .07, v: .5 }); setTimeout(() => this.s_creak(o, .3), 330); }
  s_shutter(o) { this.nz(o, { f: 4200, d: .03, v: .3 }); this.nz(o, { t: .07, f: 2800, d: .04, v: .3 }); }
  s_beep(o) { this.tn(o, { f: 1320, d: .06, v: .05 }); }
  s_dial(o) { for (let i = 0; i < 5; i++) this.nz(o, { t: i * .11, f: 1900, q: 5, d: .03, v: .25 }); }
  s_tick(o) { this.nz(o, { f: 2100, q: 6, d: .03, v: .5 }); this.tn(o, { f: 480, d: .04, v: .06 }); }
  s_stall(o) { for (let i = 0; i < 9; i++) { this.tn(o, { t: i * .17 + i * i * .012, f: 62 - i * 3, f2: 38, d: .16, v: .6 - i * .04, type: 'sawtooth' }); this.nz(o, { t: i * .17 + i * i * .012, f: 320, d: .12, v: .35 }); } }
  s_cough(o) { this.nz(o, { f: 240, d: .25, v: .8, type: 'lowpass' }); this.tn(o, { f: 58, f2: 34, d: .28, v: .7, type: 'square' }); }
  s_passby(o) { this.nz(o, { f: 260, f2: 900, type: 'lowpass', d: 3.6, v: 1.2, atk: 2.6, pink: 1 }); this.tn(o, { f: 74, f2: 52, d: 3.4, v: .5, a: 2.4, type: 'sawtooth' }); this.nz(o, { t: 2.3, f: 900, f2: 200, d: 2.4, v: .8, atk: .5, pink: 1 }); }
  s_starter(o) { for (let i = 0; i < 13; i++) { const t = i * .125; this.tn(o, { t, f: 88 + (i % 2) * 14, f2: 70, d: .12, v: .26, type: 'sawtooth' }); this.nz(o, { t, f: 700, d: .09, v: .25 }); } }
  s_catch(o) { this.nz(o, { f: 180, f2: 420, d: .9, v: 1, type: 'lowpass' }); this.tn(o, { f: 45, f2: 110, d: .6, v: .6, type: 'sawtooth' }); }
  s_carDoor(o) { this.tn(o, { f: 105, f2: 52, d: .18, v: .8 }); this.nz(o, { f: 600, d: .1, v: .5 }); }
  s_scrape(o) { this.nz(o, { f: 2100, d: .3, v: .25 }); this.nz(o, { f: 500, d: .25, v: .3 }); }
  s_glass(o) { this.nz(o, { f: 5000, type: 'highpass', d: .5, v: 1.3 }); for (let i = 0; i < 34; i++) this.tn(o, { t: .02 + Math.random() * Math.random() * 1.5, f: 2200 + Math.random() * 6000, d: .08 + Math.random() * .2, v: .16 * Math.random() }); this.s_slam(o); }
  s_thud(o) { this.tn(o, { f: 60, f2: 26, d: .5, v: 1.4 }); this.nz(o, { f: 180, type: 'lowpass', d: .3, v: 1.2 }); }
  s_trip(o) { this.nz(o, { f: 700, d: .16, v: .5, atk: .02 }); this.tn(o, { t: .05, f: 95, f2: 48, d: .16, v: .6 }); this.nz(o, { t: .16, f: 1100, d: .12, v: .25 }); this.tn(o, { t: .26, f: 80, f2: 45, d: .13, v: .45 }); }
  // near: 0 far away .. 1 overhead
  thunder(near, inside) { if (!this.on) return; const o = this.gain(inside ? .75 : 1); const lp = this.filt('lowpass', inside ? 420 + near * 500 : 900 + near * 5000); this.chain(o, lp, this.send); if (near > .55) { this.nz(o, { f: 2600, f2: 500, d: .5, v: 1.1 * near, atk: .004 }); this.nz(o, { t: .07, f: 1500, f2: 300, d: .7, v: .9 * near }); } let t = 0; for (let i = 0; i < 7; i++) { this.nz(o, { t, f: 150 - i * 11, f2: 45, type: 'lowpass', d: 1.1 + Math.random() * 1.3, v: (.75 + near * .9) * (1 - i * .11), atk: .05 + (1 - near) * .25, pink: 1 }); this.tn(o, { t: t + .02, f: 52 - i * 2, f2: 27, d: .9 + Math.random(), v: .5 * (1 - i * .12), a: .06 }); t += .22 + Math.random() * .55; } }
  s_whoosh(o) { this.nz(o, { f: 300, f2: 1400, d: 1.6, v: .7, atk: .9 }); }
  s_steps(o) { for (let i = 0; i < 5; i++) { this.tn(o, { t: i * .62, f: 74, f2: 44, d: .16, v: .5 }); this.nz(o, { t: i * .62, f: 260, d: .1, v: .2, type: 'lowpass' }); } }
  s_gasp(o) { this.nz(o, { f: 1500, f2: 3000, q: 1.1, d: .5, v: .55, atk: .24 }); this.nz(o, { f: 2600, f2: 3900, q: 2, d: .45, v: .2, atk: .2 }); this.tn(o, { t: .05, f: 520, f2: 690, d: .28, v: .02, a: .12 }); this.nz(o, { t: .75, f: 1300, f2: 700, d: .7, v: .14, atk: .15 }); }
  s_sigh(o) { this.nz(o, { f: 1700, f2: 2300, q: .9, d: .6, v: .13, atk: .4 }); this.nz(o, { t: .75, f: 1700, f2: 620, q: .9, d: 1.5, v: .3, atk: .2 }); }
  s_whisper(o) { let t = 0; for (let i = 0; i < 7; i++) { const d = .08 + Math.random() * .14; this.nz(o, { t, f: 1700 + Math.random() * 2600, q: 1.8, d: d + .06, v: .12, atk: .03 }); t += d + (Math.random() < .3 ? .16 : .02); } }
  s_wake(o) { this.s_gasp(o); this.tn(o, { f: 48, d: .5, v: .5 }); this.tn(o, { t: .3, f: 44, d: .5, v: .35 }); }
  s_bird(o) { const n = 2 + Math.random() * 5 | 0, f = 2600 + Math.random() * 2200; for (let i = 0; i < n; i++) this.tn(o, { t: i * (.1 + Math.random() * .05), f: f * (1 + Math.random() * .3), f2: f * (.8 + Math.random() * .5), d: .09, v: .10, a: .02 }); }
  s_owl(o) { for (const [t, d] of [[0, .3], [.5, .16], [.72, .5]]) this.tn(o, { t, f: 390, f2: 350, d, v: .16, a: .07 }); }
  s_flick(o) { this.nz(o, { f: 5200, q: 3, d: .02, v: .1 }); }
  // offline music on the Rationalist's phone: three short generative pieces
  music(i) { this.musicStop(); if (!this.on || i == null) return; const out = this.gain(.34); const bp = this.filt('highpass', 320), lp = this.filt('lowpass', 4200); this.chain(out, bp, lp, this.master); this.chain(lp, this.gain(.25), this.rev); const S = [{ bpm: 66, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], sc: [69, 72, 74, 76, 79, 81] }, { bpm: 84, ch: [[50, 57, 62, 65], [55, 58, 62, 65], [48, 55, 58, 64], [53, 57, 60, 65]], sc: [74, 77, 79, 81, 84] }, { bpm: 54, ch: [[52, 59, 63, 68], [49, 56, 61, 64], [45, 52, 57, 61], [47, 54, 59, 63]], sc: [71, 73, 76, 78, 80, 83] }][i]; let b = 0; const R = rng(i * 7 + 3); const hz = m => 440 * Math.pow(2, (m - 69) / 12); const beat = 60 / S.bpm; const key = (m, t, v, d = 2.2) => { this.tn(out, { t, f: hz(m), d, v }); this.tn(out, { t, f: hz(m) * 2.003, d: d * .5, v: v * .3 }); this.tn(out, { t, f: hz(m) * 3.01, d: d * .2, v: v * .1 }); }; const tick = () => { const c = S.ch[(b >> 2) % 4]; if (b % 4 === 0) { key(c[0] - 12, .02, .3, 3.4); } key(c[1 + b % 3], .02, .13); key(c[1 + (b + 1) % 3], .02 + beat / 2, .10); if (R() < .55) key(R.pick(S.sc), .02 + (R() < .4 ? beat / 2 : 0), .2, 2.6); b++; }; tick(); this.mus = { id: setInterval(tick, beat * 1000), out, i }; }
  musicStop() { if (this.mus) { clearInterval(this.mus.id); this.mus.out.gain.setTargetAtTime(0, this.ctx.currentTime, .1); this.mus = null; } }
}
