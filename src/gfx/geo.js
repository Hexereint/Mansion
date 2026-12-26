// Small modelling kit: everything pushes into one buffer with per-vertex texture layer + tint.
import * as THREE from 'three';
import { L, LAYERS } from './textures.js';
import { split } from './surface.js';
import { MAT } from './material.js';
export const XN = ['glass', 'contents', 'glaze', 'enamel', 'burlap', 'castiron', 'copper', 'steel', 'lid', 'label', 'crate', 'card', 'tape', 'ink', 'nail', 'counter', 'chrome', 'cloth', ...['rationalist', 'stranger', 'coward'].flatMap(k => [3, 5, 7].map(r => `torch_${k}_${r}`)), 'car_paint', 'car_plate', 'car_skin', ...['rationalist', 'stranger', 'coward'].flatMap(k => [`body_${k}_matt`, `arm_${k}`])]; XN.forEach((n, i) => { L[n] = 1000 + i; LAYERS[1000 + i] = { name: n, tile: 1, rough: .5, grain: ['crate', 'counter'].includes(n) }; });
export const X = { inst: 0, smooth: false };
const roundProf = (pr, smooth) => { const n = pr.length; if (n < 3) return pr; const out = [];
  if (smooth) { for (let i = 0; i < n - 1; i++) { const p0 = pr[Math.max(0, i - 1)], p1 = pr[i], p2 = pr[i + 1], p3 = pr[Math.min(n - 1, i + 2)]; for (let k = 0; k < 4; k++) { const t = k / 4, t2 = t * t, t3 = t2 * t; const f = e => .5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t2 + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t3); out.push([Math.max(0, f(0)), f(1)]); } } out.push(pr[n - 1]); return out; }
  out.push(pr[0]); for (let i = 1; i < n - 1; i++) { const a = pr[i - 1], b = pr[i], c = pr[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (la < 1e-5 || lc < 1e-5) { out.push(b); continue; } const dot = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / la / lc; if (dot > .96) { out.push(b); continue; } const r = Math.min(.007, la * .42, lc * .42), A = [0, 1].map(e => b[e] + (a[e] - b[e]) / la * r), C = [0, 1].map(e => b[e] + (c[e] - b[e]) / lc * r); for (let k = 0; k <= 2; k++) { const t = k / 2; out.push([0, 1].map(e => (1 - t) ** 2 * A[e] + 2 * t * (1 - t) * b[e] + t * t * C[e])); } } out.push(pr[n - 1]); return out; };
const col = new THREE.Color(); const cache = new Map();
const lin = h => { let c = cache.get(h); if (!c) { col.setHex(h, THREE.SRGBColorSpace); c = [col.r, col.g, col.b]; cache.set(h, c); } return c; };
export class Geo {
  constructor(space = 0) { this.space = space; this.p = []; this.n = []; this.u = []; this.c = []; this.t = []; this.i = []; this.st = [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]]; this.m = this.st[0]; this.layer = 0; this.rgb = [1, 1, 1]; this.em = 0; this.b2 = 0; this.uo = 0; this.nv = 0; this.fit = false; this.x = []; }
  mat(name, tint = 0xffffff, em = 0) { name = this.swap?.[name] ?? name; this.layer = typeof name === 'number' ? name : L[name]; if (this.layer === undefined) throw Error('no layer ' + name); this.rgb = lin(tint); this.em = em; this.tile = LAYERS[this.layer].tile; this.grain = LAYERS[this.layer].grain; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz); const sv = Array.isArray(s) ? s : [s, s, s];
    // R = Ry*Rx*Rz (columns)
    const r = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
    const a = [r[0] * sv[0], r[1] * sv[0], r[2] * sv[0], r[3] * sv[1], r[4] * sv[1], r[5] * sv[1], r[6] * sv[2], r[7] * sv[2], r[8] * sv[2], x, y, z]; const m = this.m, o = new Array(12);
    for (let c = 0; c < 4; c++) for (let k = 0; k < 3; k++) o[c * 3 + k] = m[k] * a[c * 3] + m[3 + k] * a[c * 3 + 1] + m[6 + k] * a[c * 3 + 2] + (c === 3 ? m[9 + k] : 0);
    this.st.push(o); this.m = o; return this;
  }
  // place by axes instead of angles
  frame(o, X, Y, Z) { const a = [...X, ...Y, ...Z, ...o], m = this.m, r = new Array(12); for (let c = 0; c < 4; c++) for (let k = 0; k < 3; k++) r[c * 3 + k] = m[k] * a[c * 3] + m[3 + k] * a[c * 3 + 1] + m[6 + k] * a[c * 3 + 2] + (c === 3 ? m[9 + k] : 0); this.st.push(r); this.m = r; return this; }
  pop() { this.st.pop(); this.m = this.st[this.st.length - 1]; return this; }
  at(x, y, z, ry, f, rx = 0, rz = 0, s = 1) { this.push(x, y, z, ry, rx, rz, s); f(this); return this.pop(); }
  v(x, y, z, nx, ny, nz, u, v) {
    const m = this.m; this.p.push(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
    let a = m[0] * nx + m[3] * ny + m[6] * nz, b = m[1] * nx + m[4] * ny + m[7] * nz, c = m[2] * nx + m[5] * ny + m[8] * nz; const l = Math.hypot(a, b, c) || 1; this.n.push(a / l, b / l, c / l);
    this.u.push(u, v); this.c.push(this.rgb[0], this.rgb[1], this.rgb[2]); this.t.push(this.layer, this.space, 0, this.em); this.x.push(X.inst); return this.nv++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // quad a,b,c,d counter-clockwise; uv in metres unless given
  quad(a, b, c, d, uv, nrm) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let n = nrm;
    if (!n) { n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); }
    if (!uv) { const w = Math.hypot(ux, uy, uz) / this.tile, h = Math.hypot(vx, vy, vz) / this.tile, o = this.uo += .37; uv = this.grain && h > w ? [[o, o], [o, o + w], [o + h, o + w], [o + h, o]] : [[o, o], [o + w, o], [o + w, o + h], [o, o + h]]; }
    const i0 = this.v(...a, ...n, ...uv[0]), i1 = this.v(...b, ...n, ...uv[1]), i2 = this.v(...c, ...n, ...uv[2]), i3 = this.v(...d, ...n, ...uv[3]); this.i.push(i0, i1, i2, i0, i2, i3); return this;
  }
  // full-image quad, facing +z, centred at x, bottom y
  pic(x, y, z, w, h, r = [0, 0, 1, 1]) { return this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]]); }
  // box: x,z centre, y bottom; o.b = bevel, o.no = string of faces to skip (e.g. 'b')
  box(x, y, z, w, h, d, o = {}) { const mn = Math.min(w, h, d); let b = Math.min(o.b || (mn > .02 ? .0025 : 0), mn * .45); X.inst++;
    if (b < .0008) return this.box0(x, y, z, w, h, d, { ...o, b: 0 });
    const N = b > .02 ? 3 : b > .011 ? 2 : 1, H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z]; const ts = []; for (let i = 0; i <= N; i++) ts.push([-1, -Math.tan((1 - i / N) * Math.PI / 4)]); for (let i = 0; i <= N; i++) ts.push([1, Math.tan(i / N * Math.PI / 4)]);
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, id = [], o1 = this.uo += .37, swap = this.grain && H[v] > H[u];
      for (const [sv, tv] of ts) for (const [su, tu] of ts) { const dr = [0, 0, 0]; dr[ax] = s; dr[u] = tu; dr[v] = tv; const l = Math.hypot(...dr), p = [0, 0, 0]; p[ax] = s * (H[ax] - b) + dr[ax] / l * b; p[u] = su * (H[u] - b) + dr[u] / l * b; p[v] = sv * (H[v] - b) + dr[v] / l * b; const U = p[u] / this.tile + o1, V = p[v] / this.tile + o1; id.push(this.v(p[0] + C[0], p[1] + C[1], p[2] + C[2], dr[0] / l, dr[1] / l, dr[2] / l, swap ? V : U, swap ? U : V)); }
      const n = ts.length; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = id[j * n + i], c = id[j * n + i + 1], e = id[j * n + n + i + 1], f = id[j * n + n + i]; s > 0 ? this.i.push(a, c, e, a, e, f) : this.i.push(a, e, c, a, f, e); } } return this; }
  box0(x, y, z, w, h, d, o = {}) {
    const X = w / 2, Y0 = y, Y1 = y + h, Z = d / 2, b = Math.min(o.b ?? Math.min(.012, w * .2, h * .2, d * .2), w / 2, h / 2, d / 2), no = o.no || '';
    const x0 = x - X, x1 = x + X, z0 = z - Z, z1 = z + Z;
    if (!no.includes('n')) this.quad([x1 - b, Y0 + b, z0], [x0 + b, Y0 + b, z0], [x0 + b, Y1 - b, z0], [x1 - b, Y1 - b, z0]);
    if (!no.includes('s')) this.quad([x0 + b, Y0 + b, z1], [x1 - b, Y0 + b, z1], [x1 - b, Y1 - b, z1], [x0 + b, Y1 - b, z1]);
    if (!no.includes('w')) this.quad([x0, Y0 + b, z0 + b], [x0, Y0 + b, z1 - b], [x0, Y1 - b, z1 - b], [x0, Y1 - b, z0 + b]);
    if (!no.includes('e')) this.quad([x1, Y0 + b, z1 - b], [x1, Y0 + b, z0 + b], [x1, Y1 - b, z0 + b], [x1, Y1 - b, z1 - b]);
    if (!no.includes('t')) this.quad([x0 + b, Y1, z1 - b], [x1 - b, Y1, z1 - b], [x1 - b, Y1, z0 + b], [x0 + b, Y1, z0 + b]);
    if (!no.includes('b')) this.quad([x0 + b, Y0, z0 + b], [x1 - b, Y0, z0 + b], [x1 - b, Y0, z1 - b], [x0 + b, Y0, z1 - b]);
    if (b > .002) { // chamfers on the edges light catches
      const e = (a, b_, c, d_) => this.quad(a, b_, c, d_);
      e([x0 + b, Y1 - b, z1], [x1 - b, Y1 - b, z1], [x1 - b, Y1, z1 - b], [x0 + b, Y1, z1 - b]); e([x1 - b, Y1 - b, z0], [x0 + b, Y1 - b, z0], [x0 + b, Y1, z0 + b], [x1 - b, Y1, z0 + b]);
      e([x1, Y1 - b, z1 - b], [x1, Y1 - b, z0 + b], [x1 - b, Y1, z0 + b], [x1 - b, Y1, z1 - b]); e([x0, Y1 - b, z0 + b], [x0, Y1 - b, z1 - b], [x0 + b, Y1, z1 - b], [x0 + b, Y1, z0 + b]);
      e([x1 - b, Y0 + b, z1], [x1, Y0 + b, z1 - b], [x1, Y1 - b, z1 - b], [x1 - b, Y1 - b, z1]); e([x0, Y0 + b, z1 - b], [x0 + b, Y0 + b, z1], [x0 + b, Y1 - b, z1], [x0, Y1 - b, z1 - b]);
      e([x1, Y0 + b, z0 + b], [x1 - b, Y0 + b, z0], [x1 - b, Y1 - b, z0], [x1, Y1 - b, z0 + b]); e([x0 + b, Y0 + b, z0], [x0, Y0 + b, z0 + b], [x0, Y1 - b, z0 + b], [x0 + b, Y1 - b, z0]);
    }
    return this;
  }
  // surface of revolution round Y. prof = [[r,y],...] bottom to top
  lathe(x, y, z, prof, seg = 12, o = {}) { X.inst++; const rq = Math.max(...prof.map(p => p[0])); seg = rq < .006 ? 6 : rq < .012 ? 8 : rq < .03 ? 12 : rq < .08 ? 20 : 32; prof = roundProf(prof, X.smooth || o.smooth);
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2; const rows = []; let vv = 0; const rm = Math.max(...prof.map(p => p[0]));
    for (let j = 0; j < prof.length; j++) {
      const [r, h] = prof[j]; const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)]; let nr = q[1] - p[1], ny = -(q[0] - p[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; if (o.flip) { nr = -nr; ny = -ny; }
      if (j) vv += Math.hypot(r - prof[j - 1][0], h - prof[j - 1][1]) / this.tile; const row = [];
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, c = Math.sin(a), s = Math.cos(a); const uu = k / seg * Math.max(1, Math.round(rm * 6.283 / this.tile)); const rr = o.wob ? r * o.wob(a, h) : r; row.push(this.v(x + c * rr, y + h, z + s * rr, c * nr, ny, s * nr, this.grain ? vv : uu, this.grain ? uu : vv)); } rows.push(row);
    }
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < seg; k++) { const a = rows[j][k], b = rows[j][k + 1], c = rows[j + 1][k + 1], d = rows[j + 1][k]; if (o.flip) this.i.push(a, c, b, a, d, c); else this.i.push(a, b, c, a, c, d); }
    return this;
  }
  disc(x, y, z, r, seg = 12, up = 1, full = false) { seg = r < .006 ? 6 : r < .012 ? 8 : r < .03 ? 14 : r < .08 ? 26 : 36; const u = q => full ? q : q * r * 2 / this.tile; const c = this.v(x, y, z, 0, up, 0, u(.5), u(.5)); let p = 0; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, i = this.v(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0, up, 0, u(.5 + Math.sin(a) * .5), u(.5 + Math.cos(a) * .5)); if (k) up > 0 ? this.i.push(c, p, i) : this.i.push(c, i, p); p = i; } return this; }
  cyl(x, y, z, r0, r1, h, seg = 10, o = {}) { this.lathe(x, y, z, [[r0, 0], [r1, h]], seg); if (o.caps !== false) { if (r1 > .001) this.disc(x, y + h, z, r1, seg, 1); if (o.bottom && r0 > .001) this.disc(x, y, z, r0, seg, -1); } return this; }
  // tube between points
  tube(a, b, r0, r1 = r0, seg = 6, o = {}) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-4; const ry = Math.atan2(dx, dz), rx = Math.acos(Math.max(-1, Math.min(1, dy / l))); this.push(a[0], a[1], a[2], ry, rx); this.cyl(0, 0, 0, r0, r1, l, seg, { caps: o.caps ?? false }); return this.pop(); }
  path(pts, r, seg = 6) { for (let i = 0; i < pts.length - 1; i++) this.tube(pts[i], pts[i + 1], Array.isArray(r) ? r[i] : r, Array.isArray(r) ? r[i + 1] : r, seg); return this; }
  ball(x, y, z, r, seg = 10, sy = 1, sz = 1) { const n = r > .03 ? 14 : r > .008 ? 7 : 4, pr = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pr.push([Math.cos(a) * r, Math.sin(a) * r * sy]); } if (sz !== 1) { this.push(x, y, z, 0, 0, 0, [1, 1, sz]); this.lathe(0, 0, 0, pr, seg); return this.pop(); } return this.lathe(x, y, z, pr, seg); }
  // prism from polygon in local XY, extruded along z from z0 to z1 (polygon CCW, convex or star-shaped round first point)
  prism(poly, z0, z1, o = {}) { const n = poly.length; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; if (o.skip?.includes(i)) continue; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]); } if (o.caps === false) return this; for (const [z, s] of [[z1, 1], [z0, -1]]) { const id = poly.map(p => this.v(p[0], p[1], z, 0, 0, s, p[0] / this.tile, p[1] / this.tile)); for (let i = 1; i < n - 1; i++) s > 0 ? this.i.push(id[0], id[i], id[i + 1]) : this.i.push(id[0], id[i + 1], id[i]); } return this; }
  // loft through closed rings (arrays of [x,y,z], same count, CCW seen from the far end)
  loft(rings, o = {}) {
    const n = rings[0].length, R = rings.length, ids = [], nm = rings.map(() => Array.from({ length: n }, () => [0, 0, 0]));
    for (let j = 0; j < R - 1; j++) for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, a = rings[j][k], b = rings[j][k2], c = rings[j + 1][k2], d = rings[j + 1][k]; const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const [jj, kk] of [[j, k], [j, k2], [j + 1, k2], [j + 1, k]]) for (let e = 0; e < 3; e++) nm[jj][kk][e] += q[e]; }
    const sg = o.flip ? -1 : 1; let vv = 0;
    for (let j = 0; j < R; j++) { if (j) vv += Math.hypot(...[0, 1, 2].map(e => rings[j][0][e] - rings[j - 1][0][e])) / this.tile; const row = []; let uu = 0; for (let k = 0; k <= n; k++) { const q = rings[j][k % n], m = nm[j][k % n]; if (k) uu += Math.hypot(...[0, 1, 2].map(e => q[e] - rings[j][k - 1][e])) / this.tile; row.push(this.v(q[0], q[1], q[2], m[0] * sg, m[1] * sg, m[2] * sg, uu, vv)); } ids.push(row); }
    for (let j = 0; j < R - 1; j++) for (let k = 0; k < n; k++) { if (o.skip?.(j, k)) continue; const a = ids[j][k], b = ids[j][k + 1], c = ids[j + 1][k + 1], d = ids[j + 1][k]; sg > 0 ? this.i.push(a, b, c, a, c, d) : this.i.push(a, c, b, a, d, c); }
    for (const [j, s] of [[0, -1], [R - 1, 1]]) { if (o.open) continue; const g = rings[j]; const c = [0, 1, 2].map(e => g.reduce((q, p) => q + p[e], 0) / n); const m = j ? 1 : 0, r2 = rings[j ? R - 2 : 1]; const dn = [0, 1, 2].map(e => c[e] - r2.reduce((q, p) => q + p[e], 0) / n); const ci = this.v(...c, ...dn, .5, .5); const vs = g.map(p => this.v(...p, ...dn, p[0] / this.tile, p[1] / this.tile)); for (let k = 0; k < n; k++) { const a = vs[k], b = vs[(k + 1) % n]; (s * sg > 0) ? this.i.push(ci, a, b) : this.i.push(ci, b, a); } }
    return this;
  }
  get empty() { return this.nv === 0; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aTex', new THREE.Float32BufferAttribute(this.t, 4));
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.setAttribute('aX', new THREE.Float32BufferAttribute(this.x.slice(0, this.nv), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  // house materials go to the realistic renderer; ground and plants keep their own
  mesh(mat, o = {}) { if (mat.glow) return split(this, { ...o, em: mat.glow, cast: false, lit: MAT.std }); if (mat === MAT.glass) return split(this, { ...o, force: 'glass', cast: false }); if (mat === MAT.std || mat === MAT.dbl) return split(this, { ...o, dbl: mat === MAT.dbl, lit: mat }); const m = new THREE.Mesh(this.build(), mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; m.matrixAutoUpdate = o.dynamic ?? false; return m; }
}
// ellipse ring helper for lofts, in the XZ plane at height y (super-ellipse exponent e)
export const ring = (cx, y, cz, rx, rz, n = 12, e = 2, rot = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + rot, c = Math.cos(a), s = Math.sin(a); const k = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s), e), -1 / e); return [cx + c * k * rx, y, cz - s * k * rz]; });
