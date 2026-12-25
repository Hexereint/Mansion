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
  door(id, other) { return this.H.doors.filter(d => !d.sealed && d.spaces.includes(id) && (other === undefined || d.spaces.includes(other))); }
  go(x, z, f, yaw, pitch) { return this.A.go(x, z, f, yaw, pitch); }
  face(p) { return Math.atan2(this.p.x - p.x, this.p.z - p.z); } // the player's yaw to look at p
  ajar(d) { d.locked = false; d.k = d.t = 1; d._a = 1; this.H.swing(d); this.H.stale = 1; for (const q of d.spaces) if (q) this.H.furnish(this.H.S(q)); } // stands a door open
  // a place against a wall of the room for something w wide and d deep: {x, z, ry} with the wall behind it, as near to `to` as it goes
  wallSpot(r, w, d, to = r, h = 1.2) {
    const y = r.y, H = this.H, out = [], doors = this.door(r.id), T = .09;
    for (const [ax, at, ry] of [['x', r.z0, 0], ['x', r.z1, Math.PI], ['z', r.x0, Math.PI / 2], ['z', r.x1, -Math.PI / 2]]) {
      const lo = (ax === 'x' ? r.x0 : r.z0) + w / 2 + T, hi = (ax === 'x' ? r.x1 : r.z1) - w / 2 - T, s = at === r.z0 || at === r.x0 ? 1 : -1, q = (o, v, u) => ax === 'x' ? [u + o, at + s * (T + v)] : [at + s * (T + v), u + o];
      for (let u = lo; u <= hi; u += .12) { let ok = true; for (let o = -w / 2; ok && o <= w / 2 + .01; o += w / 4) for (let v = .04; ok && v <= d + .02; v += d / 3) { const [x, z] = q(o, v, u); if (H.hash.get(Math.floor(x / 2) * 1000 + Math.floor(z / 2))?.some(b => b.y1 > y + .05 && b.y0 < y + h && x > b.x0 - .03 && x < b.x1 + .03 && z > b.z0 - .03 && z < b.z1 + .03)) ok = false; } if (!ok) continue; const [x, z] = q(0, 0, u), [fx, fz] = q(0, d + .4, u); if (doors.some(e => Math.hypot(e.x - x, e.z - z) < (e.wd || 1) / 2 + w / 2 + .75) || !this.kit.free(fx, fz, y, .24)) continue; out.push([Math.hypot(x - to.x, z - to.z), { x, z, y, ry }]); }
    }
    out.sort((a, b) => a[0] - b[0]); return out[0]?.[1] ?? null;
  }
  built(id) { const s = this.H.S(id); return !!s?.built && !s.job; }
  // where it is to be seen now: points of it, true when it is certainly looked at, or nothing
  sight() { return null; }
  reset() { } update() { } trigger() { return false; }
}
