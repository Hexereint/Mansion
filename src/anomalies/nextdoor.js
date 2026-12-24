// 4. The Room Next Door. In a guest room, people can be heard talking and laughing behind the wall. The room behind it is a
// furnished room like the others, and nobody is in it.
import { Anomaly } from './anomaly.js';
import { FL } from '../world/plan.js';
import { v3 } from './kit.js';
import { clamp, damp } from '../core/util.js';
export class NextDoor extends Anomaly {
  id = 'nextdoor'; n = 4; name = 'The Room Next Door'; where = 'Guest rooms, floor 2';
  constructor(A) { super(A); const R = FL[2].rooms.map(r => r.name).filter(n => /^Guest room/.test(n)).map(n => this.room(n, 2)); this.rooms = R; this.pairs = []; for (const a of R) for (const b of R) if (a !== b && Math.abs(a.x1 - b.x0) < .1 && a.z0 < b.z1 && b.z0 < a.z1) { const z = (Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2; this.pairs.push([a, b, v3(b.x0 + .5, a.y + 1.25, z)], [b, a, v3(b.x0 - .5, a.y + 1.25, z)]); } this.reset(); }
  reset() { this.st = 'quiet'; this.t = 0; this.in = 0; this.wait = 0; this.voice?.stop(.05); this.voice = null; this.pair = null; }
  start(p) { this.pair = p; this.st = 'talk'; this.t = 0; this.H.furnish(this.H.S(p[1].id)); this.voice = this.kit.loop('talk', p[2], 0, { ref: 2.2, low: this.v.muffled }); }
  update(dt, P) {
    const v = this.v, H = this.H; if (this.st === 'quiet') { this.wait -= dt; const id = P.space; this.in = this.rooms.some(r => r.id === id) ? this.in + dt : 0; if (this.in < v.after || this.wait > 0 || (this.s.n || 0) >= v.times || (this.s.n && this.tried === id)) return; if (this.s.n) { this.tried = id; if (Math.random() > v.again) return; } const c = this.pairs.filter(q => q[0].id === id && !H.vis.has(q[1].id) && this.door(q[1].id).every(d => d.k < .02)); if (!c.length || !this.A.turn(this)) return; return this.start(c[Math.floor(Math.random() * c.length)]); }
    this.t += dt; const [a, b, p] = this.pair, open = this.door(b.id).reduce((m, d) => Math.max(m, d.k), 0), d = P.p.distanceTo(p), inA = P.space === a.id; // a door between: duller from the corridor
    if (open > .02 || P.space === b.id) { this.voice.stop(v.stops); this.voice = null; this.st = 'quiet'; this.in = 0; this.wait = v.wait; this.s.n = (this.s.n || 0) + 1; this.quiet = this.g.time; this.A.over(this); return; }
    this.gain = damp(this.gain || 0, inA ? 1 : Math.abs(P.p.y - a.y) < 1 ? .55 : 0, 1.5, dt); this.voice.set(v.loud * this.gain * clamp(this.t / 1.5)); this.voice.low(inA ? v.muffled : v.muffled * .7); if (d > 16 || this.t > v.time) { this.voice.stop(1.5); this.voice = null; this.st = 'quiet'; this.in = 0; this.wait = v.wait; this.A.over(this); }
  }
  trigger() { const c = this.pairs.filter(p => p[0].z1 - p[0].z0 > 6); const p = c[0]; for (const q of [p[0], p[1]]) { this.H.furnish(this.H.S(q.id)); for (const d of this.door(q.id)) { d.t = d.k = 0; this.H.swing(d); } } const [a, b, w] = p; let s = null; for (let x = a.x0 + .4; x < a.x1 - .3; x += .2) for (let z = a.z0 + .4; z < a.z1 - .3; z += .2) if (this.kit.free(x, z, a.y, .32)) { const q = Math.hypot(x - w.x, z - w.z); if (!s || q < s.q) s = { x, z, q }; } if (!s) return false; this.s.n = 0; this.go(s.x, s.z, 2, Math.atan2(s.x - w.x, s.z - w.z)); this.A.turn(this); this.start(p); return true; }
}
