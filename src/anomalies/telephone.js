// 12. The Telephone. The old telephone of the private study rings. Whoever answers hears heavy rain, and somebody trying to get a
// door open. As the line goes dead, a handle close by begins to rattle.
import { Anomaly } from './anomaly.js';
import { find, inHouse } from './spots.js';
import { v3 } from './kit.js';
import { bx } from '../world/props.js';
import { clamp } from '../core/util.js';
const base = b => { b.mat('plain', 0x14120f); const sq = (y, w, d) => Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = Math.pow(c ** 4 + s ** 4, -.25); return [c * k * w, y, -s * k * d]; }); b.loft([sq(0, .108, .098), sq(.012, .110, .100), sq(.022, .104, .094), sq(.055, .078, .066), sq(.080, .052, .040), sq(.088, .046, .034)]); for (const s of [-1, 1]) { bx(b, s * .052, .084, -.006, .016, .032, .014, { b: .004 }); bx(b, s * .052, .100, -.024, .020, .016, .012, { b: .004 }); bx(b, s * .052, .100, .014, .020, .016, .012, { b: .004 }); } b.push(0, .049, .062, 0, .72); b.mat('metal', 0xc4c0b4); b.lathe(0, 0, 0, [[.046, 0], [.046, .006], [.043, .009], [.036, .010], [.018, .010]], 30); b.mat('paper', 0xe8e0c8); b.disc(0, .0104, 0, .019, 20); b.mat('plain', 0x0a0a0a); for (let i = 0; i < 10; i++) { const a = i * .5 + .75; b.disc(Math.sin(a) * .0325, .0108, Math.cos(a) * .0325, .0062, 12); } b.pop(); };
const handset = b => { b.mat('plain', 0x14120f); const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; P.push([t * .088, .012 - t * t * .012, 0]); } b.path(P, .0115, 12); for (const s of [-1, 1]) { b.push(s * .092, -.002, 0, 0, 0, s * .22); b.lathe(0, -.026, 0, [[0, .001], [.022, 0], [.027, .005], [.026, .018], [.014, .028], [0, .031]], 20); b.pop(); } };
export class Telephone extends Anomaly {
  id = 'telephone'; n = 12; name = 'The Telephone'; where = 'Private study, floor 5';
  constructor(A) { super(A); this.r = this.room('Private study', 5); this.reset(); }
  reset() { this.st = 'quiet'; this.t = 0; this.near_ = 0; this.wait = 0; this.voice?.stop(.05); this.voice = null; if (this.hand) this.lay(); if (this.d) { this.d = null; } }
  build() {
    const id = this.r.id, s = find('desk', id)[0] || find('sidetable', id)[0]; if (!s || !this.built(id)) return false; const desk = s.n === 'desk', p = desk ? inHouse(s, .50, .762, .47) : inHouse(s, 0, .72, .2); this.at = v3(p.x, p.y, p.z); this.ry = s.ry - (desk ? .25 : 0); this.m = this.kit.prop(id, base); this.m.position.copy(this.at); this.m.rotation.y = this.ry; this.hand = this.kit.prop(id, handset); this.lay(); this.H.T.push({ sp: [id], p: this.at.clone().setY(p.y + .08), r: 1.9, a: .84, on: () => this.st === 'rings', label: 'Answer the telephone', act: () => this.answer() }); return true;
  }
  lay() { this.hand.position.set(this.at.x - Math.sin(this.ry) * .005, this.at.y + .114, this.at.z - Math.cos(this.ry) * .005); this.hand.rotation.set(0, this.ry, 0); }
  answer() { this.st = 'call'; this.t = 0; this.voice?.stop(.02); this.kit.play('lift', this.at, .3, { r: 1.5, ref: 1 }); this.voice = this.kit.play('call', null, 1, { vary: 0 }); }
  // put back, or the line has gone
  hang() { this.lay(); this.voice?.stop(.02); this.voice = null; }
  // the closed door nearest to the player, not the one in front of the eyes if there is a choice
  handle() { const p = this.p; return this.H.doors.filter(d => !d.lift && d.k < .02 && Math.abs(d.y - p.y) < 1 && Math.hypot(d.x - p.x, d.z - p.z) < 9 && !this.H.meadow?.holds?.(d.x, d.z, d.y)).map(d => [Math.hypot(d.x - p.x, d.z - p.z) - (d.spaces.includes(this.r.id) ? 4 : 0), d]).sort((a, b) => a[0] - b[0])[0]?.[1]; }
  update(dt, P) {
    if (!this.m && !this.build()) return; const v = this.v, H = this.H; this.m.visible = this.hand.visible = H.vis.has(this.r.id); this.t += dt; const d = P.p.distanceTo(this.at), fl = Math.abs(P.p.y - this.r.y) < 1;
    if (this.st === 'quiet') { this.wait -= dt; this.near_ = fl && d < v.hears ? this.near_ + dt : 0; if (!this.s.done && this.near_ > v.after && this.wait <= 0 && this.A.turn(this)) this.ring(); return; }
    if (this.st === 'rings') { if (this.t > this.next) { this.next = this.t + v.ring; this.voice = this.kit.play('bell', this.at, 1, { ref: 2.6, low: P.space === this.r.id ? 0 : 1500, vary: 0 }); } const j = (this.t - this.next + v.ring) < 2 ? Math.sin(this.t * 150) * .0006 : 0; this.hand.position.y = this.at.y + .114 + j; if (this.t > v.gives) { this.reset(); this.wait = v.again; this.A.over(this); } return; }
    if (this.st === 'call') { // held to the ear, on the end of its cord
      const c = this.g.camera, q = v3(-.13, -.10, -.02).applyQuaternion(c.quaternion).add(c.position); this.hand.position.copy(q); this.hand.rotation.set(0, P.yaw + 1.5, 1.2); if (this.t < v.call && d < v.cord) return; this.hang(); this.kit.play('lift', this.at, .3, { r: 1.7, ref: 1 }); this.s.done = 1; this.st = 'rattle'; this.t = 0; this.d = this.handle(); if (this.d) this.A.moved(null, this); if (this.d) this.kit.play('rattle', v3(this.d.x, this.d.y + 1, this.d.z), 1.1, { ref: 2.6, vary: 0 }); return; }
    if (this.st === 'rattle') { const q = this.d; if (q && q.k < .02 && !q.t && this.t < v.rattle) { const s = Math.sin(this.t * 61) * Math.sin(this.t * 23) * Math.max(0, Math.sin(this.t * 2.6 + .4)); for (const m of q.leaves) m.rotation.y = m.userData.p0 + m.userData.df * .005 * Math.abs(s); return; } if (q && q.k < .02) this.H.swing(q); this.st = 'over'; this.A.over(this); }
  }
  ring() { this.st = 'rings'; this.t = 0; this.next = 0; }
  sight() { return this.st === 'rattle' && this.d && [v3(this.d.x, this.d.y + 1, this.d.z)]; }
  trigger() { const H = this.H, r = this.r; H.furnish(H.S(r.id)); if (!this.m && !this.build()) return false; this.s.done = 0; for (const d of this.door(r.id)) { d.t = d.k = 0; H.swing(d); } let b = null; for (let x = r.x0 + .4; x < r.x1 - .3; x += .15) for (let z = r.z0 + .4; z < r.z1 - .3; z += .15) { const d = Math.hypot(x - this.at.x, z - this.at.z); if (this.kit.free(x, z, r.y, .3) && d > .8 && d < 3 && this.kit.clear(v3(x, r.y + 1.6, z), v3(this.at.x, this.at.y + .1, this.at.z), .2) && (!b || Math.abs(d - 1.4) < b.s)) b = { x, z, s: Math.abs(d - 1.4) }; } if (!b) return false; this.go(b.x, b.z, 5, Math.atan2(b.x - this.at.x, b.z - this.at.z), -.45); this.A.turn(this); this.ring(); return true; }
}
