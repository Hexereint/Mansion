// A fixed pool of point lights follows the player; lamps in the world are just data.
import * as THREE from 'three';
import { G, NP, idx } from './light.js';
import { damp, noise } from '../core/util.js';
import balance from '../../data/balance.json';
const FAIL = balance.power.flicker;
export class Lamps {
  constructor(scene) {
    this.slots = []; this.sources = new Set(); this.t = 0; const c = new THREE.Vector3(); this.c = c;
    void scene; for (let i = 0; i < NP; i++) this.slots.push({ src: null, w: 0, i: 0 });
  }
  // src: {x,y,z,color,power,range,space,on,flicker,portals:[{min,max,open(),space}], glow:[materials], prio}
  add(s) { s.on ??= true; s.flicker ??= 0; s.level = s.on ? 1 : 0; s.seed = Math.random() * 99; this.sources.add(s); return s; }
  remove(s) { this.sources.delete(s); for (const q of this.slots) if (q.src === s) { q.src = null; q.w = 0; } }
  dirty() { this.stale = 1; } // a door moved: far-light shadows are out of date
  update(dt, eye, visible) {
    this.t += dt; for (const s of this.sources) { let k = s.on ? 1 : 0; if (k && s.weak) { /* not enough current: it wavers, and now and then all but fails */ const n = noise(this.t * 15 + s.seed, s.seed), m = noise(this.t * .55 + s.seed * 7, 5); k = s.weak * (1 - .14 * noise(this.t * 2.3 + s.seed, 9)) * (m > FAIL ? n > .62 ? .5 : .04 : 1); } else if (k && s.flicker) { const n = noise(this.t * 9 + s.seed, s.seed), m = noise(this.t * 1.3 + s.seed, 3); k = 1 - s.flicker * n * .5 - (m > .8 ? s.flicker * .8 * (n > .5 ? 1 : 0) : 0); } if (s.candle) k *= .82 + .18 * noise(this.t * 6 + s.seed, 1) + .1 * noise(this.t * 17, s.seed); s.level = damp(s.level, k, s.candle ? 20 : 26, dt); if (s.glow) for (const g of s.glow) g.emissiveIntensity = (g.userData.gp ?? s.glowPower ?? 1) * s.level; }
    if ((this.tick = (this.tick || 0) - dt) <= 0) {
      this.tick = .12; const c = [];
      for (const s of this.sources) { const pw = s.power; if (!pw || s.level < .01 && !s.on) continue; if (visible && !visible(s)) continue; const d = Math.hypot(s.x - eye.x, (s.y - eye.y) * 1.4, s.z - eye.z); if (d > (s.see ?? 26)) continue; c.push([pw / (2 + d * d) * (s.prio ?? 1), s]); }
      c.sort((a, b) => b[0] - a[0]); this.want = c.slice(0, NP).map(q => q[1]);
    }
    const want = this.want || [];
    for (const q of this.slots) if (q.src && !want.includes(q.src)) { q.w = Math.max(0, q.w - dt * 6); if (!q.w) q.src = null; }
    for (const s of want) { if (this.slots.some(q => q.src === s)) continue; const q = this.slots.find(q => !q.src); if (q) { q.src = s; q.w = 0; } }
    this.slots.forEach((q, i) => {
      const s = q.src, c = G.uLC.value[i]; if (!s) { c.set(0, 0, 0, 1); q.i = 0; return; } q.w = Math.min(1, q.w + dt * 5); C.set(s.color); q.i = s.power * s.level * q.w; q.c = [C.r, C.g, C.b]; c.set(C.r * q.i, C.g * q.i, C.b * q.i, s.weak && s.shade ? -s.range : s.range); /* under a shade that lets little out at the top */ G.uLQ.value[i].set(s.x, s.y, s.z, idx(s.space ?? 0));
      const P = (s.portals || []).filter(p => p.open() > .02).sort((a, b) => Math.hypot((a.min[0] + a.max[0]) / 2 - s.x, (a.min[2] + a.max[2]) / 2 - s.z) - Math.hypot((b.min[0] + b.max[0]) / 2 - s.x, (b.min[2] + b.max[2]) / 2 - s.z));
      for (let k = 0; k < 2; k++) { const p = P[k], A = G.uQA.value[i * 2 + k], B = G.uQB.value[i * 2 + k]; if (p) { A.set(...p.min, p.open()); B.set(...p.max, idx(p.space ?? 0)); } else A.w = 0; }
    });
  }
  // rough light level at a point, used for fear reactions
  level(p, space) { let e = 0; for (const s of this.sources) { if (s.soft || s.level < .1 || (s.space ?? 0) !== space) continue; const d2 = (s.x - p.x) ** 2 + (s.y - p.y) ** 2 + (s.z - p.z) ** 2; if (d2 < s.range * s.range) e += s.power * s.level / (1 + d2); } return e; }
}
const C = new THREE.Color();
