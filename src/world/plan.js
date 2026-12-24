// Turns data/layout.json (extracted from the floor plans) into spaces, walls and stairs.
import layout from '../../data/layout.json';
export const LV = [0, 3.4, 6.5, 9.6, 12.7, 15.8, 18.9], CH = f => LV[f + 1] - LV[f] - .3, T = .14, DOOR = 2.08, SILL = .85, HEAD = 2.25;
export const B = layout.building, GRAND = layout.grandStairs, LAB = layout.labyrinth, GH = layout.greenhouses, LOUNGE = layout.lounge;
// the kitchen's double door onto the back corridor is drawn dashed on the plan, so the extractor does not see it
if (!layout.floors[0].doors.some(d => d.at === -7.25 && d.double)) layout.floors[0].doors.push({ axis: 'x', at: -7.25, a: -1.375, b: 1.375, double: true, hinge: 'a', swing: 1, outside: false });
// the doors of the two side stairs stand opposite the foot of the flights instead of in the middle of them
for (const f of layout.floors) for (const d of f.doors) if (d.axis === 'x' && d.at === 14.625 && Math.abs(Math.abs(d.a + d.b) / 2 - 15.66) < .1) { const w = Math.abs(d.b - d.a), l = d.a < 0; d.a = l ? -12.7 - w : 12.7; d.b = d.a + w; d.hinge = l ? 'b' : 'a'; }
for (const f of layout.floors) f.windows = f.windows.filter(w => !(w.axis === 'z' && w.at > 19 && w.a < 14.625 && w.b > 14.625));
export const FL = layout.floors; export const HALL = 60, KIT = 61, sid = (f, i) => 1 + f * 64 + i;
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
export const KPOLY = FL[0].kitchen;
export function spaceAt(x, z, f) { if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return 0; const R = FL[f].rooms; for (let i = 0; i < R.length; i++) { const r = R[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return sid(f, i); } if (f === 0 && inPoly(KPOLY, x, z)) return sid(0, KIT); return sid(f, HALL); }
export const floorOf = y => { let f = 0; while (f < 5 && y > LV[f + 1] - .6) f++; return f; };

// Stairs. `xs` where the steps begin, `dir` which way along x they run, z1/z2 the two lanes.
const RUN = 2.6; export const SH = {
  // the two old ones at the sides: wide flights round an open well, filling their room from wall to wall. Only the part inside the door is floor
  A: { xs: -14.5, end: -19.0, dir: -1, z1: [14.7, 16.58], z2: [17.12, 19.0], face: -1, run: 2.7, open: true },
  C: { xs: 14.5, end: 19.0, dir: 1, z1: [14.7, 16.58], z2: [17.12, 19.0], face: -1, run: 2.7, open: true },
  B: { xs: -3.55, end: -7.42, dir: -1, z1: [-11.4, -10.25], z2: [-12.65, -11.5], face: 1 },
  B3: { xs: -3.55, end: -7.42, dir: -1, z1: [-12.65, -11.5], z2: [-13.95, -12.75], face: 1 },
  B4: { xs: 3.95, end: .08, dir: -1, z1: [-12.65, -11.5], z2: [-13.95, -12.75], face: 1 },
};
// flights that can be walked: [shaft, lower floor, part]  part: 'full' | 'low' (first half only) | 'high' (second half only)
export const FLIGHTS = [['A', 0, 'full'], ['A', 1, 'full'], ['A', 2, 'full'], ['A', 3, 'full'], ['A', 4, 'full'], ['C', 0, 'full'], ['C', 1, 'full'], ['C', 2, 'full'], ['C', 3, 'full'], ['B', 0, 'full'], ['B3', 3, 'low'], ['B4', 3, 'high']].map(([k, f, part]) => ({ k, f, part, s: SH[k], H: LV[f + 1] - LV[f], run: SH[k].run ?? RUN, x2: SH[k].xs + SH[k].dir * (SH[k].run ?? RUN) }));
export const shaftsOf = f => f < 3 ? ['A', 'C'].concat(f < 2 ? ['B'] : []) : f === 3 ? ['A', 'C', 'B3'] : f === 4 ? ['A', 'C', 'B4'] : ['A'];
const within = (v, a, b) => v >= Math.min(a, b) && v <= Math.max(a, b);
export function stairY(F, x, z) { // height of the tread at a point, or null
  const s = F.s; if (!within(x, s.xs, s.end)) return null; const t = Math.min(1, Math.abs(x - s.xs) / F.run), h = F.H / 2, b = LV[F.f], mid = (s.z1[1] < s.z2[0] ? (s.z1[1] + s.z2[0]) / 2 : (s.z1[0] + s.z2[1]) / 2), one = Math.abs(z - (s.z1[0] + s.z1[1]) / 2) < Math.abs(z - (s.z2[0] + s.z2[1]) / 2);
  if (!within(z, Math.min(s.z1[0], s.z2[0]) - .05, Math.max(s.z1[1], s.z2[1]) + .05)) return null; if (t >= 1) return b + h; if (s.open && z > s.z1[1] && z < s.z2[0]) return null; if (one) return F.part === 'high' ? null : b + h * t; return F.part === 'low' ? null : b + F.H - h * t;
}
export const holes = f => { const H = FLIGHTS.filter(F => F.f + 1 === f && F.part !== 'low').map(F => ({ x0: Math.min(F.s.xs, F.s.end), x1: Math.max(F.s.xs, F.s.end), z0: Math.min(F.s.z1[0], F.s.z2[0]), z1: Math.max(F.s.z1[1], F.s.z2[1]) })); if (f === 1) H.push({ ...GRAND }); return H; }; // openings in the floor slab of f
const HL = [0, 1, 2, 3, 4, 5, 6].map(holes); export const inHole = (x, z, f) => HL[f].some(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
export const grandY = (x, z) => { const g = GRAND; if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) return null; return LV[1] * (g.z1 - z) / (g.z1 - g.z0); };

// Walls: every room edge, with the space on either side and the openings in it.
export function walls(f) {
  const L = new Map(); const add = (ax, at, a, b) => { let k = null; for (const q of L.keys()) if (q[0] === ax && Math.abs(+q.slice(1) - at) < .07) k = q; if (!k) L.set(k = ax + at, []); L.get(k).push([Math.min(a, b), Math.max(a, b)]); };
  for (const r of [...FL[f].rooms, B]) { add('x', r.z0, r.x0, r.x1); add('x', r.z1, r.x0, r.x1); add('z', r.x0, r.z0, r.z1); add('z', r.x1, r.z0, r.z1); }
  if (f === 0) for (let i = 0; i < KPOLY.length; i++) { const [a, b] = KPOLY[i], [c, d] = KPOLY[(i + 1) % KPOLY.length]; if (Math.abs(b - d) < .01) add('x', b, a, c); else add('z', a, b, d); }
  const out = []; for (const [k, iv] of L) {
    const ax = k[0], at = +k.slice(1); const cuts = [...new Set(iv.flat().map(v => +v.toFixed(3)))].sort((a, b) => a - b); let cur = null;
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2; if (b - a < .02) { if (cur) cur.b = b; continue; } const on = iv.some(q => q[0] <= m && q[1] >= m); const S = s => ax === 'x' ? spaceAt(m, at + s * .2, f) : spaceAt(at + s * .2, m, f); const n = on ? S(-1) : 0, p = on ? S(1) : 0; if (!on || n === p) { cur = null; continue; } if (cur && cur.n === n && cur.p === p && Math.abs(cur.b - a) < .03) cur.b = b; else out.push(cur = { ax, at, a, b, n, p, f, doors: [], wins: [] }); }
  }
  const put = (o, key) => { const m = (o.a + o.b) / 2; const w = out.find(w => w.ax === o.axis && Math.abs(w.at - o.at) < .12 && m > w.a - .02 && m < w.b + .02); if (w) { o.wall = w; w[key].push(o); } else console.warn('opening without a wall', FL[f].id, JSON.stringify(o)); return o; };
  const doors = FL[f].doors.map(d => put({ ...d, f, a: Math.min(d.a, d.b), b: Math.max(d.a, d.b) }, 'doors')).filter(d => d.wall); FL[f].windows.forEach(w => put({ ...w }, 'wins')); for (const w of out) { w.doors.sort((a, b) => a.a - b.a); w.wins = w.wins.filter(q => !w.doors.some(d => q.a < d.b + .1 && q.b > d.a - .1)); }
  return { walls: out, doors };
}
export { layout };
