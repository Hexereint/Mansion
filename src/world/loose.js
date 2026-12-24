// Things that are not nailed down. Furniture and clutter stand in one still model per room; the first time something is knocked,
// its own triangles are lifted out of that model and it becomes a body with weight. What somebody drops is a body from the start,
// and is written into the save. Bodies fall, slide, roll and topple, then fall asleep; only the ones near the player are worked out.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { torch } from '../gfx/torches.js';
import { clamp } from '../core/util.js';
import { heightAt } from './ground.js';
import { idx } from '../gfx/light.js';
import { lootGeo } from './drawers.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0), STEP = 1 / 90, REACH = 9, FEET = .25;
// weight, bounce, grip, whether it rolls, and what it sounds like
const KIND = { chair: { m: 5, e: .05, f: .4, snd: 'chair' }, boots: { m: 1.4, f: .7 }, shoes: { m: .8, f: .7 }, bottle: { m: .7, e: .25, f: .35, round: 1, snd: 'glass' }, wine: { m: 1, e: .2, f: .35, snd: 'glass' }, jar: { m: .6, e: .2, f: .4, round: 1, snd: 'glass' }, can: { m: .4, e: .25, f: .4, round: 1, snd: 'tin' }, pan: { m: 1.2, e: .2, f: .45, snd: 'tin' }, box: { m: 1.6, f: .5 }, basket: { m: .8, f: .5 }, hatbox: { m: .5, f: .5, round: 1 }, pot: { m: 1.8, f: .55, round: 1, snd: 'glass' }, books: { m: 1.6, f: .6 }, book: { m: .6, f: .6 }, toy: { m: .3, f: .5 }, hat: { m: .15, f: .6 }, cup: { m: .25, e: .2, f: .45, round: 1, snd: 'glass' }, plate: { m: .8, f: .5, snd: 'glass' }, reel: { m: .5, f: .5, snd: 'tin' }, tool: { m: 1, f: .6, snd: 'tin' }, frame: { m: .8, f: .5 }, teapot: { m: .6, f: .5, snd: 'glass' }, yarn: { m: .2, f: .6 }, linen: { m: .8, f: .8 }, instrument: { m: 1, f: .5 }, curio: { m: .6, f: .5 }, mask: { m: .4, f: .5 }, puppet: { m: .3, f: .6 }, clock: { m: 1.4, f: .5 }, silver: { m: .6, e: .2, f: .45, snd: 'tin' }, thread: { m: .2, f: .6 }, bell: { m: .5, f: .5, snd: 'tin' }, candles: { m: .5, f: .5 }, lampoff: { m: 1.1, f: .5, snd: 'glass' }, specimen: { m: .7, f: .5, round: 1, snd: 'glass' },
  torch: { m: .5, e: .2, f: .5, round: 1, snd: 'tin' }, battery: { m: .3, e: .2, f: .5 }, matches: { m: .05, f: .6 }, match: { m: .01, f: .7 }, candle: { m: .1, e: .1, f: .5, round: 1 }, holder: { m: .25, e: .2, f: .5, snd: 'tin' }, glow: { m: .05, e: .1, f: .5, round: 1 }, letter: { m: .02, f: .9 }, key: { m: .05, e: .2, f: .5, snd: 'tin' }, phone: { m: .2, e: .1, f: .5 } };
export const NAMES = { torch: 'torch', phone: 'phone', battery: 'batteries', matches: 'box of matches', match: 'match', candle: 'candle', holder: 'candle holder', glow: 'glow stick', letter: 'letter' };
// a dropped thing as it lies on a floor, modelled with the middle of its base at the origin
export function itemOnFloor(q, it, id) {
  const k = it.k;
  if (k === 'torch') { q.push(0, 0, 0, 0, Math.PI / 2); torch(q, id, 'body', [3, 5, 7, 'beam', 'bulb', 'lantern']); if (id === 'stranger') { q.push(0, .0132, -.0176); torch(q, id, 'crank', [3, 5, 7]); q.pop(); } q.pop(); }
  else if (k === 'phone') { q.mat('plain', 0x101113); q.box(0, 0, 0, .076, .009, .155, { b: .004 }); q.mat('plain', 0x030405); q.box(0, .0088, 0, .069, .0006, .130, { b: 0 }); }
  else if (k === 'glow') { q.push(0, .0092, -.05, 0, Math.PI / 2); q.mat('plain', 0x16351c); q.cyl(0, .142, 0, .0092, .0088, .012, 14); q.mat('plain', 0x22ff44, .3); q.lathe(0, 0, 0, [[0, 0], [.005, .002], [.0078, .008], [.0082, .02], [.0082, .142]], 14); q.pop(); }
  else if (k === 'match') { q.mat('wood_light', 0xe0c090); q.push(0, .0016, -.03, 0, Math.PI / 2); q.tube([0, 0, 0], [0, .05, 0], .0017, .0015, 5); q.mat('plain', it.t > 19.9 ? 0x6a1c14 : 0x120c0a); q.ball(0, .051, 0, .0026, 6); q.pop(); }
  else if (k === 'candle') { const L = .154 * clamp(it.t / it.full, .12, 1), wax = () => { q.mat('plain', 0xe2d8ba); q.cyl(0, 0, 0, .0088, .0085, L, 14, { bottom: true }); q.mat('plain', 0x1a1612); q.tube([0, L - .002, 0], [.001, L + .009, 0], .0009, .0007, 5); }; if (it.holder) { lootGeo(q, 'holder'); q.push(0, .009, 0); wax(); q.pop(); } else { q.push(0, .0088, -L / 2, 0, Math.PI / 2); wax(); q.pop(); } }
  else if (k === 'key') keyGeo(q);
  else lootGeo(q, k);
}
export function keyGeo(q) { q.mat('brass', 0xffffff); q.push(0, .005, 0, 0, Math.PI / 2); q.path([[.02, .05, 0], [.035, .07, 0], [.02, .09, 0], [0, .09, 0], [-.01, .07, 0], [0, .05, 0], [.02, .05, 0]], .005, 6); q.tube([.01, .05, 0], [.01, -.05, 0], .005, .005, 6); q.box(.022, -.05, 0, .024, .02, .006, { b: 0 }); q.pop(); }
export class Loose {
  constructor(H) { this.H = H; this.g = H.g; this.all = []; this.hash = new Map(); this.live = new Set(); this.moved = new Set(); this.lifted = []; this.drops = []; this.acc = 0; this.budget = 26; }
  // ---- what stands in a room: called while it is modelled. v0: where its vertices begin in b
  still(b, s, kind, v0) {
    const K = KIND[kind]; if (!K || b.nv - v0 < 3) return null; const m = b.m, ry = Math.atan2(m[6], m[8]), o = [m[9], m[10], m[11]], c = Math.cos(ry), n = Math.sin(ry), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P = b.p;
    for (let i = v0 * 3; i < P.length; i += 3) { const x = P[i] - o[0], y = P[i + 1] - o[1], z = P[i + 2] - o[2], q = [x * c - z * n, y, x * n + z * c]; for (let e = 0; e < 3; e++) { if (q[e] < lo[e]) lo[e] = q[e]; if (q[e] > hi[e]) hi[e] = q[e]; } }
    const mid = lo.map((v, e) => (v + hi[e]) / 2), h = lo.map((v, e) => Math.max(.004, (hi[e] - v) / 2)), p = v3(o[0] + mid[0] * c + mid[2] * n, o[1] + mid[1], o[2] - mid[0] * n + mid[2] * c); const d = this.body(kind, p, new THREE.Quaternion().setFromAxisAngle(UP, ry), h, s.id); d.s = s; d.box = [lo, hi, o, c, n]; d.at0 = p.clone(); d.q0 = d.q.clone(); this.all.push(d);
    const r = Math.hypot(h[0], h[2]); for (let i = Math.floor((p.x - r) / 2); i <= Math.floor((p.x + r) / 2); i++) for (let j = Math.floor((p.z - r) / 2); j <= Math.floor((p.z + r) / 2); j++) { const k = i * 1000 + j; let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(d); }
    if (kind === 'chair') { const hx = Math.abs(h[0] * c) + Math.abs(h[2] * n), hz = Math.abs(h[0] * n) + Math.abs(h[2] * c); d.solid = this.H.solidBox(p.x - hx, p.z - hz, p.x + hx, p.z + hz, o[1], o[1] + hi[1], () => !d.live && !d.moved); } return d;
  }
  body(kind, p, q, h, space) { const K = KIND[kind], m = K.m, i = [(h[1] ** 2 + h[2] ** 2), (h[0] ** 2 + h[2] ** 2), (h[0] ** 2 + h[1] ** 2)].map(v => 1 / (m * Math.max(v, .0004) / 3)); return { kind, K, m, im: 1 / m, ii: i, p, q, h, R: Math.hypot(...h), v: v3(), w: v3(), space, live: false, rest: 0, grp: null, ax: K.round ? (h[0] > h[1] * 1.6 && h[0] > h[2] * 1.6 ? 0 : h[2] > h[1] * 1.6 && h[2] > h[0] * 1.6 ? 2 : 1) : -1 }; }
  // lift its triangles out of the room's model
  lift(d) {
    if (d.grp) return true; const s = d.s, [lo, hi, o, c, n] = d.box, e = .0015, G = d.grp = new THREE.Group(); G.matrixAutoUpdate = false; if (!s.parts) { d.grp = null; return false; }
    const near = new THREE.Box3(v3(d.p.x - d.R, d.p.y - d.h[1] - .01, d.p.z - d.R), v3(d.p.x + d.R, d.p.y + d.h[1] + .01, d.p.z + d.R)); let got = 0;
    for (const grp of s.parts) for (const m of grp.children) { const A = m.geometry, P = A.attributes.position.array, I = A.index; if (!I || !A.boundingBox.intersectsBox(near)) continue; const a = I.array, inside = j => { j *= 3; const x = P[j] - o[0], y = P[j + 1] - o[1], z = P[j + 2] - o[2]; if (y < lo[1] - e || y > hi[1] + e) return false; const u = x * c - z * n, w = x * n + z * c; return u > lo[0] - e && u < hi[0] + e && w > lo[2] - e && w < hi[2] + e; }, out = [];
      for (let i = 0; i < a.length; i += 3) { if (a[i] === a[i + 1]) continue; if (inside(a[i]) && inside(a[i + 1]) && inside(a[i + 2])) { out.push(a[i], a[i + 1], a[i + 2]); a[i + 1] = a[i + 2] = a[i]; } } if (!out.length) continue; I.needsUpdate = true; got += out.length;
      const g = new THREE.BufferGeometry(), map = new Map(), src = [], ix = out.map(j => { let k = map.get(j); if (k === undefined) { map.set(j, k = src.length); src.push(j); } return k; }); for (const [k, t] of Object.entries(A.attributes)) { const z = t.itemSize, B = new t.array.constructor(src.length * z); src.forEach((j, i) => { for (let q = 0; q < z; q++) B[i * z + q] = t.array[j * z + q]; }); g.setAttribute(k, new THREE.BufferAttribute(B, z, t.normalized)); } g.setIndex(ix); g.computeBoundingBox(); g.computeBoundingSphere();
      const f = new THREE.Mesh(g, m.material); f.layers.mask = m.layers.mask; f.renderOrder = m.renderOrder; f.userData = { ...m.userData }; f.castShadow = m.castShadow; f.receiveShadow = m.receiveShadow; f.matrixAutoUpdate = false; G.add(f); }
    if (!got) { d.grp = null; return false; } G.visible = s.g.visible; this.H.root.add(G); this.lifted.push(d); this.inv(d); return true;
  }
  inv(d) { d.back = new THREE.Matrix4().compose(d.at0, d.q0, v3(1, 1, 1)).invert(); this.pose(d); }
  pose(d) { if (!d.grp) return; d.grp.matrix.compose(d.p, d.q, SC).multiply(d.back); d.grp.matrixWorldNeedsUpdate = true; d.grp.updateMatrixWorld(true); }
  wake(d) { if (d.live) { d.rest = 0; return true; } if (this.live.size >= this.budget) return false; if (!d.item && !this.lift(d)) return false; d.live = d.moved = true; if (!d.item) this.moved.add(d); d.rest = 0; this.live.add(d); for (const o of this.drops) if (o !== d && !o.live && o.p.distanceTo(d.p) < o.R + d.R + .02) this.wake(o); return true; }
  // ---- what somebody drops. e: { k, …, p, q, sp }, one entry of S.out
  put(e, S, v) {
    const id = S.id, q = new Geo(e.sp || 0), it = { ...e, full: this.g.bal.candle.burn }; itemOnFloor(q, it, id); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < q.p.length; i++) { const a = i % 3; if (q.p[i] < lo[a]) lo[a] = q.p[i]; if (q.p[i] > hi[a]) hi[a] = q.p[i]; }
    const mid = lo.map((v, a) => (v + hi[a]) / 2), h = lo.map((v, a) => Math.max(.004, (hi[a] - v) / 2)); const d = this.body(e.k, v3(...e.p), new THREE.Quaternion(...e.q), h, e.sp || 0); d.item = e; d.at0 = v3(...mid); d.q0 = new THREE.Quaternion(); const m = d.grp = q.mesh(MAT.std, { dynamic: true, cast: e.k === 'torch' || e.k === 'holder' }); m.matrixAutoUpdate = false; this.g.scene.add(m); this.inv(d); this.drops.push(d);
    if (v) { d.v.copy(v); d.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5); this.live.add(d); d.live = true; } return d;
  }
  drop(it, from, v) { const S = this.g.S, P = this.g.player, q = new THREE.Quaternion().setFromAxisAngle(UP, P.yaw + (Math.random() - .5) * .6); const e = { ...it, lit: 0, p: from.toArray(), q: q.toArray(), sp: P.space || 0 }; delete e.born; delete e.done; (S.out ??= []).push(e); return this.put(e, S, v); }
  take(d) { const S = this.g.S, i = S.out.indexOf(d.item); if (i >= 0) S.out.splice(i, 1); this.drops.splice(this.drops.indexOf(d), 1); this.live.delete(d); d.live = false; d.grp.removeFromParent(); d.grp.traverse(m => m.geometry?.dispose()); this.g.lamps.dirty(); return d.item; }
  write(d) { const r = v => +v.toFixed(4), e = d.item; if (!e) return; e.p = d.p.toArray().map(r); e.q = d.q.toArray().map(r); e.sp = d.space; if (d.live) e.air = 1; else delete e.air; }
  // written down before every save
  writeAll() { for (const d of this.drops) this.write(d); }
  things() { const P = this.g.player.p, o = []; for (const d of this.drops) { if (Math.abs(d.p.x - P.x) > 2.4 || Math.abs(d.p.z - P.z) > 2.4 || Math.abs(d.p.y - P.y) > 2.2) continue; const e = d.item; o.push(d.T ??= { p: d.p, r: 2.1, a: .9, label: 'Take the ' + (e.k === 'key' ? e.name[0].toLowerCase() + e.name.slice(1) : NAMES[e.k]), act: () => this.g.gear.pickUp(this.take(d)), drop: d }); } return o; }
  // back to how the house was, with what has been dropped lying where it was left
  reset(S) {
    for (const d of [...this.drops]) { d.grp.removeFromParent(); d.grp.traverse(m => m.geometry?.dispose()); } this.drops = []; this.live.clear(); for (const d of this.moved) { d.moved = d.live = false; d.p.copy(new THREE.Vector3().setFromMatrixPosition(M.copy(d.back).invert())); d.q.copy(d.q0); d.v.set(0, 0, 0); d.w.set(0, 0, 0); d.space = d.s.id; this.skin(d); this.pose(d); } this.moved.clear();
    for (const e of S.out ??= []) this.put(e, S); for (const d of this.drops) { const y = this.low(d); if (d.item.air || y > this.floor(d.p.x, d.p.z, d.p.y) + .03 && !this.out(d.p.x, y - .02, d.p.z, O)) this.wake(d); }
  }
  low(d) { let y = 1e9; for (let i = 0; i < 8; i++) y = Math.min(y, A.set(i & 1 ? d.h[0] : -d.h[0], i & 2 ? d.h[1] : -d.h[1], i & 4 ? d.h[2] : -d.h[2]).applyQuaternion(d.q).y); return d.p.y + y; }
  // a thing that has changed rooms is lit by the room it is in now
  skin(d) { const k = idx(d.space) - 127; d.grp?.traverse(m => { const a = m.geometry?.attributes.aSp; if (a && a.array[0] !== k) { a.array.fill(k); a.needsUpdate = true; } }); }
  // ---- the world as a body meets it
  floor(x, z, y) { return this.H.floorAt(x, z, y - .3) ?? heightAt(x, z); }
  // a point inside something that does not move: which way out, and how far
  out(x, y, z, o, skip) {
    const a = this.H.hash.get(Math.floor(x / 2) * 1000 + Math.floor(z / 2)); if (a) for (const q of a) { if (q === skip || x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1 || y < q.y0 || y > q.y1 || q.on && !q.on()) continue; const s = [x - q.x0, q.x1 - x, z - q.z0, q.z1 - z, q.y1 - y]; let k = 0; for (let i = 1; i < 5; i++) if (s[i] < s[k]) k = i; if (s[k] > .4) continue; o.set(k === 0 ? -1 : k === 1 ? 1 : 0, k === 4 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0); return s[k]; } return 0;
  }
  // ---- the player
  // how deep a chair stands in the way of someone at x, z
  deep(d, x, z, y, r) { if (d.p.y - d.R > y + 1.6 || d.p.y + d.R < y) return -1; A.set(x, clamp(d.p.y, y + .05, y + 1.5), z).sub(d.p); B.copy(A).applyQuaternion(QI.copy(d.q).invert()); C.set(clamp(B.x, -d.h[0], d.h[0]), clamp(B.y, -d.h[1], d.h[1]), clamp(B.z, -d.h[2], d.h[2])); N.copy(C).sub(B).applyQuaternion(d.q); C.applyQuaternion(d.q); const l = Math.hypot(N.x, N.z); if (l < 1e-5) { N.copy(d.p).sub(A.set(x, d.p.y, z)).setY(0); if (N.lengthSq() < 1e-6) N.set(1, 0, 0); N.normalize(); return r; } N.y = 0; N.multiplyScalar(1 / l); return r - l; }
  // chairs give way, but one that is wedged against a wall does not let anybody through
  blocks(x, z, y) { const P = this.g.player; for (const d of this.heavy()) { if (d.jam > 1.1) continue; const q = this.deep(d, x, z, y, .27); if (q > .09 && q > this.deep(d, P.p.x, P.p.z, y, .27) + 1e-5) return true; } return false; }
  *heavy() { for (const d of this.moved) if (d.kind === 'chair' && Math.abs(d.p.x - this.g.player.p.x) < 1.6 && Math.abs(d.p.z - this.g.player.p.z) < 1.6) yield d; }
  *around(x, z) { const seen = new Set(); for (let i = -1; i < 2; i += 2) for (let j = -1; j < 2; j += 2) { const a = this.hash.get(Math.floor((x + i * .4) / 2) * 1000 + Math.floor((z + j * .4) / 2)); if (a) for (const d of a) if (!d.moved && !seen.has(d)) { seen.add(d); yield d; } } for (const d of this.drops) yield d; }
  // feet and knees: whatever they meet is pushed ahead. returns how much it holds the walker back
  shove(P, dt) {
    let slow = 1; const vx = P.wx ?? 0, vz = P.wz ?? 0, sp = Math.hypot(vx, vz); if (sp < .15) return 1; const y = P.p.y;
    const go = d => { if (Math.abs(d.p.x - P.p.x) > d.R + .5 || Math.abs(d.p.z - P.p.z) > d.R + .5) return; const chair = d.kind === 'chair', r = chair ? d.moved ? .29 : .42 : FEET, q = this.deep(d, P.p.x, P.p.z, y, r); if (q <= 0) return; const into = (vx * N.x + vz * N.z); if (into < .1) return; if (d.p.y + d.h[1] < y + .012 && d.h[1] < .006) return; if (!this.wake(d)) return; const c = C.clone(), n = N.clone(); if (!chair) n.y = .18; n.normalize(); D.copy(d.w).cross(c).add(d.v); if (chair) c.y = P.running ? d.h[1] * .3 : -d.h[1] * .45; /* walked into it slides, run into it goes over */ const want = into * (chair ? .95 : 1.15) + (chair ? .1 : .25), have = D.dot(n); if (have < want) this.hit(d, c, n, (want - have) * (chair ? .7 : .8)); if (chair) { d.jam = d.v.lengthSq() < .04 ? (d.jam || 0) + dt : Math.min(d.jam || 0, 1); /* wedged in a doorway: after a moment one squeezes past */ d.jt = this.g.time; slow = .6; d.p.addScaledVector(n, Math.min(q, .02) * .5); } };
    for (const d of this.around(P.p.x, P.p.z)) go(d); for (const d of this.moved) go(d); return slow;
  }
  // change a body's speed at a point r from its middle by dv along n
  hit(d, r, n, dv) { E.copy(r).cross(n); const k = d.im + this.spin(d, E, F).cross(r).dot(n), j = dv / k; d.v.addScaledVector(n, j * d.im); E.copy(r).cross(n).multiplyScalar(j); d.w.add(this.spin(d, E, F)); return j; }
  spin(d, t, o) { o.copy(t).applyQuaternion(QJ.copy(d.q).invert()); o.x *= d.ii[0]; o.y *= d.ii[1]; o.z *= d.ii[2]; return o.applyQuaternion(d.q); }
  // ---- time
  update(dt, P) {
    this.slow = this.shove(P, dt); for (const d of this.moved) if (d.jam && this.g.time - d.jt > 1.5) d.jam = 0; if (!this.live.size) return; this.acc = Math.min(this.acc + dt, .08); while (this.acc >= STEP) { this.acc -= STEP; for (const d of this.live) this.step(d, STEP); }
    const H = this.H; for (const d of this.live) { this.pose(d); const id = d.p.x === d.p.x ? H.idAt(d.p.x, d.p.z, d.p.y) : 0; if (id !== d.space) { d.space = id; this.skin(d); } if (d.rest > .5 || Math.hypot(d.p.x - P.p.x, d.p.z - P.p.z) > REACH) { d.live = false; d.rest = 0; d.an = null; d.v.set(0, 0, 0); d.w.set(0, 0, 0); this.live.delete(d); this.write(d); } } this.g.lamps.dirty();
  }
  // which of them are in view
  // (bodies put back after a reset stay lifted out, and go on being shown with their room)
  show() { const H = this.H, on = d => { if (d.grp) d.grp.visible = d.space ? H.vis.has(d.space) : H.outVisible || !H.active; }; for (const d of this.lifted) on(d); for (const d of this.drops) on(d); }
  step(d, t) {
    const { p, q, v, w, h, K } = d; v.y -= 9.8 * t; const drag = 1 - .25 * t; v.multiplyScalar(drag); w.multiplyScalar(1 - (d.ax >= 0 ? 1.3 : 1.6) * t); if (w.lengthSq() > 900) w.setLength(30); if (v.lengthSq() > 64) v.setLength(8);
    p.addScaledVector(v, t); QJ.set(w.x * t / 2, w.y * t / 2, w.z * t / 2, 0).multiply(q); q.set(q.x + QJ.x, q.y + QJ.y, q.z + QJ.z, q.w + QJ.w).normalize();
    // the points that can touch something: corners, or for round things their rims and the lowest place on each
    const T = PTS; let n = 0; if (d.ax < 0) for (let i = 0; i < 8; i++) T[n++].set(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(q);
    else { const a = d.ax, b = (a + 1) % 3, c = (a + 2) % 3, r = Math.max(h[b], h[c]); A.set(0, 0, 0).setComponent(a, 1).applyQuaternion(q); B.set(0, -1, 0).addScaledVector(A, A.y); const l = B.length(); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) T[n++].set(0, 0, 0).setComponent(a, s * h[a]).setComponent(b, (i & 1 ? 1 : -1) * r * .7).setComponent(c, (i & 2 ? 1 : -1) * r * .7).applyQuaternion(q); if (l > .08) T[n++].copy(A).multiplyScalar(s * h[a]).addScaledVector(B, r / l); } }
    let touch = 0, hard = 0; const share = [];
    for (let i = 0; i < n; i++) { const r = T[i], x = p.x + r.x, y = p.y + r.y, z = p.z + r.z, f = this.floor(x, z, Math.max(y, p.y)); if (y < f + .001) share.push([r, UP, f - y]); if (y > f - .05) { const k = this.out(x, y, z, O, d.solid); if (k > 0) share.push([r, O.clone(), k]); else if (!d.space) for (const c of this.g.near(x, z)) { const dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz); if (l < c.r && l > 1e-4) { share.push([r, v3(dx / l, 0, dz / l), c.r - l]); break; } } } }
    // other loose things
    for (const o of this.live) if (o !== d && p.distanceToSquared(o.p) < (d.R + o.R) ** 2) for (let i = 0; i < n; i++) { const r = T[i]; A.copy(p).add(r).sub(o.p).applyQuaternion(QI.copy(o.q).invert()); const e = [0, 1, 2].map(k => o.h[k] - Math.abs(A.getComponent(k))); if (e[0] <= 0 || e[1] <= 0 || e[2] <= 0) continue; const k = e[0] < e[1] ? e[0] < e[2] ? 0 : 2 : e[1] < e[2] ? 1 : 2; share.push([r, v3().setComponent(k, Math.sign(A.getComponent(k)) || 1).applyQuaternion(o.q), Math.min(e[k], .03) * .5, o]); break; }
    if (!share.length) { d.rest = 0; return; } const e0 = K.e ?? .05; let deep = 0, dn = null;
    for (let it = 0; it < 3; it++) for (const [r, nn, dep, o] of share) {
      D.copy(w).cross(r).add(v); if (o) { A.copy(p).add(r).sub(o.p); D.sub(B.copy(o.w).cross(A)).sub(o.v); } const vn = D.dot(nn); if (it === 0) { if (-vn > hard) hard = -vn; if (dep > deep) { deep = dep; dn = nn; } } if (vn >= 0) continue; const j = this.hit(d, r, nn, -vn * (1 + (vn < -.6 ? e0 : 0)) * (it ? .6 : .8)); if (o) { A.copy(p).add(r).sub(o.p); this.hit(o, A.clone(), nn.clone().negate(), -vn * .3); o.rest = 0; } touch++;
      // grip, against whatever way the point is sliding
      D.copy(w).cross(r).add(v); D.addScaledVector(nn, -D.dot(nn)); const s = D.length(); if (s > 1e-4) { D.multiplyScalar(-1 / s); E.copy(r).cross(D); const k = d.im + this.spin(d, E, F).cross(r).dot(D), jt = Math.min(K.f * j, s / k); this.hit(d, r, D.clone(), jt * k); }
    }
    if (dn && deep > .0008) p.addScaledVector(dn, Math.min(.03, (deep - .0006) * .45)); for (const [, nn, dep] of share) if (nn !== UP && dep > .004) { p.addScaledVector(nn, Math.min(.02, dep * .3)); }
    if (hard > .9 && this.g.time - (d.said ?? -1) > .16) { d.said = this.g.time; const l = clamp(hard / 5, .08, 1) * Math.min(1, .35 + d.m * .2); this.g.audio.play({ chair: 'knock', glass: 'clink', tin: 'tink' }[K.snd] ?? 'tap', p, l); }
    // rolling and rocking die away, and it lies still
    const sp = v.lengthSq() + w.lengthSq() * d.R * d.R; if (touch && sp < .02) { w.multiplyScalar(1 - 5 * t); v.x *= 1 - 5 * t; v.z *= 1 - 5 * t; } d.rest = sp < .006 ? d.rest + t : 0;
    // or it trembles without getting anywhere
    const an = d.an ??= { p: p.clone(), q: q.clone(), t: 0 }; if (touch && an.p.distanceToSquared(p) < 2.5e-5 && Math.abs(an.q.dot(q)) > .9998) { if ((an.t += t) > .7) d.rest = 9; } else { an.p.copy(p); an.q.copy(q); an.t = 0; }
  }
}
const SC = v3(1, 1, 1), M = new THREE.Matrix4(), A = v3(), B = v3(), C = v3(), D = v3(), E = v3(), F = v3(), N = v3(), O = v3(), QI = new THREE.Quaternion(), QJ = new THREE.Quaternion(), PTS = Array.from({ length: 10 }, () => v3());
