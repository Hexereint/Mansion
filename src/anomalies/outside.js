// 20. Hand Outside. While somebody faces a window, stones crack against the outside of the glass. Whoever then goes right up to it
// to look out has a wet hand slap the pane in front of their face: only the print of it, never an arm, and the rain takes it away.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { SURF } from '../gfx/surface.js';
import { LV, SILL, HEAD, FL } from '../world/plan.js';
import { clamp } from '../core/util.js';
const PANE = -.045, A = new THREE.Vector3(), B = new THREE.Vector3(); // the glass, metres outward from the middle of the wall
// Water on the glass, drawn by its height: it runs down from where it stands, thins, and breaks up. l: where the torch is, as the print sees
// it; e: how much light falls on it; f: lightning behind it
const water = () => new THREE.ShaderMaterial({
  transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { m: { value: null }, t: { value: 0 }, e: { value: 0 }, f: { value: 0 }, l: { value: new THREE.Vector3(0, 0, 1) }, s: { value: 0 } },
  vertexShader: 'varying vec2 u; varying vec3 v; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); v=normalize((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position); gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `uniform sampler2D m; uniform float t,e,f,s; uniform vec3 l; varying vec2 u; varying vec3 v;
    float n1(float x){ return fract(sin(x*127.1+s)*43758.5453); } float nz(float x){ float i=floor(x),q=fract(x); q=q*q*(3.-2.*q); return mix(n1(i),n1(i+1.),q); }
    float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+s)*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return mix(mix(h2(i),h2(i+vec2(1,0)),q.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),q.x),q.y); }
    float hand(vec2 p,float b){ p=(p-vec2(0.,.30))/vec2(1.,.70); if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.; return textureLod(m,vec2(p.x,p.y),b).r; }
    float H(vec2 p){ // the hand and what has run down out of it
      float w=nz(p.x*34.)*.6+nz(p.x*11.+7.)*.4, run=smoothstep(.45,.80,w), k=t*t*(1.6-.6*t), len=(.04+.58*run)*smoothstep(.03,1.,t), b=k*3.2; vec2 q=p; q.x+=(n2(p*vec2(9.,26.))-.5)*.05*k; q.y+=k*.05*w;
      float a=hand(q,b)*(1.-k*.55), c=0.; for(int i=1;i<=15;i++){ float j=float(i)/15.; vec2 d=vec2(p.x+(nz(p.y*18.+j)-.5)*.010,p.y+len*j); c=max(c,hand(d,1.5+b*.5)*(1.-j*.45)); }
      a=max(a,c*smoothstep(0.,.12,t)*(.25+.75*run)*.85); float o=n2(p*vec2(15.,12.))*.6+n2(p*vec2(46.,30.))*.4; // the rain eats holes in it
      return a*smoothstep(k*1.18-.24,k*1.18+.04,o)*(1.-smoothstep(.80,1.,t)); }
    void main(){ float d=.0045, h=H(u); if(h<.012) discard; vec3 n=normalize(vec3((H(u-vec2(d,0.))-H(u+vec2(d,0.)))*1.5,(H(u-vec2(0.,d))-H(u+vec2(0.,d)))*1.2,.55));
      vec3 L=normalize(l), q=normalize(v)*sign(v.z); float g=pow(max(dot(n,normalize(L+q)),0.),38.), r=1.-clamp(n.z,0.,1.); // a film scatters a little everywhere, and shines along its edges, but never so much that it dazzles
      h=clamp(h,0.,1.); float y=min(.95,h*.42+r*.62+g*.25*h)*e + min(1.,h*.6+r*.6)*f; gl_FragColor=vec4(vec3(.86,.93,1.)*y,clamp(h*.55,0.,.45)); }` });
export class HandOutside extends Anomaly {
  id = 'outside'; n = 20; name = 'Hand Outside'; where = 'Any window, most of all on floors 3 to 6';
  constructor(A) { super(A); this.reset(); }
  // what a save keeps: n, how many times so far; at, the windows it has been at; t, when the last one ended
  reset() { this.on = null; this.seen = null; this.rest = 0; if (this.print) this.print.visible = false; for (const p of this.stones ?? []) p.m.visible = false; this.A.over(this); }
  load() { SURF.load('handprint'); }
  get ready() { return !!SURF.tex.handprint?.t; } // no slap before there is a print to show
  // every window in the house that somebody could stand at. Some rooms have a life of their own, and the glasshouses hide those at the sides of the ground floor
  get all() {
    if (this.list) return this.list; const L = [], own = new Set(this.A.all.map(a => a !== this && a.r?.id).filter(Boolean)); for (const s of this.H.sp.values()) (s.wins ?? []).forEach((w, i) => { if (own.has(s.id) || s.name === 'Broken chamber' || s.stair || s.boarded || FL[s.f].rooms.some(r => r.name === s.name && r.boarded && r.x0 === s.rect?.x0 && r.z0 === s.rect?.z0) || s.f === 0 && w.ax === 'z') return; L.push(this.make(s, w, i)); }); return this.list = L;
  }
  make(s, w, i) { const m = (w.a + w.b) / 2, q = { id: s.id + ':' + i, s, w, f: s.f, y: LV[s.f], m, W: w.b - w.a }; q.at = (u, v, h) => w.ax === 'x' ? v3(u, q.y + h, w.at + w.side * v) : v3(w.at + w.side * v, q.y + h, u); q.n = w.ax === 'x' ? v3(0, 0, w.side) : v3(w.side, 0, 0); q.p = q.at(m, 0, 1.45);
    // the clear stretches of glass between the bars and the curtains
    const e = q.W / 2 - .30, B = [[-e, -q.W / 4 - .03], [-q.W / 4 + .03, -.045], [.045, q.W / 4 - .03], [q.W / 4 + .03, e]].filter(([a, b]) => b - a > .26); q.gaps = B.map(([a, b]) => [m + a + .115, m + b - .115]); return q; }
  // where the player stands before it: along it, and how far from the glass
  rel(q, p = this.p) { const X = q.w.ax === 'x'; return { u: X ? p.x : p.z, d: ((X ? p.z : p.x) - q.w.at) * q.w.side - PANE }; }
  // a place right at the glass, with a clear way to it. Looked for once the room is furnished
  stand(q) {
    if (q.spot !== undefined) return q.spot; if (!this.built(q.s.id)) return null; const K = this.kit, y = q.y, ok = (u, v) => { const p = q.at(u, v, 0); return K.free(p.x, p.z, y, .27) && this.H.idAt(p.x, p.z, y + .1) === q.s.id; }; let b = null;
    for (const [a, c] of q.gaps) for (let u = a; u <= c + .001; u += .05) { if (![.40, .55, .75, 1.0].every(v => ok(u, v))) continue; const e = Math.abs(u - q.m); if (!b || e < b.e) b = { u, e, far: [2.4, 2.0, 1.7, 1.35].find(v => ok(u, v) && ok(u, (v + 1) / 2)) ?? 1.0 }; } return q.spot = b;
  }
  usable(q) { return !this.s.at?.includes(q.id) && q.gaps.length > 0 && !!this.stand(q); }
  // is the window being faced: before the player, in the picture, with nothing in between
  faced(q, far = this.v.far) { if (this.P.space !== q.s.id || Math.abs(this.p.y - q.y) > .5) return false; const r = this.rel(q), e = this.kit.eye, u = clamp(r.u, q.w.a + .25, q.w.b - .25), p = q.at(u, .12, 1.45); if (r.d > far || r.d < 0) return false; A.copy(p).sub(e); const l = A.length() || 1, k = this.kit.dir; if (r.d < 1.2 ? -(k.x * q.n.x + k.z * q.n.z) / (Math.hypot(k.x, k.z) || 1) < .55 : A.dot(k) / l < .72) return false; return this.kit.clear(e, p, .3); }
  busy() { const A0 = this.A; return A0.dying || A0.busy && A0.busy !== this || A0.by.maid?.on; }
  update(dt, P) {
    this.water(dt); this.fly(dt); const v = this.v, s = this.s, o = this.on; if (!P.space) return; if (!o) { if ((this.rest -= dt) > 0) return; this.rest = .25; return this.look(); }
    if (this.busy()) return this.end(); const f = o.hand ? false : this.faced(o.q, v.keep); o.away = f ? 0 : o.away + dt; if (o.hand ? o.t > v.time + 1 : o.away > v.away) return this.end(); if (o.hand) return void (o.t += dt);
    if (f) { if ((o.next -= dt) <= 0) { this.toss(o.q); if (o.two) { o.two = 0; o.next = .16 + Math.random() * .3; } else { o.next = v.every[0] + Math.random() * (v.every[1] - v.every[0]); o.two = Math.random() < v.two; } }
      const r = this.rel(o.q), e = this.kit.eye; if (o.n > 0 && this.ready && r.d < v.close && r.u > o.q.w.a + .2 && r.u < o.q.w.b - .2 && P.speed < 2.4 && (o.near += dt) > .12) this.slap(o.q, r, e); else if (r.d >= v.close) o.near = 0; }
  }
  // now and then, when somebody comes to face a window
  look() {
    const v = this.v, s = this.s, S = this.g.S, here = this.H.S(this.P.space); if (!here?.wins?.length) { this.seen = null; return; } const q = this.all.find(q => q.s === here && this.faced(q)); if (!q) { this.seen = null; return; } if (this.seen === q.id) return; this.seen = q.id; // one throw of the dice for every time a window is come to
    if ((s.n || 0) >= v.most || S.t < v.after || s.t != null && S.t - s.t < v.gap || this.busy() || Math.random() > (q.f >= 2 ? v.high : v.low) || !this.usable(q) || !this.A.turn(this)) return; this.start(q);
  }
  start(q) { const s = this.s; s.n = (s.n || 0) + 1; (s.at ??= []).push(q.id); s.t = this.g.S.t; this.seen = q.id; this.on = { q, n: 0, away: 0, near: 0, next: .8 + Math.random() * 1.4, two: 0, t: 0 }; this.load(); }
  end() { this.s.t = this.g.S.t; this.on = null; this.A.over(this); }
  // ---------------------------------------------------------------- the pebbles
  toss(q) {
    const o = this.on, L = this.stones ??= Array.from({ length: 4 }, (_, i) => { const m = this.kit.prop(0, b => { b.mat('plain', [0x8d877a, 0x77736c, 0x9a9184, 0x6f6a60][i]); b.ball(0, 0, 0, [.021, .026, .023, .029][i], 7) /* as big as walnuts: they are seen coming */; }, { cast: false }); m.scale.set(1.25, .75, 1); m.visible = false; return { m, v: v3(), t: 0 }; }), s = L.find(s => !s.m.visible); if (!s) return;
    const r = this.rel(q), [a, b] = q.gaps.map(g => [Math.abs(clamp(r.u, ...g) - r.u) + Math.random() * .5, g]).sort((x, y) => x[0] - y[0])[0][1], h = 1.12 + Math.random() * .45, hit = q.at(a + Math.random() * (b - a), PANE - .012, h); s.hit = hit; s.q = q; s.k = Math.random() - .5; s.t = -.16; s.m.position.copy(hit); s.m.visible = true; s.rang = 0; o.n++; this.fly(0);
  }
  fly(dt) { for (const s of this.stones ?? []) { if (!s.m.visible) continue; s.t += dt; if (s.t >= 0 && !s.rang) { s.rang = 1; this.kit.play('pebble', s.hit, this.v.loud, { ref: 3.2 }); } const t = s.t, n = s.q.n, X = s.q.w.ax === 'x', out = t < 0 ? -t * 7.5 : t * 1.5, down = t < 0 ? t * 2.2 : t * .35 - 4.9 * t * t, side = (t < 0 ? t * 1.2 : t * .7) * s.k; s.m.position.set(s.hit.x - n.x * out + (X ? side : 0), s.hit.y + down, s.hit.z - n.z * out + (X ? 0 : side)); s.m.rotation.set(t * 19, t * 11, t * 7); if (t > .75) s.m.visible = false; } }
  // ---------------------------------------------------------------- the hand
  slap(q, r, e) {
    const o = this.on; o.hand = 1; o.t = 0; const [a, b] = q.gaps.map(g => [Math.abs(clamp(r.u, ...g) - r.u), g]).sort((x, y) => x[0] - y[0])[0][1], pit = Math.max(0, -this.P.pitch), y = clamp(e.y - q.y - .02 - Math.min(.30, Math.tan(Math.min(pit, 1.1)) * r.d * .55), SILL + .22, SILL + .85 - .15), W = .25, HH = W * 1.25 / .70;
    if (!this.print) { const g = new THREE.PlaneGeometry(1, 1); this.print = new THREE.Mesh(g, water()); this.print.frustumCulled = false; this.print.renderOrder = 3; this.g.scene.add(this.print); SURF.use('handprint', this.print.material.uniforms.m, null); }
    const u = clamp(r.u, a, b), m = this.print, U = m.material.uniforms; this.base = q.at(u, PANE, y - (.65 - .5) * HH); m.position.copy(this.base); m.rotation.y = Math.atan2(q.n.x, q.n.z); m.scale.set((this.g.time * 10 | 0) % 2 ? W : -W, HH, 1); U.s.value = (this.g.time * 7.3) % 50; U.t.value = 0; m.visible = true; this.q = q; this.life = 0; this.span = this.v.time * (.9 + Math.random() * .2); this.where1 = q.at(u, PANE, y);
    this.kit.play('slap', this.where1, 1, { ref: 1.4, vary: 0 }); this.g.shake(.5); this.water(0); this.A.saw(this);
  }
  water(dt) {
    const m = this.print; if (!m?.visible) return; const t = this.life += dt, U = m.material.uniforms, G = this.g.gear; U.t.value = clamp(t / this.span); if (t > this.span) { m.visible = false; return; }
    const k = Math.exp(-t * 9) * .0035; m.position.copy(this.base).addScaledVector(this.q.n, Math.sin(t * 95) * k); m.position.y += Math.sin(t * 71) * k * .4; m.updateMatrixWorld(); // the pane shakes
    A.copy(G.pos ?? this.kit.eye); B.copy(A).sub(m.position); U.l.value.set(B.dot(A.set(1, 0, 0).applyQuaternion(m.quaternion)) * Math.sign(m.scale.x), B.y, B.dot(A.set(0, 0, 1).applyQuaternion(m.quaternion))); let lit = Math.min(1, this.kit.lit(this.where1)); if (G.k > .05 && this.kit.beam(this.where1) < 3) lit = Math.max(lit, .55 * G.k); /* so near, what the pane and the frame throw back is enough to show it */ this.lit = this.lit === undefined || !dt ? lit : this.lit + (lit - this.lit) * Math.min(1, dt * 14);
    U.e.value = this.v.shine * (.05 + .95 * Math.pow(this.lit, .5)); U.f.value = this.v.sky * Math.min(1, this.g.flash || 0);
  }
  // before the nearest window that somebody can walk up to, on this floor if there is one
  sight() { return this.print?.visible && this.where1 && [this.where1]; }
  trigger() {
    const H = this.H, p = this.p, f = this.floor, L = this.all.filter(q => q.gaps.length).map(q => [(q.f === f ? 0 : 60 + Math.abs(q.f - f) * 20) + Math.hypot(q.p.x - p.x, q.p.z - p.z), q]).sort((a, b) => a[0] - b[0]);
    for (const [, q] of L) { H.furnish(q.s); q.spot = undefined; const b = this.stand(q); if (!b || b.far < 1.3) continue; const a = q.at(b.u, b.far, 0); this.s.at = this.s.at?.filter(i => i !== q.id); this.go(a.x, a.z, q.f, Math.atan2(q.n.x, q.n.z), -.05); if (!this.A.turn(this)) this.A.busy = this; this.s.n = 0; this.start(q); return true; } return false;
  }
}
