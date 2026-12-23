// One analytic height field for the whole mountain: used by meshes and by the player's feet.
import { clamp, lerp, smooth, fbm, noise } from '../core/util.js';
const spline = pts => { // monotone-x cubic hermite
  const n = pts.length, m = []; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; m.push((b[1] - a[1]) / (b[0] - a[0])); }
  for (let i = 0; i < n - 1; i++) if (Math.abs(pts[i][1] - pts[i + 1][1]) < 1e-6) m[i] = m[i + 1] = 0;
  return x => { let i = 0; if (x <= pts[0][0]) return pts[0][1] + m[0] * (x - pts[0][0]); if (x >= pts[n - 1][0]) return pts[n - 1][1] + m[n - 1] * (x - pts[n - 1][0]); while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
};
export const roadZ = spline([[-430, 196], [-330, 206], [-220, 151], [-120, 128], [-20, 128], [100, 128], [230, 128], [292, 138], [380, 178], [480, 118], [610, 188], [730, 98], [860, 178], [980, 70], [1120, 140], [1250, 32], [1380, 96], [1500, 8]]);
export const roadY = spline([[-430, 20], [-120, 13], [230, 13], [380, 17], [610, 27], [860, 36], [1120, 44], [1500, 54]]);
export const roadDir = x => { const e = .5, dz = (roadZ(x + e) - roadZ(x - e)) / (2 * e), l = Math.hypot(1, dz); return { c: 1 / l, s: dz / l }; };
export const GAP = { x: 12, w: 4.6 };                    // the broken barrier
export const YARD = { x: 40, z0: -52, z1: 47, y: -.45 };  // fenced grounds round the house
export const PATH = [[12, 122.5], [7, 113], [13, 101], [26, 92], [28, 80], [15, 70], [1, 64], [-4, 56], [0, 46]];
const P = []; { const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < PATH.length - 1; i++) for (let k = 0; k < 6; k++) { const g = j => PATH[clamp(i + j, 0, PATH.length - 1)]; P.push([cr(g(-1)[0], g(0)[0], g(1)[0], g(2)[0], k / 6), cr(g(-1)[1], g(0)[1], g(1)[1], g(2)[1], k / 6)]); } P.push(PATH[PATH.length - 1]); }
let L = 0; const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
export const PATHLINE = P, PATHLEN = L;
// distance to the path and progress 0 (road) .. 1 (gate)
export function pathAt(x, z) { let b = 1e9, t = 0, px = x, pz = z; if (z < 38 || z > 132 || x < -40 || x > 66) return { d: 40, t: z < 60 ? 1 : 0, x, z }; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); const d = Math.hypot(x - ax - dx * k, z - az - dz * k); if (d < b) { b = d; px = ax + dx * k; pz = az + dz * k; t = (cum[i] + (cum[i + 1] - cum[i]) * k) / L; } } return { d: b, t, x: px, z: pz }; }
// half the width that can be walked; the trees and brush begin right behind it
export const LANE = 1.55;
export const roadD = (x, z) => (z - roadZ(x)) * roadDir(x).c;
const inYard = (x, z) => Math.max(Math.abs(x) - YARD.x, z - YARD.z1, YARD.z0 - z);
export function heightAt(x, z) {
  const ry = roadY(x), d = roadD(x, z); if (Math.abs(d) < 5.3) return ry - Math.abs(d) * .02;
  const n = fbm(x * .045 + 40, z * .045 + 9, 4) - .5, n2 = fbm(x * .22, z * .22 + 70, 2) - .5;
  if (d > 0) { const a = d - 5.3; return ry - .1 + 5 * smooth(0, 7, a) + .4 * Math.max(0, a - 3) + (n * 9 + n2 * 1.6) * smooth(0, 9, a); }
  const a = -d - 5.3; const gen = ry - .1 - .46 * Math.min(a, 34) - .1 * Math.max(0, a - 34) + (n * 7 + n2) * smooth(0, 10, a);
  const w = 1 - smooth(120, 190, Math.abs(x)); if (w <= 0) return gen;
  const iy = inYard(x, z), out = smooth(0, 22, iy); const t = clamp((z - 47) / (122 - 47)); let hol = lerp(YARD.y, ry - .15, t) + out * (n * 5.5 + n2 * 1.1) * smooth(0, 8, a);
  hol += smooth(46, 120, Math.abs(x)) * 9 * (1 - t) + smooth(-54, -110, z) * 16 + (1 - out) * n2 * .18;
  const p = pathAt(x, z); if (p.d < 9) { const py = lerp(ry - .12, YARD.y, p.t); const bank = smooth(1.3, 3.6, p.d); hol = lerp(py + n2 * .16 + Math.min(p.d, 1.4) * .05, Math.max(hol, py - .3) + .75 * bank * (1 - smooth(5, 9, p.d)), bank); }
  return lerp(gen, hol, w);
}
// how far inside the gravel a point of the grounds is: the drive from the gate, and the turning circle round the fountain
export const driveD = (x, z) => { const r = Math.hypot(x, z - 31); return Math.max(Math.min(3.4 - Math.abs(x), z - 18), Math.min(9.6 - r, r - 3)); };
// where the player may walk outdoors
export function walkable(x, z) {
  const iy = inYard(x, z); if (iy < -.35) return true; if (Math.abs(roadD(x, z)) < 4.75) return x > -48 && x < 78;
  const p = pathAt(x, z); return p.d < (z > 116 ? 3 : 2.4) && z > 44 && (z < 122 || Math.abs(x - GAP.x) < 2.4);
}
