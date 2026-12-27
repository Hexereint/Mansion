// 22. Elevator Presence. The first time in a game that somebody rides the lift from the sixth floor down to the first, the lamp in the car
// goes bad, and on the third floor a shadow of black smoke with red eyes stands two steps from the gate. It watches them go by, and does nothing else.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { smoke } from './smoke.js';
import { v3 } from './kit.js';
import { clamp, damp, lerp } from '../core/util.js';
import { LV, SHAFT } from '../world/plan.js';
const F = 2, TOP = 5, UP = new THREE.Vector3(0, 1, 0);
// two small red points and a faint glow round each; nothing in the room makes them brighter or darker
const spot = (r, soft) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: soft ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: soft ? 'uniform float k; varying vec2 u; void main(){ float d=max(0.,1.-length(u)); gl_FragColor=vec4(vec3(.20,.004,.002)*k*d*d*d,1.); }' : 'uniform float k; varying vec2 u; void main(){ float d=length(u*vec2(1.,1.5)); float a=smoothstep(1.,.55,d); if(a<.02) discard; gl_FragColor=vec4(mix(vec3(1.5,.035,.018),vec3(2.6,.35,.16),smoothstep(.5,.0,d))*k,a); }' })); m.renderOrder = soft ? 4 : 3; return m; };
export class Presence extends Anomaly {
  id = 'presence'; n = 22; name = 'Elevator Presence'; where = 'The lift, down from floor 6 to floor 1'; figures = ['shade'];
  constructor(A) { super(A); this.reset(); }
  reset() { this.on = false; this.seen = 0; this.fig?.show(false); if (this.H?.lift) this.H.lift.fault = null; this.A.over(this); }
  body() {
    if (this.fig || !(this.fig = this.kit.spawn('shade'))) return this.fig; const m = this.fog = smoke(); this.fig.part('dark', false).shadow(false).root.add(m); /* its bones hold up the smoke; the model itself is never drawn */
    this.eyes = new THREE.Group(); for (const s of [-1, 1]) { const a = spot(.0125), b = spot(.05, 1); a.position.set(s * .034, 0, 0); b.position.set(s * .034, 0, .002); this.eyes.add(a, b); } this.fig.root.add(this.eyes); const R = this.g.r, on = this.fig.root.visible; if (R.extensions.has('KHR_parallel_shader_compile')) { this.fig.root.visible = true; R.compileAsync(this.fig.root, this.g.camera, this.g.scene).catch(() => { }); this.fig.root.visible = on; } return this.fig;
  }
  // the ride it belongs to
  get ride() { const L = this.H.lift; return L.phase === 'go' && L.ride && L.from === TOP && L.to === 0; }
  update(dt, P) {
    const L = this.H.lift; if (!this.on) { if (!this.ride || this.s.done) return; this.on = true; this.seen = 0; this.t = 0; this.next = 0; this.lv = 1; L.fault = { k: 1 }; if (!this.A.busy) this.A.busy = this; this.stand(); }
    if (!this.ride) return this.end(); this.t += dt; this.lamp(dt, L); const f = this.fig; if (!f) return; const y = L.y - LV[F];
    if (y < -2.7) { f.show(false); this.s.done = 1; return; } /* past, and there is nobody there any more */ if (y > 3.2) return f.show(false);
    f.show(true); this.watch(dt); if (!this.seen && y < 1.0 && this.kit.framed(f.at('head'), .1)) { this.seen = 1; this.A.saw(this); }
  }
  end() { this.on = false; this.fig?.show(false); this.H.lift.fault = null; this.A.over(this); }
  // it burns, dies and comes back, never for long; and it is at its worst on the way past the third floor
  lamp(dt, L) {
    const v = this.v, near = clamp(1 - Math.abs(L.y - LV[F]) / 3.6); if ((this.next -= dt) <= 0) { const dark = this.lv < .3; this.lv = dark ? lerp(.45, 1, Math.random()) : Math.random() < v.out + near * .25 ? .0 : lerp(.08, .5, Math.random()); this.next = lerp(...(dark ? v.burn : v.dark), Math.random()) * (dark ? 1 - near * .4 : 1 + near * .5); if (this.lv === 0) this.g.audio.play('relay', null, .22); }
    L.fault.k = damp(L.fault.k, this.lv, 34, dt);
  }
  stand() { const f = this.body(); if (!f) return; f.pose('stand').put(SHAFT.x + this.v.aside, LV[F], SHAFT.z1 + this.v.away, Math.PI, this.hall(F)); this.hy = this.hp = 0; const u = this.fog.material.uniforms; u.cover.value = this.v.cover; u.grey.value = this.v.grey; u.wild.value = this.v.wild; u.grain.value = this.v.grain; }
  // the head turns after whoever is in the car, up as they come down, and down as they sink away
  watch(dt) {
    const f = this.fig, c = this.g.camera.position; f.pose('stand'); const h = f.at('head'), dx = c.x - h.x, dy = c.y - h.y - .07, dz = c.z - h.z; let yaw = Math.atan2(dx, dz) - Math.PI; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const pit = Math.atan2(dy, Math.hypot(dx, dz)), r = 1 - Math.exp(-this.v.turn * dt); this.hy += (clamp(yaw, -1.2, 1.2) - this.hy) * r; this.hp += (clamp(pit, -.95, .95) - this.hp) * r;
    f.swing('neck', -this.hp * .4, this.hy * .4, 0); f.swing('head', -this.hp * .6, this.hy * .6, 0); f.swing('chest', -this.hp * .08, this.hy * .12, 0);
    const o = f.at('head').sub(f.root.position), q = new THREE.Quaternion().setFromAxisAngle(UP, this.hy), x = v3(1, 0, 0).applyQuaternion(q), fwd = v3(0, Math.sin(this.hp), Math.cos(this.hp)), up = v3(0, Math.cos(this.hp), -Math.sin(this.hp)); for (const e of [fwd, up]) e.applyQuaternion(q); o.applyAxisAngle(UP, -Math.PI);
    this.eyes.position.copy(o).addScaledVector(up, this.v.eye[0]).addScaledVector(fwd, this.v.eye[1]); this.eyes.matrixAutoUpdate = true; this.eyes.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, fwd)); f.root.updateMatrixWorld(true); this.fog.follow(f); this.fog.material.uniforms.t.value = this.t;
  }
  // in the car on the sixth floor, with its gate open and the lift awake: only the button for the first floor is left to press
  trigger() { const S = this.g.S, H = this.H; if (!this.body()) return false; S.flags['open:lift:all'] = 1; this.s.done = 0; for (const d of H.lift.D) { d.k = d.t = 0; H.swing(d); } H.lift.reset({ ...S, pos: { x: SHAFT.x, y: LV[TOP], z: -9.5 } }); S.lift = TOP; return this.go(SHAFT.x, -9.5, TOP, Math.PI); }
}
