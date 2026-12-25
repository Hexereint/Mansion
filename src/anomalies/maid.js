// 18. The Maid. She strolls among the tables of the Central kitchen, as far from the player as their light just reaches, so that she is
// never more than a shape. Whoever goes after her, or holds the light on her, sees her fade. And now and then something of steel falls to the floor there, never
// where anybody is looking.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { clamp, lerp } from '../core/util.js';
import { LV, KIT, sid } from '../world/plan.js';
const ID = sid(0, KIT), Y = LV[0];
const lanes = H => { const s = H.S(ID), M = s?.maze; if (!M) return null; if (M.way) return M; M.at = new Map(M.cells.filter(c => !c.pocket).map(c => [c.id, c])); M.way = new Map([...M.at.keys()].map(k => [k, []])); for (const e of M.edges.values()) if (e.open && M.at.has(e.a) && M.at.has(e.b)) { M.way.get(e.a).push(e.b); M.way.get(e.b).push(e.a); } return M; };
// so far out the torch gives back next to nothing. What little there is lies on the edges of her, and the dark takes the rest
const cloth = () => new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, a: { value: 1 } }, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 n,v; void main(){ vec3 transformed=position, objectNormal=normal;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n vec4 p=modelViewMatrix*vec4(transformed,1.); n=normalize(normalMatrix*objectNormal); v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float k,a; varying vec3 n,v; void main(){ float c=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(.92,.95,1.)*(.62+.38*pow(1.-c,1.6))*k,a); }' });
const pts = q => [.5, 1.0, 1.35, 1.6].map(h => v3(q.x, Y + h, q.z));
export class Maid extends Anomaly {
  id = 'the_maid'; n = 18; name = 'The Maid'; where = 'Central kitchen, floor 1'; figures = ['maid'];
  constructor(A) { super(A); this.reset(); }
  reset() { this.on = false; this.in = 0; this.fig?.show(false); this.A.over(this); }
  body() { if (!this.fig && (this.fig = this.kit.spawn('maid'))) { this.mat = cloth(); for (const m of this.fig.parts.dark) if (m.layers.mask & 1) m.material = this.mat; this.fig.pose('stand').shadow(false); } return this.fig; }
  // how far she keeps: a stretch at the end of what the torch in the player's hand reaches
  get band() { const r = this.g.C.torch.reach; return [this.v.from * r, this.v.to * r]; }
  dist(q) { return Math.hypot(q.x - this.p.x, q.z - this.p.z); }
  noticed(q) { const P = pts(q); return P.some(p => this.kit.framed(p, .3) && this.kit.lit(p) > this.v.dark && this.kit.clear(this.kit.eye, p, .3)); }
  // a lane to begin in that nobody has an eye on, near one where she would be seen
  start(near) {
    const M = lanes(this.H), [a, b] = this.band, L = []; if (!M) return null; for (const c of M.at.values()) { const d = this.dist(c); if (d < a * 1.04 || d > b * 1.1 || this.noticed(c)) continue; let s = Math.random() * 2; for (const k of M.way.get(c.id)) { const q = M.at.get(k); if (this.dist(q) > a * 1.04 && this.kit.clear(this.kit.eye, v3(q.x, Y + 1.4, q.z))) s += this.kit.framed(v3(q.x, Y + 1.4, q.z), .3) ? 4 : near ? 0 : 1.5; } L.push([s, c]); } L.sort((p, q) => q[0] - p[0]); return L[0]?.[1] ?? null;
  }
  next() { // where she turns next: on, if that keeps her distance
    const M = lanes(this.H), [a, b] = this.band, W = M.way.get(this.cell.id).map(k => M.at.get(k)), o = this.cell; let best = null, n = -99; for (const q of W) { const d = this.dist(q); let s = Math.random() - (q === this.from ? 2.2 : 0); if (d < a * 1.1) s -= 6 + (a * 1.1 - d); if (d > b) s -= 1.5 * (d - b); if (this.kit.clear(this.kit.eye, v3(q.x, Y + 1.4, q.z))) s += .8; if (s > n) { n = s; best = q; } } this.from = o; this.to = best || o;
  }
  update(dt, P) {
    const v = this.v, k = this.kit; if (P.space !== ID) { this.in = 0; this.rolled = false; if (this.on) this.leave('left'); return; }
    if (!this.on) {
      this.in += dt; const G = this.g.gear; if (this.in < v.after || !(G.k > .3)) return; if (!this.rolled) { this.rolled = true; this.will = Math.random() < v.chance[this.g.S.id]; } if (!this.will || (this.ask = (this.ask || 0) - dt) > 0) return; this.ask = 1.5; if (!lanes(this.H) || !this.A.turn(this)) return; const c = this.body() && this.start(); if (!c) return this.A.over(this); return this.come(c);
    }
    this.t += dt; const p = this.pos, d = this.dist(p), [a, b] = this.band, shut = Math.max(0, ((this.d0 ?? d) - d) / Math.max(dt, .001)); this.d0 = d; this.close = lerp(this.close || 0, shut, clamp(dt * 6)); const seen = this.noticed(p); if (seen) this.seen = (this.seen || 0) + dt; this.gone = seen ? 0 : (this.gone || 0) + dt; /* how long out of sight: no part of her may vanish at the edge of a row */
    // somebody comes nearer, soon enough that she is gone before they can be there, or puts the middle of the light on her: she walks on and fades away. Once begun, it is never taken back
    this.beam = seen && d < v.near * this.g.C.torch.reach && Math.min(...pts(p).map(q => k.beam(q))) < v.core && this.g.C.torch.half <= 90 ? (this.beam || 0) + dt : 0;
    if (this.fade < 1 || d < Math.max(a, this.close * v.fade * 1.15 + 1.2) || this.beam > v.rest) { if (this.gone > .2) return this.leave('hidden'); this.fade -= dt / v.fade; if (this.fade <= 0) return this.leave('dark'); }
    if (this.t > v.time && !seen) return this.leave('done');
    const tx = this.to.x - p.x, tz = this.to.z - p.z, l = Math.hypot(tx, tz); if (l < .06) { this.cell = this.to; this.next(); } else { const s = Math.min(l, v.speed * dt); p.x += tx / l * s; p.z += tz / l * s; this.ph += s / .5 * Math.PI; const y = Math.atan2(tx, tz); let q = (y - this.yaw) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; this.yaw += clamp(q, -2.4 * dt, 2.4 * dt); }
    this.fig.pose('stand').stride(this.ph, .30, .02); this.show();
  }
  show() { const f = this.fig, m = this.mat; f.put(this.pos.x, Y, this.pos.z, this.yaw, ID).show(); m.uniforms.a.value = clamp(this.fade); const e = Math.max(...pts(this.pos).map(q => this.kit.lit(q))); m.uniforms.k.value = this.v.gloom * Math.sqrt(clamp(e / this.v.full)); f.root.visible = this.fade > 0; }
  come(c) { this.on = true; this.cell = this.from = c; this.pos = v3(c.x, Y, c.z); this.t = this.ph = this.close = this.seen = this.beam = 0; this.d0 = undefined; this.fade = 1; this.next(); this.yaw = Math.atan2(this.to.x - c.x, this.to.z - c.z); this.show(); this.s.n = (this.s.n || 0) + 1; }
  leave(why) { this.why = why; this.on = false; this.will = Math.random() < this.v.again; this.in = -lerp(...this.v.pause, Math.random()); this.fig?.show(false); this.A.over(this); }
  trigger() {
    const H = this.H, g = this.g; if (!this.body()) return false; H.furnish(H.S(ID)); const M = lanes(H); if (!M) return false; g.S.torchOn = true; g.gear.k = 1; g.gear.prof(); this.A.turn(this); this.rolled = true; let best = null; const [a, b] = this.band;
    // stand where the light goes down a long open view and she can come out from behind something at the end of it
    const C = [...M.at.values()]; for (const c of C) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, .6, -.6, 2.5, -2.5]) { const e = v3(c.x, Y + this.g.C.eye, c.z), n = C.filter(q => { const x = q.x - c.x, z = q.z - c.z, d = Math.hypot(x, z); return d > a * 1.05 && d < b && (-Math.sin(yaw) * x - Math.cos(yaw) * z) / d > .96 && this.kit.clear(e, v3(q.x, Y + 1.35, q.z)); }).length; if (n && (!best || n > best[0])) best = [n, c, yaw]; }
    if (!best) return false; this.go(best[1].x, best[1].z, 0, best[2], -.04); H.show(H.flood()); this.kit.look(); g.gear.dir.set(0, 0, -1).applyQuaternion(g.camera.quaternion); g.gear.pos.copy(g.camera.position); const c = this.start(true); if (!c) return false; this.come(c); return true;
  }
}
const TOOL = [
  b => { b.push(0, .006, 0, 0, Math.PI / 2); b.cyl(0, -.12, 0, .004, .006, .21, 7, { bottom: true }); b.pop(); b.push(0, .012, .115); b.ball(0, 0, 0, .026, 9, .42); b.pop(); }, // spoon
  b => { b.box(0, .002, -.05, .016, .008, .13, { b: .002 }); b.box(0, .004, .035, .024, .003, .05, { b: .001 }); for (const x of [-.009, -.003, .003, .009]) b.box(x, .004, .083, .0032, .003, .05, { b: 0 }); }, // fork
  b => { b.mat('wood_dark'); b.box(0, 0, -.075, .022, .016, .11, { b: .004 }); b.mat('steel', 0xc8cccc); b.prism([[-.013, .006], [.013, .006], [.013, .009], [-.013, .009]], -.02, .13); }, // knife
  b => { b.push(0, .010, 0, 0, Math.PI / 2); b.cyl(0, -.17, 0, .006, .006, .26, 7, { bottom: true }); b.pop(); b.push(0, .002, .135); b.lathe(0, 0, 0, [[0, .002], [.03, 0], [.045, .018], [.05, .040], [.047, .040], [.042, .019], [.028, .005], [0, .006]], 16); b.pop(); }, // ladle
  b => { b.lathe(0, 0, 0, [[0, .030], [.05, .026], [.10, .012], [.118, .002], [.122, 0], [.122, .004], [.10, .016], [.05, .030], [0, .034]], 22); b.cyl(0, .032, 0, .010, .018, .022, 10); }, // the lid of a pot
];
export class Utensils extends Anomaly {
  id = 'utensils'; n = '18b'; name = 'Falling utensils'; where = 'Central kitchen, floor 1';
  constructor(A) { super(A); this.all = []; this.reset(); }
  reset() { this.wait = lerp(...this.v.every, Math.random()) * .6; this.clear(); }
  clear() { for (const m of this.all || []) { m.removeFromParent(); m.traverse(q => q.geometry?.dispose()); } this.all = []; }
  // what fell before the last save lies there still
  update(dt, P) { const L = this.s.lie ??= []; if (P.space !== ID) return; while (this.all.length < L.length) this.put(L[this.all.length]); if ((this.wait -= dt) > 0) return; this.wait = this.fall() ? lerp(...this.v.every, Math.random()) : 4; }
  put([x, z, ry, k]) { const m = this.kit.prop(ID, b => { b.mat('steel', 0xb8bcbc); TOOL[k](b); }); m.position.set(x, Y + .001, z); m.rotation.y = ry; m.updateMatrixWorld(true); this.all.push(m); }
  hidden(x, z) { const q = [.02, .5, .95].map(h => v3(x, Y + h, z)); return !q.some(p => this.kit.framed(p, .55) && this.kit.clear(this.kit.eye, p, .1)); }
  fall(sure) {
    const M = lanes(this.H), v = this.v; if (!M) return false; const C = [...M.at.values()].map(c => [c, Math.hypot(c.x - this.p.x, c.z - this.p.z)]).filter(([c, d]) => d > v.near && d < v.far && this.hidden(c.x, c.z)); if (!C.length) return false; const [c] = C[Math.random() * C.length | 0]; this.last = { x: c.x, z: c.z, t: this.g.time, n: 0 };
    this.kit.play('utensil', v3(c.x, Y + .1, c.z), v.loud, { ref: 2.2 }); const L = this.s.lie ??= []; let n = sure || Math.random() < v.stay ? 2 + (Math.random() * 3 | 0) : 0; n = Math.min(n, v.most - L.length); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = .12 + Math.random() * .3, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (!this.kit.free(x, z, Y, .05) || !this.hidden(x, z)) continue; const e = [+x.toFixed(2), +z.toFixed(2), +(Math.random() * 6.28).toFixed(2), Math.random() * TOOL.length | 0]; L.push(e); this.put(e); this.last.n++; } return true;
  }
  trigger() { const H = this.H; H.furnish(H.S(ID)); if (!lanes(H)) return false; if (this.P.space !== ID) { this.go(.93, -5.5, 0, Math.PI); H.show(H.flood()); } this.kit.look(); const L = this.s.lie ??= []; if (L.length >= this.v.most) { L.length = 0; this.clear(); } while (this.all.length < L.length) this.put(L[this.all.length]); this.wait = lerp(...this.v.every, Math.random()); return this.fall(true); }
}
