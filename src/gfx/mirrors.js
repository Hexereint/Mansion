// Mirrors: every looking-glass is listed, and the five nearest in view get real reflections: the nearest anew each picture, the
// others one at a time by turns. Whoever is being played stands in them (game/body.js), and nowhere else.
import * as THREE from 'three';
import { G as LG } from './light.js';
import { HIDE, Eye } from './occlude.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
const FAR = 9, V = new THREE.Vector3(), M4 = new THREE.Matrix4(), PR = new THREE.Frustum(), PL = new THREE.Plane(), V2 = new THREE.Vector3(), EYE = new Eye(128, 128);
export class Mirrors {
  constructor(g) {
    this.g = g; this.list = []; this.turn = 0; this.busy = false;
    // silver takes a little of the light and a little of the red; old glass is dirtier toward its edges
    const sh = { ...Reflector.ReflectorShader, name: 'Mirror', uniforms: { ...Reflector.ReflectorShader.uniforms, arch: { value: new THREE.Vector2() } }, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 q; void main(){ q=uv; vUv=textureMatrix*vec4(position,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 color; uniform vec2 arch; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec2 q; void main(){ vec4 b=texture2DProj(tDiffuse,vUv); if(arch.x>0.){ vec2 p=vec2(q.x-.5,(q.y-arch.x)*arch.y); if(p.y>0.&&dot(p,p)>.25) discard; } vec2 e=min(q,1.-q); float k=smoothstep(0.,.045,min(e.x,e.y)); gl_FragColor=vec4(b.rgb*vec3(.92,.96,.94)*mix(.72,1.,k),1.); }' };
    const q = g.pipe.q; this.pool = [1024, 640, 640, 512, 512].map(n => n * (q.glass ?? 1)).map((n, i) => { const r = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: n, textureHeight: n, type: THREE.HalfFloatType, clipBias: .003, shader: sh, multisample: q.msaa ? 4 : 0 }), draw = r.onBeforeRender; r.visible = false; r.userData.i = i; g.scene.add(r);
      r.onBeforeRender = (...a) => { if (this.busy || a[2] !== g.camera || !r.userData.go) return; r.userData.go = false; this.busy = true; const on = this.pool.map(q => q.visible); for (const q of this.pool) q.visible = q === r; const vm = g.gear.vm, was = vm.visible; if (g.body.show()) vm.visible = false; const ao = LG.uAOn.value; LG.uAOn.value = -1; const eye = HIDE.eye; const sc = a[1], F = g.pipe.slabs, was1 = sc.onBeforeRender; HIDE.eye = null; if (F) sc.onBeforeRender = (_, s, c) => { /* another eye altogether, behind the glass */ PL.setFromNormalAndCoplanarPoint(V2.set(0, 0, 1).transformDirection(r.matrixWorld), r.position); EYE.look(c, F, PL); HIDE.eye = EYE; }; try { draw.apply(r, a); } finally { sc.onBeforeRender = was1; HIDE.eye = eye; } LG.uAOn.value = ao; g.body.hide(); vm.visible = was; this.pool.forEach((q, k) => { q.visible = on[k]; }); this.busy = false; }; return r; });
  }
  add(m) { m.n.normalize(); m.u.normalize(); m.r = Math.hypot(m.w, m.h) / 2; this.list.push(m); }
  update(H, P) {
    const cam = this.g.camera, c = cam.position, G = this.g.gear, near = []; PR.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, M4.copy(cam.matrixWorld).invert())); const ball = this.ball ??= new THREE.Sphere();
    for (const m of this.list) { if (!H.vis.has(m.space)) continue; V.subVectors(c, m.p); const d = V.length(); if (d > FAR || V.dot(m.n) < .05) continue; ball.center.copy(m.p); ball.radius = m.r; if (!PR.intersectsSphere(ball)) continue; near.push([d, m]); }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, this.pool.length); this.turn++;
    // a mirror keeps the picture it has while it stays among the nearest, so nothing flickers when the order changes
    const main = near[0]?.[1], use = near.map(q => q[1]), [r0, ...rest] = this.pool; const put = (r, m) => { const o = r.userData; if (o.m !== m) { o.m = m; o.new = 1; if (m) { r.position.copy(m.p); r.quaternion.setFromRotationMatrix(M4.makeBasis(V.crossVectors(m.u, m.n), m.u, m.n)); r.scale.set(m.w, m.h, 1); r.material.uniforms.arch.value.set(m.arch || 0, m.h / m.w); } } r.visible = !!m; };
    put(r0, main); r0.userData.go = r0.userData.new || this.turn % (this.g.pipe.q.slow ?? 1) === 0; r0.userData.new = 0; const free = rest.filter(r => !use.slice(1).includes(r.userData.m)); for (const m of use.slice(1)) if (!rest.some(r => r.userData.m === m)) put(free.shift(), m); for (const r of free) put(r, null);
    rest.forEach((r, i) => { r.userData.go = r.userData.go || !!r.userData.new || this.turn % (Math.max(1, use.length - 1) * (this.g.pipe.q.slow ?? 1)) === i * (this.g.pipe.q.slow ?? 1) + (this.g.pipe.q.slow ? 1 : 0); r.userData.new = 0; });
    // a torch pointed at the glass comes back and lights the room, and whoever is holding it
    const L = this.l ??= this.g.lamps.add({ x: 0, y: -99, z: 0, color: 0xf4f6ff, power: 0, range: 11, space: 0, on: false, prio: 8, shadow: false, soft: true }), aimAt = b => { let aim = 0; if (b) { V.subVectors(b.p, G.pos); const d = V.length(), t = V.dot(b.n) / Math.min(-.05, G.dir.dot(b.n)); V.copy(G.pos).addScaledVector(G.dir, t).sub(b.p); const off = Math.max(0, V.length() - b.r * .8); aim = G.dir.dot(b.n) < -.05 ? Math.exp(-off * off * 3) * (G.k || 0) * Math.min(1, b.r / .45) / (1 + d * d * .10) : 0; } return aim; }; let b = null, aim = 0; for (const m of use) { const a = aimAt(m); if (a > aim) { aim = a; b = m; } }
    L.on = aim > .02; if (L.on) { L.x = b.p.x + b.n.x * .55; L.y = b.p.y + .1; L.z = b.p.z + b.n.z * .55; L.space = b.space; L.portals = H.portalsOf(b.space); L.power = aim * this.g.bal.look.mirrorBack * Math.sqrt(G.M.power / 250); } else L.power = 0;
  }
}
