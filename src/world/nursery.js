// Behind the closed door of the nursery on the second floor a small child laughs, once in a while. It is only ever heard from outside, through the door:
// it breaks off as soon as the door moves, and in the room there is nobody.
import * as THREE from 'three';
import { LV } from './plan.js';
export class Nursery {
  constructor(H) { this.H = H; this.g = H.g; this.v = H.g.bal.nursery; this.reset(); }
  reset() { this.voice?.stop(.05); this.voice = null; this.wait = 0; this.left = 0; this.soon = null; }
  // is anybody near enough outside, with every door of the room shut?
  heard(P) { const s = this.s ??= [...this.H.sp.values()].find(s => s.key === this.v.room), D = this.D ??= this.H.doors.filter(d => d.spaces.includes(s.id)), y = LV[s.f]; if (!P.space || P.space === s.id || Math.abs(P.p.y - y) > 1.2 || D.some(d => d.t || d.k > .01)) return false; return D.some(d => Math.hypot(d.x - P.p.x, d.z - P.p.z) < this.v.hears); }
  update(dt, P) {
    const v = this.v; this.wait -= dt; this.left -= dt; if (this.left <= 0) this.voice = null; const on = this.g.mode === 'foot' && this.heard(P); if (!on) { if (this.voice) this.voice.stop(.03); this.voice = this.soon = null; return; }
    // mostly nothing happens: one try each time somebody comes by, and not again for a while
    if (this.soon === null) { if (this.wait > 0) return; this.wait = v.every; if (Math.random() >= v.chance) return; this.soon = v.after[0] + Math.random() * (v.after[1] - v.after[0]); }
    if ((this.soon -= dt) > 0) return; this.soon = null; this.wait = v.gap; const r = this.s.rect, d = this.D[0], x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
    // from the middle of the room, a little towards the door
    const at = new THREE.Vector3(x + (d.x - x) * .35, LV[this.s.f] + .7, z + (d.z - z) * .35); this.voice = this.g.anomalies.kit.play('giggle', at, v.loud, { low: v.muffled, ref: 3, vary: .03 }); this.left = 2.6;
  }
}
