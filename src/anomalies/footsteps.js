// 7. The Approaching Footsteps. Somebody comes sprinting up the stairs after the player, faster, louder and closer, and stops at the
// moment they should arrive. Nobody is there. For a breath the whole house is quiet.
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { lerp, clamp } from '../core/util.js';
import { FLIGHTS, stairY, grandY } from '../world/plan.js';
export class Footsteps extends Anomaly {
  id = 'footsteps'; n = 7; name = 'The Approaching Footsteps'; where = 'Staircases';
  constructor(A) { super(A); this.reset(); }
  reset() { this.st = 'no'; this.up = 0; this.tried = 0; this.y0 = null; this.trail = []; this.duck(1); this.A.over(this); }
  onStairs() { const { x, y, z } = this.p; for (const F of FLIGHTS) { const h = stairY(F, x, z); if (h != null && Math.abs(h - y) < .35) return true; } const g = grandY(x, z); return g != null && Math.abs(g - y) < .35; }
  duck(v, t = .05) { const A = this.g.audio; if (!A.on || (this.dk ?? 1) === v) return; this.dk = v; A.world.gain.setTargetAtTime(v, A.ctx.currentTime, t); }
  update(dt, P) {
    const v = this.v, on = this.onStairs(); if (on) { const dy = this.y0 == null ? 0 : P.p.y - this.y0; this.up = dy > 0 ? this.up + dy : Math.max(0, this.up + dy * 2); } else { this.up = 0; this.tried = 0; } this.y0 = P.p.y; const l = this.trail; if (on && (!l.length || l.at(-1).distanceTo(P.p) > .3)) { l.push(P.p.clone()); if (l.length > 60) l.shift(); } if (!on && this.st === 'no') l.length = 0;
    if (this.st === 'no') { if (this.up < v.climbed || this.tried) return; this.tried = 1; if (this.floor < 1 && !this.s.n || Math.random() < v.chance === false && this.s.n || !this.A.turn(this)) return; this.begin(); return; }
    this.t += dt; if (this.st === 'run') { const k = clamp(this.t / v.time); if (k >= 1) { this.st = 'quiet'; this.t = 0; this.s.n = (this.s.n || 0) + 1; this.duck(v.hush, .02); return; }
      if ((this.nx -= dt) <= 0) { const far = v.from * (1 - k) ** 1.25 + .5 * (1 - k); this.nx += lerp(v.every[0], v.every[1], Math.sqrt(k)); const s = this.behind(far); this.far = far; this.kit.play(this.surf, s, lerp(.35, 1.9, k * k), { ref: 2.2, r: .95 + k * .12, vary: .07 }); if (k > .35) this.kit.play('creak', s, .25 * k, { ref: 2, vary: .15 }); } }
    else if (this.t > v.silence) { this.st = 'no'; this.duck(1, .5); this.A.over(this); }
  }
  // back down the way one came, and on below it
  behind(d) { let q = this.p; for (let i = this.trail.length - 1; i >= 0; i--) { const a = this.trail[i], s = a.distanceTo(q); if (s >= d) return v3(q.x + (a.x - q.x) * d / s, q.y + (a.y - q.y) * d / s, q.z + (a.z - q.z) * d / s); d -= s; q = a; } const y = this.P.yaw; return v3(q.x + Math.sin(y) * d * .7, q.y - d * .3, q.z + Math.cos(y) * d * .7); }
  begin() { this.st = 'run'; this.t = 0; this.nx = 0; const s = this.H.surfaceAt(this.p, this.P.space); this.surf = this.g.audio.B[s] ? s : 'wood'; }
  trigger() { const F = FLIGHTS.find(F => F.k === 'A' && F.f === 1), s = F.s; this.A.turn(this); this.go(s.xs + s.dir * .5, (s.z1[0] + s.z1[1]) / 2, 1, s.dir < 0 ? Math.PI / 2 : -Math.PI / 2); this.begin(); return true; }
}
