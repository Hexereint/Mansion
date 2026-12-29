// What stands behind a wall need not be drawn. The large flat faces of the rooms on show (walls, floors, ceilings, taken from the very triangles that are drawn)
// are laid into a small picture of distances, on the processor; whatever is farther away than all of it wherever it could show is left out.
// It errs one way only: a face counts just where it fills a whole dot of that picture, a thing by the whole box around it.
import * as THREE from 'three';
const SLIM = .5, NEAR = .035, ZN = .02; // a face narrower than SLIM m hides nothing worth the while; faces NEAR m apart count as one
const uniq = l => { l.sort((a, b) => a - b); const o = []; for (const v of l) if (!o.length || v - o[o.length - 1] > .004) o.push(v); return o; };
const find = (l, v) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; if (l[m] < v - .004) a = m + 1; else b = m; } return a; };

// all upright and level faces of these meshes as rectangles: { ax: 0 to 2, at, a0, a1, b0, b1 } with a and b the two other axes in order
export function faces(meshes) {
  const by = [new Map(), new Map(), new Map()];
  for (const m of meshes) {
    const p = m.geometry.attributes.position.array, ix = m.geometry.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      for (let x = 0; x < 3; x++) { if (Math.abs(p[a + x] - p[b + x]) > .002 || Math.abs(p[a + x] - p[c + x]) > .002) continue; const u = x === 0 ? 1 : 0, v = x === 2 ? 1 : 2, w = Math.max(p[a + u], p[b + u], p[c + u]) - Math.min(p[a + u], p[b + u], p[c + u]), h = Math.max(p[a + v], p[b + v], p[c + v]) - Math.min(p[a + v], p[b + v], p[c + v]); if (w * h < .06 || Math.min(w, h) < .06) break; const k = Math.round(p[a + x] / .01); let q = by[x].get(k); if (!q) by[x].set(k, q = []); q.push(p[a + u], p[a + v], p[b + u], p[b + v], p[c + u], p[c + v]); break; }
    }
  }
  const out = [];
  for (let ax = 0; ax < 3; ax++) {
    const keys = [...by[ax].keys()].sort((a, b) => a - b); let i = 0;
    while (i < keys.length) { const k0 = keys[i], T = []; let k1 = k0; while (i < keys.length && keys[i] * .01 - k0 * .01 <= NEAR) { k1 = keys[i]; T.push(...by[ax].get(keys[i++])); } rects(ax, k0 * .01, k1 * .01, T, out); }
  }
  return out;
}
function rects(ax, lo, hi, T, out) {
  const U = [], V = []; for (let i = 0; i < T.length; i += 2) { U.push(T[i]); V.push(T[i + 1]); } const us = uniq(U), vs = uniq(V), w = us.length - 1, h = vs.length - 1; if (w < 1 || h < 1 || us[w] - us[0] < SLIM || vs[h] - vs[0] < SLIM) return;
  const on = new Uint8Array(w * h);
  for (let t = 0; t < T.length; t += 6) {
    const x0 = T[t], y0 = T[t + 1], x1 = T[t + 2], y1 = T[t + 3], x2 = T[t + 4], y2 = T[t + 5], s = Math.sign((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)); if (!s) continue; const i0 = find(us, Math.min(x0, x1, x2)), i1 = find(us, Math.max(x0, x1, x2)), j0 = find(vs, Math.min(y0, y1, y2)), j1 = find(vs, Math.max(y0, y1, y2)), E = -.0004;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const c = j * w + i; let b = on[c]; if (b === 31) continue; const du = us[i + 1] - us[i], dv = vs[j + 1] - vs[j]; for (let k = 0; k < 5; k++) { if (b >> k & 1) continue; const x = us[i] + du * (k === 4 ? .5 : k & 1 ? .98 : .02), y = vs[j] + dv * (k === 4 ? .5 : k & 2 ? .98 : .02); if (s * ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) >= E && s * ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) >= E && s * ((x0 - x2) * (y - y2) - (y0 - y2) * (x - x2)) >= E) b |= 1 << k; } on[c] = b; }
  }
  const full = (i, j) => on[j * w + i] === 31, did = new Uint8Array(w * h), have = new Set();
  const grow = (i0, i1, j0, j1, first) => { const wide = () => { for (;;) { let ok = i1 + 1 < w; for (let j = j0; ok && j <= j1; j++) ok = full(i1 + 1, j); if (!ok) break; i1++; } for (;;) { let ok = i0 > 0; for (let j = j0; ok && j <= j1; j++) ok = full(i0 - 1, j); if (!ok) break; i0--; } }, tall = () => { for (;;) { let ok = j1 + 1 < h; for (let i = i0; ok && i <= i1; i++) ok = full(i, j1 + 1); if (!ok) break; j1++; } for (;;) { let ok = j0 > 0; for (let i = i0; ok && i <= i1; i++) ok = full(i, j0 - 1); if (!ok) break; j0--; } }; if (first) { wide(); tall(); } else { tall(); wide(); } return [i0, i1, j0, j1]; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (did[j * w + i] || !full(i, j)) continue;
    for (const first of [0, 1]) { const [i0, i1, j0, j1] = grow(i, i, j, j, first), k = i0 + ',' + i1 + ',' + j0 + ',' + j1; for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) did[y * w + x] |= 1; if (have.has(k)) continue; have.add(k); const r = { ax, lo, hi, a0: us[i0], a1: us[i1 + 1], b0: vs[j0], b1: vs[j1 + 1] }; if (r.a1 - r.a0 >= SLIM && r.b1 - r.b0 >= SLIM) out.push(r); } }
}
// where two faces meet in a corner there is no gap to look through. For each of the four edges: which way the other face goes from there (0: nothing there, 2: both ways)
function join(R) {
  for (const r of R) { const A = r.ax === 0 ? 1 : 0, B = r.ax === 2 ? 1 : 2; r.j = [0, 1, 2, 3].map(e => { const along = e < 2 ? A : B, other = e < 2 ? B : A, x = [r.a0, r.a1, r.b0, r.b1][e], lo = e < 2 ? r.b0 : r.a0, hi = e < 2 ? r.b1 : r.a1; let way = 0, len = 0;
    for (const q of R) { if (q.ax !== along || x < q.lo - .05 || x > q.hi + .05) continue; const qa = q.ax === 0 ? 1 : 0, o0 = qa === other ? q.a0 : q.b0, o1 = qa === other ? q.a1 : q.b1, n0 = qa === other ? q.b0 : q.a0, n1 = qa === other ? q.b1 : q.a1, l = Math.min(hi, o1) - Math.max(lo, o0); if (l < .3 || n0 > r.hi + .05 || n1 < r.lo - .05) continue; const w = (n1 > r.hi + .3 ? 1 : 0) | (n0 < r.lo - .3 ? 2 : 0); if (!w) continue; len += l; way |= w; }
    return len > .3 * (hi - lo) ? way : 0; }); }
}
const before = (r, { normal: n, constant: c }) => { const A = r.ax === 0 ? 1 : 0, B = r.ax === 2 ? 1 : 2, N = [n.x, n.y, n.z]; for (let k = 0; k < 8; k++) if (N[r.ax] * (k & 1 ? r.hi : r.lo) + N[A] * (k & 2 ? r.a1 : r.a0) + N[B] * (k & 4 ? r.b1 : r.b0) + c < .03) return false; return true; };
const P = new Float64Array(12 * 4), Q = new Float64Array(12 * 4);
// one eye: its picture of distances, w by h dots, and a coarse one of 8 by 8 dots each
export class Eye {
  constructor(w, h) { this.w = w; this.h = h; this.z = new Float32Array(w * h); this.tw = w >> 3; this.th = h >> 3; this.t = new Float32Array(this.tw * this.th); this.m = new THREE.Matrix4(); this.e = [0, 0, 0]; this.n = 0; }
  // sets: lists of faces. pl: a looking-glass, with only what stands before it to be seen in it
  look(cam, sets, pl = null) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const M = this.m.elements, c = cam.matrixWorld.elements; this.e[0] = c[12]; this.e[1] = c[13]; this.e[2] = c[14]; this.z.fill(0); this.n = 0;
    for (const s of sets) for (const r of s) if (!pl || before(r, pl)) this.face(r, M);
    const { w, tw, th, z, t } = this; for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { let m = 1e9; for (let y = 0; y < 8 && m > 0; y++) { const o = (j * 8 + y) * w + i * 8; for (let x = 0; x < 8; x++) if (z[o + x] < m) m = z[o + x]; } t[j * tw + i] = m; }
  }
  face(r, M) {
    const e = this.e, ax = r.ax, at = e[ax] > r.hi ? r.lo : r.hi, d = e[ax] - at; if (Math.abs(d) < .06 || (e[ax] > r.lo - .05 && e[ax] < r.hi + .05)) return; const A = ax === 0 ? 1 : 0, B = ax === 2 ? 1 : 2, X = [0, 0, 0]; X[ax] = at; let n = 4, any = 0;
    // corners round the face, with the edge that starts at each: b0 (3rd), a1 (2nd), b1 (4th), a0 (1st)
    let l = 1, rr = 1, u = 1, dn = 1, bk = 1;
    for (let k = 0; k < 4; k++) { X[A] = k === 1 || k === 2 ? r.a1 : r.a0; X[B] = k > 1 ? r.b1 : r.b0; const x = M[0] * X[0] + M[4] * X[1] + M[8] * X[2] + M[12], y = M[1] * X[0] + M[5] * X[1] + M[9] * X[2] + M[13], w = M[3] * X[0] + M[7] * X[1] + M[11] * X[2] + M[15]; P[k * 4] = x; P[k * 4 + 1] = y; P[k * 4 + 2] = w; l &= x < -w; rr &= x > w; u &= y > w; dn &= y < -w; bk &= w < ZN; any |= w < ZN; }
    if (l | rr | u | dn | bk) return;
    for (let k = 0; k < 4; k++) P[k * 4 + 3] = this.open(r, k === 0 ? 2 : k === 1 ? 1 : k === 2 ? 3 : 0, e, A, B, d) ? 1 : 0;
    let S = P; if (any) { S = Q; let o = 0; for (let k = 0; k < 4; k++) { const a = k * 4, b = (k + 1 & 3) * 4, wa = P[a + 2], wb = P[b + 2]; if (wa >= ZN) { Q[o] = P[a]; Q[o + 1] = P[a + 1]; Q[o + 2] = wa; Q[o + 3] = P[a + 3]; o += 4; } if (wa >= ZN !== wb >= ZN) { const t = (ZN - wa) / (wb - wa); Q[o] = P[a] + (P[b] - P[a]) * t; Q[o + 1] = P[a + 1] + (P[b + 1] - P[a + 1]) * t; Q[o + 2] = ZN; Q[o + 3] = wa >= ZN ? 0 : P[a + 3]; o += 4; } } n = o >> 2; if (n < 3) return; }
    this.fill(S, n);
  }
  // may one look past this edge? Not where another face goes on from it to the other side
  open(r, e, eye, A, B, d) { const j = r.j[e]; if (!j) return true; if (j === 3) return false; const x = e === 0 ? r.a0 : e === 1 ? r.a1 : e === 2 ? r.b0 : r.b1; return d * (e & 1 ? -1 : 1) * (x - eye[e < 2 ? A : B]) * (j === 1 ? 1 : -1) > 0; } // both faces on the same side of the line of sight through the edge
  fill(S, n) {
    const { w: W, h: H, z } = this; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const sx = this.sx ??= new Float64Array(12), sy = this.sy ??= new Float64Array(12), sz = this.sz ??= new Float64Array(12);
    for (let k = 0; k < n; k++) { const iw = 1 / S[k * 4 + 2], x = (S[k * 4] * iw * .5 + .5) * W, y = (S[k * 4 + 1] * iw * .5 + .5) * H; sx[k] = x; sy[k] = y; sz[k] = iw; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    let area = 0; for (let k = 0; k < n; k++) { const q = (k + 1) % n; area += sx[k] * sy[q] - sx[q] * sy[k]; } if (Math.abs(area) < 8) return; const s = area > 0 ? 1 : -1;
    // 1/distance is a plane on the screen: from the three corners that span the most
    let best = 0, ba = 0; for (let k = 1; k < n - 1; k++) { const q = Math.abs((sx[k] - sx[0]) * (sy[k + 1] - sy[0]) - (sx[k + 1] - sx[0]) * (sy[k] - sy[0])); if (q > ba) { ba = q; best = k; } } const ax = sx[best] - sx[0], ay = sy[best] - sy[0], bx = sx[best + 1] - sx[0], by = sy[best + 1] - sy[0], dt = ax * by - bx * ay; if (Math.abs(dt) < 1e-6) return; const az = sz[best] - sz[0], bz = sz[best + 1] - sz[0], zx = (az * by - bz * ay) / dt, zy = (bz * ax - az * bx) / dt, zc = sz[0] - zx * sx[0] - zy * sy[0] - (Math.abs(zx) + Math.abs(zy)) * .5;
    const Y0 = Math.max(0, Math.floor(y0)), Y1 = Math.min(H - 1, Math.floor(y1)); this.n++;
    for (let y = Y0; y <= Y1; y++) { const yc = y + .5; let a = Math.max(0, x0 - .5), b = Math.min(W - 1, x1 - .5); // dots whose middle (or, at an open edge, whose whole) lies inside
      for (let k = 0; k < n; k++) { const q = (k + 1) % n, ex = sx[q] - sx[k], ey = sy[q] - sy[k], A = -ey * s, B = ex * s, C = -(A * sx[k] + B * sy[k]) - (S[k * 4 + 3] ? (Math.abs(A) + Math.abs(B)) * .5 : 0), v = -(B * yc + C); /* A x >= v */ if (Math.abs(A) < 1e-9) { if (v > 0) { b = -1; break; } } else if (A > 0) { const t = v / A - .5; if (t > a) a = t; } else { const t = v / A - .5; if (t < b) b = t; } }
      const X0 = Math.ceil(a), X1 = Math.floor(b); if (X1 < X0) continue; let d = zc + zx * (X0 + .5) + zy * yc; for (let i = y * W + X0, e = y * W + X1; i <= e; i++) { if (d > z[i]) z[i] = d; d += zx; } }
  }
  // is any part of this box to be seen? c: middle, h: half its size, in the world
  sees(cx, cy, cz, hx, hy, hz) {
    const M = this.m.elements, W = this.w, H = this.h; const x = M[0] * cx + M[4] * cy + M[8] * cz + M[12], y = M[1] * cx + M[5] * cy + M[9] * cz + M[13], w = M[3] * cx + M[7] * cy + M[11] * cz + M[15]; const wx = M[3] * hx, wy = M[7] * hy, wz = M[11] * hz, wn = w - Math.abs(wx) - Math.abs(wy) - Math.abs(wz); if (wn < ZN) return true;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < 8; k++) { const a = k & 1 ? hx : -hx, b = k & 2 ? hy : -hy, c = k & 4 ? hz : -hz, iw = 1 / (w + M[3] * a + M[7] * b + M[11] * c), px = (x + M[0] * a + M[4] * b + M[8] * c) * iw, py = (y + M[1] * a + M[5] * b + M[9] * c) * iw; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    const X0 = Math.max(0, Math.floor((x0 * .5 + .5) * W)), X1 = Math.min(W - 1, Math.floor((x1 * .5 + .5) * W)), Y0 = Math.max(0, Math.floor((y0 * .5 + .5) * H)), Y1 = Math.min(H - 1, Math.floor((y1 * .5 + .5) * H)); if (X0 > X1 || Y0 > Y1) return false;
    const d = 1 / Math.max(ZN, wn - .03), { z, t, tw } = this; for (let j = Y0 >> 3; j <= Y1 >> 3; j++) for (let i = X0 >> 3; i <= X1 >> 3; i++) { if (t[j * tw + i] > d) continue; const a = Math.max(X0, i * 8), b = Math.min(X1, i * 8 + 7), f = Math.min(Y1, j * 8 + 7); for (let q = Math.max(Y0, j * 8); q <= f; q++) for (let p = q * W + a, e = q * W + b; p <= e; p++) if (z[p] <= d) return true; }
    return false;
  }
}

// Whoever draws says from which eye; three asks here about each mesh before it draws it
export const HIDE = { eye: null, asked: 0, hid: 0 };
const within = THREE.Frustum.prototype.intersectsObject;
const shows = (o, eye) => {
  const g = o.geometry, m = o.material; if (!g || o.isInstancedMesh || o.isSkinnedMesh || !(o.userData.bare || m.userData?.surface)) return true; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, M = o.matrixWorld.elements, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2, ex = (b.max.x - b.min.x) / 2, ey = (b.max.y - b.min.y) / 2, ez = (b.max.z - b.min.z) / 2;
  HIDE.asked++; const a = Math.abs, r = eye.sees(M[0] * cx + M[4] * cy + M[8] * cz + M[12], M[1] * cx + M[5] * cy + M[9] * cz + M[13], M[2] * cx + M[6] * cy + M[10] * cz + M[14], a(M[0]) * ex + a(M[4]) * ey + a(M[8]) * ez, a(M[1]) * ex + a(M[5]) * ey + a(M[9]) * ez, a(M[2]) * ex + a(M[6]) * ey + a(M[10]) * ez); if (!r) HIDE.hid++; return r;
};
THREE.Frustum.prototype.intersectsObject = function (o) { return within.call(this, o) && (!HIDE.eye || shows(o, HIDE.eye)); };
// the faces of a room: more is added whenever a finished piece of the room comes in, while its triangles are still at hand
export function lay(s, parts) { const M = []; for (const g of parts) for (const m of g.children) if (m.isMesh && m.material.userData?.surface && m.material.name !== 'glass') M.push(m); const R = faces(M); if (!R.length) return; s.flat = [...s.flat ?? [], ...R]; join(s.flat); }
