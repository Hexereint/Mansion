// 17. Rude Door. Now and then a door that somebody has opened to go into a room slams shut behind them, a few seconds after they
// have gone in. It is not locked, and nobody is there.
import { Anomaly } from './anomaly.js';
import { FL } from '../world/plan.js';
export class RudeDoor extends Anomaly {
  id = 'rudedoor'; n = 17; name = 'Rude Door'; where = 'Any room with a door';
  constructor(A) { super(A); this.reset(); }
  reset() { this.on = null; this.at = null; this.rolls = this.hits = this.slams = 0; for (const d of this.g.house?.doors || []) d.rude = undefined; }
  // not the door of the gallery, where a closed door stops the oil; not where the noise would wake the sleeper; not the meadow, not the way out
  spare(d) { if (d.arch || d.outside || d.double) return true; const G = this.gal ??= this.room('Gallery', 4), M = this.maid ??= this.room('Maid\'s room', 5); if (d.spaces.includes(G.id) || d.spaces.some(q => /Broken chamber/.test(this.H.S(q)?.name))) return true; return Math.abs(d.y - M.y) < 1 && Math.hypot(d.x - M.x, d.z - M.z) < this.A.by.sleeper.v.hears + 3; }
  update(dt, P) {
    const v = this.v, H = this.H; for (const d of H.doors) if (d.rude !== undefined ? !d.t : d.t) d.rude = d.t ? this.roll(d) : undefined; // once for every time a door is opened
    if (P.space !== this.at) { const from = this.at, s = H.S(P.space); this.at = P.space; this.on = null; if (s && !s.hall && !s.stair && from != null) { const d = H.doors.find(q => q.rude && q.t && q.spaces.includes(P.space) && q.spaces.includes(from)); if (d) this.on = { d, t: 0 }; } }
    const o = this.on; if (!o) return; if (!o.d.t) { this.on = null; return; } o.t += dt; if (o.t <= v.after || Math.hypot(P.p.x - o.d.x, P.p.z - o.d.z) < v.clear) return; // never into somebody's face
    this.on = null; o.d.rude = false; o.d.t = 0; o.d.fast = v.speed; o.d.known = 1; H.stale = 1; this.slams++; this.g.shake(.3); this.g.after(.8, () => this.A.moved());
  }
  roll(d) { if (this.spare(d)) return false; this.rolls++; const hit = Math.random() < 1 / this.v.oneIn; if (hit) this.hits++; return hit; }
  // in a room, looking back at the door one has come in by
  trigger() {
    const H = this.H, f = Math.max(1, this.floor); for (const [i, r] of [...FL[f].rooms.entries()].sort((a, b) => Math.abs(a[1].x0 - this.p.x) + Math.abs(a[1].z0 - this.p.z) - Math.abs(b[1].x0 - this.p.x) - Math.abs(b[1].z0 - this.p.z))) {
      const R = this.room(r.name, f, FL[f].rooms.slice(0, i).filter(q => q.name === r.name).length), D = this.door(R.id, this.hall(f)).filter(d => !d.locked && !d.key && !this.spare(d)); if (!D.length || H.S(R.id).stair) continue; H.furnish(H.S(R.id)); const d = D[0], X = Math.abs(d.x - R.x0) < .2 || Math.abs(d.x - R.x1) < .2, ux = X ? Math.sign(R.x - d.x) : 0, uz = X ? 0 : Math.sign(R.z - d.z);
      for (const k of [2.4, 2.1, 2.7, 1.8]) for (const o of [0, .3, -.3, .6, -.6]) { const x = d.x + ux * k + uz * o, z = d.z + uz * k + ux * o; if (H.idAt(x, z, R.y + .1) !== R.id || !this.kit.free(x, z, R.y, .3)) continue; this.ajar(d); this.go(x, z, f, Math.atan2(x - d.x, z - d.z), -.1); d.rude = true; this.at = R.id; this.on = { d, t: 0 }; return true; }
    } return false;
  }
}
