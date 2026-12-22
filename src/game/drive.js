// The opening drive: hands-off lane keeping, with the player free to steer, speed and look.
import { roadZ, roadY, roadDir } from '../world/ground.js';
import { clamp, damp, lerp, smooth, noise } from '../core/util.js';
import { SEAT } from '../world/car.js';
export class Drive {
  constructor(game, car) { this.g = game; this.car = car; this.reset(); }
  reset() { const B = this.g.bal.drive; this.x = B.startX; this.d = -1.75; this.v = 11; this.dead = 0; this.steer = 0; this.stopped = false; this.t = 0; this.bump = 0; this.place(0); }
  parked() { this.x = this.g.bal.drive.stopX; this.d = -3.05; this.v = 0; this.dead = 9; this.stopped = true; this.car.gauges.emissiveIntensity = 0; this.car.lamps.emissiveIntensity = 0; this.car.warn.visible = false; this.place(0); this.car.group.updateMatrixWorld(true); }
  place(dt) {
    const q = roadDir(this.x), g = this.car.group, fx = -q.c, fz = -q.s; g.position.set(this.x - q.s * this.d, roadY(this.x) - Math.abs(this.d) * .02 + .03 + this.bump, roadZ(this.x) + q.c * this.d); const e = 1.4, sl = (roadY(this.x - e) - roadY(this.x + e)) / (2 * e) * q.c; const a = roadDir(this.x - 6), curve = (Math.atan2(a.s, a.c) - Math.atan2(q.s, q.c)) / 6; this.curve = curve; g.rotation.order = 'YXZ'; g.rotation.set(Math.atan(sl) + this.pitch0(), Math.atan2(-fx, -fz) - this.steer * .045, clamp(-curve * this.v * .10, -.03, .03) + this.steer * .012 * Math.min(1, this.v / 8));
  }
  pitch0() { return (this.brk || 0) * -.012 + Math.sin(this.t * 7) * .0012 * Math.min(1, this.v / 9); }
  update(dt, inp) {
    const B = this.g.bal.drive; this.t += dt; if (this.stopped) return; const s = this.dead ? 0 : inp.axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']), thr = inp.down('KeyW', 'ArrowUp') ? 1 : 0, br = inp.down('KeyS', 'ArrowDown') ? 1 : 0;
    this.steer = damp(this.steer, s, 5, dt); this.brk = damp(this.brk || 0, br || (this.dead && this.v < 6) ? 1 : 0, 6, dt);
    if (!this.dead) { this.v += (thr * B.accel * (1 - this.v / B.maxSpeed) - br * B.brake - (thr ? 0 : this.v > 7 ? .55 : -.8)) * dt; this.v = clamp(this.v, br ? 0 : 0, B.maxSpeed); if (this.x < B.breakdownX) { this.dead = .001; this.g.audio.play('stall', null, .8); this.g.event('breakdown_start'); } }
    else { this.dead += dt; const rem = Math.max(.02, this.x - B.stopX); const need = this.v * this.v / (2 * rem); this.v = Math.max(0, this.v - Math.max(need, .4) * dt); if (rem < .15 || this.v < .12) { this.v = 0; this.stopped = true; this.g.event('stopped'); } }
    const q = roadDir(this.x); this.x -= this.v * dt * q.c; this.d += this.steer * 2.3 * B.steer * Math.min(1, this.v / 9) * dt; const lane = this.dead ? -3.05 : -1.75; if (Math.abs(s) < .1) this.d = damp(this.d, lane, B.assist * Math.min(1, this.v / 6) * (this.dead ? .5 : .8), dt);
    if (this.d < -3.95 || this.d > 3.7) { this.d = clamp(this.d, -3.95, 3.7); this.v *= 1 - .9 * dt; if ((this.scr = (this.scr || 0) - dt) < 0) { this.scr = .28; this.g.audio.play('scrape', null, .5); this.g.shake(.25); } }
    this.bump = (noise(this.t * this.v * .35, 1) - .5) * .018 * Math.min(1, this.v / 10); this.place(dt);
    const look = (Math.atan2(-this.curve * 40, 1)) * .8; this.car.wheel.rotation.y = damp(this.car.wheel.rotation.y, this.steer * .9 + look, 6, dt); this.car.needle.rotation.z = 2.2 - this.v / 26 * 4.2;
    const k = this.dead ? Math.max(0, 1 - this.dead / 2.2) : 1, fl = this.dead && this.dead < 3.4 ? (noise(this.t * 13, 5) > .45 ? 1 : .25) : 1; this.head = this.dead ? (this.dead < 3.4 ? fl : lerp(.42, .30, smooth(3, 9, this.dead))) : 1; this.car.gauges.emissiveIntensity = this.dead > 1.4 ? .25 : fl; this.car.warn.visible = this.dead > .2; this.car.lamps.emissiveIntensity = this.head * 7;
    const A = this.g.audio; if (A.on) { const gear = this.v < 5 ? 0 : this.v < 9.5 ? 1 : this.v < 14.5 ? 2 : 3, lo = [0, 4, 8, 11][gear], hi = [6, 11, 16, 26][gear]; A.engine(clamp((this.v - lo) / (hi - lo)) * .8 + .22 + thr * .06, thr); A.bed('engine', this.dead ? Math.max(0, .1 * (1 - this.dead)) : .22 + thr * .07, .2); A.bed('tyres', Math.min(1, this.v / 18) * .42, .3); }
  }
  eye(v) { v.copy(SEAT); v.y += this.g.eyeOffset; return v.applyMatrix4(this.car.group.matrixWorld); }
}
