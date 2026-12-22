// A fixed pool of point lights follows the player; lamps in the world are just data.
import * as THREE from 'three';
import { U, NP, NPS } from './material.js';
import { damp, noise } from '../core/util.js';
export class Lamps {
  constructor(scene) {
    this.slots = []; this.sources = new Set(); this.t = 0; const c = new THREE.Vector3(); this.c = c;
    for (let i = 0; i < NP; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 2); if (i < NPS) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.004; l.shadow.normalBias = .03; l.shadow.radius = 3; l.shadow.camera.near = .12; l.shadow.autoUpdate = false; } scene.add(l); this.slots.push({ l, src: null, w: 0 }); }
  }
  // src: {x,y,z,color,power,range,space,on,flicker,portals:[{min,max,open(),space}], glow:[materials], prio}
  add(s) { s.on ??= true; s.flicker ??= 0; s.level = s.on ? 1 : 0; s.seed = Math.random() * 99; this.sources.add(s); return s; }
  remove(s) { this.sources.delete(s); for (const q of this.slots) if (q.src === s) { q.src = null; q.w = 0; } }
  dirty() { for (let i = 0; i < NPS; i++) this.slots[i].l.shadow.needsUpdate = true; }
  update(dt, eye, visible) {
    this.t += dt; for (const s of this.sources) { let k = s.on ? 1 : 0; if (k && s.flicker) { const n = noise(this.t * 9 + s.seed, s.seed), m = noise(this.t * 1.3 + s.seed, 3); k = 1 - s.flicker * n * .5 - (m > .8 ? s.flicker * .8 * (n > .5 ? 1 : 0) : 0); } if (s.candle) k *= .82 + .18 * noise(this.t * 6 + s.seed, 1) + .1 * noise(this.t * 17, s.seed); s.level = damp(s.level, k, s.candle ? 20 : 26, dt); if (s.glow) for (const g of s.glow) g.emissiveIntensity = (g.userData.gp ?? s.glowPower ?? 1) * s.level; }
    if ((this.tick = (this.tick || 0) - dt) <= 0) {
      this.tick = .12; const c = [];
      for (const s of this.sources) { if (s.level < .01 && !s.on) continue; if (visible && !visible(s)) continue; const d = Math.hypot(s.x - eye.x, (s.y - eye.y) * 1.4, s.z - eye.z); if (d > (s.see ?? 26)) continue; c.push([s.power / (2 + d * d) * (s.prio ?? 1), s]); }
      c.sort((a, b) => b[0] - a[0]); this.want = c.slice(0, NP).map(q => q[1]);
    }
    const want = this.want || [];
    for (const q of this.slots) if (q.src && !want.includes(q.src)) { q.w = Math.max(0, q.w - dt * 6); if (!q.w) q.src = null; }
    for (let i = 0; i < want.length; i++) { const s = want[i]; if (this.slots.some(q => q.src === s)) continue; let k = -1; if (s.shadow !== false) k = this.slots.findIndex((q, j) => j < NPS && !q.src); if (k < 0) { for (let j = NP - 1; j >= 0; j--) if (!this.slots[j].src && (j >= NPS)) { k = j; break; } } if (k < 0) k = this.slots.findIndex(q => !q.src); if (k >= 0) { const q = this.slots[k]; q.src = s; q.w = 0; if (k < NPS) q.l.shadow.needsUpdate = true; } }
    this.slots.forEach((q, i) => {
      const s = q.src; if (!s) { q.l.intensity = 0; U.uLP.value[i].w = -5; return; } q.w = Math.min(1, q.w + dt * 5); q.l.position.set(s.x, s.y, s.z); q.l.color.set(s.color); q.l.intensity = s.power * s.level * q.w; q.l.distance = s.range; U.uLP.value[i].set(s.x, s.y, s.z, s.space ?? 0);
      const P = (s.portals || []).filter(p => p.open() > .02).sort((a, b) => Math.hypot((a.min[0] + a.max[0]) / 2 - s.x, (a.min[2] + a.max[2]) / 2 - s.z) - Math.hypot((b.min[0] + b.max[0]) / 2 - s.x, (b.min[2] + b.max[2]) / 2 - s.z));
      for (let k = 0; k < 2; k++) { const p = P[k], A = U.uPA.value[i * 2 + k], B = U.uPB.value[i * 2 + k]; if (p) { A.set(...p.min, p.open()); B.set(...p.max, p.space); } else A.w = 0; }
    });
  }
  // glow in the air round each lamp the camera shares a space with
  haze(lc, space, k, dt) { this.slots.forEach((q, i) => { const s = q.src, on = s && !s.soft && !s.moon && !s.candle && (s.space ?? 0) === space ? 1 : 0; q.h = damp(q.h || 0, on, 5, dt); const e = s ? q.l.intensity * k * q.h * (s.haze ?? 1) : 0; lc[i].set(q.l.color.r * e, q.l.color.g * e, q.l.color.b * e, Math.min(s?.range ?? 1, 7)); }); }
  slotOf(s) { return this.slots.findIndex(q => q.src === s); }
  // rough light level at a point, used for fear reactions
  level(p, space) { let e = 0; for (const s of this.sources) { if (s.soft || s.level < .1 || (s.space ?? 0) !== space) continue; const d2 = (s.x - p.x) ** 2 + (s.y - p.y) ** 2 + (s.z - p.z) ** 2; if (d2 < s.range * s.range) e += s.power * s.level / (1 + d2); } return e; }
}
