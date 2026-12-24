// A whole figure that walks about by itself: the player's own, from the mirrors, moved by a list of places instead of by the player.
// The models have no animations. Every foot is put down somewhere and stays exactly there until its next step; the hips, knees and
// ankles are worked out from that, so no foot ever slides.
import * as THREE from 'three';
import { heightAt } from '../world/ground.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), AX = v(1), AY = v(0, 1), AZ = v(0, 0, 1), q0 = () => new THREE.Quaternion(), wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
const A = v(), B = v(), C = v(), K = v(), F = v(), Q1 = q0(), Q2 = q0(), Q3 = q0(), I = q0();
export class Ghost {
  constructor(g, c) {
    this.g = g; this.c = c; const { J, root } = c, at = b => root.worldToLocal(b.getWorldPosition(v())); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); for (const b of c.B) b.quaternion.copy(b.userData.r); root.updateMatrixWorld(true); this.D = new Map(); this.dress();
    this.leg = ['l', 'r'].map((n, i) => { const h = at(J['thigh_' + n]), k = at(J['calf_' + n]), a = at(J['foot_' + n]), b = at(J['ball_' + n]); return { n, s: i ? -1 : 1, hip: h, r1: k.clone().sub(h), r2: a.clone().sub(k), out: b.clone().sub(a).setX(0), x: 0, z: 0, yaw: 0, up: 0, pitch: 0, t: 1 }; });
    const s = at(J.upperarm_l), e = at(J.lowerarm_l), h = at(J.hand_l), f = at(J.fingers_l); this.arm = { r1: e.clone().sub(s), r2: h.clone().sub(e), r3: f.clone().sub(h) }; this.lamp = g.lamps.add({ x: 0, y: -99, z: 0, color: 0xfff0d8, power: 2.6, range: 7, space: 0, on: false, prio: 12, shadow: false });
  }
  dress() { const { L, R } = this.c; for (const S of [L, R]) for (const k in S) S[k].visible = false; }
  // turn a bone: q is the turn away from how it stands at rest, in the figure's own directions; its parent has been turned by p
  set(b, q, p = I) { const u = b.userData; b.quaternion.copy(u.wi).multiply(Q3.copy(p).invert()).multiply(q).multiply(u.w).multiply(u.r); }
  put(s) { this.x = s.x; this.z = s.z; this.yaw = this.by = s.yaw; this.pitch = s.pitch || 0; this.y = heightAt(s.x, s.z); this.vx = this.vz = this.sp = this.cr = this.run = this.k = this.sway = this.drop = 0; this.clock = 0; const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const l of this.leg) { l.x = s.x - c * l.s * .09; l.z = s.z + n * l.s * .09; l.yaw = s.yaw; l.t = 1; l.up = l.pitch = 0; } this.c.root.visible = true; }
  hide() { this.c.root.visible = false; this.lamp.on = false; this.lamp.y = -99; }
  // s: {x, z, yaw, pitch, run, crouch, torch, lantern, reach: {p, k, low}, glow}
  update(dt, s) {
    if (!(dt > 0)) return; const c = this.c, { J, root } = c, G = this.g; this.clock += dt; const ox = this.x, oz = this.z; this.x = s.x; this.z = s.z; const ax = (s.x - ox) / dt, az = (s.z - oz) / dt; this.vx = damp(this.vx, ax, 14, dt); this.vz = damp(this.vz, az, 14, dt); const sp = this.sp = Math.min(6, Math.hypot(this.vx, this.vz)), going = sp > .3, dx = going ? this.vx / sp : 0, dz = going ? this.vz / sp : 0;
    this.yaw = s.yaw; this.by += wrap(this.yaw - this.by) * (1 - Math.exp(-(going ? 9 : Math.abs(wrap(this.yaw - this.by)) > .6 ? 5 : 1.2) * dt)); this.pitch = damp(this.pitch, s.pitch || 0, 12, dt); this.cr = damp(this.cr, s.crouch ? 1 : 0, 7, dt); this.run = damp(this.run, smooth(2.6, 3.4, sp), 8, dt); this.y = damp(this.y, heightAt(this.x, this.z), 16, dt);
    const cs = Math.cos(this.by), sn = Math.sin(this.by), long = (sp < 1 ? .95 : sp < 2.4 ? lerp(.95, 1.32, (sp - 1) / 1.4) : lerp(1.32, 1.9, clamp((sp - 2.4) / 1.3))) * (1 - .2 * this.cr), duty = lerp(.54, .40, this.run), S = long * duty, [l, r] = this.leg;
    // ---- feet
    const lag = f => { const hx = this.x - cs * f.s * .085, hz = this.z + sn * f.s * .085; f.hx = hx; f.hz = hz; return f.lag = (hx - f.x) * dx + (hz - f.z) * dz; }; lag(l); lag(r);
    for (const f of [l, r]) {
      const o = f === l ? r : l; if (f.t >= 1) {
        const far = Math.hypot(f.hx - f.x, f.hz - f.z), turned = Math.abs(wrap(this.by - f.yaw)); let go = false; if (going) { const first = o.t >= 1 && Math.abs(l.lag - r.lag) < S * .3; go = (o.t >= 1 || this.run > .4 && o.t > .35) && (f.lag > S / 2 || first && f.lag >= o.lag) || f.lag > S * .6 && o.t > .5 || far > .5 && o.t > .4; } else go = o.t >= 1 && (far > .09 || turned > .5) && (far >= Math.hypot(o.hx - o.x, o.hz - o.z) || turned > .5);
        if (go) { f.t = 0; f.fx = f.x; f.fz = f.z; f.fy = f.yaw; f.p0 = f.pitch; }
      }
      if (f.t < 1) {
        const T = going ? clamp((1 - duty) * long / sp, .17, .5) * (o.t >= 1 && o.lag > S * .5 ? .62 : 1) : .34; f.t = Math.min(1, f.t + dt / T); const left = (1 - f.t) * T, e = smooth(0, 1, f.t), tx = f.hx + this.vx * left * (going ? 1 : 0) + dx * S / 2, tz = f.hz + this.vz * left * (going ? 1 : 0) + dz * S / 2; f.x = lerp(f.fx, tx, e); f.z = lerp(f.fz, tz, e); f.yaw = f.fy + wrap(this.by - f.fy) * e; const k = Math.sin(f.t * Math.PI); f.up = k * (going ? .05 + this.run * .13 : .035); f.pitch = lerp(f.p0, going ? -.22 : 0, smooth(.1, .9, f.t)) + k * this.run * .5;
        if (f.t >= 1) { f.up = 0; this.landed?.(sp, this.run > .5); }
      } else f.pitch = damp(f.pitch, going ? 1.05 * smooth(.02, .52, f.lag) : 0, 30, dt);
    }
    // ---- hips: as low as the longer leg needs them
    const sink = .34 * this.cr, W = (f, o) => { const x = f.x - this.x, z = f.z - this.z; return o.set(-(cs * x - sn * z), heightAt(f.x, f.z) + f.up - this.y, -(sn * x + cs * z)); }; let need = 0; const reach = f => f.r1.length() + f.r2.length() - .012;
    for (const f of this.leg) { W(f, A); f.at ??= v(); const rel = wrap(f.yaw - this.by), p = Math.max(-.3, f.pitch); f.dir = rel; B.copy(f.out).applyAxisAngle(AX, p).applyAxisAngle(AY, rel); C.copy(f.out).applyAxisAngle(AY, rel); f.at.set(A.x + C.x * (p > 0 ? 1 : 0) - (p > 0 ? B.x : 0), A.y + .015 - f.out.y + (p > 0 ? C.y - B.y : 0), A.z + (p > 0 ? C.z - B.z : 0)); const h = Math.hypot(f.at.x - f.hip.x, f.at.z - f.hip.z), L = reach(f), y = f.at.y + Math.sqrt(Math.max(.01, L * L - h * h)); need = Math.max(need, f.hip.y - y); }
    this.drop = damp(this.drop, clamp(need, 0, .26) + sink + (going ? .012 : 0), need > this.drop ? 60 : going ? 14 : 10, dt); const drop = this.drop; root.position.set(this.x, this.y - drop, this.z); root.rotation.set(0, this.by + Math.PI, 0);
    for (const f of this.leg) {
      A.copy(f.at).setY(f.at.y + drop).sub(f.hip); const a = f.r1.length(), b = f.r2.length(), d = clamp(A.length(), .12, a + b - .004); A.setLength(d); B.set(Math.sin(f.dir) * .5 + f.s * (.04 + .22 * this.cr), 0, 1); B.addScaledVector(A, -B.dot(A) / (d * d)).normalize(); const u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - u * u)); K.copy(A).multiplyScalar(u / d).addScaledVector(B, h); Q1.setFromUnitVectors(B.copy(f.r1).normalize(), C.copy(K).normalize()); this.set(J['thigh_' + f.n], Q1); Q2.setFromUnitVectors(B.copy(f.r2).normalize(), C.copy(A).sub(K).normalize()); this.set(J['calf_' + f.n], Q2, Q1);
      const t = q0().setFromAxisAngle(AY, f.dir), w = t.clone().multiply(Q1.setFromAxisAngle(AX, f.pitch)); this.set(J['foot_' + f.n], w, Q2); this.set(J['ball_' + f.n], f.pitch > 0 && f.t >= 1 ? t : w, w);
    }
    // ---- back, head and arms
    const sw = clamp((l.lag - r.lag) / (S || 1), -1, 1) * (going ? 1 : 0); this.sway = damp(this.sway, -sw, 14, dt); const m = this.sway, a = clamp(sp / 2.2), R = s.reach, k = this.k = damp(this.k, R ? 1 : 0, 6, dt); if (R) (this.to ??= v()).copy(R.p); const low = this.low = damp(this.low || 0, R?.low ? 1 : 0, 5, dt), pt = clamp(this.pitch, -.9, .8), turn = clamp(wrap(this.yaw - this.by), -1.0, 1.0), br = Math.sin(this.clock * 1.6) * .008;
    const T = (b, p, ...r) => { const q = q0(); for (const [x, n] of r) if (n) q.multiply(Q1.setFromAxisAngle(x, n)); q.premultiply(p); this.set(b, q, p); return q; }; const s1 = T(J.spine_01, I, [AX, .03 * a + .13 * this.run + .30 * this.cr + .34 * low - pt * .08], [AY, turn * .22 - m * .05]), s3 = T(J.spine_03, s1, [AX, .02 * a + .10 * this.cr + .24 * low + k * .06 - pt * .10 + br], [AY, turn * .28 + m * .09]);
    const nk = T(J.neck_01, s3, [AY, turn * .22], [AX, -pt * .20 - .10 * this.cr - .12 * low]); T(J.head, nk, [AY, turn * .28], [AX, -pt * .30 - .16 * this.cr - .1 * low - .06 * this.run]);
    const tw = s.torch ? 1 : .35; const ur = T(J.upperarm_r, s3, [AX, (-pt * .5 - .1) * tw + m * .10 * a]); T(J.lowerarm_r, ur, [AX, -.18 * this.run]); T(J.fingers_r, q0(), []); J.fingers_r.quaternion.copy(J.fingers_r.userData.r); { const u = J.fingers_r.userData; J.fingers_r.quaternion.copy(u.wi).multiply(Q1.setFromAxisAngle(AZ, 1.15)).multiply(u.w).multiply(u.r); }
    // the left arm swings, and reaches when there is something to reach for
    const ul = T(J.upperarm_l, s3, [AX, -m * (.42 + .2 * this.run) * a + (s.glow ? -.5 : 0)], [AZ, .05]), el = T(J.lowerarm_l, ul, [AX, -(.12 + .16 * a + this.run * .95) - (s.glow ? .9 : 0)]);
    if (k > .01 && this.to) {
      root.updateMatrixWorld(true); const M = this.arm; root.worldToLocal(A.copy(this.to)).sub(root.worldToLocal(J.upperarm_l.getWorldPosition(F))); const x = M.r1.length(), y = M.r2.length() + .05, d = clamp(A.length(), .2, x + y - .02); A.setLength(d); B.set(.55, -.8, -.25); B.addScaledVector(A, -B.dot(A) / (d * d)).normalize(); const u = (x * x - y * y + d * d) / (2 * d), h = Math.sqrt(Math.max(0, x * x - u * u)); K.copy(A).multiplyScalar(u / d).addScaledVector(B, h); const e = smooth(0, 1, k);
      const i1 = q0().setFromUnitVectors(B.copy(M.r1).normalize(), C.copy(K).normalize()), i2 = q0().setFromUnitVectors(B.copy(M.r2).normalize(), C.copy(A).sub(K).normalize()); i1.slerp(ul, 1 - e); i2.slerp(el, 1 - e); this.set(J.upperarm_l, i1, s3); this.set(J.lowerarm_l, i2, i1);
    }
    { const u = J.fingers_l.userData; J.fingers_l.quaternion.copy(u.wi).multiply(Q1.setFromAxisAngle(AZ, s.glow ? -1.15 : -.25 - .5 * this.run)).multiply(u.w).multiply(u.r); }
    root.updateMatrixWorld(true); const e = c.L.glow; if (e) { e.visible = !!s.glow; if (s.glow) e.position.copy(root.worldToLocal(J.middle_02_l.getWorldPosition(A))); }
    if (c.T.parent !== J.torch_socket) J.torch_socket.add(c.T); c.T.visible = true; const on = s.torch ? 1 : 0; c.lens.emissiveIntensity = .02 + (on && !s.lantern ? 9 : 0); c.tube.emissiveIntensity = on && s.lantern ? 4 : 0; J.torch_socket.getWorldPosition(A); const L = this.lamp, f = s.lantern ? .5 : 2.7; L.on = !!on; L.x = A.x - Math.sin(this.yaw) * f; L.z = A.z - Math.cos(this.yaw) * f; L.y = on ? Math.max(heightAt(L.x, L.z) + .45, A.y - .25 + Math.sin(pt) * f) : -99;
    root.updateMatrixWorld(true);
  }
}
