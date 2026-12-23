// The opening: a fixed film of the drive, seen from the driver's seat throughout. Nobody steers and the view is not the player's to move.
import * as THREE from 'three';
import { roadZ, roadY, roadDir } from '../world/ground.js';
import { clamp, damp, lerp, smooth, noise } from '../core/util.js';
import { SEAT } from '../world/car.js';
export class Drive {
  constructor(game, car) { this.g = game; this.car = car; this.reset(); }
  reset() { this.dead = 0; this.stopped = false; this.still = 0; this.t = 0; this.bump = 0; this.brk = 0; this.lx = 0; this.v = this.g.bal.drive.speed; this.x = this.g.bal.drive.startX; this.d = -1.75; this.car.group.visible = this.car.driver.visible = true; this.rev = .33; this.place(); this.car.group.updateMatrixWorld(true); }
  // 0 at the start of the drive, 1 where the car comes to rest
  get far() { const B = this.g.bal.drive; return clamp((B.startX - this.x) / (B.startX - B.stopX)); }
  parked() { this.x = this.g.bal.drive.stopX; this.d = -3.05; this.v = 0; this.dead = 9; this.stopped = true; this.head = 0; this.car.driver.visible = false; this.car.gauges.emissiveIntensity = 0; this.car.lamps.emissiveIntensity = 0; this.car.warn.visible = false; this.place(); this.car.group.updateMatrixWorld(true); }
  place() {
    const q = roadDir(this.x), g = this.car.group, fx = -q.c, fz = -q.s; g.position.set(this.x - q.s * this.d, roadY(this.x) - Math.abs(this.d) * .02 + .03 + this.bump, roadZ(this.x) + q.c * this.d); const e = 1.4, sl = (roadY(this.x - e) - roadY(this.x + e)) / (2 * e) * q.c; const a = roadDir(this.x - 6), curve = this.curve = (Math.atan2(a.s, a.c) - Math.atan2(q.s, q.c)) / 6;
    g.rotation.order = 'YXZ'; g.rotation.set(Math.atan(sl) - (this.brk || 0) * .012 + Math.sin(this.t * 7) * .0012 * Math.min(1, this.v / 9), Math.atan2(-fx, -fz), clamp(-curve * this.v * .10, -.03, .03));
  }
  update(dt) {
    const B = this.g.bal.drive, A = this.g.audio; this.t += dt; if (this.stopped) { this.still += dt; return; }
    if (!this.dead && this.x < B.breakdownX) { this.dead = .001; A.play('stall', null, 1); this.g.event('breakdown_start'); }
    if (this.dead) { this.dead += dt; const rem = Math.max(.02, this.x - B.stopX), need = this.v * this.v / (2 * rem); this.v = Math.max(0, this.v - Math.max(need, .4) * dt); if (rem < .15 || this.v < .12) { this.v = 0; this.stopped = true; this.g.event('stopped'); } }
    this.brk = damp(this.brk || 0, this.dead && this.v < 6 ? 1 : 0, 6, dt); this.x -= this.v * dt * roadDir(this.x).c; this.d = damp(this.d, this.dead ? -3.05 : -1.75, this.dead ? .5 * Math.min(1, this.v / 6) : .8, dt); this.bump = (noise(this.t * this.v * .35, 1) - .5) * .018 * Math.min(1, this.v / 10); this.place();
    this.car.steer(damp(this.car.wheel.rotation.y, clamp(this.curve * 17, -.34, .34) + (noise(this.t * .8, 21) - .5) * .05 * Math.min(1, this.v / 9), 4, dt)); { const [sp, fu, re] = this.car.dials, on = this.dead ? Math.max(0, 1 - this.dead / 1.2) : 1; sp.rotation.z = 2.3 - this.v * 2.237 / 140 * 4.6; fu.rotation.z = 2.3 - 4.6 * (.12 + .26 * on); this.rev = damp(this.rev ?? 0, on * (.33 + .04 * Math.sin(this.t * .7)), 5, dt); re.rotation.z = 2.3 - 4.6 * this.rev; } const mu = this.car.mirror; mu.go.value = B.startX - this.x; mu.night.value = this.g.out.skyU.night.value; mu.sun.value.copy(this.g.out.skyU.sunDir.value).setY(0).normalize(); mu.brake.value = this.brk;
    const fl = this.dead && this.dead < 3.4 ? (noise(this.t * 13, 5) > .45 ? 1 : .25) : 1; this.head = this.dead ? (this.dead < 3.4 ? fl : lerp(.42, .30, smooth(3, 9, this.dead))) : 1; this.car.gauges.emissiveIntensity = this.dead > 1.4 ? .25 : fl; this.car.warn.visible = this.dead > .2; this.car.lamps.emissiveIntensity = this.head * 14;
    const k = Math.min(1, this.v / 15); A.engine(.52 + .10 * Math.sin(this.t * .7) + Math.abs(this.curve) * 4, .2); A.bed('engine', this.dead ? 0 : .30, this.dead ? .12 : .4); A.speed('tyres', .62 + .38 * k); A.bed('tyres', k * k * .42, .3);
  }
  // the driver's eyes: they lead into the bends, drop to the dials now and then, and go to the gap in the barrier at the end
  camera(cam, dt) {
    const c = this.car.group, t = this.t, a = Math.min(1, this.v / 8); cam.position.copy(SEAT).applyMatrix4(c.matrixWorld); cam.position.y += this.g.eyeOffset + (noise(t * 5, 7) - .5) * .006 * a; this.lx = damp(this.lx, clamp(this.curve * -9, -.3, .3), 1.6, dt);
    let y = this.lx + (noise(t * .35, 3) - .5) * .10, p = -.095 + (noise(t * 6, 2) - .5) * .004 * a; if (!this.dead) { const g = smooth(.62, .72, noise(t * .21, 11)); p -= g * .16; }
    if (this.dead) { const a = smooth(.6, 1.4, this.dead) * (1 - smooth(3.6, 4.6, this.dead)); p -= a * .30; y += a * .04; } if (this.stopped) { const a = smooth(.3, 1.7, this.still); y -= a * .52; p += a * .02; }
    cam.quaternion.copy(c.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, (noise(t * 23, 5) - .5) * this.g.shakeV * .05, 'YXZ')));
  }
}
