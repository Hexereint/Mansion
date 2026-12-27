// The Central kitchen: long steel work tables in winding rows, a small maze that leads nowhere.
// Laid out on a grid of cells one lane wide. The lanes are a winding tree with a few loops cut into it, so every cell can be
// walked to, but for a few that are only reached by crawling. What stands between two cells is a table that is empty underneath
// ('open': crouch and crawl through), one filled with pots and sacks ('full'), or a stove, a rack, a counter ('block').
import { rng } from '../core/util.js';
import { LV, CH, KPOLY, sid, KIT, spaceAt } from './plan.js';
import { ITEM, PROP, fill } from './props.js';
const NX = 20, NZ = 9, PX = 1.853, PZ = 1.85, X0 = -17.6, Z0 = -5.5; export const DEEP = .75, TOP = .9;
const cx = i => X0 + i * PX, cz = j => Z0 + j * PZ, nx = i => X0 + (i - .5) * PX, nz = j => Z0 + (j - .5) * PZ; // cells; the corners between them
export const PILLARS = [[7, 4], [13, 4], [2, 5], [18, 5]].map(([i, j]) => [nx(i), nz(j)]);
const at = (x, z) => spaceAt(x, z, 0) === sid(0, KIT);
// items: what already stands along the walls, as [x0,z0,x1,z1]. doors: places to keep clear
export function plan(items, doors, seed = 29) {
  const R = rng('kitchen' + seed), hit = (x, z, r) => items.some(q => x > q[0] - r && x < q[2] + r && z > q[1] - r && z < q[3] + r), clear = (x, z, r) => at(x - r, z - r) && at(x + r, z - r) && at(x - r, z + r) && at(x + r, z + r) && !hit(x, z, r);
  const id = (i, j) => j * NX + i, ok = new Set(); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (clear(cx(i), cz(j), .42)) ok.add(id(i, j));
  // edges: between a cell and the next one to the right (0) or to the front (1)
  const E = new Map(); for (const a of ok) { const i = a % NX, j = (a - i) / NX; for (const [k, b, x, z] of [[0, id(i + 1, j), nx(i + 1), cz(j)], [1, id(i, j + 1), cx(i), nz(j + 1)]]) if ((k || i < NX - 1) && ok.has(b) && clear(x, z, .32)) E.set(a * 2 + k, { a, b, k, i, j, x, z, open: false }); }
  const N = new Map([...ok].map(a => [a, []])); for (const e of E.values()) { N.get(e.a).push([e.b, e]); N.get(e.b).push([e.a, e]); }
  // a winding tree: walk on at random until there is no way on, then go back to the last fork
  const start = id(10, 0), seen = new Set([start]), st = [start]; while (st.length) { const a = st.at(-1), L = N.get(a).filter(q => !seen.has(q[0])); if (!L.length) { st.pop(); continue; } const [b, e] = R.pick(L); e.open = true; seen.add(b); st.push(b); }
  const lone = new Set([...ok].filter(a => !seen.has(a)));
  const near = e => doors.some(d => e.x + 1.1 > d[0] && e.x - 1.1 < d[2] && e.z + 1.1 > d[1] && e.z - 1.1 < d[3]); for (const e of E.values()) if (near(e)) e.open = true;
  const far = (a, b) => { const D = new Map([[a, 0]]), q = [a]; for (const c of q) { if (c === b) break; for (const [d, e] of N.get(c)) if (e.open && !D.has(d)) { D.set(d, D.get(c) + 1); q.push(d); } } return D.get(b) ?? 999; };
  const shut = () => [...E.values()].filter(e => !e.open && !e.kind), mix = L => L.map(e => [R(), e]).sort((p, q) => p[0] - q[0]).map(q => q[1]);
  let n = 0; for (const e of mix(shut())) if (n < 15 && far(e.a, e.b) > 11) { e.open = true; n++; }
  // dead ends that are closed with a table: only somebody on their knees gets in
  const sealed = a => { const i = a % NX, j = (a - i) / NX; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = id(i + di, j + dj); if (N.get(a).some(q => q[0] === b)) continue; for (let u = -.9; u <= .91; u += .1) if (clear(cx(i) + di * PX / 2 + dj * u, cz(j) + dj * PZ / 2 + di * u, .2)) return false; } return true; }; // nothing but tables and walls round it
  const ways = a => N.get(a).filter(q => q[1].open), pockets = []; for (const a of mix([...ok])) { const w = ways(a); if (pockets.length < 4 && w.length === 1 && sealed(a) && !near(w[0][1]) && !pockets.some(p => Math.hypot(cx(p % NX) - cx(a % NX), cz(p / NX | 0) - cz(a / NX | 0)) < 4)) { w[0][1].open = false; w[0][1].kind = 'open'; pockets.push(a); } }
  const inP = e => pockets.includes(e.a) || pockets.includes(e.b); n = 0; for (const e of mix(shut())) if (n < 20 && !inP(e) && far(e.a, e.b) > 6) { e.kind = 'open'; n++; }
  n = 0; for (const e of mix(shut())) if (n < 26) { e.kind = 'block'; n++; } for (const e of shut()) e.kind = 'full';
  // from edges to pieces: rows run through the corners, what stands across them stops short
  const W = [...E.values()].filter(e => e.kind), H = new Set(), V = new Set(); for (const e of W) e.k ? H.add(e.i + ',' + (e.j + 1)) : V.add((e.i + 1) + ',' + e.j); const pil = (x, z) => PILLARS.some(p => Math.hypot(p[0] - x, p[1] - z) < .1), D2 = DEEP / 2;
  const grow = (x, z, dx, dz) => { let t = 0; while (t < 1.3 && at(x + dx * (t + .04), z + dz * (t + .04)) && !hit(x + dx * (t + .04), z + dz * (t + .04), 0) && !doors.some(d => x + dx * t > d[0] && x + dx * t < d[2] && z + dz * t > d[1] && z + dz * t < d[3])) t += .04; return t; };
  const P = []; for (const e of W) { let lo, hi, p; if (e.k) { // a row along x
      p = e.z; const end = (i, s) => { const x = nx(i), z = p; if (pil(x, z)) return x - s * .21; const on = H.has((s > 0 ? i : i - 1) + ',' + (e.j + 1)), side = V.has(i + ',' + e.j) || V.has(i + ',' + (e.j + 1)); if (on) return x; if (!at(x + s * .9, z) || hit(x + s * .75, z, .12)) return x + s * grow(x, z, s, 0); return side ? x + s * D2 : x; }; lo = end(e.i, -1); hi = end(e.i + 1, 1); P.push({ ax: 'x', kind: e.kind, e, lo, hi, p, r: [lo, p - D2, hi, p + D2] }); }
    else { p = e.x; const end = (j, s) => { const z = nz(j), x = p; if (pil(x, z)) return z - s * .21; if (H.has(e.i + ',' + j) || H.has((e.i + 1) + ',' + j)) return z - s * D2; if (V.has((e.i + 1) + ',' + (s > 0 ? j : j - 1))) return z; if (!at(x, z + s * .9) || hit(x, z + s * .75, .12)) return z + s * grow(x, z, 0, s); return z; }; lo = end(e.j, -1); hi = end(e.j + 1, 1); P.push({ ax: 'z', kind: e.kind, e, lo, hi, p, r: [p - D2, lo, p + D2, hi] }); } }
  // two of a kind in one line are one long table
  for (const a of P) if (!a.gone && a.kind !== 'block') for (const b of P) if (b !== a && !b.gone && b.ax === a.ax && b.kind === a.kind && Math.abs(b.p - a.p) < .01 && Math.abs(b.lo - a.hi) < .02 && b.hi - a.lo < 4.4) { a.hi = b.hi; a.r[a.ax === 'x' ? 2 : 3] = b.hi; b.gone = 1; break; }
  return { cells: [...ok].filter(a => !lone.has(a)).map(a => ({ id: a, x: cx(a % NX), z: cz(Math.floor(a / NX)), pocket: pockets.includes(a), ways: ways(a).length })), pieces: P.filter(q => !q.gone), edges: E, far };
}
const STEEL = 0xb4b8b8, DARK = 0x7c8080;
// a table of length L along x, its middle at the origin
function table(b, R, c, L, full) {
  const D = DEEP - .04, x1 = L / 2 - .07, z1 = D / 2 - .06, n = Math.max(1, Math.round(L / 1.9)); b.mat('steel', STEEL); b.box(0, TOP - .04, 0, L - .02, .04, D, { b: .006 }); b.mat('steel', DARK); for (const s of [-1, 1]) b.box(0, TOP - .075, s * (D / 2 - .03), L - .1, .035, .02, { b: 0 });
  b.mat('steel', STEEL); for (let i = 0; i <= n; i++) { const x = -x1 + 2 * x1 * i / n, end = i === 0 || i === n; if (!end && !full) { continue; } for (const s of [-1, 1]) { b.cyl(x, .02, s * z1, .019, .019, TOP - .06, 8, { caps: false }); b.cyl(x, 0, s * z1, .034, .024, .022, 8); } if (end) b.tube([x, .17, -z1], [x, .17, z1], .013, .013, 6); }
  if (!full) return; const low = R.chance(.6), y = low ? .2 : 0; if (low) { b.mat('steel', DARK); b.box(0, y - .02, 0, 2 * x1, .02, D - .1, { b: .003 }); }
  // big pots, sacks, tins and boxes, close together
  for (const row of [-1, 1]) for (let x = -x1 + .14 + (row > 0 ? .1 : 0); x < x1 - .1;) { const k = R(), w = R.range(.30, .42); b.push(Math.min(x + w / 2 - .08, x1 - .16), y, row * .15, R() * 6); if (k < .5) { const r = R.range(.13, .175), h = R.range(.24, low ? .46 : .6), m = R.pick([[STEEL, 'steel'], [0xb06a40, 'copper'], [0x4a4a4a, 'castiron']]); b.mat(m[1], m[0]); b.lathe(0, 0, 0, [[0, .002], [r * .96, 0], [r, .012], [r, h], [r * 1.05, h + .004], [r * 1.05, h + .012], [r * .5, h + .035], [0, h + .042]], 11); b.cyl(0, h + .04, 0, .012, .02, .03, 7); for (const s of [-1, 1]) b.path([[s * r, h * .8, -.05], [s * (r + .035), h * .8, -.04], [s * (r + .035), h * .8, .04], [s * r, h * .8, .05]], .007, 5); }
    else if (k < .88) { const s = R.range(.78, 1), q = R() * 9; b.mat('burlap', R.pick([0xb09a70, 0xa08c68, 0x9a8a70])); b.lathe(0, 0, 0, [[0, 0], [.13 * s, 0], [.18 * s, .06 * s], [.19 * s, .2 * s], [.15 * s, .36 * s], [.06, .43 * s], [.04, .45 * s], [.07, .52 * s], [.04, .47 * s]], 10, { smooth: 1, wob: (a, h) => 1 + .05 * Math.sin(a * 2 + q + h * 9) + .04 * Math.sin(a * 5 + h * 23 + q) }); }
    else { b.mat('crate', 0x988a74); b.box(0, 0, 0, .3, R.range(.2, .36), .26, { b: .004 }); }
    b.pop(); x += w; }
}
// where something small can lie on the work tables: near the edge, with nothing in its way, beside a lane that is walked, not crawled to
function tops(s, M) {
  const B = [], O = [], on = new Set(M.cells.filter(a => !a.pocket).map(a => a.id)); for (const g of s.geo.values()) { const p = g.p, I = g.i; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, l = Math.min(p[a + 1], p[b + 1], p[c + 1]), h = Math.max(p[a + 1], p[b + 1], p[c + 1]); if (h > TOP + .003 && l < TOP + .30) B.push([Math.min(p[a], p[b], p[c]), Math.min(p[a + 2], p[b + 2], p[c + 2]), Math.max(p[a], p[b], p[c]), Math.max(p[a + 2], p[b + 2], p[c + 2])]); } }
  for (const e of M.edges.values()) { if (e.open || e.kind === 'block') continue; const X = !e.k, q = M.pieces.find(q => q.kind === e.kind && q.ax === (X ? 'z' : 'x') && Math.abs(q.p - (X ? e.x : e.z)) < .01 && (X ? e.z : e.x) > q.lo && (X ? e.z : e.x) < q.hi); if (!q?.lies) continue;
    for (const [d, a] of [[-1, e.a], [1, e.b]]) { if (!on.has(a)) continue; for (const u of [0, .2, -.2, .4, -.4]) { const m = (X ? e.z : e.x) + u, v = q.p + d * .25, x = X ? v : m, z = X ? m : v, r = .09; if (m < q.lo + .12 || m > q.hi - .12 || Math.hypot(x - q.lies[0], z - q.lies[1]) < .17 || B.some(b => b[0] < x + r && b[2] > x - r && b[1] < z + r && b[3] > z - r)) continue; O.push([x, TOP, z, (X ? 0 : Math.PI / 2) + .5, a]); break; } } }
  return O;
}
export function* build(H, s, R, c, items) {
  const doors = s.doors.map(d => d.wall.ax === 'x' ? [d.a - .1, d.wall.at - 1.05, d.b + .1, d.wall.at + 1.05] : [d.wall.at - 1.05, d.a - .1, d.wall.at + 1.05, d.b + .1]), M = s.maze = plan(items, doors); let n = 0;
  for (const [x, z] of PILLARS) { const b = H.geo(s, x, z); b.mat('tile_white'); b.box(x, 0, z, .42, CH(0), .42, { b: .01 }); H.solidBox(x - .21, z - .21, x + .21, z + .21, 0, 3); }
  for (const q of M.pieces) { yield; const L = q.hi - q.lo, m = (q.lo + q.hi) / 2, x = q.ax === 'x' ? m : q.p, z = q.ax === 'x' ? q.p : m, ry = q.ax === 'x' ? 0 : Math.PI / 2, b = H.geo(s, x, z), D = DEEP / 2; if (L < .12) continue; q.x = x; q.z = z; items.push(q.r); b.push(x, 0, z, ry + (R.chance(.5) ? Math.PI : 0));
    if (q.kind === 'block' && L > 1.05) {
      const F = ['stove', 'rack:kitchen', 'counter:kitchen', 'sink', 'counter:food', 'rack:food', 'counter:tea', 'rack:china'].map(k => k.split(':')).filter(k => PROP[k[0]][0] < L + .01), at0 = R.int(0, 7), [k, w] = F.length ? F[(n++ * 3 + at0) % F.length] : ['']; if (k) { const P = PROP[k]; b.push(0, 0, -P[1] / 2); P[3](b, R, c, w || ''); b.pop(); const rest = (L - P[0]) / 2; if (rest > .03) for (const e of [-1, 1]) { const u = e * (P[0] / 2 + rest / 2); b.mat('steel', DARK); b.box(u, 0, 0, rest - .01, .06, .5, { b: 0 }); b.mat('steel', STEEL); b.box(u, .06, 0, rest - .01, TOP - .06, .6, { b: .006 }); } H.solidBox(...q.r, 0, P[2]); q.tall = P[2]; b.pop(); continue; } }
    const full = q.kind !== 'open'; table(b, R, c, L, full); if (full) H.solidBox(...q.r, 0, TOP); else { H.solidBox(...q.r, TOP - .08, TOP).under = 1; const e = .06, g = q.ax === 'x' ? [[q.lo, q.p - D], [q.lo, q.p + D - e], [q.hi - e, q.p - D], [q.hi - e, q.p + D - e]] : [[q.p - D, q.lo], [q.p + D - e, q.lo], [q.p - D, q.hi - e], [q.p + D - e, q.hi - e]]; for (const [u, v] of g) H.solidBox(u, v, u + e, v + e, 0, TOP); }
    // what lies on it. now and then matches
    const lay = [-1, 1].slice(0, L > 1.5 ? 2 : 1); for (const e of lay) if (R.chance(.55)) { b.push(L > 1.5 ? e * L / 4 : 0, TOP, 0, R.range(-.1, .1)); fill(b, R, R.pick(['kitchen', 'food', 'china', 'kitchen', 'tea']), L * .4, .4, .4, c); b.pop(); }
    { const u = R.range(-.2, .2) * L, v = R.pick([-.24, .24]), w = c.W(b, u, TOP, v); q.lies = [w[0], w[2]]; c.spot(b, u, TOP, v, { from: 'kitchen' }); } b.pop(); }
  s.tops = tops(s, M); yield;
  // in the places one has to crawl to there is always something
  let k = 0; for (const a of M.cells.filter(a => a.pocket)) { const b = H.geo(s, a.x, a.z); b.push(a.x, 0, a.z, 0); c.spot(b, 0, .004, 0, { loot: k++ % 3 === 1 ? 'candle' : 'matches', id: 'pocket:' + k }); b.pop(); }
  for (const [x, pz] of [[-11.5, 1.4], [11.5, 1.4], [0, 1.9], [-11.5, -1.6], [11.5, -1.6]]) { yield; const b = H.geo(s, x, pz); b.push(x, 2.05, pz); b.mat('metal', 0x3a3a38); for (const z of [-.3, .3]) b.tube([-1.7, 0, z], [1.7, 0, z], .015, .015, 6); for (const [a, z] of [[-1.6, -.3], [1.6, -.3], [-1.6, .3], [1.6, .3]]) b.tube([a, 0, z], [a, 1.05, z], .006, .006, 4); for (let i = 0; i < 11; i++) { const a = -1.5 + i * .3, r = R.range(.08, .13), z = i % 2 ? .3 : -.3; b.mat('metal', R.pick([0xb06838, 0x4a4a48, 0x8a8a84])); b.tube([a, 0, z], [a, -.2, z], .006, .008, 4); b.push(a, -.2 - r, z, R() * 3, Math.PI / 2); b.lathe(0, -.03, 0, [[0, 0], [r * .9, 0], [r, .06], [r * .95, .06], [r * .85, .01], [0, .01]], 12); b.pop(); } b.pop(); }
}
