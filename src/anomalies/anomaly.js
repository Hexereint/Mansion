// One strange thing in the house. Subclasses say when it happens and what it does.
import balance from '../../data/balance.json';
import { LV, FL, HALL, sid, floorOf } from '../world/plan.js';
export class Anomaly {
  constructor(A) { this.A = A; this.g = A.g; this.kit = A.kit; }
  get H() { return this.g.house; } get P() { return this.g.player; } get p() { return this.g.player.p; }
  get v() { return balance.anomalies[this.id]; } // its values in data/balance.json
  get s() { const S = this.g.S; return (S.anom ??= {})[this.id] ??= {}; } // what a save keeps of it
  // the room it lives in
  room(name, f, nth = 0) { const i = FL[f].rooms.map((r, i) => [r, i]).filter(([r]) => r.name === name)[nth]?.[1]; const r = FL[f].rooms[i]; return r && { id: sid(f, i), f, y: LV[f], x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; }
  hall(f) { return sid(f, HALL); } get floor() { return floorOf(this.p.y); }
  near(q, d) { return Math.abs(q.y - this.p.y) < 2 && Math.hypot(q.x - this.p.x, q.z - this.p.z) < d; }
  door(id, other) { return this.H.doors.filter(d => d.spaces.includes(id) && (other === undefined || d.spaces.includes(other))); }
  go(x, z, f, yaw, pitch) { return this.A.go(x, z, f, yaw, pitch); }
  face(p) { return Math.atan2(this.p.x - p.x, this.p.z - p.z); } // the player's yaw to look at p
  ajar(d) { d.locked = false; d.k = d.t = 1; d._a = 1; this.H.swing(d); this.H.stale = 1; for (const q of d.spaces) if (q) this.H.furnish(this.H.S(q)); } // stands a door open
  reset() { } update() { } trigger() { return false; }
}
