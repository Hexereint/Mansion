// Every flight of stairs that can be used, up and down: walked by hand rather than along a worked out route, starting off to one side
// and at an angle. Then the same walk at the flights that are blocked for good, and at the grilles while they are shut.
import { open } from './lib.mjs'; import fs from 'node:fs';
const t = await open({ w: 320, h: 180, port: 4186 }); await t.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') }); let bad = 0; const check = (n, ok, v = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, v === '' ? '' : ' (' + JSON.stringify(v).slice(0, 600) + ')'); if (!ok) bad++; };
const r = await t.page.evaluate(() => {
  const g = __game, H = g.house, P = g.player, LV = [0, 3.4, 6.5, 9.6, 12.7, 15.8], o = { n: 0, m: 0, up: [], down: [], passed: [] }; g.begin('stranger'); T.wait(3); g.drive.parked(); g.mode = 'foot'; T.furnish();
  const W = (yaw, s) => { P.yaw = yaw; P.pitch = 0; T.hold('KeyW', s); }, open = k => { for (const e of H.locks.all) { e.t = e.k = k; H.locks.place(e); } };
  // where the foot of the steps is, which way they start, and the two lanes: first up to the landing, then on to the floor above
  const E = Math.PI / 2, A = { x: -13.4, f: E }, C = { x: 13.4, f: -E }, A2 = { x: -17.9, f: -E }, B = { z: -9.35, f: 0 };
  const walk = (s, from, to, off, a) => { const up = to > from, lane = up ? off : -off, y = LV[from]; let x, z, side; if (s === B) { x = -2.8 - lane; z = s.z; side = up ? -E : E; } else { x = s.x; z = 16.85 - lane; side = up ? Math.PI : 0; } if (H.hits(x, z, y, .27)) return null; P.put(x, z, y, 0); P.space = H.idAt(x, z, y); W(s.f + a, 3); W(side, 1.3); W(s.f + Math.PI, 3.4); return [+P.p.x.toFixed(2), +P.p.y.toFixed(2), +P.p.z.toFixed(2)]; };
  open(1); const good = [['C', C, 0], ['C', C, 1], ['A', A, 2], ['A', A2, 4], ...[0, 1, 2, 3, 4].map(f => ['B', B, f])];
  for (const [k, s, f] of good) for (const off of k === 'B' ? [.75, .95, 1.15] : [.8, 1.1, 1.35, 1.55]) for (const a of [-.3, 0, .3]) for (const [p, q, l] of [[f, f + 1, o.up], [f + 1, f, o.down]]) { const e = walk(s, p, q, off, a); o.n++; if (!e || Math.abs(e[1] - LV[q]) > .1) l.push([k, p, q, off, a, e]); }
  // in through the opening from the hall, then at the steps on either side, at all angles, and wherever that leads
  const push = (L, l) => { for (const [k, f] of l) for (const dx of [-.6, -.2, .2, .6]) for (const a of [-.5, -.2, 0, .2, .5]) for (const s of [-1, 1]) { const x = (k === 'C' ? 13.4 : f < 4 ? -13.4 : -17.9) + dx, z = 14; if (H.hits(x, z, LV[f], .27)) continue; P.put(x, z, LV[f], 0); P.space = H.idAt(x, z, LV[f]); W(Math.PI + a, 1.6); W(s * E + a, 2.5); W(Math.PI, 1.3); W(s * E - a, 2.5); W(0, 1.3); W(-s * E, 3); o.m++; const d = P.p.y - LV[f], down = k === 'A' && f === 3 || k === 'C' && f === 1; /* the way back down is free there */ if (d > 1.2 || d < -1.2 && !down) L.push([k, f, dx, a, s, ...P.p.toArray().map(v => +v.toFixed(2))]); } };
  open(0); push(o.passed, [['A', 0], ['A', 1], ['A', 2], ['A', 3], ['A', 4], ['C', 1], ['C', 3], ['C', 4]]); return o;
});
check('stairs A, B and C can be climbed from anywhere in front of them', !r.up.length && r.n > 150, r.up.length ? r.up : r.n / 2); check('and walked down again', !r.down.length, r.down.length ? r.down : r.n / 2);
check('nobody gets past the furniture, the broken steps and the shut grilles', !r.passed.length && r.m > 100, r.passed.length ? r.passed : r.m);
await t.close(); process.exit(bad ? 1 : 0);
