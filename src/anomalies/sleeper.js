// 1. Sleeping Beauty. A woman asleep on the bed of the Lady's chamber, her face turned from the door. Only sound that the player makes
// reaches her: what they drop or knock over, the winding of a torch, running feet, a slammed door. One loud sound makes her stir;
// another before she has settled wakes her. Asleep and awake she is two figures: nothing of the second is there while she sleeps.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { inHouse } from './spots.js';
import { LADY } from '../world/antiques.js';
import { clamp, smooth, damp } from '../core/util.js';
const M = new THREE.Matrix4(), BED = LADY.bed;
export class Sleeper extends Anomaly {
  id = 'sleeper'; n = 1; name = 'Sleeping Beauty'; where = 'Lady’s chamber, floor 6'; figures = ['beauty', 'sleeper'];
  constructor(A) { super(A); this.r = this.room('Lady\'s chamber', 5); const { ry, d } = LADY; this.bed = { x: LADY.x - Math.sin(ry) * d / 2, y: this.r.y, z: LADY.z - Math.cos(ry) * d / 2, ry }; this.side = 1; this.reset(); }
  reset() { this.sleep = 1; this.st = 'asleep'; this.t = 0; this.br = 0; this.stage = 0; this.move = 0; this.why = null; this.held = false; this.spared = 0; this.fig?.show(false).shadow(true); this.bad?.show(false); }
  // the one who rises: lying as the sleeper lay, on her side with her head on the pillow
  place() { const s = this.bed, c = Math.cos(s.ry), n = Math.sin(s.ry), F = [c * .8, .6, -n * .8], H = [-n, 0, -c], f = this.bad; const X = v3(...H).cross(v3(...F)); f.root.quaternion.setFromRotationMatrix(M.makeBasis(X, v3(...H), v3(...F))); const o = this.from(); f.root.scale.set(1, 1, 1); f.root.position.set(o.x, o.y, o.z); f.light(this.r.id); }
  from() { return inHouse(this.bed, -.10, BED + .16, 1.86); }
  get head() { return (this.st === 'awake' && this.bad ? this.bad : this.fig).at('head', this._h ??= v3()); }
  // ---- what she hears. k: how much of her sleep it costs. A single loud sound never wakes her out of a quiet sleep, but on top of an earlier one it does
  noise(k, why, once) { if (this.st !== 'asleep' || !(k > 0)) return; if (once) { if (k > this.v.loud * .5 && this.sleep < 1 - this.v.unsettled) k = 1; else k = Math.min(k, this.sleep - .05); } this.sleep -= k; this.quiet = 0; this.why = why; }
  // how much of a sound at p gets to her: all of it in her room, less through an open door, nothing through a shut one
  reach(p, space) { if (Math.abs(p.y - this.r.y) > 2.2) return 0; if (space === this.r.id) return 1; const d = this.gate ??= this.door(this.r.id)[0]; if (d.k < .12) return 0; return clamp(1.25 - (Math.hypot(p.x - d.x, p.z - d.z) + 1.5) / this.v.hears) * Math.min(1, d.k * 1.6); }
  // something of the player's has hit something else (world/loose.js). l: how loud. One thing counts once until it lies still, however often it bounces
  thud(d, l) { if (l < this.v.faint || d.heardT > this.g.time - 1.6) return; const k = this.reach(d.p, d.space) * this.v.loud * clamp(l / .2, .4, 1); if (k > .05) { d.heardT = this.g.time; this.noise(k, 'thud', true); } }
  slammed(d) { const k = d.spaces.includes(this.r.id) ? 1 : this.reach(d); if (k) this.noise(k * this.v.loud, 'slam', true); }
  listen(dt, P) { const v = this.v, k = this.reach(P.p, P.space); if (!k) return; if (P.running && P.speed > 1) this.noise(v.run * k * dt, 'run'); if (this.g.gear.cranking) this.noise(v.wind * k * dt, 'wind'); }
  breathe(dt) { // slow and even while she sleeps well; short, uneven and then held as she comes up
    const v = this.v, u = 1 - clamp(this.sleep), rate = 1 / (v.breath * (1 - .5 * u)), o = this.br; this.br += dt * rate; const f = this.br % 1, lift = f < .42 ? smooth(0, .42, f) : 1 - smooth(.42, .95, f); this.chest = damp(this.chest ?? 0, lift, 9, dt); if (Math.floor(o) !== Math.floor(this.br) && !(u > .82)) this.kit.play('sleepIn', this.head, .55 + u * .5, { r: 1 + u * .25, ref: 1 }); if (u > .82 && !this.held) { this.held = true; this.kit.play('halt', this.head, .9, { ref: 1, vary: 0 }); } else if (u < .7) this.held = false; // and then nothing
  }
  update(dt, P) {
    const H = this.H, s = H.S(this.r.id), v = this.v; if (this.st === 'asleep') { this.quiet = (this.quiet ?? 9) + dt; if (this.quiet > .6) this.sleep = Math.min(1, this.sleep + v.recover * dt); }
    if (!H.vis.has(this.r.id) || !s?.built) { this.fig?.show(false); this.bad?.show(false); return; }
    if (!this.fig) { this.fig = this.kit.spawn('beauty'); if (!this.fig) return; const b = this.bed; this.fig.put(b.x, b.y, b.z, b.ry, this.r.id); } this.bad ??= this.kit.spawn('sleeper'); const f = this.fig, awake = this.st === 'awake'; f.show(); this.lying(!awake); this.bad?.show(awake);
    if (!awake) {
      this.listen(dt, P); const was = this.stage, u = 1 - this.sleep; this.stage = u > .62 ? 2 : u > .3 ? 1 : 0; if (this.stage > was) this.kit.play('stir', this.head, .5 + this.stage * .3, { ref: 1 });
      this.breathe(dt); this.move = damp(this.move, this.stage, this.stage > this.move ? 2.2 : .5, dt); const m = this.move, w = Math.max(0, m - 1), t = this.g.time, c = this.chest * (1 + .5 * Math.min(1, m));
      // breath lifts her chest and shoulder, and the blanket with them; a stir draws the shoulder up, moves the hand and then the head
      f.lift('chest', 0, .0065 * c, -.0015 * c); f.bend('chest', -.012 * c - .02 * m, 0, .010 * c + .030 * m); f.bend('armR', .035 * m, 0, -.02 * m); f.bend('handR', .10 * m + .05 * Math.sin(t * 5) * w, 0, 0); f.bend('handL', 0, .06 * w * Math.sin(t * 3.1), 0); f.bend('head', .035 * m, .06 * w * Math.sin(t * 1.7), .05 * m + .05 * w); f.bend('jaw', 0, 0, 0); if (this.sleep <= 0) this.wake();
    } else { this.t += dt; if (!this.A.dying) this.rise(dt); }
  }
  // the bed as she lies in it, or as she has left it
  lying(on) { if (this.inBed === on) return; this.inBed = on; for (const k of ['fair', 'limb', 'lash', 'strand', 'gown', 'blanket', 'sheet']) this.fig.part(k, on); this.fig.part('thrown', !on); }
  wake() { this.st = 'awake'; this.t = 0; this.lying(false); this.bad?.show().pose('sleep'); if (this.bad) { this.bad.part('face', false).part('fringe', false); this.place(); } this.A.saw(this); this.g.shake(.25); this.kit.play('lunge', this.head, 1.15, { ref: 3 }); if (!this.A.kill(this.id, { time: this.v.killTime, look: 7, p: () => this.head })) this.spared = 1; }
  // she comes off the bed at whoever is there
  rise(dt, k = clamp(this.t / this.v.killTime)) {
    const f = this.bad; if (!f) return; const P = this.P, from = this.from(); f.toward(k < .22 ? 'turn' : 'lunge', k < .22 ? 14 : 9, dt); const q = smooth(.12, .85, k), dx = P.p.x - from.x, dz = P.p.z - from.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz); const q0 = f.root.quaternion.clone(), q1 = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), yaw); f.root.quaternion.slerpQuaternions(q0, q1, smooth(.05, .5, k)); 
    f.root.position.set(from.x, from.y, from.z); const eye = this.g.camera.position, h = this.head, r = this.v.reach, tx = eye.x - dx / l * r - h.x, ty = eye.y - .03 - h.y - .07, tz = eye.z - dz / l * r - h.z; f.root.position.set(from.x + tx * q, from.y + ty * q, from.z + tz * q); const j = this.g.time * 47; f.bend('head', Math.sin(j) * .05 * q, Math.sin(j * 1.3) * .06 * q, Math.cos(j * .9) * .05 * q); f.bend('jaw', .15 * Math.sin(j * .7) * q);
    if (this.spared && this.t > this.v.killTime + .6) { this.spared = 0; this.reset(); }
  }
  dying(dt, k) { this.lying(false); if (!this.bad) return; this.bad.show().shadow(k < .3); this.t += dt; this.place(); this.rise(dt, k); }
  sight() { return this.st === 'awake' && [this.head]; }
  trigger() { const H = this.H, r = this.r; H.furnish(H.S(r.id)); this.reset(); const d = this.door(r.id)[0]; this.go(d.x, d.z + .9, 5, 0); this.ajar(d); return true; }
}
