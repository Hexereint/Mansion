// The wallpaper: from every wall to the next the pattern runs on, round the corners too. Each way round a room may miss once, where it closes.
import { open } from './lib.mjs';
const T = await open({ w: 320, h: 180, port: 5591 }); let bad = 0; const check = (what, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + JSON.stringify(more))); if (!ok) bad = 1; };
const r = await T.page.evaluate(() => {
  const H = __game.house, o = { faces: 0, joints: 0, miss: 0, rings: 0, jump: [], flat: [], none: 0 }; 
  for (const f in H.wallsBy) { const F = []; for (const w of H.wallsBy[f]) for (const s of [-1, 1]) if (s < 0 ? w.n : w.p) { const q = w.paper?.[s]; if (!q || !Number.isFinite(q.off)) { o.none++; continue; } const id = s < 0 ? w.n : w.p, [a, b] = q.d > 0 ? [w.a, w.b] : [w.b, w.a], P = v => w.ax === 'x' ? [v, w.at] : [w.at, v]; F.push({ w, s, id, d: q.d, off: q.off, p: w.at + s * .07, a: P(a), b: P(b) }); }
    o.faces += F.length; const out = new Map(), miss = new Set();
    for (const A of F) { const N = F.filter(B => B !== A && B.id === A.id && Math.hypot(A.b[0] - B.a[0], A.b[1] - B.a[1]) < .14); const t = B => B.w.ax === A.w.ax ? 1 : B.d === A.s ? 0 : 2; const B = N.sort((x, y) => t(x) - t(y))[0]; if (!B) continue; o.joints++; out.set(A, B); const same = A.w.ax === B.w.ax, u = A.d * (same ? (A.w.ax === 'x' ? A.b[0] : A.b[1]) : B.p) + A.off, v = B.d * (same ? (A.w.ax === 'x' ? A.b[0] : A.b[1]) : A.p) + B.off, e = Math.abs((((u - v) % 1.6) + 2.4) % 1.6 - .8); if (e > .001) { miss.add(A); if (same && Math.abs(A.p - B.p) < .01) o.flat.push([f, A.id, A.b]); } }
    const seen = new Set(); for (const A of F) { if (seen.has(A)) continue; let n = 0, k = 0, q = A; while (q && !seen.has(q)) { seen.add(q); n++; if (miss.has(q)) k++; q = out.get(q); } if (n > 1) { o.rings++; if (k > 1) o.jump.push([f, A.id, n, k]); } } o.miss += miss.size; }
  return o; });
console.log('     ' + JSON.stringify({ ...r, jump: r.jump.length, flat: r.flat.length })); check('every face of every wall knows where its paper begins', !r.none && r.faces > 200, r.none); check('no way round a room misses more than once', !r.jump.length, r.jump); check('and never in the middle of a flat wall', !r.flat.length, r.flat);
await T.close(); process.exit(bad);
