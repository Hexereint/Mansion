import * as THREE from 'three';
import { clamp, damp, noise } from '../core/util.js';
import { heightAt, walkable, roadD, pathAt } from '../world/ground.js';
const R = .27;
export class Player {
  constructor(game) { this.g = game; this.p = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.speed = 0; this.bob = 0; this.space = 0; this.ldx = this.ldy = 0; this.eyeY = 0; this.lift = 0; }
  put(x, z, y = null, yaw = 0) { this.p.set(x, y ?? heightAt(x, z), z); this.yaw = yaw; this.pitch = 0; this.vel.set(0, 0, 0); this.eyeY = this.p.y; this.speed = 0; }
  look(inp, dt, lim) { const s = this.g.set.sens * .0021; this.ldx = inp.dx; this.ldy = inp.dy; this.yaw -= inp.dx * s; this.pitch = clamp(this.pitch - inp.dy * s, -1.45, 1.4); const kx = (inp.down('ArrowLeft') ? 1 : 0) - (inp.down('ArrowRight') ? 1 : 0); if (kx && !lim) this.yaw += kx * dt * 1.9; if (lim) { this.yaw = clamp(this.yaw, -lim[0], lim[0]); this.pitch = clamp(this.pitch, -.55, .5); } }
  ground(x, z, y) { const h = this.g.house?.floorAt(x, z, y); return h ?? heightAt(x, z); }
  solid(x, z, y) {
    if (this.g.house) { const r = this.g.house.hits(x, z, y, R); if (r) return true; if (this.g.house.contains(x, z, y)) return false; } if (!walkable(x, z)) return true;
    for (const c of this.g.near(x, z)) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + R) ** 2) return true; if (this.g.car && this.g.drive.stopped) { const c = this.g.car.group, dx = x - c.position.x, dz = z - c.position.z, a = c.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < .95 + R && Math.abs(lz) < 2.35 + R) return true; } return false;
  }
  update(dt, inp, slow = 1) {
    const C = this.g.C; this.look(inp, dt); let f = inp.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']), s = inp.axis(['KeyA'], ['KeyD']); const l = Math.hypot(f, s) || 1; const run = inp.down('ShiftLeft', 'ShiftRight') && f > 0; const max = (run ? C.run : C.walk) * slow * (this.g.cheat || 1); const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); const wx = (-sn * f + cs * s) / l * max, wz = (-cs * f - sn * s) / l * max; this.vel.x = damp(this.vel.x, wx, 9, dt); this.vel.z = damp(this.vel.z, wz, 9, dt); const ox = this.p.x, oz = this.p.z;
    const n = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / .12) || 1; for (let i = 0; i < n; i++) { const dx = this.vel.x * dt / n, dz = this.vel.z * dt / n; const stuck = this.solid(this.p.x, this.p.z, this.p.y); if (!this.solid(this.p.x + dx, this.p.z, this.p.y) || stuck) this.p.x += dx; else this.vel.x = 0; if (!this.solid(this.p.x, this.p.z + dz, this.p.y) || stuck) this.p.z += dz; else this.vel.z = 0; this.p.y = this.ground(this.p.x, this.p.z, this.p.y); this.g.house?.crossing(this); }
    const mv = Math.hypot(this.p.x - ox, this.p.z - oz); this.speed = damp(this.speed, mv < 3 ? mv / Math.max(dt, .001) : 0, 12, dt); const st = this.bob; this.bob += Math.min(mv, 1) * (run ? 3.0 : 3.75); if (Math.floor(st / Math.PI) !== Math.floor(this.bob / Math.PI) && this.speed > .3) this.step(run);
    this.eyeY = Math.abs(this.p.y - this.eyeY) > 1.4 ? this.p.y : damp(this.eyeY, this.p.y, 13, dt); this.camera(dt);
  }
  camera(dt) { const C = this.g.C, c = this.g.camera, a = Math.min(1, this.speed / 2.4) * C.bob * (this.g.set.bob ? 1 : 0), t = this.g.time, tr = this.g.tremble || 0; c.position.set(this.p.x + Math.cos(this.yaw) * Math.cos(this.bob) * .016 * a, this.eyeY + C.eye - this.lift + Math.abs(Math.sin(this.bob)) * .034 * a - .017 * a + Math.sin(t * 1.5) * .004, this.p.z - Math.sin(this.yaw) * Math.cos(this.bob) * .016 * a); const sh = this.g.shakeV; c.rotation.set(this.pitch + (noise(t * 11, 5) - .5) * tr * this.g.bal.fear.tremble * 3 + (noise(t * 23, 8) - .5) * sh * .06, this.yaw + (noise(t * 9, 6) - .5) * tr * this.g.bal.fear.tremble * 3 + (noise(t * 23, 9) - .5) * sh * .06, Math.cos(this.bob) * .0035 * a + (noise(t * .6, 1) - .5) * .008 + (this.roll || 0), 'YXZ'); }
  surface() { const s = this.g.house?.surfaceAt(this.p, this.space); if (s) return s; const { x, z } = this.p; if (Math.abs(roadD(x, z)) < 4) return 'asphalt'; if (z < 48) return Math.abs(x) < 3.4 ? 'gravel' : 'grass'; return pathAt(x, z).d < 1.6 ? 'dirt' : 'leaves'; }
  step(run) { this.g.audio.step(this.surface(), (run ? 1.05 : .72) * (this.g.C.torch.reach < 6 ? .75 : 1)); }
}
