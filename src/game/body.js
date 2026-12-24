// The whole figure of whoever is being played, seen only in mirrors: Hexen's models, turned by tools/bake/characters.py from
// art/characters/*.glb.
// It stands where the player stands, walks when they walk, and holds up what they hold.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { SURF } from '../gfx/surface.js';
import { HELD } from '../gfx/light.js';
import { torch } from '../gfx/torches.js';
import { clamp, damp } from '../core/util.js';
import { itemGeo, showKey, ITEMS } from './items.js'; import { unpack } from '../core/pack.js';
const raw = (s, T) => new T(s.buffer), Q = new THREE.Quaternion(), V = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1); const QA = new THREE.Quaternion();
export class Body {
  constructor(g) { this.g = g; this.kept = {}; this.cur = null; this.k = 0; this.up = 0; this.ph = 0; }
  // fetched in the background the first time a character is played; until it is there the mirror shows the hand alone
  async set(id) { this.want = id; if (this.cur) this.cur.root.visible = false; this.cur = this.kept[id] ?? null; if (this.cur) return; try { const [j] = await Promise.all([unpack(`${SURF.base}body_${id}.bin`), SURF.load(`body_${id}_c`).p]); this.kept[id] ??= this.build(id, j); if (this.want === id) this.cur = this.kept[id]; { const r = this.g.r; if (r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(this.kept[id].root, this.g.camera, this.g.scene).catch(() => { }); } } catch (e) { console.warn('No figure for the mirrors: ' + e.message); } }
  // a second one, for The Deja Vu: lit like anything else that stands outdoors
  async twin(id) { const [j] = await Promise.all([unpack(`${SURF.base}body_${id}.bin`), SURF.load(`body_${id}_c`).p]); return this.build(id, j, 0); }
  build(id, j, sp = HELD) {
    const root = new THREE.Group(), B = [], J = {}; root.visible = false; for (const q of j.bones) { const b = new THREE.Bone(); b.position.fromArray(q.t); b.quaternion.fromArray(q.r); (q.p < 0 ? root : B[q.p]).add(b); B.push(b); J[q.n] = b; } root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(B, j.bones.map(q => new THREE.Matrix4().fromArray(q.b))); for (const b of B) { b.userData.r = b.quaternion.clone(); b.userData.w = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.userData.wi = b.userData.w.clone().invert(); }
    for (const q of j.parts) { const p = raw(q.p, Int16Array), n = p.length / 3, P = new Float32Array(p.length), g = new THREE.BufferGeometry(), tint = new Uint8Array(n * 4).fill(255), at = (k, a, s, f) => g.setAttribute(k, new THREE.BufferAttribute(a, s, f)); for (let i = 0; i < p.length; i++) P[i] = p[i] / 16000; for (let i = 0; i < n; i++) tint[i * 4 + 3] = 128;
      at('position', P, 3); const nn = raw(q.n, Int8Array), n4 = new Int8Array(n * 4); for (let i = 0; i < n; i++) n4.set([nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2], 0], i * 4); at('normal', n4, 4, true); const uv = raw(q.u, Uint16Array); for (let i = 1; i < uv.length; i += 2) uv[i] = 65535 - uv[i]; at('uv', uv, 2, true); at('tint', tint, 4, true); at('aSp', new Int8Array(n).fill(sp - 127), 1, true); at('skinIndex', raw(q.j, Uint8Array), 4); at('skinWeight', raw(q.w, Uint8Array), 4, true); g.setIndex(new THREE.BufferAttribute(raw(q.i, Uint16Array), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -.1, -1), new THREE.Vector3(1, 2.1, 1));
      const m = new THREE.SkinnedMesh(g, SURF.mat(`body_${id}_${q.kind}`, {}, 0, true)); m.frustumCulled = false; root.add(m); m.bind(sk, new THREE.Matrix4()); }
    // the torch in the right hand, and a place for whatever each hand may hold instead
    const T = new THREE.Group(), b = new Geo(-1), o = { dynamic: true, cast: false, dbl: true }; torch(b, id, 'body', [3, 5, 7, 'beam', 'bulb', 'lantern']); T.add(b.mesh(MAT.std, o)); const lens = MAT.glow(), tube = MAT.glow(), part = (m, k) => { const q = new Geo(-1); torch(q, id, 'body', k, { glow: true, out: .0006 }); if (!q.empty) T.add(q.mesh(m, o)); }; part(lens, ['beam', 'bulb']); part(tube, ['lantern']); if (id === 'stranger') { const q = new Geo(-1); q.push(0, .0132, -.0176); torch(q, id, 'crank', [3, 5, 7]); q.pop(); T.add(q.mesh(MAT.std, o)); } J.torch_socket.add(T);
    // for the left hand: the same grip the other way round, kept as an offset from the fingers
    root.updateMatrixWorld(true); const mir = new THREE.Matrix4().makeScale(-1, 1, 1), TL = new THREE.Group(), sock = J.torch_socket.matrixWorld; new THREE.Matrix4().copy(mir).multiply(sock).multiply(mir).decompose(new THREE.Vector3(), TL.quaternion, new THREE.Vector3()); TL.userData.o = new THREE.Vector3().setFromMatrixPosition(sock).sub(new THREE.Vector3().setFromMatrixPosition(J.middle_02_r.matrixWorld)); TL.userData.o.x *= -1; root.add(TL);
    const slot = () => { const s = {}; for (const k of [...ITEMS, 'phone']) { const e = s[k] = new THREE.Group(); itemGeo(e, k, (q, m = MAT.std) => q.mesh(m, o)); if (e.userData.body) { const f = e.userData.flame = this.g.gear.flameMesh(); e.add(f); } e.visible = false; root.add(e); } return s; };
    this.g.scene.add(root); return { id, root, J, B, T, TL, lens, tube, L: slot(), R: slot() };
  }
  // turn a bone about an axis of the standing figure, on top of how it rests
  turn(b, ...r) { const u = b.userData; Q.identity(); for (const [ax, a] of r) if (a) Q.multiply(QA.setFromAxisAngle(ax, a)); b.quaternion.copy(u.wi).multiply(Q).multiply(u.w).multiply(u.r); }
  update(dt, P) { this.k = damp(this.k, clamp(P.speed / 2.4), 9, dt); const G = this.g.gear; this.up = damp(this.up, G.L && G.L.k !== 'torch' || G.cranking ? 1 : 0, 8, dt); this.rup = damp(this.rup ?? 0, G.R && G.R.k !== 'torch' ? 1 : 0, 8, dt); this.sq = P.cr || 0; }
  // called just before a mirror is drawn
  show() {
    const c = this.cur, g = this.g, P = g.player, G = g.gear; if (!c || g.mode !== 'foot') return false; const { J } = c, a = this.k, s = Math.sin(P.bob), co = Math.cos(P.bob), run = clamp((P.speed - 2.4) / 1.2), t = g.time, back = .10, pt = clamp(P.pitch, -.9, .8);
    c.root.position.set(P.p.x + Math.sin(P.yaw) * back, P.p.y - P.lift - .86 * (1 - Math.cos(this.sq * 1.3)) - Math.abs(s) * .012 * a, P.p.z + Math.cos(P.yaw) * back); c.root.rotation.set(0, P.yaw + Math.PI, 0); c.root.visible = true;
    for (const [n, k] of [['l', 1], ['r', -1]]) { const h = s * k * (.44 + run * .2) * a, lift = Math.max(0, co * k) * (.75 + run * .5) * a; const q = this.sq * 1.3; this.turn(J['thigh_' + n], [AX, -h - lift * .28 - q]); this.turn(J['calf_' + n], [AX, lift + q * 2]); this.turn(J['foot_' + n], [AX, -lift * .35 + h * .25 - q]); }
    const u = this.up, w = G.cranking ? 1 : 0, r = this.rup, br = Math.sin(t * 1.5) * .008; this.turn(J.spine_01, [AX, -pt * .10 + run * .10 * a], [AY, -s * .05 * a]); this.turn(J.spine_03, [AX, -pt * .16 + br], [AY, s * .06 * a]); this.turn(J.neck_01, [AX, -pt * .22]); this.turn(J.head, [AX, -pt * .30]);
    const id2 = c.id !== 'rationalist', lt = G.L?.k === 'torch' && !G.cranking; if (lt) { this.turn(J.upperarm_l, [AX, -pt * .55 + .08 * s * a]); this.turn(J.lowerarm_l, [AX, id2 ? -.75 : 0]); } else {
    this.turn(J.upperarm_l, [AX, (s * .38 * a) * (1 - u) - u * .55], [AZ, -u * .10]); this.turn(J.lowerarm_l, [AX, -(.15 + run * .6) * a * (1 - u) - u * 1.05], [AY, -u * (.25 + w * .5)]); } this.turn(J.upperarm_r, [AX, -pt * .55 - .08 * s * a - r * .25], [AZ, 0]); this.turn(J.lowerarm_r, [AX, -r * .75 - w * .35], [AY, w * .5]);
    { const L = G.cranking || G.L ? 1 : 0, R = G.R ? 1 : 0; this.turn(J.fingers_l, [AZ, -L * 1.15]); this.turn(J.fingers_r, [AZ, R * 1.15]); }
    c.root.updateMatrixWorld(true); const held = (S, it, bone) => { for (const k in S) S[k].visible = false; if (!it) return; const k = it.k === 'candle' && it.holder ? 'holder' : it.k === 'holder' ? 'dish' : it.k, e = S[k]; if (!e) return; e.visible = true; if (k === 'key') showKey(e, it.name); c.root.worldToLocal(bone.getWorldPosition(V)); e.position.copy(V); if (k === 'match') { e.position.y += .035; e.position.z += .035; } const f = e.userData.flame; if (f) { const l = G.long(it); e.userData.body.scale.y = l; f.position.copy(e.userData.top).setY(e.userData.base + (e.userData.top.y - e.userData.base) * l); f.visible = !!it.lit; if (it.lit) f.material.uniforms.k.value = G.bright(it); } };
    held(c.L, G.L, J.middle_02_l); held(c.R, G.R, id2 ? J.torch_socket : J.middle_02_r); { const s = G.side('torch'), at = s === 'L' ? c.TL : J.torch_socket; c.T.visible = !!s; if (s === 'L') at.position.copy(c.root.worldToLocal(J.middle_02_l.getWorldPosition(V))).add(at.userData.o); if (c.T.parent !== at) at.add(c.T); } const on = G.k > .02 ? G.k : 0, lan = g.S.lantern && g.C.lantern; c.lens.emissiveIntensity = lan ? .02 : .02 + on * 9; c.tube.emissiveIntensity = lan ? on * 4 : 0; return true;
  }
  hide() { if (this.cur) this.cur.root.visible = false; }
}
