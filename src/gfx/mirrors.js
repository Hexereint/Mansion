// Mirrors: every looking-glass is listed, but only the nearest one in view gets a real reflection.
import * as THREE from 'three';
import { G as LG } from './light.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
export class Mirrors {
  constructor(g) { this.g = g; this.list = []; const sh = { ...Reflector.ReflectorShader, name: 'Mirror', fragmentShader: 'uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; void main(){ vec4 b=texture2DProj(tDiffuse,vUv); gl_FragColor=vec4(b.rgb*vec3(.74,.78,.76)+vec3(.0015,.002,.002),1.); }' }; const r = this.r = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 1024, textureHeight: 1024, type: THREE.HalfFloatType, clipBias: .003, shader: sh, multisample: 4 }); r.visible = false; g.scene.add(r); const o = r.onBeforeRender; r.onBeforeRender = (...a) => { const vm = g.gear.vm.visible; g.gear.vm.visible = false; LG.uAOn.value = 0; o.apply(r, a); LG.uAOn.value = 1; g.gear.vm.visible = vm; }; }
  add(m) { m.n.normalize(); m.u.normalize(); this.list.push(m); }
  update(H, P) { const c = this.g.camera.position; let b = null, bd = 5.5; for (const m of this.list) { if (!H.vis.has(m.space)) continue; const dx = c.x - m.p.x, dy = c.y - m.p.y, dz = c.z - m.p.z, d = Math.hypot(dx, dy, dz); if (d < bd && dx * m.n.x + dy * m.n.y + dz * m.n.z > .05) { bd = d; b = m; } } const L = this.l ??= this.g.lamps.add({ x: 0, y: -99, z: 0, color: 0xfff0dc, power: 0, range: 4.5, space: 0, on: false, prio: 8, shadow: false, soft: true }), G = this.g.gear;
    // a torch pointed at the glass comes back at whoever is holding it
    const aim = b ? Math.max(0, -(G.dir.x * b.n.x + G.dir.y * b.n.y + G.dir.z * b.n.z)) ** 3 * (G.k || 0) : 0; L.on = aim > .02; if (L.on) { L.x = b.p.x + b.n.x * .12; L.y = b.p.y + .12; L.z = b.p.z + b.n.z * .12; L.space = b.space; L.portals = H.portalsOf(b.space); L.power = aim * 1.5 / (1 + bd * .4); }
    const r = this.r; r.visible = !!b; if (b) { r.position.copy(b.p); const x = new THREE.Vector3().crossVectors(b.u, b.n); r.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, b.u, b.n)); r.scale.set(b.w, b.h, 1); } }
}
