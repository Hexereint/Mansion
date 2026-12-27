// What the anomalies share: figures that can be posed, their sounds, and what the player can and cannot see.
// The figures are made by tools/bake/anomfig.py, the sounds by tools/bake/anomsound.py.
import * as THREE from 'three';
import { SURF, DEF } from '../gfx/surface.js';
import { idx } from '../gfx/light.js';
import { LV, FLIGHTS, stairY, grandY } from '../world/plan.js';
import { clamp } from '../core/util.js';
import { unpack } from '../core/pack.js';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { L, LAYERS } from '../gfx/textures.js';

const bytes = s => typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : s; // lists of numbers come out of the packed files as they are
const raw = (s, T) => new T(bytes(s).buffer);
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Surfaces of their own. `dark` gives back almost nothing of the torch
const own = (rough, f0, o = {}) => ({ tex: null, M: ['TINT'], rough, f0, ...o });
Object.assign(DEF, { a_skin: own(.5, .03), a_wet: own(.2, .05), a_cloth: own(.92, .02), a_hair: own(.46, .035), a_eye: own(.08, .05), a_teeth: own(.22, .045), a_plaster: own(.62, .035), a_leaf: own(.6, .03), a_shoe: own(.3, .04), a_oil: own(.09, .075), a_dark: own(.97, .006), a_canvas: own(.86, .014), a_fair: own(.47, .028, { M: ['TINT', 'SKIN'], k: [.47, .455, .44] }), a_strand: own(.38, .026), a_lash: own(.6, .03), a_linen: own(.94, .018, { k: [.40, .39, .37] }) });
['a_dark', 'a_wet', 'a_eye', 'a_oil', 'a_cloth', 'a_leaf', 'a_skin', 'a_plaster', 'a_teeth'].forEach((n, i) => { L[n] = 1200 + i; LAYERS[1200 + i] = { name: n, tile: 1, rough: .5 }; }); // so the modelling kit can use them too
const KIND = { skin: 'a_skin', face: 'a_skin', ghoul: 'a_wet', ghoulEye: 'a_eye', ghoulTeeth: 'a_teeth', cloth: 'a_cloth', hair: 'a_hair', fringe: 'a_hair', eye: 'a_eye', shoe: 'a_shoe', glove: 'a_cloth', plaster: 'a_plaster', leaf: 'a_leaf', oil: 'a_oil', dark: 'a_dark', darkhair: 'a_dark', fair: 'a_fair', limb: 'a_fair', lash: 'a_lash', strand: 'a_strand', gown: 'a_linen', pillow: 'a_linen', sheet: 'a_linen', blanket: 'a_cloth', thrown: 'a_cloth' };
// for modelling without chance: always the first or the middle one
export const calm = Object.assign(() => .5, { pick: a => a[0], range: (a, b) => (a + b) / 2, int: a => a, chance: () => false });
export const surf = (n, dbl) => SURF.mat(n, {}, 0, dbl);

// the same shape bent the same way, but only its depth: for the torch's shadow and for corner shading
const depthS = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){ vec3 transformed=position-normal.xyz*.0024;\n#include <skinbase_vertex>\n#include <skinning_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
export const depthP = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
// give a mesh a twin that only throws a shadow
export const shadowed = m => { const d = new THREE.Mesh(m.geometry, depthP); d.layers.set(1); d.layers.enable(3); d.frustumCulled = m.frustumCulled; m.add(d); return m; };

export class Figure {
  constructor(kit, j) {
    this.kit = kit; this.root = new THREE.Group(); this.root.visible = false; this.J = {}; this.parts = {}; const B = [];
    for (const q of j.bones) { const b = new THREE.Bone(); b.position.fromArray(q.t); (q.p < 0 ? this.root : B[q.p]).add(b); B.push(b); this.J[q.n] = b; b.userData = { base: new THREE.Quaternion(), t: b.position.clone() }; }
    this.B = B; this.root.updateMatrixWorld(true); const sk = new THREE.Skeleton(B), id = new THREE.Matrix4(); this.shades = [];
    for (const q of j.parts) for (const deep of [0, 1]) { const m = new THREE.SkinnedMesh(q.g, deep ? depthS : surf(KIND[q.k] || 'a_cloth', /hair|cloth|leaf|dark|lash|strand|gown|sheet|blanket|thrown/i.test(q.k))); m.frustumCulled = false; if (deep) { m.layers.set(1); m.layers.enable(3); this.shades.push(m); } this.root.add(m); m.bind(sk, id); (this.parts[q.k] ??= []).push(m); }
    kit.g.scene.add(this.root); this.gs = j.parts.map(q => q.g); this.poses = kit.poses[j.name] || {}; this.yaw = 0;
  }
  get p() { return this.root.position; } get on() { return this.root.visible; }
  // where it stands and which way it looks (0 looks along +z), and whose room light falls on it
  put(x, y, z, yaw, space) { this.root.position.set(x, y, z); this.root.rotation.y = this.yaw = yaw; if (space !== undefined) this.light(space); return this; }
  light(space) { const k = idx(space) - 127; if (this.k === k) return; this.k = k; for (const g of this.gs) { g.attributes.aSp.array.fill(k); g.attributes.aSp.needsUpdate = true; } }
  show(on = true) { this.root.visible = on; return this; }
  part(k, on) { for (const m of this.parts[k] || []) m.visible = on; return this; }
  shadow(on) { for (const m of this.shades) m.visible = on; return this; }
  // take a pose: a name out of poses.json or {bone: [x, y, z]}. k: how much of the way to go this time
  pose(p, k = 1, only) { const P = typeof p === 'string' ? this.poses[p] : p; for (const n in this.J) { if (only && !only.test(n)) continue; const a = P[n], b = this.J[n]; if (a) Q.setFromEuler(E.set(...a)); else Q.identity(); if (k >= 1) b.userData.base.copy(Q); else b.userData.base.slerp(Q, k); b.quaternion.copy(b.userData.base); } return this; }
  toward(p, rate, dt, only) { return this.pose(p, 1 - Math.exp(-rate * dt), only); }
  // on top of the pose, until the next one
  bend(n, x = 0, y = 0, z = 0) { const b = this.J[n]; if (b) b.quaternion.copy(b.userData.base).multiply(Q.setFromEuler(E.set(x, y, z))); return this; }
  // the same, but about the axes of the standing figure
  swing(n, x = 0, y = 0, z = 0) { const b = this.J[n]; if (b) b.quaternion.setFromEuler(E.set(x, y, z)).multiply(b.userData.base); return this; }
  // one moment of a walk. ph runs by pi with every step, a: how long the steps are
  stride(ph, a = 1, arms = .35) { const s = Math.sin(ph), c = Math.cos(ph); for (const [q, k] of [['.L', 1], ['.R', -1]]) { this.swing('thigh' + q, -s * k * .42 * a - Math.max(0, c * k) * .16 * a); this.swing('calf' + q, Math.max(0, c * k) * .75 * a + .05); this.swing('foot' + q, -Math.max(0, c * k) * .2 * a); this.swing('uarm' + q, s * k * arms * a); } this.lift('pelvis', 0, -Math.abs(s) * .025 * a, 0); this.bend('spine1', 0, s * .05 * a, 0); return this; }
  lift(n, x = 0, y = 0, z = 0) { const b = this.J[n]; b.position.copy(b.userData.t); b.position.x += x; b.position.y += y; b.position.z += z; return this; }
  // where a bone is in the house
  at(n, o = v3()) { this.root.updateMatrixWorld(true); return this.J[n].getWorldPosition(o); }
}

export class Kit {
  constructor(g) { this.g = g; this.data = {}; this.poses = {}; this.loops = new Set(); this.wait = {}; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.ball = new THREE.Sphere(); }
  // ---------------------------------------------------------------- fetching
  file(n) { return this.wait[n] ??= unpack(`./a/${n}.bin`); }
  async figure(n) {
    if (this.data[n]) return this.data[n]; this.poses = await this.file('poses'); const j = await this.file(n); if (this.data[n]) return this.data[n]; j.name = n;
    for (const q of j.parts) {
      const p = raw(q.p, Int16Array), N = p.length / 3, P = new Float32Array(N * 3), n3 = raw(q.n, Int8Array), n4 = new Int8Array(N * 4), c = bytes(q.c), g = q.g = new THREE.BufferGeometry(); for (let i = 0; i < P.length; i++) P[i] = p[i] / 12000; for (let i = 0; i < N; i++) { n4[i * 4] = n3[i * 3]; n4[i * 4 + 1] = n3[i * 3 + 1]; n4[i * 4 + 2] = n3[i * 3 + 2]; }
      for (let i = 0; i < c.length; i++) if (i % 4 !== 3) { const s = c[i] / 255; c[i] = Math.round(Math.sqrt(s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4) * 255); } // the shader squares it again
      const at = (k, a, s, f) => g.setAttribute(k, new THREE.BufferAttribute(a, s, f)); at('position', P, 3); at('normal', n4, 4, true); at('uv', new Float32Array(N * 2), 2); at('tint', c, 4, true); at('aSp', new Int8Array(N), 1, true); at('skinIndex', bytes(q.j), 4); at('skinWeight', bytes(q.w), 4, true); g.setIndex(new THREE.BufferAttribute(raw(q.i, q.big ? Uint32Array : Uint16Array), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); for (const k of ['p', 'n', 'c', 'j', 'w', 'i']) q[k] = null;
    }
    delete this.wait[n]; return this.data[n] = j;
  }
  // a figure to use, or null while it is still being fetched
  spawn(n) { const j = this.data[n]; if (!j) { this.figure(n).catch(e => { delete this.wait[n]; if (!this.told) { this.told = 1; console.warn('No figure: ' + e.message); } }); return null; } const f = new Figure(this, j); const r = this.g.r; if (r.extensions.has('KHR_parallel_shader_compile')) { f.root.visible = true; r.compileAsync(f.root, this.g.camera, this.g.scene).catch(() => { }); f.root.visible = false; } return f; }
  // fetched one after the other, behind the game, once somebody is in the house
  async all(list) { for (const n of list) { try { await this.figure(n); } catch (e) { console.warn('No figure: ' + e.message); } await new Promise(r => setTimeout(r, 60)); } }
  async sounds() {
    const A = this.g.audio, X = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (this.heard || !X) return this.heard; return this.heard = (async () => { const d = await unpack('./s/anomalies.bin'), c = new X(1, 1, 44100), one = b => new Promise((f, r) => c.decodeAudioData(bytes(b).buffer, f, r)?.catch?.(r)); let n = 0; for (const [k, v] of Object.entries(d.clips)) { try { const a = []; for (const b of v) a.push(await one(b)); A.B[k] = d.loops.includes(k) ? a.map(b => A.ring(c, b)) : a; n += a.length; } catch (e) { console.warn('sound', k, e); } } return n; })().catch(e => { console.warn('No sounds: ' + e.message); return 0; });
  }
  // something modelled here, standing in a room. f(b) builds it round its own origin; move it with its position and rotation
  prop(space, f, o = {}) { const b = new Geo(space); f(b); const m = b.mesh(o.mat || MAT.std, { dynamic: true, ...o }); m.traverse(q => { q.matrixAutoUpdate = true; }); m.userData.space = space; (o.in || this.g.scene).add(m); return m; }
  // a solid box that can be moved about inside a rectangle. set(x, z, half width, half depth) or off()
  solid(x0, z0, x1, z1, y, h) { const s = { on: false }, o = this.g.house.solidBox(x0, z0, x1, z1, y, y + h, () => s.on); s.set = (x, z, w, d = w) => { s.on = true; o.x0 = x - w; o.x1 = x + w; o.z0 = z - d; o.z1 = z + d; }; s.off = () => { const was = s.on; s.on = false; return was; }; return s; }
  // ---------------------------------------------------------------- sound
  // one clip at a place (null: in the head). low: only what gets through a wall, in Hz
  play(n, pos, v = 1, o = {}) { const A = this.g.audio; (this.log ??= []).push([n, +this.g.time.toFixed(2), pos && [pos.x, pos.y, pos.z].map(q => +q.toFixed(1)), v]); if (this.log.length > 400) this.log.shift(); if (!A.on || !A.B[n]) return null; const out = A.gain(1); let d = A.out(pos, o.ref); if (o.low) { const f = A.filt('lowpass', o.low, .5); f.connect(d); d = f; } out.connect(d); const s = A.clip(n, out, { v, r: o.r ?? 1, vary: o.vary ?? .04, t: o.t ?? 0 }); return s && { stop: (t = .05) => { out.gain.setTargetAtTime(0, A.ctx.currentTime, t); try { s.stop(A.ctx.currentTime + t * 6); } catch { } } }; }
  // a sound that goes on: set(v), move(p), stop()
  loop(n, pos, v = 0, o = {}) {
    const A = this.g.audio, L = { n, v, p: pos && { x: pos.x, y: pos.y, z: pos.z }, dead: false }, kit = this;
    const start = () => { if (L.g || L.dead || !A.on || !A.B[n]) return; L.g = A.gain(0); L.f = A.filt('lowpass', o.low || 18000, .5); L.pan = A.out(L.p, o.ref); L.g.connect(L.f); L.f.connect(L.pan); const s = L.s = A.ctx.createBufferSource(); s.buffer = A.B[n][0]; s.loop = true; s.connect(L.g); s.start(0, Math.random() * s.buffer.duration); L.g.gain.setTargetAtTime(L.v, A.ctx.currentTime, .15); };
    L.set = (q, t = .2) => { if (Math.abs(q - L.v) > .002) { L.v = q; L.g?.gain.setTargetAtTime(q, A.ctx.currentTime, t); } start(); }; L.low = f => { if (L.lf !== f) { L.lf = f; o.low = f; L.f?.frequency.setTargetAtTime(f, A.ctx.currentTime, .12); } };
    L.move = p => { L.p = { x: p.x, y: p.y, z: p.z }; const q = L.pan; if (q?.positionX) { q.positionX.value = p.x; q.positionY.value = p.y; q.positionZ.value = p.z; } }; L.stop = (t = .25) => { if (L.dead) return; L.dead = true; kit.loops.delete(L); if (L.g) { L.g.gain.cancelScheduledValues(A.ctx.currentTime); L.g.gain.setTargetAtTime(0, A.ctx.currentTime, t / 3); try { L.s.stop(A.ctx.currentTime + t * 2 + .1); } catch { } } }; this.loops.add(L); start(); return L;
  }
  hush() { for (const l of [...this.loops]) l.stop(.05); }
  // ---------------------------------------------------------------- seeing
  look() { const c = this.g.camera; c.updateMatrixWorld(); c.getWorldDirection(this.dir ??= v3()); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(c.projectionMatrix, W && this.inv.copy(c.matrixWorld).invert())); this.eye = c.position; }
  inv = new THREE.Matrix4();
  // is any of a ball round p inside the picture
  framed(p, r = .3) { this.ball.center.copy(p); this.ball.radius = r; return this.fr.intersectsSphere(this.ball); }
  // is a point inside something solid (furniture and walls at their real height, doors as they stand)
  inside(x, y, z) { const H = this.g.house, a = H.hash.get(Math.floor(x / 2) * 1000 + Math.floor(z / 2)); if (a) for (const o of a) if (!o.thin && y > o.y0 && y < o.y1 && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && (!o.on || o.on())) return true; for (const d of H.doors) if (Math.abs(d.x - x) < 1.8 && Math.abs(d.z - z) < 1.8 && y > d.y - .1 && y < d.y + 2.1 && d.k >= .02 && H.leafGap(d, d.k, x, z) < .05) return true; const g = grandY(x, z); if (g != null && y < g && y > g - 1.2) return true; for (const F of FLIGHTS) { const h = stairY(F, x, z); if (h != null && y < h && y > h - .25) return true; } return false; }
  // can a straight line be drawn between two points. skip: how much of its end to leave out
  clear(a, b, skip = .2) { const d = a.distanceTo(b), n = Math.ceil(d / .11); for (let i = 1; i < n; i++) { const t = i / n; if ((1 - t) * d < skip) break; if (this.inside(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)) return false; } return true; }
  // how much of what the player carries shines on a point: 0 nothing, 1 plainly lit
  lit(p) {
    const g = this.g, G = g.gear, M = G.M; let e = 0; const d = V.copy(p).sub(G.pos).length(); if (G.k > .05 && M && d < M.reach) { let s = 1; if (M.half <= 90) { const a = Math.acos(clamp(V.dot(G.dir) / Math.max(d, .01), -1, 1)) * 180 / Math.PI / M.half, L = M.shape; let i = 0; while (i < L.length - 2 && a > L[i + 1][0]) i++; s = a >= 1 ? 0 : L[i][1] + (L[i + 1][1] - L[i][1]) * clamp((a - L[i][0]) / (L[i + 1][0] - L[i][0])); } e = Math.min(1, G.k * s * M.power * (1 - (d / M.reach) ** 4) ** 2 / (d * d + 1.5) / 3); }
    if (G.match && d < 3.5 || [g.S.L, g.S.R].some(i => i?.lit) && d < 4.5) e = Math.max(e, .5); else if ((g.S.L?.k === 'glow' || g.S.R?.k === 'glow') && d < 2.5) e = Math.max(e, .3); if (g.flash > .1) e = Math.max(e, .4); return e;
  }
  // how far off the middle of the torch's beam a point lies: 0 in the middle, 1 at its edge. 9 with no beam
  beam(p) { const G = this.g.gear; if (!(G.k > .05) || !G.M) return 9; if (G.M.half > 90) return 0; V.copy(p).sub(G.pos); return Math.acos(clamp(V.dot(G.dir) / Math.max(V.length(), .01), -1, 1)) * 180 / Math.PI / G.M.half; }
  // the player really sees it: in the picture, nothing in the way and light on it. pts: points of the thing
  sees(pts, r = .1, need = .22) { return pts.some(p => this.framed(p, r) && this.lit(p) > need && this.clear(this.eye, p)); }
  // somebody could notice it move: a wider picture, and the smallest gleam counts
  watched(pts, r = .45) { return pts.some(p => this.framed(p, r) && this.lit(p) > .004 && this.clear(this.eye, p, .35)); }
  body(p, h = 1.6) { return [.15, .5, .8, 1].map(k => v3(p.x, p.y + h * k, p.z)); }
  // ---------------------------------------------------------------- places
  // corners of a floor's corridors: a place to stand at (x, z), seen down a straight of `l` metres along d, with a way out of sight along e. Worked out a little at a time
  corners(f) {
    const C = this.cs ??= {}, H = this.g.house, id = 1 + f * 64 + 60, y = LV[f], self = this; let c = C[f]; if (c?.done) return c.list; if (!c) { c = C[f] = { list: [] }; c.job = (function* () {
      const hall = (x, z, r) => H.idAt(x, z, y + .1) === id && self.free(x, z, y, r), D = [[1, 0], [-1, 0], [0, 1], [0, -1]]; for (let x = -18.5; x <= 18.5; x += .5) for (let z = -18.5; z <= 18.5; z += .5) { if (!hall(x, z, .42)) continue; for (const d of D) { let l = 0; while (l < 34 && hall(x + d[0] * (l + .4), z + d[1] * (l + .4), .26)) l += .4; if (l < 9) continue; for (const e of D) { if (e[0] * d[0] + e[1] * d[1]) continue; let k = 0; while (k < 3 && hall(x + e[0] * (k + .3), z + e[1] * (k + .3), .26)) k += .3; if (k < 2.6) continue; const t = v3(x + e[0] * 1.9, y + 1, z + e[1] * 1.9); if ([5, 7, l].some(q => self.clear(v3(x + d[0] * q, y + 1.5, z + d[1] * q), t, .1))) continue; c.list.push({ x, z, y, f, d, e, l }); } } yield; } c.done = true; })(); }
    const t0 = performance.now(); while (performance.now() - t0 < 2) if (c.job.next().done) break; return c.done ? c.list : null;
  }
  // room to stand
  free(x, z, y, r = .3) { const H = this.g.house; return !H.hits(x, z, y, r) && Math.abs((H.floorAt(x, z, y) ?? -9) - y) < .1; }
  // can somebody walk straight from one place to the other
  walk(a, b, y, r = .24) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .12); for (let i = 0; i <= n; i++) if (!this.free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, y, r)) return false; return true; }
}
