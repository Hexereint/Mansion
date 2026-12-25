// Works out how the heaps that block the way lie: npx vite build && node tools/bake/piles.mjs [heap ...]. Writes data/piles.json; build again after it.
// Every piece is let down on a map of heights until it touches. If its middle isn't above what carries it, it tips over, a degree at a time,
// until it is. What still doesn't lie is thrown away and another one tried.
import fs from 'node:fs'; import { open } from '../../tests/lib.mjs';
const g = await open({ port: 4779 }), only = process.argv.slice(2), out = JSON.parse(fs.readFileSync('data/piles.json', 'utf8'));
await g.page.evaluate(() => { const G = __game; G.S = G.fresh('rationalist'); G.house.reset(G.S); });
const list = await g.page.evaluate(() => { const H = __game.house, L = []; for (const s of H.sp.values()) if (s.name !== 'Central kitchen') for (const p of __bake.heaps(s.f, s.name)) L.push([s.id, p.id]); return L; });
for (const [sid, id] of list) {
  if (only.length && !only.includes(id)) continue; const t = Date.now();
  const r = await g.page.evaluate(([sid, id]) => {
    const { heaps, piece, heapGeo, Geo, PROP } = __bake, H = __game.house, s = H.S(sid), p = heaps(s.f, s.name).find(q => q.id === id), [x0, z0, x1, z1] = p.r, C = .03, W = Math.ceil((x1 - x0) / C), D = Math.ceil((z1 - z0) / C), LY = [0, 3.4, 6.5, 9.6, 12.7, 15.8][s.f];
    let h32 = 7; for (const c of id) h32 = Math.imul(h32 ^ c.charCodeAt(0), 16777619); const R = () => { h32 = Math.imul(h32 ^ h32 >>> 15, 2246822519) + 1 | 0; return ((h32 ^ h32 >>> 13) >>> 0) / 4294967296; }, rr = (a, b) => a + (b - a) * R(), pick = l => l[R() * l.length | 0];
    const B = new Float32Array(W * D), T = new Float32Array(W * D); for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) T[j * W + i] = B[j * W + i] = p.base(x0 + (i + .5) * C, z0 + (j + .5) * C);
    // a piece as a cloud of points about its own middle, a point in every 2 cm of its surface
    const cloud = (n, k, seed) => {
      const b = new Geo(sid); b.fine = H.geo(s, (x0 + x1) / 2, (z0 + z1) / 2).fine; heapGeo(H, s, b); piece(b, [n, k, seed, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]); const P = b.p, I = b.i, seen = new Map(); let mx = 0, my = 0, mz = 0, A = 0;
      for (let t = 0; t < I.length; t += 3) { const [a, c, e] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], v = [P[e] - P[a], P[e + 1] - P[a + 1], P[e + 2] - P[a + 2]], ar = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2, m = Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v)) / .018), w = ar || 1e-9; mx += (P[a] + (u[0] + v[0]) / 3) * w; my += (P[a + 1] + (u[1] + v[1]) / 3) * w; mz += (P[a + 2] + (u[2] + v[2]) / 3) * w; A += w;
        for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const q = [0, 1, 2].map(z => P[a + z] + u[z] * i / m + v[z] * j / m), key = q.map(z => Math.round(z / .02)).join(); if (!seen.has(key)) seen.set(key, q); } }
      const o = [mx / A, my / A, mz / A]; return { o, q: [...seen.values()].map(q => [q[0] - o[0], q[1] - o[1], q[2] - o[2]]) };
    };
    const mul = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[c * 3 + k] = a[k] * b[c * 3] + a[3 + k] * b[c * 3 + 1] + a[6 + k] * b[c * 3 + 2]; return o; };
    const axis = (x, y, z, a) => { const c = Math.cos(a), n = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y + n * z, t * x * z - n * y, t * x * y - n * z, t * y * y + c, t * y * z + n * x, t * x * z + n * y, t * y * z - n * x, t * z * z + c]; };
    // let down: where its middle ends up, what it touches, or null if it leaves the box
    const drop = (q, M, cx, cz) => {
      const N = q.length, X = new Int32Array(N), Y = new Float32Array(N); let dy = -1e9, hi = -1e9; for (let i = 0; i < N; i++) { const [a, b, c] = q[i], x = M[0] * a + M[3] * b + M[6] * c + cx, y = M[1] * a + M[4] * b + M[7] * c, z = M[2] * a + M[5] * b + M[8] * c + cz, u = Math.floor((x - x0) / C), v = Math.floor((z - z0) / C); if (u < 0 || v < 0 || u >= W || v >= D) return null; X[i] = v * W + u; Y[i] = y; dy = Math.max(dy, T[X[i]] - y); hi = Math.max(hi, y); }
      const S = new Set(); for (let i = 0; i < N; i++) if (Y[i] + dy - T[X[i]] < .012) S.add(X[i]); return { y: dy, hi: hi + dy, X, Y, S: [...S].map(k => [x0 + (k % W + .5) * C, z0 + ((k / W | 0) + .5) * C]) };
    };
    const hull = P => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = L => { const o = []; for (const q of L) { while (o.length > 1 && cr(o.at(-2), o.at(-1), q) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return P.length < 3 ? P : [...h(P), ...h([...P].reverse())]; };
    // how far the middle hangs over what carries it, and from which point of that
    const over = (S, x, z) => { const h = hull(S); let inside = h.length > 2, best = [1e9, 0, 0]; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], ex = b[0] - a[0], ez = b[1] - a[1], l = ex * ex + ez * ez || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l)), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(x - px, z - pz); if (ex * (z - a[1]) - ez * (x - a[0]) < 0) inside = false; if (d < best[0]) best = [d, px, pz]; } return inside ? [0, x, z] : best; };
    const settle = (q, M, cx, cz, tol) => { for (let n = 0; n < 75; n++) { const r = drop(q, M, cx, cz); if (!r) return null; const [d, px, pz] = over(r.S, cx, cz); if (d < tol) return { ...r, M, cx, cz, n }; const l = d || 1, ax = (cz - pz) / l, az = -(cx - px) / l, a = axis(ax, 0, az, Math.PI / 180 * 1.2), y0 = 0; M = mul(a, M); /* turns about the edge it tips over: the middle moves out and down */ const lift = Math.min(.5, Math.max(.05, r.y - Math.min(...r.S.map(s => T[Math.floor((s[1] - z0) / C) * W + Math.floor((s[0] - x0) / C)])))); cx += (cx - px) / l * lift * .021; cz += (cz - pz) / l * lift * .021; } return null; };
    const along = x1 - x0 >= z1 - z0, sides = [0, Math.PI], face = () => (along ? 0 : Math.PI / 2) + pick(sides), LOW = [['wardrobe'], ['crates'], ['crate1', '.62'], ['bookcase'], ['crates'], ['cartons'], ['trunk'], ['crate1', '.7'], ['chest'], ['barrel']], MID = [['crate1', '.62'], ['crate1', '.5'], ['crates'], ['trunk'], ['carton1'], ['suitcases'], ['cartons'], ['crate1', '.7'], ['barrel'], ['chair']], HIGH = [['crate1', '.5'], ['carton1'], ['chair'], ['chair'], ['crate1', '.42'], ['suitcases'], ['chair'], ['carton1']];
    const got = [], count = {}; let miss = 0; const put = (n, k, seed, r, o) => { for (let i = 0; i < r.X.length; i++) T[r.X[i]] = Math.max(T[r.X[i]], r.Y[i] + r.y); const M = r.M, m = [...M, r.cx - (M[0] * o[0] + M[3] * o[1] + M[6] * o[2]), r.y - (M[1] * o[0] + M[4] * o[1] + M[7] * o[2]), r.cz - (M[2] * o[0] + M[5] * o[1] + M[8] * o[2])]; got.push([n, k, seed, ...m.map(v => +v.toFixed(4))]); count[n] = (count[n] || 0) + 1; };
    // the height along the way across, in stretches of 15 cm: the highest thing on each
    const L = along ? W : D, K = along ? D : W, bins = Math.floor(L * C / .15), prof = () => Array.from({ length: bins }, (_, i) => { let m = -9; for (let a = Math.floor(i * L / bins); a < Math.floor((i + 1) * L / bins); a++) for (let b = 0; b < K; b++) { const c = along ? b * W + a : a * W + b; m = Math.max(m, T[c] - B[c]); } return m; });
    for (let turn = 0; turn < 60 && miss < 8; turn++) {
      const f = prof(); if (f.filter(v => v > p.h - .35).length > bins * .94) break; const need = f.map((v, i) => [v + R() * .35, i]).sort((a, b) => a[0] - b[0])[0][1], lowest = f[need]; let best = null;
      for (let t = 0; t < 26; t++) {
        const list = lowest < .25 ? LOW : lowest < p.h - .9 ? MID : HIGH, [n, k = ''] = pick(list), P = PROP[n]; if (count[n] >= ({ wardrobe: 1 + (L * C > 3), bookcase: 1, barrel: 2, chest: 1, cartons: 2, suitcases: 2, crates: 3 }[n] ?? 9)) continue; if (n === 'wardrobe' && p.top - LY < 2.2) continue; const seed = id + turn + '.' + t, c = cloud(n, k, seed);
        for (let q = 0; q < 5; q++) {
          const a = (need + rr(-1.5, 2.5)) / bins * L * C, v = rr(.15, .85) * K * C, cx = along ? x0 + a : x0 + v, cz = along ? z0 + v : z0 + a; let M = axis(0, 1, 0, /wardrobe|bookcase/.test(n) ? face() + rr(-.05, .05) : face() + (R() < .3 ? Math.PI / 2 : 0) + rr(-.28, .28)); if (n === 'chair') M = mul(M, pick([axis(1, 0, 0, 0), axis(1, 0, 0, -Math.PI / 2), axis(0, 0, 1, Math.PI / 2), axis(1, 0, 0, Math.PI), axis(1, 0, 0, .5)])); else if (/trunk|carton1|crate1|barrel/.test(n) && R() < .15) M = mul(M, axis(0, 0, 1, Math.PI / 2));
          const r = settle(c.q, M, cx, cz, /chair/.test(n) ? .02 : .005); if (!r || r.hi > p.top - .05) continue; const lean = Math.acos(Math.max(-1, Math.min(1, r.M[4]))); if (/wardrobe|bookcase|crates|cartons|suitcases/.test(n) && lean > .22) continue; const s = r.y + r.n * .004 + (n === 'chair' ? .1 : 0) + R() * .12 - (lowest < .25 && /wardrobe|bookcase/.test(n) ? .7 : 0); if (!best || s < best.s) best = { s, n, k, seed, r, o: c.o };
        }
      }
      if (!best) { miss++; continue; } put(best.n, best.k, best.seed, best.r, best.o);
    }
    // loose boards lie across it or lean on it
    let boards = 0; for (let t = 0; t < 120 && boards < 3 + L * C * 1.2; t++) { const seed = id + 'b' + t, k = pick(['1.0', '1.3', '1.5']), c = cloud('plank1', k, seed), a = rr(.15, .85) * L * C, v = rr(.1, .9) * K * C; const M = mul(axis(0, 1, 0, face() + rr(-.5, .5)), axis(0, 0, 1, rr(-1.1, 1.1))), r = settle(c.q, M, along ? x0 + a : x0 + v, along ? z0 + v : z0 + a, .012); if (!r || r.hi > p.top - .03) continue; put('plank1', k, seed, r, c.o); boards++; }
    const f = prof(); return { got, low: Math.min(...f), mean: f.reduce((a, b) => a + b, 0) / f.length, count };
  }, [sid, id]);
  out[id] = r.got; console.log(id, r.got.length, 'pieces, lowest', r.low.toFixed(2), 'mean', r.mean.toFixed(2), JSON.stringify(r.count), ((Date.now() - t) / 1000).toFixed(0) + ' s');
}
console.log(g.errors.slice(0, 3)); fs.writeFileSync('data/piles.json', JSON.stringify(out).replace(/\],\[/g, '],\n[')); await g.close(); process.exit(0);
