// 14. The Hollow Bath. Dark, cloudy water stands in the lady's bath. Something comes up in it, slowly, and stops just under the
// surface. The plug lets the water out like any other, and then there is nothing in the bath.
import * as THREE from 'three';
import { Anomaly } from './anomaly.js';
import { find, inHouse } from './spots.js';
import { surf, v3 } from './kit.js';
import { idx } from '../gfx/light.js';
import { clamp, smooth } from '../core/util.js';
const NX = 40, NZ = 84, FULL = .50, DRY = .212;
// half width and half length of the tub at a height, as it is modelled in props.js
const tub = y => { const k = clamp((y - .2) / .15), q = clamp((y - .35) / .25); return y < .35 ? [.2 + .13 * k, .56 + .18 * k] : [.33 + .04 * q, .74 + .06 * q]; };
// what lies in it, as heights below the highest point: head at the far end from the taps, shoulders, hands, knees
const blob = (x, z, cx, cz, rx, rz, top, p = 2) => top - Math.pow(Math.hypot((x - cx) / rx, (z - cz) / rz), p) * .05;
const body = (x, z) => { let h = -1; const X = Math.abs(x); for (const q of [blob(x, z, .012, .50, .098, .125, 0), blob(x, z, .0, .35, .06, .10, -.05), blob(X, z, .10, .245, .115, .095, -.045), blob(x, z, 0, .10, .175, .23, -.065), blob(x, z, .02, -.12, .145, .17, -.09), blob(X, z, .098, -.36, .066, .10, -.012), blob(X, z, .105, -.22, .06, .13, -.05), blob(X, z, .085, -.56, .05, .14, -.075), blob(x, z, .235, .02, .050, .080, -.018), blob(x, z, -.225, -.06, .048, .078, -.03), blob(X, z, .235, .13, .042, .13, -.055)]) h = Math.max(h, q); return h; };
// a face is only darker hollows in it
const hollow = (x, z) => { const g = (cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)); return clamp(g(-.026, .515, .017, .015) + g(.050, .515, .017, .015) + g(.012, .435, .024, .026) * .95 + g(.012, .475, .008, .010) * .4); };
const DARK = [.028, .030, .022], PALE = [.52, .53, .44];
export class Bath extends Anomaly {
  id = 'bath'; n = 14; name = 'The Hollow Bath'; where = 'Lady’s bath, floor 5';
  constructor(A) { super(A); this.r = this.room('Lady\'s bath', 5); this.reset(); }
  reset() { this.up = 0; this.dr = this.s0?.done ? 1 : 0; this.pull = false; this.on = false; }
  get s0() { return this.g.S ? this.s : null; }
  build() {
    const id = this.r.id, s = this.spot = find('bath', id)[0]; if (!s || !this.built(id)) return false; const n = (NX + 1) * (NZ + 1), g = this.geo = new THREE.BufferGeometry(), I = []; this.UV = new Float32Array(n * 2); this.H0 = new Float32Array(n); this.F = new Float32Array(n);
    for (let j = 0, i = 0; j <= NZ; j++) for (let k = 0; k <= NX; k++, i++) { const a = k / NX * 2 - 1, b = j / NZ * 2 - 1, r = Math.max(Math.abs(a), Math.abs(b)), e = Math.pow(Math.abs(a) ** 3 + Math.abs(b) ** 3, -1 / 3) * r || 0; this.UV[i * 2] = a * e; this.UV[i * 2 + 1] = b * e; if (j < NZ && k < NX) { const q = i + NX + 1; I.push(i, q, i + 1, i + 1, q, q + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); g.setAttribute('aSp', new THREE.BufferAttribute(new Int8Array(n).fill(idx(id) - 127), 1, true)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, .88), 1.1);
    const m = this.m = new THREE.Mesh(g, surf('a_oil')); m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; this.g.scene.add(m);
    const at = (x, y, z) => { const p = inHouse(s, x, y, z); return v3(p.x, p.y, p.z); }; this.mid = at(0, FULL, .88); this.plugP = at(0, .60, .16); this.chain = this.kit.prop(id, b => { b.mat('metal', 0xc8c6bc); const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26; P.push([.05 + .012 * Math.sin(t * 9), .735 - .02 * Math.sin(t * 3.14) - t * .245, .062 + Math.sin(t * 1.57) * .075]); } P.forEach((p, i) => b.ball(p[0], p[1], p[2], .0034, 6)); b.path(P, .0012, 4); });
    this.chain.position.copy(m.position); this.chain.rotation.y = s.ry; this.plug = this.kit.prop(id, b => { b.mat('plain', 0x15130f); b.lathe(0, 0, 0, [[.018, 0], [.024, .004], [.026, .018], [.020, .024], [0, .025]], 16); b.mat('metal', 0xc8c6bc); b.path([[-.008, .024, 0], [-.006, .036, 0], [.006, .036, 0], [.008, .024, 0]], .0018, 6); }); const p = at(.16, .628, .085); this.plug.position.copy(p); this.plug.rotation.y = s.ry + .4;
    this.H.T.push({ sp: [id], p: this.plugP, r: 1.9, a: .8, on: () => !this.pull && !this.dr, label: 'Pull the plug', act: () => this.unplug() }); this.dr = this.s.done ? 1 : 0; this.last = -1; return true;
  }
  unplug() { this.pull = true; this.s.done = 1; this.kit.play('drain', this.mid, 1, { ref: 1.6, vary: 0 }); }
  // the water as it stands: how high, how it is coloured by what is in it, and the way it moves
  wave(t) {
    const g = this.geo, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.tint.array, n = this.UV.length / 2, d = this.dr, y0 = FULL - (FULL - DRY) * smooth(0, 1, d) ** .8, [w, l] = tub(y0), deep = this.v.stops + (1 - this.up) * this.v.deep + smooth(0, .22, d) * .9, busy = .0006 + this.stir * .0016, sw = smooth(.55, .95, d);
    for (let i = 0; i < n; i++) { const x = this.UV[i * 2] * (w - .004), z = this.UV[i * 2 + 1] * (l - .004), h = body(x, z) - deep, near = Math.exp(h * this.v.murk) * (1 - hollow(x, z) * .93), bulge = Math.exp(Math.min(0, h) * 34) * .0035 * this.up; const a = Math.sin(x * 31 + t * 1.3) * Math.cos(z * 17 - t * .9) + .6 * Math.sin(z * 41 + x * 13 + t * 2.1), pz = z + .52, r = Math.hypot(x, pz), v = sw * .05 * Math.exp(-r * 13); P[i * 3] = x; P[i * 3 + 1] = Math.max(DRY - .004, y0 + a * busy + bulge - v); P[i * 3 + 2] = .88 + z; for (let e = 0; e < 3; e++) C[i * 4 + e] = Math.sqrt(DARK[e] + (PALE[e] - DARK[e]) * clamp(near)) * 255; C[i * 4 + 3] = 128; }
    const R = NX + 1; for (let j = 0, i = 0; j <= NZ; j++) for (let k = 0; k <= NX; k++, i++) { const a = k ? i - 1 : i, b = k < NX ? i + 1 : i, c = j ? i - R : i, e = j < NZ ? i + R : i, dx = (P[b * 3 + 1] - P[a * 3 + 1]) / Math.max(.002, P[b * 3] - P[a * 3]), dz = (P[e * 3 + 1] - P[c * 3 + 1]) / Math.max(.002, P[e * 3 + 2] - P[c * 3 + 2]), q = 126 / Math.hypot(dx, 1, dz); N[i * 4] = -dx * q; N[i * 4 + 1] = q; N[i * 4 + 2] = -dz * q; } for (const k of ['position', 'normal', 'tint']) g.attributes[k].needsUpdate = true;
  }
  update(dt, P) {
    if (!this.m && !this.build()) return; const vis = this.H.vis.has(this.r.id); this.chain.visible = this.plug.visible = vis; this.plug.position.y = this.spot.y + (this.pull || this.dr ? .628 : .213); if (!(this.pull || this.dr)) this.plug.visible = false; this.m.visible = vis && this.dr < 1; if (this.pull) { this.dr = Math.min(1, this.dr + dt / this.v.drain); if (this.dr >= 1) this.pull = false; } if (!vis || this.dr >= 1) return;
    const d = Math.hypot(P.p.x - this.mid.x, P.p.z - this.mid.z), here = P.space === this.r.id && d < this.v.near, o = this.up; this.stir = Math.max(0, (this.stir || 0) - dt * .4); if (!this.pull && !this.dr) { this.up = clamp(this.up + (here ? dt / this.v.rise : -dt / (this.v.rise * 2))); if (here && this.up > .04 && !this.on) { this.on = true; this.stir = .6; this.kit.play('bubble', this.mid, .5, { ref: 1.2 }); } if (this.up >= 1 && o < 1) { this.stir = 1; this.kit.play('slosh', this.mid, .5, { ref: 1.2 }); } if (!this.up) this.on = false; if (here && this.up < 1) this.stir = Math.max(this.stir, .35); } this.wave(this.g.time);
  }
  trigger() { const H = this.H, r = this.r; H.furnish(H.S(r.id)); this.s.done = 0; if (!this.m && !this.build()) return false; this.reset(); this.dr = 0; let b = null; for (let x = r.x0 + .4; x < r.x1 - .3; x += .12) for (let z = r.z0 + .4; z < r.z1 - .3; z += .12) { const d = Math.hypot(x - this.mid.x, z - this.mid.z), e = Math.hypot(x - this.plugP.x, z - this.plugP.z); if (this.kit.free(x, z, r.y, .3) && (!b || d + Math.abs(e - 1) * .8 < b.s)) b = { x, z, s: d + Math.abs(e - 1) * .8 }; } if (!b) return false; return this.go(b.x, b.z, 5, Math.atan2(b.x - this.mid.x, b.z - this.mid.z), -.75); }
}
