// 16. Paranoia Peripheral. After a long time in the house, when the torch has pointed one way for a while, somebody dark without feet
// comes walking at the edge of sight. Never in the middle of it, and gone the instant the light or the eye turns to him.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
import { clamp, lerp } from '../core/util.js';
const DEG = Math.PI / 180;
// Almost black, a dark grey at most, and nothing on him: he hides most of what is behind him, softly at the edges, and a little of the room shows through. He
// keeps to where the torch's light has all but ended, so it takes that much grey to tell him from the dark
export const shade = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { k: { value: 0 }, grey: { value: 0 }, foot: { value: new THREE.Vector2(.10, .85) } }, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 n,v; varying float h; void main(){ vec3 transformed=position, objectNormal=normal;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n vec4 p=modelViewMatrix*vec4(transformed,1.); n=normalize(normalMatrix*objectNormal); v=-p.xyz; h=(modelMatrix*vec4(transformed,1.)).y-modelMatrix[3].y; gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float k,grey; uniform vec2 foot; varying vec3 n,v; varying float h; void main(){ float c=max(0.,dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(.94,.98,1.06)*grey*(.55+.45*c)*smoothstep(.0,1.3,h),k*smoothstep(.04,.62,c)*smoothstep(foot.x,foot.y,h)); }' });
const shadow = shade();
export class Peripheral extends Anomaly {
  id = 'peripheral'; n = 16; name = 'Paranoia Peripheral'; where = 'Anywhere, after a long time inside'; figures = ['shade'];
  constructor(A) { super(A); this.dir = v3(); this.reset(); }
  reset() { this.on = false; this.hold = 0; this.next = 0; this.fig?.show(false); this.A.over(this); }
  body() { if (!this.fig && (this.fig = this.kit.spawn('shade'))) { for (const m of this.fig.parts.dark) if (m.layers.mask & 1) m.material = shadow; this.fig.shadow(false); } return this.fig; }
  half() { const c = this.g.camera; return Math.atan(Math.tan(c.fov * DEG / 2) * c.aspect) / DEG; } // half the width of the picture, in degrees
  // the outer ring of the torch's light, in degrees from its middle, as far as the picture goes
  band() { const M = this.g.gear.M, h = M && M.half < 90 ? M.half : 30, H = this.half() - 2, v = this.v; return [Math.min(h * v.from, H), Math.min(h * v.to, H)]; }
  // how much light lies on whatever is behind a place, seen from the eye: past his chest, his head and his knees
  behind(p) { const k = this.kit, e = k.eye; let m = 9; for (const h of [.75, 1.25, 1.7]) { const d = v3(p.x - e.x, p.y + h - e.y, p.z - e.z), l = d.length(); d.multiplyScalar(1 / l); let t = l + .25; const q = v3(), y0 = p.y + .02; while (t < l + 11) { q.copy(e).addScaledVector(d, t); if (q.y < y0 || k.inside(q.x, q.y, q.z)) break; t += .12; } if (t >= l + 11) return 0; m = Math.min(m, k.lit(q)); } return m; }
  angle(p) { const c = this.kit.eye, y = Math.atan2(-(p.x - c.x), -(p.z - c.z)); let q = (y - this.g.camera.rotation.y) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; return q / DEG; }
  place(near = 0) {
    const [a, b] = this.band(), v = this.v, y = this.p.y, id = this.P.space, sp = [1, -1]; if (Math.random() < .5) sp.reverse(); if (b - a < 2) return null;
    for (const d of [7.5, 6.5, 5.5, 4.6, 3.8, 3.1, 2.6]) if (d >= near) for (const s of sp) for (const k of [.5, .9, .2, 1.2, -.2]) { const q = this.g.camera.rotation.y + s * lerp(a, b, k) * DEG, x = this.p.x - Math.sin(q) * d, z = this.p.z - Math.cos(q) * d; if (this.H.idAt(x, z, y + .1) !== id || !this.kit.free(x, z, y, .3) || !this.kit.walk(v3(x, y, z), v3(lerp(x, this.p.x, .5), y, lerp(z, this.p.z, .5)), y, .25)) continue; const e = v3(x, y + 1.3, z), m = this.kit.beam(v3(x, this.kit.eye.y, z)); if (m < v.from - .06 || m > v.to + .06 || !this.kit.clear(this.kit.eye, e) || v.wall && this.behind(v3(x, y, z)) < v.wall) continue; return v3(x, y, z); } return null;
  }
  update(dt, P) {
    const v = this.v, G = this.g.gear; this.s.t = (this.s.t || 0) + (P.space ? dt : 0); if (!this.on) {
      if (!P.space || G.M?.half > 90) { this.hold = 0; return; } if (!(G.k > .5)) { // a weak torch that only blinks is still held
        if ((this.off = (this.off || 0) + dt) > 1.2) this.hold = 0; return; } this.off = 0;
      if (G.dir.angleTo(this.dir) > v.steady * DEG) { this.dir.copy(G.dir); this.hold = 0; } else this.hold += dt; this.next -= dt; if (this.s.t < v.after || this.hold < v.hold || this.next > 0) return; this.next = 1.5; if (!this.A.turn(this)) return; const q = this.body() && this.place(); if (!q) return this.A.over(this); return this.come(q); }
    this.t += dt; shadow.uniforms.k.value = v.cover * clamp(this.t * 1.2); shadow.uniforms.grey.value = v.grey * clamp(G.k + (this.g.flash || 0)); const p = this.pos, dx = P.p.x - p.x, dz = P.p.z - p.z, d = Math.hypot(dx, dz), a = Math.abs(this.angle(p)), wide = Math.atan(.28 / Math.max(d, .3)) / DEG;
    const mid = this.kit.beam(v3(p.x, this.kit.eye.y, p.z)), M = G.M; if (mid - wide / (M?.half || 30) < v.core || mid > v.to + .25 || a > this.half() + 6 || d < v.nearest || this.t > v.time || (this.off = G.k > .1 ? 0 : (this.off || 0) + dt) > .5) return this.vanish([mid, a, wide, d]); if (v.wall && G.k > .5 && this.behind(p) < v.wall * .4) return this.vanish('dark behind');
    const nx = p.x + dx / d * v.speed * dt, nz = p.z + dz / d * v.speed * dt; if (!this.kit.free(nx, nz, p.y, .2)) return this.vanish('blocked'); p.x = nx; p.z = nz; this.ph += v.speed * dt / .62 * Math.PI; this.fig.pose('stand').stride(this.ph, .8, .22); this.fig.put(p.x, p.y + .02, p.z, Math.atan2(dx, dz));
  }
  come(q) { this.on = true; this.pos = q; this.t = 0; this.ph = 0; this.fig.pose('stand').put(q.x, q.y + .02, q.z, Math.atan2(this.p.x - q.x, this.p.z - q.z), this.P.space).show(); this.s.n = (this.s.n || 0) + 1; }
  vanish(why) { if (this.t > 1.5) this.g.after(1.2, () => this.g.say('seen:shadow', { once: true })); this.why = why; this.fig.show(false); this.on = false; this.hold = 0; this.next = lerp(...this.v.every, Math.random()); this.A.over(this); }
  trigger() {
    if (!this.body()) return false; const g = this.g, P = this.P, G = g.gear; g.S.torchOn = true; G.k = 1; G.prof(); this.A.turn(this); const turn = near => { for (let i = 0; i < 36; i++) { P.yaw += Math.PI / 18; P.pitch = 0; P.camera(0); this.kit.look(); const c = g.camera; G.dir.set(0, -.035, -1).normalize().applyQuaternion(c.quaternion); G.pos.set(G.tx ?? .17, -.19, -.12).applyQuaternion(c.quaternion).add(c.position); const q = this.place(near); if (q) { this.come(q); return true; } } return false; };
    if (P.space && (turn(4.5) || turn(0))) return true; for (const [x, z, f] of [[0, 13, 2], [-14.9, 6, 3], [0, 15, 0]]) { this.go(x, z, f, 0); this.H.furnish(this.H.S(P.space)); this.H.show(this.H.flood()); if (turn(4.5) || turn(0)) return true; } return false;
  }
}
