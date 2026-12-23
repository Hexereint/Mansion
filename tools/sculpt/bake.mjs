// Pieces -> flat triangles with a colour at every corner, and soft shade baked in where shapes press together.
import { V, clamp, grad } from './kit.mjs';
export function triangles(pieces, { ao = 1, soft = .22 } = {}) {
  const T = [], fs = pieces.filter(p => p.f).map(p => { const b = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < p.m.p.length; i++) { const k = i % 3; b[k] = Math.min(b[k], p.m.p[i]); b[k + 3] = Math.max(b[k + 3], p.m.p[i]); } return { f: p.fw || p.f, b }; });
  const occ = (p, n) => { let o = 0; for (const [h, w] of [[.008, .30], [.022, .34], [.055, .36]]) { const q = V.add(p, n, h); let d = h; for (const s of fs) { const b = s.b; if (q[0] < b[0] - h || q[0] > b[3] + h || q[1] < b[1] - h || q[1] > b[4] + h || q[2] < b[2] - h || q[2] > b[5] + h) continue; d = Math.min(d, s.f(...q)); } o += w * (1 - clamp(d / h)); } return 1 - o; };
  for (const pc of pieces) { const { p, i } = pc.m, N = p.length / 3, g = k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], vn = Array.from({ length: N }, () => [0, 0, 0]); for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [i[k], i[k + 1], i[k + 2]], n = V.cross(V.sub(g(b), g(a)), V.sub(g(c), g(a))); for (const v of [a, b, c]) vn[v] = V.add(vn[v], n); } for (let k = 0; k < N; k++) vn[k] = V.nrm(vn[k]);
    const A = ao && !pc.glass && pc.name !== 'eye' ? vn.map((n, k) => { const f = pc.name === 'skin' ? .48 : .30; return f + (1 - f) * occ(g(k), n); }) : null; const at = pc.toLocal || (q => q);
    for (let k = 0; k < i.length; k += 3) { const id = [i[k], i[k + 1], i[k + 2]], q = id.map(g), n = V.nrm(V.cross(V.sub(q[1], q[0]), V.sub(q[2], q[0]))), c = [0, 1, 2].map(e => (q[0][e] + q[1][e] + q[2][e]) / 3), lc = at(c); T.push({ pc, id, p: q, n: id.map(v => V.nrm(V.mix(n, vn[v], pc.smooth ? 1 : pc.soft ?? soft))), c: id.map((v, e) => { const s = pc.paint(at(q[e]), lc, n), a = A ? A[v] : 1; return [s[0] * a, s[1] * a ** 1.06, s[2] * a ** 1.04]; }) }); } }
  return T;
}
