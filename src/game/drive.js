// The opening: a short fixed film of the drive. Nobody steers. The shots are listed in data/balance.json.
import * as THREE from 'three';
import { roadZ, roadY, roadDir, heightAt } from '../world/ground.js';
import { clamp, damp, lerp, smooth, noise } from '../core/util.js';
import { SEAT } from '../world/car.js';
const V = new THREE.Vector3(), W = new THREE.Vector3();
const beside = (x, d, h) => { const q = roadDir(x), X = x - q.s * d, z = roadZ(x) + q.c * d; return [X, Math.max(heightAt(X, z), roadY(x) - 1) + h, z]; };
export class Drive {
  constructor(game, car) { this.g = game; this.car = car; this.reset(); }
  reset() { this.shot = -1; this.dead = 0; this.stopped = false; this.still = 0; this.t = 0; this.bump = 0; this.brk = 0; this.v = this.g.bal.drive.speed; this.next(); }
  parked() { this.x = this.g.bal.drive.stopX; this.d = -3.05; this.v = 0; this.dead = 9; this.stopped = true; this.head = 0; this.car.gauges.emissiveIntensity = 0; this.car.lamps.emissiveIntensity = 0; this.car.warn.visible = false; this.place(); this.car.group.updateMatrixWorld(true); }
  next() { const S = this.g.bal.drive.shots; this.shot++; const s = this.s = S[this.shot]; this.x = s.x; this.x0 = s.x; this.st = 0; this.d = -1.75; this.lx = 0; this.car.group.visible = true; this.place(); this.car.group.updateMatrixWorld(true); if (s.view === 'roadside') { this.cx = s.x - this.v * s.t * .62; this.g.audio.play('passby', null, .9); } }
  place() {
    const q = roadDir(this.x), g = this.car.group, fx = -q.c, fz = -q.s; g.position.set(this.x - q.s * this.d, roadY(this.x) - Math.abs(this.d) * .02 + .03 + this.bump, roadZ(this.x) + q.c * this.d); const e = 1.4, sl = (roadY(this.x - e) - roadY(this.x + e)) / (2 * e) * q.c; const a = roadDir(this.x - 6), curve = this.curve = (Math.atan2(a.s, a.c) - Math.atan2(q.s, q.c)) / 6;
    g.rotation.order = 'YXZ'; g.rotation.set(Math.atan(sl) - (this.brk || 0) * .012 + Math.sin(this.t * 7) * .0012 * Math.min(1, this.v / 9), Math.atan2(-fx, -fz), clamp(-curve * this.v * .10, -.03, .03));
  }
  update(dt) {
    const B = this.g.bal.drive, A = this.g.audio, last = this.shot === B.shots.length - 1; this.t += dt; this.st += dt; if (this.stopped) { this.still += dt; return; }
    if (!last && this.st >= this.s.t) { this.next(); this.g.cut = 1; }
    if (last && !this.dead && this.x < B.breakdownX) { this.dead = .001; A.play('stall', null, .8); this.g.event('breakdown_start'); }
    if (this.dead) { this.dead += dt; const rem = Math.max(.02, this.x - B.stopX), need = this.v * this.v / (2 * rem); this.v = Math.max(0, this.v - Math.max(need, .4) * dt); if (rem < .15 || this.v < .12) { this.v = 0; this.stopped = true; this.g.event('stopped'); } }
    this.brk = damp(this.brk || 0, this.dead && this.v < 6 ? 1 : 0, 6, dt); this.x -= this.v * dt * roadDir(this.x).c; this.d = damp(this.d, this.dead ? -3.05 : -1.75, this.dead ? .5 * Math.min(1, this.v / 6) : .8, dt); this.bump = (noise(this.t * this.v * .35, 1) - .5) * .018 * Math.min(1, this.v / 10); this.place();
    this.car.wheel.rotation.y = damp(this.car.wheel.rotation.y, Math.atan2(-this.curve * 40, 1) * .8, 6, dt); this.car.needle.rotation.z = 2.2 - this.v / 26 * 4.2;
    const fl = this.dead && this.dead < 3.4 ? (noise(this.t * 13, 5) > .45 ? 1 : .25) : 1; this.head = this.dead ? (this.dead < 3.4 ? fl : lerp(.42, .30, smooth(3, 9, this.dead))) : 1; this.car.gauges.emissiveIntensity = this.dead > 1.4 ? .25 : fl; this.car.warn.visible = this.dead > .2; this.car.lamps.emissiveIntensity = this.head * 14;
    const out = this.s.view !== 'seat' ? .35 : 1; A.engine(.52 + .10 * Math.sin(this.t * .7), .2); A.bed('engine', this.dead ? Math.max(0, .1 * (1 - this.dead)) : .22 * out, .2); A.bed('tyres', Math.min(1, this.v / 18) * .42 * out, .3);
  }
  // where the picture is taken from
  camera(cam, dt) {
    const c = this.car.group, k = this.st / (this.s.t || 1), t = this.t;
    if (this.s.view === 'seat') {
      cam.position.copy(SEAT).applyMatrix4(c.matrixWorld); cam.position.y += this.g.eyeOffset; this.lx = damp(this.lx, clamp(this.curve * -9, -.3, .3), 1.6, dt); let y = this.lx + (noise(t * .35, 3) - .5) * .10, p = -.035 + (noise(t * 6, 2) - .5) * .004 * Math.min(1, this.v / 8);
      if (this.dead) { const a = smooth(.6, 1.4, this.dead) * (1 - smooth(3.6, 4.6, this.dead)); p -= a * .30; y += a * .04; } if (this.stopped) { const a = smooth(.3, 1.7, this.still); y += a * .75; p += a * .03; } // down at the dials, then out of the window towards the gap
      cam.quaternion.copy(c.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, (noise(t * 23, 5) - .5) * this.g.shakeV * .05, 'YXZ')));
    } else if (this.s.view === 'roadside') { cam.position.set(...beside(this.cx, 5.9, .75)); W.copy(c.position); W.y += .7; cam.lookAt(W); cam.rotateZ((noise(t * .8, 3) - .5) * .012); }
    else { const b = this.x + lerp(17, 30, k); cam.position.set(...beside(b, lerp(4, 9, k), 0)); cam.position.y = roadY(this.x) + lerp(8, 24, k * k * (3 - 2 * k)); V.set(-24, 0, 0); W.copy(c.position); W.x -= lerp(8, 26, k); W.z = lerp(c.position.z, roadZ(W.x), .7) + 7 * k; cam.lookAt(W); }
  }
}
