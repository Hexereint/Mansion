// 9. The Rocking Chair. In the lounge of the second floor an empty chair rocks as long as one looks from far away. The nearer one
// comes the less it moves, until it stands still.
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { damp, smooth } from '../core/util.js';
import { LV } from '../world/plan.js';
export class Rocking extends Anomaly {
  id = 'rocking'; n = 9; name = 'The Rocking Chair'; where = 'Central lounge, floor 2';
  constructor(A) { super(A); this.reset(); }
  reset() { this.amp = this.v.swing; this.ph = 0; this.box?.set(this.at.x, this.at.z, .3, .36); }
  // beside the way from the corridor to the television, not in it
  spot() { const y = LV[2]; let b = null; for (let x = 1.6; x <= 3.2; x += .2) for (let z = 14; z <= 17.4; z += .2) { if (!this.kit.free(x, z, y, .7)) continue; const s = Math.abs(x - 1.9) * 1.5 + Math.abs(z - 15.9); if (!b || s < b.s) b = { x, z, y, s }; } return b; }
  build() {
    const id = this.hall(2); if (!this.built(id)) return false; this.at = this.spot(); if (!this.at) return false; const R = this.radius = 1.15;
    this.m = this.kit.prop(id, b => { const w = .25, W = () => b.mat('wood_dark', 0xd8c0a8); W(); // the runners are arcs round a point above the seat; the chair turns about it
      for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 14; i++) { const a = -.42 + i / 14 * .80; p.push([s * w, R - Math.cos(a) * R + .017, Math.sin(a) * R]); } b.path(p, .017, 8); b.ball(s * w, p[0][1], p[0][2], .019, 7); b.ball(s * w, p[14][1], p[14][2], .019, 7);
        b.tube([s * w, .05, .19], [s * .235, .42, .2], .016, .019, 8); b.tube([s * w, .05, -.2], [s * .215, .42, -.2], .016, .019, 8); b.tube([s * .215, .42, -.2], [s * .225, 1.12, -.36], .019, .014, 8); b.ball(s * .225, 1.135, -.363, .02, 8); b.tube([s * .235, .42, .2], [s * .26, .64, .19], .014, .014, 8); b.tube([s * .265, .65, .23], [s * .222, .665, -.255], .021, .017, 8); b.ball(s * .265, .65, .235, .024, 8); b.tube([s * .247, .2, .195], [s * .235, .2, -.2], .009, .009, 6); }
      b.tube([-.24, .24, .195], [.24, .24, .195], .010, .010, 6); b.tube([-.23, .28, -.2], [.23, .28, -.2], .010, .010, 6); b.box(0, .41, 0, .47, .035, .45, { b: .014 }); b.push(0, .42, -.2, 0, -.222); b.box(0, .60, 0, .44, .12, .024, { b: .010 }); b.box(0, .09, 0, .42, .04, .02, { b: .006 }); for (let i = -3; i <= 3; i++) b.tube([i * .055, .12, 0], [i * .058, .62, 0], .0085, .0075, 6); b.pop();
      b.mat('fabric', 0x6a2e2a); b.box(0, .447, .01, .40, .045, .37, { b: .02 }); });
    this.m.rotation.order = 'YXZ'; this.yaw = -.42; this.m.rotation.y = this.yaw; this.box = this.kit.solid(-2.6, 10.6, 4.4, 18.4, this.at.y, 1); this.reset(); this.tilt(0); return true;
  }
  // rolling on the runners: turn about the middle of the arc, and move by as much as it rolls
  tilt(a) { const R = this.radius, s = Math.sin(this.yaw), c = Math.cos(this.yaw), z = -Math.sin(a) * R + a * R; this.m.rotation.x = a; const y = R - Math.cos(a) * R; this.m.position.set(this.at.x + s * z, this.at.y + y, this.at.z + c * z); }
  update(dt, P) {
    if (!this.m && !this.build()) return; const on = this.H.vis.has(this.hall(2)); this.m.visible = on; if (!on) { this.amp = this.v.swing; return; } const v = this.v, d = Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z), want = v.swing * smooth(v.still, v.far, d);
    // it runs down by itself, and only starts again once somebody is far away
    if (want < this.amp) this.amp = damp(this.amp, want, v.settle, dt); else if (d > v.far) this.amp = damp(this.amp, want, .5, dt); if (this.amp < .0035 && want < .004) this.amp = 0; const w = Math.PI * 2 / v.period, o = this.ph; this.ph += dt * w; this.now = Math.sin(this.ph) * this.amp; this.tilt(this.now);
    if (!this.s.told && this.amp > .05 && this.kit.sees([v3(this.at.x, this.at.y + 1.1, this.at.z)], .3, .06)) { this.s.told = 1; this.A.moved('seen:chair', this); }
    if (this.amp > .012 && Math.floor(o / Math.PI + .5) !== Math.floor(this.ph / Math.PI + .5)) this.kit.play('rock', this.at, .25 + this.amp / v.swing * .6, { ref: 1.8, vary: .06 });
  }
  sight() { return this.at && this.amp > .03 && [v3(this.at.x, this.at.y + 1.1, this.at.z)]; }
  trigger() { this.H.furnish(this.H.S(this.hall(2))); if (!this.m && !this.build()) return false; let best = null; for (let x = -7; x <= 7; x += .5) for (let z = 8; z <= 15; z += .5) { const d = Math.hypot(x - this.at.x, z - this.at.z); if (d > 5.7 && d < 7.6 && this.kit.free(x, z, this.at.y, .35) && this.kit.clear({ x, y: this.at.y + 1.6, z, distanceTo: q => Math.hypot(q.x - x, q.z - z, 1.4) }, { x: this.at.x, y: this.at.y + .25, z: this.at.z }, .7) && (!best || d < best[2])) best = [x, z, d]; } const [x, z] = best || [this.at.x, this.at.z + 2]; this.reset(); return this.go(x, z, 2, Math.atan2(x - this.at.x, z - this.at.z), -.12); }
}
