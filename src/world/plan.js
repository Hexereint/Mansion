// Turns data/layout.json (extracted from the floor plans) into spaces, walls and stairs.
import layout from '../../data/layout.json';
export const LV = [0, 3.4, 6.5, 9.6, 12.7, 15.8, 18.9], CH = f => LV[f + 1] - LV[f] - .3, T = .14, DOOR = 2.08, SILL = .85, HEAD = 2.25, ARCH = 2.42;
export const B = layout.building, GRAND = layout.grandStairs, LAB = layout.labyrinth, GH = layout.greenhouses, LOUNGE = layout.lounge;
// the kitchen's double door onto the back corridor is drawn dashed on the plan, so the extractor does not see it
if (!layout.floors[0].doors.some(d => d.at === -7.25 && d.double)) layout.floors[0].doors.push({ axis: 'x', at: -7.25, a: -1.375, b: 1.375, double: true, hinge: 'a', swing: 1, outside: false });
for (const f of layout.floors) f.windows = f.windows.filter(w => !(w.axis === 'z' && w.at > 19 && w.a < 14.625 && w.b > 14.625));
export const FL = layout.floors; export const HALL = 60, KIT = 61, sid = (f, i) => 1 + f * 64 + i;
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
export const KPOLY = FL[0].kitchen;
export function spaceAt(x, z, f) { if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return 0; const R = FL[f].rooms; for (let i = 0; i < R.length; i++) { const r = R[i]; if (!r.gone && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return sid(f, i); } if (f === 0 && inPoly(KPOLY, x, z)) return sid(0, KIT); for (const q of FL[f].solid || []) if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) return 0; /* walled up, beside and behind the lift */ return sid(f, HALL); }
// the shaft of the lift: the same on every floor, its door in the middle of z1's wall
export const SHAFT = (({ x0, z0, x1, z1 }) => ({ x0, z0, x1, z1, x: -2.77 }))(FL[0].rooms.find(r => r.lift));
// where there was a room with a door before the lift once, and now is an open bay of the corridor
export const BAYS = FL.map(f => f.rooms.find(r => r.name === 'Landing' && r.gone) ?? null);
export const floorOf = y => { let f = 0; while (f < 5 && y > LV[f + 1] - .6) f++; return f; };

// Stairs: flights round an open well, filling their room from wall to wall. Only the part inside the door is floor.
// `xs` where the steps begin, `end` the wall behind the half landing, `dir` which way along x they run, z1 the lane up, z2 the lane back.
// `rot`: the same turned by a quarter, so that its x is -z of the house and its z is x of the house (see `turn`).
const RUN = 2.7; export const SH = {
  A: { xs: -14.5, end: -19.0, dir: -1, z1: [14.7, 16.58], z2: [17.12, 19.0] },
  C: { xs: 14.5, end: 19.0, dir: 1, z1: [14.7, 16.58], z2: [17.12, 19.0] },
  A2: { xs: -16.8, end: -12.32, dir: 1, z1: [14.7, 16.58], z2: [17.12, 19.0] }, // Stair A from the fifth floor to the sixth: it begins at the end of the long corridor
};
for (const k in SH) { const s = SH[k]; s.k = k; s.run ??= RUN; s.x2 = s.xs + s.dir * s.run; }
export const turn = (s, x, z) => s.rot ? [-z, x] : [x, z], back = (s, u, v) => s.rot ? [v, -u] : [u, v]; // house to stair, stair to house
export const shaftOf = (f, name) => name === 'A' && f > 3 ? SH.A2 : SH[name]; // the shaft in the room of Stair `name`
// flights: [shaft, lower floor, part]  part: 'full' | 'broken' (a few steps, a gap, and what is left of it above)
export const LEFT = 4, STEPS = 9; // so many steps are left of a broken flight, out of so many
export const FLIGHTS = [['A', 0, 'broken'], ['A', 1, 'full'], ['A', 2, 'full'], ['A', 3, 'broken'], ['A2', 4, 'full'], ['C', 0, 'full'], ['C', 1, 'full'], ['C', 2, 'full'], ['C', 3, 'broken']].map(([k, f, part]) => ({ k, f, part, s: SH[k], H: LV[f + 1] - LV[f] }));
export const shaftsOf = f => f < 4 ? ['A', 'C'] : f === 4 ? ['A2', 'C'] : ['A2'];
const within = (v, a, b) => v >= Math.min(a, b) && v <= Math.max(a, b);
export function stairY(F, x0, z0) { // height of the tread at a point, or null
  const s = F.s, [x, z] = turn(s, x0, z0); if (!within(x, s.xs, s.end) || !within(z, s.z1[0] - .05, s.z2[1] + .05)) return null; const t = Math.min(1, Math.abs(x - s.xs) / s.run), h = F.H / 2, b = LV[F.f];
  if (F.part === 'broken') return z < s.z1[1] && t < LEFT / STEPS ? b + h * t : null; if (t >= 1) return b + h; if (z > s.z1[1] && z < s.z2[0]) return null; return z < s.z2[0] ? b + h * t : b + F.H - h * t;
}
// openings in the floor slab of f. The broken stair that came up to the fifth floor has none: it was closed with boards (OLDHOLE) long ago
export const OLDHOLE = { x0: -16.66, x1: -14.92, z0: 17.12, z1: 19.0 };
export const holes = f => { const H = FLIGHTS.filter(F => F.f + 1 === f && !(F.k === 'A' && f === 4)).map(F => { const s = F.s, [a, b] = back(s, s.xs, s.z1[0]), [c, d] = back(s, s.end, s.z2[1]); return { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, d), z1: Math.max(b, d) }; }); if (f === 1) H.push({ ...GRAND }); return H; };
const HL = [0, 1, 2, 3, 4, 5, 6].map(holes); export const inHole = (x, z, f) => HL[f].some(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
export const grandY = (x, z) => { const g = GRAND; if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) return null; return LV[1] * (g.z1 - z) / (g.z1 - g.z0); };

// Walls: every room edge, with the space on either side and the openings in it.
export function walls(f) {
  const L = new Map(); const add = (ax, at, a, b) => { let k = null; for (const q of L.keys()) if (q[0] === ax && (Math.abs(+q.slice(1) - at) < .001 || Math.abs(+q.slice(1) - at) < .07 && L.get(q).some(i => i[0] < Math.max(a, b) + 1 && i[1] > Math.min(a, b) - 1))) k = q; /* two lines a few centimetres apart are one wall, but only where they meet */ if (!k) L.set(k = ax + at, []); L.get(k).push([Math.min(a, b), Math.max(a, b)]); };
  const line = (ax, at) => { if (!L.has(ax + at)) L.set(ax + at, []); }; /* the walls of the rooms with a door that were before the lift keep their turn, so that every other room is furnished as it was */
  for (const r of [...FL[f].rooms.filter(r => !r.gone || r === BAYS[f]), B, ...(FL[f].solid || []).map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 }))]) { if (r.gone) { line('x', r.z0); line('x', r.z1); line('z', r.x0); line('z', r.x1); continue; } add('x', r.z0, r.x0, r.x1); add('x', r.z1, r.x0, r.x1); add('z', r.x0, r.z0, r.z1); add('z', r.x1, r.z0, r.z1); }
  if (f === 0) for (let i = 0; i < KPOLY.length; i++) { const [a, b] = KPOLY[i], [c, d] = KPOLY[(i + 1) % KPOLY.length]; if (Math.abs(b - d) < .01) add('x', b, a, c); else add('z', a, b, d); }
  const out = []; for (const [k, iv] of L) {
    const ax = k[0], at = +k.slice(1); const cuts = [...new Set([...iv.flat(), ...(FL[f].walled ?? []).filter(q => q.axis === ax && Math.abs(q.at - at) < .01).map(q => q.seam)].map(v => +v.toFixed(3)))].sort((a, b) => a - b); let cur = null;
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2; if (b - a < .02) { if (cur) cur.b = b; continue; } const on = iv.some(q => q[0] <= m && q[1] >= m); const S = s => ax === 'x' ? spaceAt(m, at + s * .2, f) : spaceAt(at + s * .2, m, f); const n = on ? S(-1) : 0, p = on ? S(1) : 0; if (!on || n === p) { cur = null; continue; } if (cur && cur.n === n && cur.p === p && Math.abs(cur.b - a) < .03 && !FL[f].walled?.some(q => q.axis === ax && Math.abs(q.at - at) < .01 && Math.abs(q.seam - a) < .01)) cur.b = b; else out.push(cur = { ax, at, a, b, n, p, f, doors: [], wins: [] }); }
  }
  const put = (o, key) => { const m = (o.a + o.b) / 2; const w = out.find(w => w.ax === o.axis && Math.abs(w.at - o.at) < .12 && m > w.a - .02 && m < w.b + .02); if (w) { o.wall = w; w[key].push(o); } else console.warn('opening without a wall', FL[f].id, JSON.stringify(o)); return o; };
  const doors = FL[f].doors.map(d => put({ ...d, f, a: Math.min(d.a, d.b), b: Math.max(d.a, d.b) }, 'doors')).filter(d => d.wall); FL[f].windows.forEach(w => put({ ...w }, 'wins')); for (const w of out) { w.doors.sort((a, b) => a.a - b.a); w.wins = w.wins.filter(q => !w.doors.some(d => q.a < d.b + .1 && q.b > d.a - .1)); }
  for (const q of FL[f].walled ?? []) out.find(w => w.ax === q.axis && Math.abs(w.at - q.at) < .01 && q.a > w.a && q.b < w.b).walled = [q]; // a door there was once: the furniture along the wall still leaves room for it
  return { walls: out, doors };
}
export { layout };
