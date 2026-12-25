// The whole figure of whoever is being played, seen only in mirrors: Hexen's models, turned by tools/bake/characters.py from
// art/characters/*.glb.
// It stands where the player stands, walks when they walk, and holds up what they hold.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { SURF } from '../gfx/surface.js';
import { HELD } from '../gfx/light.js';
import { torch } from '../gfx/torches.js';
import { clamp, damp, smooth } from '../core/util.js';
import { itemGeo, showKey, ITEMS } from './items.js'; import { unpack } from '../core/pack.js';
import { Limb, between, poseOf } from './limb.js';
const raw = (s, T) => new T(s.buffer), Q = new THREE.Quaternion(), V = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1); const QA = new THREE.Quaternion();
// The models come with arms of their own; the figure in the mirrors has those from Blender instead. What goes is every loose piece
// that hangs from the bones of an arm and lies outside the trunk
function armless(j) {
  const arm = new Set(j.bones.flatMap((q, i) => /^(upperarm|lowerarm|hand|fingers)/.test(q.n) ? [i] : [])), id = new Map(), up = [], sum = []; const top = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const P = j.parts.map(q => { const p = raw(q.p, Int16Array), J = q.j, W = q.w, at = new Uint32Array(p.length / 3); for (let i = 0; i < at.length; i++) { const k = p[i * 3] + ',' + p[i * 3 + 1] + ',' + p[i * 3 + 2]; let n = id.get(k); if (n === undefined) { id.set(k, n = up.length); up.push(n); let w = 0; for (let e = 0; e < 4; e++) if (arm.has(J[i * 4 + e])) w += W[i * 4 + e]; sum.push([w / 255, 1, Math.abs(p[i * 3]) / 16000]); } at[i] = n; } return at; });
  j.parts.forEach((q, k) => { const I = raw(q.i, Uint16Array), at = P[k]; for (let i = 0; i < I.length; i += 3) { const a = top(at[I[i]]); up[top(at[I[i + 1]])] = a; up[top(at[I[i + 2]])] = top(a); } }); sum.forEach((v, i) => { const t = top(i); if (t !== i) { const o = sum[t]; o[0] += v[0]; o[1] += v[1]; o[2] = Math.min(o[2], v[2]); } });
  return j.parts.map((q, k) => { const I = raw(q.i, Uint16Array), at = P[k], o = []; for (let i = 0; i < I.length; i += 3) { const [w, n, x] = sum[top(at[I[i]])]; if (!(w / n > .6 && x > .08)) o.push(I[i], I[i + 1], I[i + 2]); } return new Uint16Array(o); });
}
const BACK = .10; // the trunk stands that far behind the eyes
export class Body {
  constructor(g) { this.g = g; this.kept = {}; this.cur = null; this.k = 0; }
  // fetched in the background the first time a character is played; until it is there the mirror shows the hand alone
  async set(id) { this.want = id; if (this.cur) this.cur.root.visible = false; this.cur = this.kept[id] ?? null; if (this.cur) return; try { const [j] = await Promise.all([unpack(`${SURF.base}body_${id}.bin`), SURF.load(`body_${id}_c`).p]); this.kept[id] ??= this.build(id, j); if (this.want === id) this.cur = this.kept[id]; { const r = this.g.r; if (r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(this.kept[id].root, this.g.camera, this.g.scene).catch(() => { }); } } catch (e) { console.warn('No figure for the mirrors: ' + e.message); } }
  // a second one, for The Deja Vu: lit like anything else that stands outdoors
  async twin(id) { const [j] = await Promise.all([unpack(`${SURF.base}body_${id}.bin`), SURF.load(`body_${id}_c`).p]); return this.build(id, j, 0); }
  build(id, j, sp = HELD) {
    const left = armless(j), root = new THREE.Group(), B = [], J = {}; root.visible = false; for (const q of j.bones) { const b = new THREE.Bone(); b.position.fromArray(q.t); b.quaternion.fromArray(q.r); (q.p < 0 ? root : B[q.p]).add(b); B.push(b); J[q.n] = b; } root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(B, j.bones.map(q => new THREE.Matrix4().fromArray(q.b))); for (const b of B) { b.userData.r = b.quaternion.clone(); b.userData.w = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.userData.wi = b.userData.w.clone().invert(); }
    for (const [k, q] of j.parts.entries()) { const p = raw(q.p, Int16Array), n = p.length / 3, P = new Float32Array(p.length), g = new THREE.BufferGeometry(), tint = new Uint8Array(n * 4).fill(255), at = (n, a, s, f) => g.setAttribute(n, new THREE.BufferAttribute(a, s, f)); for (let i = 0; i < p.length; i++) P[i] = p[i] / 16000; for (let i = 0; i < n; i++) tint[i * 4 + 3] = 128;
      at('position', P, 3); const nn = raw(q.n, Int8Array), n4 = new Int8Array(n * 4); for (let i = 0; i < n; i++) n4.set([nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2], 0], i * 4); at('normal', n4, 4, true); const uv = raw(q.u, Uint16Array); for (let i = 1; i < uv.length; i += 2) uv[i] = 65535 - uv[i]; at('uv', uv, 2, true); at('tint', tint, 4, true); at('aSp', new Int8Array(n).fill(sp - 127), 1, true); at('skinIndex', raw(q.j, Uint8Array), 4); at('skinWeight', raw(q.w, Uint8Array), 4, true); g.setIndex(new THREE.BufferAttribute(left[k], 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -.1, -1), new THREE.Vector3(1, 2.1, 1));
      const m = new THREE.SkinnedMesh(g, SURF.mat(`body_${id}_${q.kind}`, {}, 0, true)); m.frustumCulled = false; root.add(m); m.bind(sk, new THREE.Matrix4()); }
    // the torch in the right hand, and a place for whatever each hand may hold instead
    const T = new THREE.Group(), b = new Geo(-1), o = { dynamic: true, cast: false, dbl: true }; torch(b, id, 'body', [3, 5, 7, 'beam', 'bulb', 'lantern']); T.add(b.mesh(MAT.std, o)); const lens = MAT.glow(), tube = MAT.glow(), part = (m, k) => { const q = new Geo(-1); torch(q, id, 'body', k, { glow: true, out: .0006 }); if (!q.empty) T.add(q.mesh(m, o)); }; part(lens, ['beam', 'bulb']); part(tube, ['lantern']); if (id === 'stranger') { const q = new Geo(-1); q.push(0, .0132, -.0176); torch(q, id, 'crank', [3, 5, 7]); q.pop(); T.add(q.mesh(MAT.std, o)); }
    root.updateMatrixWorld(true); // the arms hang where the eyes are, and lean with the chest
    const eye = new THREE.Group(); eye.matrixAutoUpdate = false; eye.matrix.makeRotationY(Math.PI).setPosition(0, this.g.bal.characters[id].eye, BACK).premultiply(J.spine_03.matrixWorld.clone().invert()); J.spine_03.add(eye); const arms = { L: new Limb(id, -1, sp), R: new Limb(id, 1, sp) }; eye.add(arms.L.root, arms.R.root, T); T.matrixAutoUpdate = false;
    const slot = () => { const s = {}; for (const k of [...ITEMS, 'phone']) { const e = s[k] = new THREE.Group(); itemGeo(e, k, (q, m = MAT.std) => q.mesh(m, o)); if (e.userData.body) { const f = e.userData.flame = this.g.gear.flameMesh(); e.add(f); } e.visible = false; e.matrixAutoUpdate = false; eye.add(e); } return s; };
    this.g.scene.add(root); return { id, root, J, B, T, eye, arms, lens, tube, L: slot(), R: slot() };
  }
  // turn a bone about an axis of the standing figure, on top of how it rests
  turn(b, ...r) { const u = b.userData; Q.identity(); for (const [ax, a] of r) if (a) Q.multiply(QA.setFromAxisAngle(ax, a)); b.quaternion.copy(u.wi).multiply(Q).multiply(u.w).multiply(u.r); }
  update(dt, P) { this.k = damp(this.k, clamp(P.speed / 2.4), 9, dt); this.sq = P.cr || 0; }
  // called just before a mirror is drawn
  show() {
    const c = this.cur, g = this.g, P = g.player, G = g.gear; if (!c || g.mode !== 'foot') return false; const { J } = c, a = this.k, s = Math.sin(P.bob), co = Math.cos(P.bob), run = clamp((P.speed - 2.4) / 1.2), t = g.time, back = BACK, pt = clamp(P.pitch, -.9, .8);
    c.root.position.set(P.p.x + Math.sin(P.yaw) * back, P.p.y - P.lift - .86 * (1 - Math.cos(this.sq * 1.3)) - Math.abs(s) * .012 * a, P.p.z + Math.cos(P.yaw) * back); c.root.rotation.set(0, P.yaw + Math.PI, 0); c.root.visible = true;
    for (const [n, k] of [['l', 1], ['r', -1]]) { const h = s * k * (.44 + run * .2) * a, lift = Math.max(0, co * k) * (.75 + run * .5) * a; const q = this.sq * 1.3; this.turn(J['thigh_' + n], [AX, -h - lift * .28 - q]); this.turn(J['calf_' + n], [AX, lift + q * 2]); this.turn(J['foot_' + n], [AX, -lift * .35 + h * .25 - q]); }
    const br = Math.sin(t * 1.5) * .008; this.turn(J.spine_01, [AX, -pt * .10 + run * .10 * a], [AY, -s * .05 * a]); this.turn(J.spine_03, [AX, -pt * .16 + br], [AY, s * .06 * a]); this.turn(J.neck_01, [AX, -pt * .22]); this.turn(J.head, [AX, -pt * .30]);
    // the very arms the player looks at, in the same pose and as far raised as they are (game/gear.js), but on the shoulders of the figure
    c.root.updateMatrixWorld(true); const wind = smooth(0, 1, G.lh || 0); for (const [n, side] of [['L', -1], ['R', 1]]) {
      const l = c.arms[n], h = G.sh[n], it = G[n], S = c[n], up = h.v ? smooth(0, 1, h.k) : 0; let pose = h.v ? between(l.arm, 'rest', poseOf(h.v), up) : l.arm.poses.rest, k = up; if (wind > .01 && c.id === 'stranger') { const right = G.sh.R.v === 'torch' ? 1 : -1; pose = between(l.arm, pose, side === right ? 'wind' : 'crank', wind); k = Math.max(up, wind); if (side !== right) { pose.wrist = pose.wrist.map((v, i) => v + G.knobOff.getComponent(i) * (i ? 1 : -1) * wind); } }
      if (G.near) pose = { ...pose, wrist: [pose.wrist[0] - G.near * .085, pose.wrist[1], pose.wrist[2]] }; const walk = -side * s * a * (.38 * (1 - k) + .08 * k); l.set(between(l.arm, pose, pose, 0, walk + pt * .55 * k));
      for (const q in S) S[q].visible = false; const v = h.k > .02 && h.v !== 'torch' && h.v, e = v && S[v]; if (e) { e.visible = true; if (v === 'key' && it?.name) showKey(e, it.name); l.holds(v, e.matrix); const U = e.userData, f = U.flame; if (f) { const L = it ? G.long(it) : .5; U.body.scale.y = L; f.position.copy(U.top).setY(U.base + (U.top.y - U.base) * L); f.visible = !!it?.lit; if (it?.lit) f.material.uniforms.k.value = G.bright(it); } } }
    { const t = G.sh.R.v === 'torch' ? 'R' : G.sh.L.v === 'torch' ? 'L' : null; c.T.visible = !!t && G.sh[t].k > .02; if (t) c.arms[t].holds('torch', c.T.matrix); }
    c.root.updateMatrixWorld(true); const on = G.k > .02 ? G.k : 0, lan = g.S.lantern && g.C.lantern; c.lens.emissiveIntensity = lan ? .02 : .02 + on * 9; c.tube.emissiveIntensity = lan ? on * 4 : 0; return true;
  }
  hide() { if (this.cur) this.cur.root.visible = false; }
}
