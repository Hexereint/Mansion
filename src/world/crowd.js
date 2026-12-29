// The plants, drawn from one batch per kind. Before a picture is drawn each batch is filled with the plants that can be in it, nearest
// first, and nothing else: what stands behind the player or past the end of its reach never gets to the graphics card. The shadow pictures
// have batches of their own, because they look from somewhere else. Which model a plant shows, and how it fades, is decided in
// gfx/material.js as ever; the numbers here only have to be a little wider than the ones there.
import * as THREE from 'three';
import { U, depthOf } from '../gfx/material.js';
const FR = new THREE.Frustum(), PV = new THREE.Matrix4(), V = new THREE.Vector3(), Q0 = new THREE.Quaternion(), MOVE = .5, TURN = .07, PRE = 28;
const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
const flush = (a, n) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
export class Crowd {
  // kinds: [{ geo: { near, far }, mats: { near, far }, R, reach, tree, cap, cells: [{ x, z, list: [[x, y, z, scale, matrix, tint]] }] }]
  constructor(root) { this.kinds = []; this.g = new THREE.Group(); this.torchG = new THREE.Group(); this.sunG = new THREE.Group(); for (const g of [this.g, this.torchG, this.sunG]) { g.matrixAutoUpdate = false; root.add(g); } this.torchG.visible = this.sunG.visible = false; this.last = null; this.eye = new THREE.Vector3(); this.far = 1; this.full = []; }
  batch(geos, mats, cap, tint, g, o) { // two meshes, the leaves and what is solid, share one list of places
    const M = attr(cap, 16), C = tint ? attr(cap, 3) : null, ms = []; for (let i = 0; i < 2; i++) { if (!geos[i] || !mats[i]) continue; const m = new THREE.InstancedMesh(geos[i], mats[i], 1); m.instanceMatrix = M; m.instanceColor = C; m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = o; g.add(m); ms.push(m); } return { M, C, ms, n: 0, pre: 0 };
  }
  // kit: { near, far } of { t, f }; mat(near?) -> [solid, leaves]
  add({ kit, mat, R, reach, tree, casts, cap, cells }) {
    const far = kit.far || kit.near, ball = g => { let r = 0, y = 0; const b = new THREE.Box3(); for (const q of [g.t, g.f]) if (q) { q.boundingBox || q.computeBoundingBox(); b.union(q.boundingBox); } y = (b.min.y + b.max.y) / 2; r = Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z), (b.max.y - b.min.y) / 2); return [y, r]; };
    const [y, r] = ball(kit.near), [y1, r1] = ball(far), by = (y + y1) / 2, br = Math.max(r, r1) + Math.abs(y - y1) / 2 + (tree ? .6 : .2); // and the wind
    let most = 0, smax = 0; for (const c of cells) for (const e of c.list) smax = Math.max(smax, e[3]); for (const a of cells) { let n = 0; for (const b of cells) if (Math.hypot(a.x - b.x, a.z - b.z) < reach + 60) n += b.list.length; most = Math.max(most, n); }
    for (const c of cells) { let lo = 1e9, hi = -1e9; for (const e of c.list) { lo = Math.min(lo, e[1]); hi = Math.max(hi, e[1]); } c.y = (lo + hi) / 2 + by * smax; c.r = 28.3 + (hi - lo) / 2 + (br + Math.abs(by)) * smax; }
    const G = [far.t, far.f], N = [kit.near.t, kit.near.f], dep = m => m.map(q => q && depthOf(q)), F = mat(false), E = kit.far ? mat(true) : null, k = { R, reach, tree, by, br, cap, cells, list: null, hit: [], far: this.batch(G, F, most, true, this.g, -2), near: E && this.batch(N, E, cap, true, this.g, -3) };
    if (tree) { k.torch = this.batch(G, dep(F), most, false, this.torchG, 0); k.sun = this.batch(G, dep(F), most, false, this.sunG, 0); }
    if (E) { k.list = []; for (const c of cells) for (const e of c.list) k.list.push(e); k.list.sort((a, b) => a[0] - b[0]); if (casts) { k.torchN = this.batch(N, dep(E), cap, false, this.torchG, 0); k.sunN = this.batch(N, dep(E), cap, false, this.sunG, 0); } }
    for (const q of [k.torch, k.sun, k.torchN, k.sunN]) if (q) for (const m of q.ms) { m.layers.set(3); m.userData.enr = 1; }
    for (const q of [k.far, k.near]) if (q) this.full.push(q); this.kinds.push(k);
  }
  // the close-up models that exist this moment: the nearest of each kind, up to its number
  nearby(cam) {
    for (const k of this.kinds) { if (!k.near) continue; const L = k.list, R = k.R * U.uLod.value + 1.5; let lo = 0, hi = L.length; while (lo < hi) { const m = (lo + hi) >> 1; L[m][0] < cam.x - R ? lo = m + 1 : hi = m; } const hit = []; for (let i = lo; i < L.length && L[i][0] < cam.x + R; i++) { const d = (L[i][0] - cam.x) ** 2 + (L[i][2] - cam.z) ** 2; if (d < R * R) hit.push([d, L[i]]); } if (hit.length > k.cap) { hit.sort((a, b) => a[0] - b[0]); hit.length = k.cap; } k.hit = hit.map(q => q[1]); }
  }
  put(b, L, n = L.length) { const A = b.M.array, C = b.C?.array; for (let i = 0; i < n; i++) { const e = L[i], m = e[4], o = i * 16; for (let j = 0; j < 16; j++) A[o + j] = m[j]; if (C) C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = e[5]; } b.n = b.pre = n; flush(b.M, n); if (C) flush(b.C, n); for (const m of b.ms) { m.count = n; m.visible = n > 0; } }
  // Everything the player's eye can meet, with room for a step and a small turn of the head, so that this is not done for every picture.
  // all: whatever is in reach, on every side (a mirror looks the other way)
  view(cam, all) {
    const E = cam.getWorldPosition(this.eye), P = cam.projectionMatrix.elements, w = this.last, K = U.uLod.value, F = U.uFar.value; cam.getWorldQuaternion(Q0);
    if (w && w.all === all && w.k === K && w.fr === this.far && Math.abs(w.f - F) < .01 && w.a === P[0] && w.b === P[5] && w.p.distanceToSquared(E) < MOVE * MOVE && w.q.angleTo(Q0) < TURN) return;
    this.last = { all, k: K, f: F, fr: this.far, a: P[0], b: P[5], p: E.clone(), q: Q0.clone() }; this.nearby(E); FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const pl = FR.planes, sees = (x, y, z, r) => { if (all) return true; for (let i = 0; i < 5; i++) { const p = pl[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return false; } return true; }, D = cam.getWorldDirection(V), S = this.sort ??= Array.from({ length: 64 }, () => []);
    const take = (e, k) => { const s = e[3], y = e[1] + k.by * s, dx = e[0] - E.x, dy = y - E.y, dz = e[2] - E.z, r = k.br * s + MOVE + Math.sqrt(dx * dx + dy * dy + dz * dz) * TURN; if (!sees(e[0], y, e[2], r)) return; const d = dx * D.x + dy * D.y + dz * D.z - r; S[d < 0 ? 0 : d < PRE ? 1 + (d | 0) : Math.min(63, 30 + ((d - PRE) >> 2))].push(e); };
    const done = b => { const L = this.L ??= []; let n = 0, pre = 0; for (let i = 0; i < 64; i++) { const q = S[i]; for (let j = 0; j < q.length; j++) L[n++] = q[j]; q.length = 0; if (i === 28) pre = n; } this.put(b, L, n); b.pre = all ? n : pre; };
    for (const k of this.kinds) {
      const lo = k.near ? k.R * .66 * K - MOVE : -1, r99 = k.reach > 99 ? F + .012 : 1, hi = k.reach * r99 + MOVE, lo2 = lo > 0 ? lo * lo : -1, hi2 = hi * hi, rc = k.reach * this.far * (k.reach > 99 ? F + .012 : 1) + 29 + MOVE;
      for (const c of k.cells) { const d = Math.hypot(c.x - E.x, c.z - E.z); if (d > rc || !sees(c.x, c.y, c.z, c.r + MOVE + (d + 30) * TURN)) continue; for (const e of c.list) { const q = (e[0] - E.x) ** 2 + (e[2] - E.z) ** 2; if (q > lo2 && q < hi2) take(e, k); } } done(k.far);
      if (k.near) { const m = (k.R * K + MOVE) ** 2; for (const e of k.hit) if ((e[0] - E.x) ** 2 + (e[2] - E.z) ** 2 < m) take(e, k); done(k.near); }
    }
  }
  // corner shading looks no further than its own reach
  pre(on) { for (const b of this.full) { const n = on ? b.pre : b.n; for (const m of b.ms) { m.count = n; m.visible = n > 0; } } }
  // what throws a shadow into one shadow picture. PV: its own view, or none for the lantern, which looks every way, as far as r from p
  shade(which, cam, p, r) {
    const E = U.uEye.value, K = U.uLod.value, F = U.uFar.value, T = which + 'N', L = this.L ??= []; if (cam) FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const pl = FR.planes;
    const sees = (x, y, z, q) => { if (p && (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2 > (r + q) ** 2) return false; if (cam) for (let i = 0; i < 6; i++) { const w = pl[i], n = w.normal; if (n.x * x + n.y * y + n.z * z + w.constant < -q) return false; } return true; };
    for (const k of this.kinds) {
      if (k[which]) { const lo = k.near ? (k.R * .82 * K) ** 2 : -1, h0 = k.reach * .85 * (k.reach > 99 ? F : 1), hi = h0 * h0, rc = k.reach * this.far * F + 29; let n = 0; for (const c of k.cells) { if (Math.hypot(c.x - E.x, c.z - E.z) > rc || !sees(c.x, c.y, c.z, c.r)) continue; for (const e of c.list) { const q = (e[0] - E.x) ** 2 + (e[2] - E.z) ** 2; if (q > lo && q < hi && sees(e[0], e[1] + k.by * e[3], e[2], k.br * e[3])) L[n++] = e; } } this.put(k[which], L, n); }
      if (k[T]) { const hi = (k.R * .84 * K) ** 2; let n = 0; for (const e of k.hit) if ((e[0] - E.x) ** 2 + (e[2] - E.z) ** 2 < hi && sees(e[0], e[1] + k.by * e[3], e[2], k.br * e[3])) L[n++] = e; this.put(k[T], L, n); }
    }
  }
}
