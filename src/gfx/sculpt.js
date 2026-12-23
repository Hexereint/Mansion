// Modelling with soft clay: shapes are distance functions that melt into each other, then get a skin of triangles.
// Used for the travellers, whose faces and clothes cannot be built out of tubes and boxes.
import * as THREE from 'three';
import { L, LAYERS } from './textures.js';
export const mn = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };  // soft union
export const mx = (a, b, k) => -mn(-a, -b, k);                                                                                // soft cut: mx(shape, -tool, k)
export const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const p = Math.sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c)), q = Math.sqrt(x * x / (a * a * a * a) + y * y / (b * b * b * b) + z * z / (c * c * c * c)); return q < 1e-9 ? -Math.min(a, b, c) : p * (p - 1) / q; };
export const cap = (x, y, z, a, b, r0, r1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); { const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t; return Math.sqrt(qx * qx + qy * qy + qz * qz) - (r0 + (r1 - r0) * t); } };
const H = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const m = (p, q, t) => p + (q - p) * t; return m(m(m(H(i, j, k), H(i + 1, j, k), a), m(H(i, j + 1, k), H(i + 1, j + 1, k), a), b), m(m(H(i, j, k + 1), H(i + 1, j, k + 1), a), m(H(i, j + 1, k + 1), H(i + 1, j + 1, k + 1), a), b), c); };
// grid lines: list of [from, to, spacing]
export const lines = (...seg) => { const o = [seg[0][0]]; for (const [, b, h] of seg) { const a = o[o.length - 1], n = Math.max(1, Math.round((b - a) / h)); for (let i = 1; i <= n; i++) o.push(a + (b - a) * i / n); } return o; };
export const grad = (f, x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
// Surface nets over a grid whose lines may be packed closer where detail is wanted.
export function skin(f, X, Y, Z, e = .0012) {
  const nx = X.length, ny = Y.length, nz = Z.length, D = new Float32Array(nx * ny * nz).fill(9), B = 5, at = (i, j, k) => i + nx * (j + ny * k), live = [];
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(nx - 1, i0 + B), j1 = Math.min(ny - 1, j0 + B), k1 = Math.min(nz - 1, k0 + B), r = Math.hypot(X[i1] - X[i0], Y[j1] - Y[j0], Z[k1] - Z[k0]) * .5, d = f((X[i0] + X[i1]) / 2, (Y[j0] + Y[j1]) / 2, (Z[k0] + Z[k1]) / 2); const far = Math.abs(d) > r * 1.45 + .008; if (!far) live.push([i0, j0, k0]);
    for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) D[at(i, j, k)] = far ? d : f(X[i], Y[j], Z[k]);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), p = [], ix = []; const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (const [i0, j0, k0] of live) for (let k = k0; k < Math.min(nz - 1, k0 + B); k++) for (let j = j0; j < Math.min(ny - 1, j0 + B); j++) for (let i = i0; i < Math.min(nx - 1, i0 + B); i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = D[at(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]), A = C[a], Q = C[b]; x += X[i + A[0]] + (X[i + Q[0]] - X[i + A[0]]) * t; y += Y[j + A[1]] + (Y[j + Q[1]] - Y[j + A[1]]) * t; z += Z[k + A[2]] + (Z[k + Q[2]] - Z[k + A[2]]) * t; n++; } id[at(i, j, k)] = p.length / 3; p.push(x / n, y / n, z / n);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); };
  for (const [i0, j0, k0] of live) for (let k = Math.max(1, k0); k < Math.min(nz - 1, k0 + B); k++) for (let j = Math.max(1, j0); j < Math.min(ny - 1, j0 + B); j++) for (let i = Math.max(1, i0); i < Math.min(nx - 1, i0 + B); i++) { const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s); if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  const n = []; for (let i = 0; i < p.length; i += 3) { for (let q = 0; q < 2; q++) { const g = grad(f, p[i], p[i + 1], p[i + 2], e), d = Math.max(-.003, Math.min(.003, f(p[i], p[i + 1], p[i + 2]))); if (q < 1) for (let c = 0; c < 3; c++) p[i + c] -= g[c] * d; else n.push(...g); } }
  return { p, n, i: ix };
}
// One buffer for several sculpted and modelled pieces of a figure. paint(p,n) -> [layer, r, g, b]. The cloth is projected from three sides, so there are no seams.
const FINE = { fabric: 5.2, linen: 3.6, tartan: 3.2 };                                       // cloth on a person is woven finer than curtains
export class Figure {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.t = []; this.i = []; }
  add(m, paint) {
    const o = this.p.length / 3; for (let i = 0; i < m.p.length; i += 3) { const P = [m.p[i], m.p[i + 1], m.p[i + 2]], N = [m.n[i], m.n[i + 1], m.n[i + 2]], q = paint(P, N); this.p.push(...P); this.n.push(...N); this.c.push(q[1], q[2], q[3]); this.t.push(L[q[0]], -1, 0, 0); this.u.push(FINE[q[0]] || 1 / LAYERS[L[q[0]]].tile, 0); }
    for (const k of m.i) this.i.push(k + o); return this;
  }
  geo(g) { const o = this.p.length / 3; for (const k of ['p', 'n', 'u', 'c', 't']) for (let q = 0; q < g[k].length; q++) this[k].push(k === 'u' ? q % 2 ? 0 : 1 / LAYERS[g.t[(q >> 1) * 4]].tile : g[k][q]); for (const k of g.i) this.i.push(k + o); return this; }  // a piece made with the ordinary kit
  build(bones) { // bones: [{a,b,r}] segments in the modelling pose; each point follows the nearest ones
    const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); F('aTex', this.t, 4); const N = this.p.length / 3; g.setIndex(new THREE.Uint32BufferAttribute(this.i, 1));
    if (bones) { const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2]; const d = bones.map((b, k) => [Math.max(.001, cap(x, y, z, b.a, b.b, b.r, b.r1 ?? b.r) + .06) * (b.side && Math.sign(x) !== b.side ? 9 : 1), k]).sort((a, b) => a[0] - b[0]).slice(0, 4), m = d[0][0]; let s = 0; const w = d.map(q => { const v = Math.pow(m / q[0], 7); s += v; return v; }); d.forEach((q, k) => { si[i * 4 + k] = bones[q[1]].i; sw[i * 4 + k] = w[k] / s; }); } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.computeBoundingSphere(); return g;
  }
}
