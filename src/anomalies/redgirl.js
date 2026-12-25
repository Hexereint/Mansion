// 2. The Red Girl. She stands at the far end of one of the two long corridors, on the third and the fourth floor, and looks. When somebody comes nearer she walks
// round the corner. Behind it there is nobody.
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { clamp, damp } from '../core/util.js';
export class RedGirl extends Anomaly {
  id = 'redgirl'; n = 2; name = 'The Red Girl'; where = 'Long corridors, floors 3 and 4'; figures = ['girl'];
  constructor(A) { super(A); this.reset(); }
  // On the third floor any corner will do. On the fourth it is always the same one: the end by stair A, and round it the dead end by the wax room
  spots(f) { const L = this.kit.corners(f); return L && f === 4 ? L.filter(c => c.x < -16 && c.z > 12.6 && c.d[1] < 0 && c.e[0] > 0) : L; }
  // how often in one game, all told; but one time is always kept for the corridor she has not been seen in yet
  may(f) { const s = this.s, o = s.on ??= {}; return !o[f] || (s.n || 0) < this.v.times - (o[7 - f] ? 0 : 1); }
  reset() { this.st = 'away'; this.wait = 0; this.fig?.show(false); this.A.over(this); }
  // how close she lets one come: well inside what the torch reaches
  get shy() { const r = this.g.gear.M?.reach ?? 20; return clamp(r * this.v.shy, 5, this.v.shyMost); }
  pick(any) { // a corner that is not in sight now and lies on the way
    const L = this.spots(this.floor); if (!L) return null; const P = this.p, far = Math.max(this.v.far, this.shy + 2), eye = this.kit.eye, ok = L.filter(c => { const q = Math.hypot(c.x - P.x, c.z - P.z); return q > this.shy + 3 && q < 30 && c.l >= far && (any || !this.kit.framed(v3(c.x, c.y + .7, c.z), 1) || !this.kit.clear(eye, v3(c.x, c.y + 1, c.z))); });
    if (!ok.length) return null; const best = Math.max(...ok.map(c => c.l)); const l = ok.filter(c => c.l > best * .6); return l[Math.random() * l.length | 0];
  }
  stand(c) { const f = this.fig; this.c = c; this.pos = v3(c.x, c.y, c.z); this.yaw = Math.atan2(c.d[0], c.d[1]); f.pose('stand').put(c.x, c.y, c.z, this.yaw, this.hall(c.f)).show(); this.st = 'stands'; this.seen = 0; this.ph = 0; this.go_ = 0; this.t = 0; }
  update(dt, P) {
    const v = this.v, f = this.fig; if (this.st === 'away') { const F = this.floor; if (F !== 3 && F !== 4) return; if (F !== this.at) { this.at = F; if (!this.s.on?.[F]) this.wait = Math.min(this.wait, 0); } if (!this.may(F) || (this.wait -= dt) > 0) return; this.wait = 1; if (!this.spots(F) || !this.H.S(this.hall(F)).built) return void (this.wait = 0); if (P.space !== this.hall(F) || !this.A.turn(this)) return; if (!f) { this.fig = this.kit.spawn('girl'); return void this.A.over(this); } if (this.s.on[F] && Math.random() > v.again) { this.wait = 40; return this.A.over(this); } const c = this.pick(); if (c) this.stand(c); else this.A.over(this); return; }
    this.t += dt; const pts = this.kit.body(this.pos, 1.1), d = Math.hypot(this.pos.x - P.p.x, this.pos.z - P.p.z), see = this.kit.sees(pts, .1);
    if (see && !this.seen) { this.seen = 1; this.s.n = (this.s.n || 0) + 1; (this.s.on ??= {})[this.c.f] = 1; this.A.saw(this); }
    if (this.st === 'stands') {
      f.bend('head', .06 * Math.sin(this.t * .5), Math.sin(this.t * .31) * .05); f.bend('spine3', -.012 * Math.sin(this.t * 1.6)); if (this.floor !== this.c.f || (!see && (this.t > 90 || d > 34))) { if (!this.kit.watched(pts)) this.leave(); return; }
      if (d < this.shy && this.kit.clear(this.kit.eye, pts[2])) { this.st = 'walks'; }
    } else {
      const want = Math.atan2(this.c.e[0], this.c.e[1]); let q = (want - this.yaw) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; this.yaw += q * (1 - Math.exp(-4.5 * dt)); this.sp = damp(this.sp || 0, Math.abs(q) < 1.0 ? v.speed : .1, 4, dt);
      const nx = this.pos.x + this.c.e[0] * this.sp * dt, nz = this.pos.z + this.c.e[1] * this.sp * dt; if (this.kit.free(nx, nz, this.pos.y, .2)) { this.pos.x = nx; this.pos.z = nz; } const n = Math.floor(this.ph / Math.PI); this.ph += this.sp * dt / .36 * Math.PI; if (Math.floor(this.ph / Math.PI) !== n) this.kit.play('shoe', this.pos, .55, { ref: 2.2 }); f.pose('stand').stride(this.ph, this.sp / v.speed); f.put(this.pos.x, this.pos.y, this.pos.z, this.yaw);
      const off = Math.hypot(this.pos.x - this.c.x, this.pos.z - this.c.z); if (off > .7 && !pts.some(p => this.kit.clear(this.kit.eye, p, .1))) { this.gone = this.pos.clone(); this.leave(); }
    }
  }
  leave() { this.fig.show(false); this.st = 'away'; this.sp = 0; this.wait = this.v.wait; this.A.over(this); }
  // f: which of the two corridors. By itself: the one of the floor the player is on, or else the third floor's
  sight() { return this.st !== 'away' && this.kit.body(this.pos, 1.1); }
  trigger(f = this.floor === 4 ? 4 : 3) { const H = this.H; H.furnish(H.S(this.hall(f))); let L; for (let i = 0; i < 4000 && !(L = this.spots(f)); i++); if (!L?.length) return false; this.fig ??= this.kit.spawn('girl'); if (!this.fig) return false; const c = [...L].sort((a, b) => b.l - a.l)[Math.random() * Math.min(6, L.length) | 0], M = this.g.gear.M, q = Math.min(c.l - .6, Math.max(this.shy + 1.5, Math.min(M.reach * .75, Math.sqrt(M.power / 1.4)))); this.s.n = 0; this.s.on = {}; this.A.turn(this); this.stand(c); return this.go(c.x + c.d[0] * q, c.z + c.d[1] * q, f, Math.atan2(c.d[0], c.d[1])); }
}
