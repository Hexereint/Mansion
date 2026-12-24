// 1. Sleeping Beauty. A woman asleep on the bed of the maid's room, her back to the door. How deeply she sleeps goes down with
// every noise near her and slowly comes back; her breath and the way she lies say how much of it is left.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { find, inHouse } from './spots.js';
import { clamp, damp, smooth } from '../core/util.js';
import { LV } from '../world/plan.js';
const M = new THREE.Matrix4(), BED = .53;
export class Sleeper extends Anomaly {
  id = 'sleeper'; n = 1; name = 'Sleeping Beauty'; where = 'Maid’s room, floor 5'; figures = ['sleeper'];
  constructor(A) { super(A); this.r = this.room('Maid\'s room', 5); this.reset(); }
  reset() { this.sleep = 1; this.st = 'asleep'; this.t = 0; this.br = 0; this.out = false; this.seen = 0; this.stirT = 0; this.held = false; this.fig?.show(false).shadow(true); }
  lay() { const s = this.bed ??= find('bed', this.r.id)[0]; if (!s) return false; if (this.laid) return true; const d = this.door(this.r.id)[0], local = (d.x - s.x) * Math.cos(s.ry) - (d.z - s.z) * Math.sin(s.ry); this.side = local > 0 ? -1 : 1; this.laid = true; return true; }
  // lying on her side, head on the pillow, looking away from the door. up: how far she has risen towards whoever woke her
  place() {
    const s = this.bed, f = this.fig, e = this.side, c = Math.cos(s.ry), n = Math.sin(s.ry); const H = [-n, 0, -c], F = [c * e, 0, -n * e]; // to the headboard, and where her face points
    M.makeBasis(v3(0, -1, 0), v3(...H), v3(...F)); f.root.quaternion.setFromRotationMatrix(M); f.root.scale.set(e, 1, 1); if (e < 0) f.root.quaternion.setFromRotationMatrix(M.makeBasis(v3(0, 1, 0), v3(...H), v3(...F)));
    const o = inHouse(s, -.10 * e, BED + .16, 1.92); f.root.position.set(o.x, o.y, o.z); f.light(this.r.id);
  }
  get head() { return this.fig.at('head', this._h ??= v3()); }
  noise(k, why) { if (this.st !== 'asleep' || !(k > 0)) return; this.sleep -= k; if (k > .03) this.why = why; }
  listen(dt, P) {
    const v = this.v, H = this.H, r = this.r, d = Math.hypot(P.p.x - this.bed.x, P.p.z - this.bed.z), inside = P.space === r.id, near = clamp(1.4 - d / v.hears); if (!near) return;
    const loud = P.speed < .25 ? 0 : P.running ? v.run : P.crouch ? v.crouch : v.walk; this.noise(loud * near * dt, 'step'); if (inside && d < v.tooClose) this.noise(v.close * dt, 'close');
    for (const q of this.doorsNear ??= H.doors.filter(q => Math.abs(q.y - r.y) < 1 && Math.hypot(q.x - this.bed.x, q.z - this.bed.z) < v.hears)) { const was = q._a ?? q.k; if (q.k !== was) { this.noise((q.spaces.includes(r.id) ? v.door : v.door * .3) * Math.abs(q.k - was), 'door'); if (!q.k && was) this.noise(q._f ? v.slam : v.shut, 'slam'); q._f = q.fast; } q._a = q.k; }
    let mv = 0; for (const b of H.loose.live) if (Math.hypot(b.p.x - this.bed.x, b.p.z - this.bed.z) < 3.4 && Math.abs(b.p.y - r.y) < 2) mv += Math.min(2, b.v.length()); this.noise(v.object * mv * dt, 'object'); for (const q of H.drawers.moving) if (q.p && Math.hypot(q.p.x - this.bed.x, q.p.z - this.bed.z) < 3.4 && Math.abs(q.p.y - r.y) < 2) this.noise(v.drawer * dt, 'drawer');
  }
  breathe(dt) { // slow and even while she sleeps well; short, uneven and then held as she comes up
    const v = this.v, u = 1 - clamp(this.sleep), rate = 1 / (v.breath * (1 - .5 * u)), o = this.br; this.br += dt * rate; const f = this.br % 1, lift = f < .42 ? smooth(0, .42, f) : 1 - smooth(.42, .95, f); this.chest = lift; if (this.st !== 'asleep') return; if (Math.floor(o) !== Math.floor(this.br) && !(u > .82)) this.kit.play('sleepIn', this.head, .55 + u * .5, { r: 1 + u * .25, ref: 1 }); if (u > .82 && !this.held) { this.held = true; this.kit.play('halt', this.head, .9, { ref: 1, vary: 0 }); } else if (u < .7) this.held = false; // and then nothing
  }
  update(dt, P) {
    const H = this.H, s = H.S(this.r.id); if (this.st === 'gone' || !H.vis.has(this.r.id) || !s?.built) { this.fig?.show(false); if (!H.vis.has(this.r.id) && this.st === 'asleep') this.sleep = Math.min(1, this.sleep + this.v.recover * dt); return; }
    if (!this.lay()) return; if (!this.fig) { this.fig = this.kit.spawn('sleeper'); if (!this.fig) return; this.fig.pose('sleep'); } const f = this.fig; f.show(); this.place(); const awake = this.st === 'awake'; this.mask(awake);
    if (this.st === 'asleep') {
      this.listen(dt, P); const was = this.stage || 0; if (this.g.time - (this.lastN ?? 0) > .1) this.lastN = this.g.time; this.sleep = Math.min(1, this.sleep + this.v.recover * dt * (P.speed < .25 ? 1 : .25)); const u = 1 - this.sleep; this.stage = u > .62 ? 2 : u > .3 ? 1 : 0;
      if (this.stage > was) { this.kit.play('stir', this.head, .5 + this.stage * .3, { ref: 1 }); this.shift = 1; } this.breathe(dt); f.toward(this.stage === 2 ? 'turn' : this.stage ? 'stir' : 'sleep', this.stage < was ? .5 : 1.6, dt);
      f.bend('spine2', -.035 * this.chest); f.bend('spine3', -.05 * this.chest); if (this.stage === 2) f.bend('head', 0, Math.sin(this.g.time * 1.7) * .05); if (this.sleep <= 0) this.wake();
    } else if (awake) { this.t += dt; if (!this.A.dying) this.rise(dt); }
  }
  wake() { this.st = 'awake'; this.t = 0; this.A.saw(this); this.g.shake(.25); this.kit.play('lunge', this.head, 1.15, { ref: 3 }); if (!this.A.kill(this.id, { time: this.v.killTime, look: 7, p: () => this.head })) this.spared = 1; }
  mask(off) { for (const k of ['face', 'fringe']) this.fig.part(k, !off); for (const k of ['ghoul', 'ghoulEye', 'ghoulTeeth']) this.fig.part(k, off); }
  // she comes off the bed at whoever is there
  rise(dt, k = clamp(this.t / this.v.killTime)) {
    const f = this.fig, P = this.P, s = this.bed, from = inHouse(s, -.10 * this.side, BED + .16, 1.92); f.toward(k < .22 ? 'turn' : 'lunge', k < .22 ? 14 : 9, dt); const q = smooth(.12, .85, k), dx = P.p.x - from.x, dz = P.p.z - from.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz); const q0 = f.root.quaternion.clone(), q1 = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), yaw); f.root.quaternion.slerpQuaternions(q0, q1, smooth(.05, .5, k)); f.root.scale.set(k > .1 ? 1 : this.side, 1, 1);
    f.root.position.set(from.x, from.y, from.z); const eye = this.g.camera.position, h = this.head, r = this.v.reach, tx = eye.x - dx / l * r - h.x, ty = eye.y - .03 - h.y - .07, tz = eye.z - dz / l * r - h.z; f.root.position.set(from.x + tx * q, from.y + ty * q, from.z + tz * q); const j = this.g.time * 47; f.bend('head', Math.sin(j) * .05 * q, Math.sin(j * 1.3) * .06 * q, Math.cos(j * .9) * .05 * q); f.bend('jaw', .15 * Math.sin(j * .7) * q);
    if (this.spared && this.t > this.v.killTime + .6) { this.spared = 0; this.reset(); }
  }
  dying(dt, k) { this.mask(true); this.fig.shadow(k < .3); this.t += dt; this.place(); this.rise(dt, k); }
  trigger() { const H = this.H, r = this.r; H.furnish(H.S(r.id)); const d = this.door(r.id)[0]; this.go(d.x, d.z + .9, 5, 0); this.ajar(d); return true; }
}
