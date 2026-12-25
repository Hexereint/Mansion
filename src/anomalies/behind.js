// 3. The One Behind. A woman's shape stands behind whoever looks into a mirror, and only there: she is put into the house for the
// moment a mirror is drawn and taken out again. Each time she is nearer. Between mirrors, somebody seems to walk a step behind.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { v3 } from './kit.js';
// A shadow, not a body: a few thin skins of dark one over the other, each wider and more ragged than the last, so that she has no
// edge and no features; the room shows through her, more toward the feet, and she is just grey enough to be told from the dark
const SKINS = [0, .012, .026, .044, .066], faint = { value: 0 }, cover = { value: .86 }, time = { value: 0 };
const skin = o => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: faint, a: cover, t: time, o: { value: o } }, vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float o,t; varying vec3 n,v; varying float h,q; void main(){ vec3 transformed=position, objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
 vec3 w=transformed*9.; q=.5+.25*(sin(w.x*1.7+w.y*1.3-t*.9)+sin(w.z*2.1-w.y*2.3+t*.6)); transformed+=normalize(objectNormal)*o*(.35+1.3*q); vec4 p=modelViewMatrix*vec4(transformed,1.); n=normalize(normalMatrix*objectNormal); v=-p.xyz; h=(modelMatrix*vec4(transformed,1.)).y-modelMatrix[3].y; gl_Position=projectionMatrix*p; }`, fragmentShader: `uniform float k,a,t,o; varying vec3 n,v; varying float h,q; void main(){ float c=max(0.,dot(normalize(n),normalize(v))), one=1.-pow(1.-a,.2); gl_FragColor=vec4(vec3(.95,.97,1.)*k*smoothstep(.2,1.35,h), one*smoothstep(.05,.95,c)*smoothstep(-.1,1.15,h)*(.6+.6*q)*(1.-o*6.)); }` }), shapes = SKINS.map(skin);
// one normal for all the corners that meet in a point, so that no facet shows
function round(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), K = []; if (!n || g.userData.round) return; g.userData.round = 1;
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`; K.push(k); const q = m.get(k) ?? [0, 0, 0]; q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); m.set(k, q); }
  for (let i = 0; i < p.count; i++) { const q = m.get(K[i]), l = Math.hypot(...q) || 1; n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); } n.needsUpdate = true;
}
export class Behind extends Anomaly {
  id = 'behind'; n = 3; name = 'The One Behind'; where = 'Mirrors on floors 3 to 6'; figures = ['behind'];
  constructor(A) {
    super(A); this.at = null; this.reset(); const b = this.g.body, show = b.show, hide = b.hide, me = this; // the player's own figure is shown and hidden round every mirror
    b.show = function () { const r = show.apply(this, arguments); if (me.at && me.fig) { me.fig.show(); me.fig.root.updateMatrixWorld(true); } return r; }; b.hide = function () { hide.apply(this, arguments); me.fig?.show(false); };
  }
  reset() { this.at = null; this.m = null; this.seen = 0; this.rest = 0; this.st = null; this.follow = 0; this.air?.stop(.02); this.air = null; this.fig?.show(false); this.tried = null; }
  // the mirror somebody stands before and looks into
  glass() { const M = this.H.mirrors, r = M.pool[0], m = r.visible && r.userData.m, e = this.kit.eye; if (!m || m.w < .28 || m.h < .4) return null; const d = m.p.distanceTo(e), k = this.kit.dir.dot(m.n); return d < this.v.reach && k < -.55 && Math.abs(m.n.y) < .3 && this.kit.framed(m.p, .1) ? m : null; }
  update(dt, P) {
    if (!P.space) return; const v = this.v, m = P.p.y > this.A.LV[v.from] - .3 ? this.glass() : null; cover.value = v.cover; time.value = this.g.time; this.rest -= dt; this.steps(dt, P);
    if (!this.at) { if (!m) { this.tried = null; return; } if (this.rest > 0 || this.tried === m || this.g.time < 1) return; this.tried = m; if (!this.fig && !this.body()) { this.tried = null; return; } if (this.s.n && Math.random() > v.chance || !this.stand(m)) return; this.m = m; this.seen = 0; return; }
    this.fig.show(false); if (m && this.kit.lit(m.p) > .01) this.seen += dt; // she keeps her distance from the glass, and does not move while she is seen
    if (m === this.m && this.seen > v.look) this.A.saw(this); if (m === this.m && this.seen > v.look && !this.air && this.at.d < v.breath) this.air = this.kit.play('exhale', v3(this.at.x, P.p.y + 1.5, this.at.z), .5, { ref: 1, vary: 0 });
    if (m !== this.m) { this.air?.stop(.02); this.air = null; if (this.seen > v.look) { this.s.n = (this.s.n || 0) + 1; this.rest = v.wait; if (Math.random() < v.follows) this.follow = v.follow; } this.at = null; this.m = null; }
  }
  body() { if (!this.fig && (this.fig = this.kit.spawn('behind'))) for (const k in this.fig.parts) for (const q of [...this.fig.parts[k]]) if (q.layers.mask & 1) { round(q.geometry); q.material = shapes[0]; for (const m of shapes.slice(1)) { const c = q.clone(); c.material = m; q.parent.add(c); this.fig.parts[k].push(c); } } return !!this.fig; }
  stand(m) { // behind the player as the mirror sees it, a little to one side
    this.air = null; const p = this.p, i = Math.min(this.v.far.length - 1, this.s.n || 0), dx = p.x - m.p.x, dz = p.z - m.p.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; for (let q = i; q < this.v.far.length; q++) for (const s of [1, -1]) { const d = this.v.far[q], o = s * (.38 + d * .07), x = p.x + ux * d + uz * o, z = p.z + uz * d - ux * o; if (!this.kit.free(x, z, p.y, .2) || !this.kit.clear(v3(x, p.y + 1.5, z), v3(p.x, p.y + 1.5, p.z), .1)) continue; const sp = this.H.idAt(x, z, p.y + .1) || this.P.space; this.at = { x, z, d }; faint.value = this.v.faint; this.fig.pose('stand').put(x, p.y, z, Math.atan2(p.x - x, p.z - z), sp).shadow(false); this.fig.show(false); return true; } return false;
  }
  // steps that are not the player's: each a moment after theirs, and one more when they stop
  steps(dt, P) { const n = Math.floor(P.bob / Math.PI), was = this.bob ?? n; this.bob = n; if (!(this.follow > 0)) this.grace = 2; if ((this.grace -= dt) > 0) this.way = P.yaw; let q = P.yaw - this.way; q = Math.atan2(Math.sin(q), Math.cos(q)); this.way += q * (1 - Math.exp(-dt / 1.2)); if (Math.abs(q) > 1.7) this.follow = 0; // whoever turns round hears nothing any more
    if (this.follow > 0) { this.follow -= dt; if (n !== was) this.due = .24; const stop = this.moving && P.speed < .3; this.moving = P.speed > .6; if (stop) this.due = .42; } else this.due = 0; if (this.due > 0 && (this.due -= dt) <= 0) { const q = v3(this.p.x + Math.sin(P.yaw) * 1.7, this.p.y, this.p.z + Math.cos(P.yaw) * 1.7); this.kit.play('heel', q, .42, { ref: 1.4 }); this.own = (this.own || 0) + 1; } }
  sight() { return !!this.m && this.seen > this.v.look; }
  trigger() { // a big mirror with room behind whoever stands before it
    const H = this.H, find = () => H.mirrors.list.filter(m => m.w > .45 && m.h > .7 && Math.abs(m.n.y) < .2 && m.p.y > this.A.LV[this.v.from]); let L = find(); if (!L.length) { H.furnish(H.S(this.hall(5))); L = find(); } /* nobody has been up there yet: the great mirror at the end of the top corridor */ let b = null; for (const m of L) { const f = this.A.LV.findLastIndex((l, i) => i < 6 && l < m.p.y), y = this.A.LV[f]; for (const d of [1.3, 1.6, 1.9, 1.1]) { const x = m.p.x + m.n.x * d, z = m.p.z + m.n.z * d; if (!this.kit.free(x, z, y, .3)) continue; let r = 0; while (r < 5 && this.kit.free(x + m.n.x * (r + .3), z + m.n.z * (r + .3), y, .25)) r += .3; const s = r + m.w * m.h * .8; if (!b || s > b.s) b = { m, x, z, f, s }; break; } } if (!b) return false; this.s.n = 0; this.rest = 0; this.go(b.x, b.z, b.f, Math.atan2(b.m.n.x, b.m.n.z), Math.atan2(b.m.p.y - this.A.LV[b.f] - 1.6, 1.4) * .5); this.near_ = b; return true;
  }
}
