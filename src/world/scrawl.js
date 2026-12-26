// What Kev's friend wrote and drew on doors: words in thick marker across the doors of the lift (data/notes.json, their strokes are in
// data/scrawls.json), and a line of chalk across every door of a room they had searched. A line means that nothing is in there, so it is
// only drawn where that is true in this game too. None of it can be taken, rubbed out or used, and nothing on the screen speaks of it.
import * as THREE from 'three';
import data from '../../data/scrawls.json';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { split } from '../gfx/surface.js';
import { rng } from '../core/util.js';
import { DOOR } from './plan.js';
import { deal } from '../game/deal.js';
// The searched rooms. Each has one door, on a corridor, and holds nothing that is ever of use, in a drawer or under a bed neither
// (tests/marks.mjs looks). A key to a supply room may lie in some of them: in those games they were not searched
export const SEARCHED = [
  '1:Laundry', '1:Boot room', '1:Cold store', '1.5:Sun parlour', '1.5:Drawing room', '1.5:Gallery', '1.5:Sewing store', '2:Linen store', '2:Trunk room', '2:Ironing room', '2:Prayer nook', '2:Toy room', '2:Cot store',
  '3:Fur store', '3:Trunk store', '3:Rug room', '3:Saddle room', '3:Weaving room', '3:Storage', '4:Dust room', '4:Film room', '4:Cage room'];
// how far the hand shook, on each floor. On the sixth there are no lines any more
const SHAKE = [.0015, .004, .012, .026, .05];
// white chalk; on the white doors of the third floor it takes the red
const WHITE = [1, .985, .93], RED = [.68, .15, .11];
const wear = b => split(b, { door: 1, dynamic: true, lit: MAT.std });
export class Scrawl {
  constructor(H) { this.H = H; this.lines = []; }
  put(leaf, b, w) { const m = wear(b); m.traverse(e => { e.castShadow = false; }); this.H.sided(m, w); leaf.add(m); return m; }
  // both leaves of the lift's door on one floor. x runs across the door as whoever stands before it sees it, 0 in the middle
  lift(d) {
    const N = data.find(n => n.floor === d.f); if (!N) return; const len = d.wd / 2, pen = N.pen / 2, B = d.leaves.map(() => { const b = new Geo(-1); b.mat('ink', 0x07070c); return b; });
    // the sheet of a leaf lies deeper than the strips riveted on it: lift.js, leaf()
    const deep = (x, y) => (y < .163 || y > 1.965 || Math.abs(x - .034) < .026 || Math.abs(x - len + .030) < .026 ? .0215 : .0170) + .0009;
    for (const l of N.lines) { const P = []; for (let i = 0; i < l.length; i += 2) P.push([l[i] / 1e4, l[i + 1] / 1e4]);
      const at = i => { const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], q = Math.hypot(dx, dy) || 1; return [p, [-dy / q * pen, dx / q * pen]]; };
      const quad = (...q) => { const s = (q[0][0] + q[2][0]) / 2 < 0 ? 0 : 1, k = s ? -1 : 1, b = B[s], L = q.map(([x, y]) => { const u = len + k * x; return [u, y, k * deep(u, y)]; }); b.quad(...L, null, [0, 0, k]); }, round = ([x, y]) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, c = Math.cos(a), e = Math.sin(a), o = Math.PI / 4, c2 = Math.cos(a + o), e2 = Math.sin(a + o); quad([x - c * pen, y - e * pen], [x - c2 * pen, y - e2 * pen], [x + c * pen, y + e * pen], [x + c2 * pen, y + e2 * pen]); } };
      round(P[0]); if (P.length > 1) round(P[P.length - 1]); for (let i = 0; i < P.length - 1; i++) { const [p, n] = at(i), [r, m] = at(i + 1); quad([p[0] - n[0], p[1] - n[1]], [r[0] - m[0], r[1] - m[1]], [r[0] + m[0], r[1] + m[1]], [p[0] + n[0], p[1] + n[1]]); } }
    d.leaves.forEach((m, i) => { if (B[i].nv) this.put(m, B[i], d.wall); }); d.scrawl = N.text;
  }
  // a line of chalk across an ordinary door, on the side of the corridor. It skips where the panels lie back
  chalk(d) {
    if (d.arch || d.lift) return; const S = d.spaces.map(i => this.H.S(i)), s = S.find(s => s && !s.hall); if (!s || !SEARCHED.includes(s.key)) return;
    const m = d.leaves[0], W = m.userData.len, R = rng('chalk' + s.key), a = m.userData.p0, side = Math.sign(d.wall.ax === 'x' ? Math.cos(a) : Math.sin(a)) * (S[1]?.hall ? 1 : -1), b = new Geo(-1), T = d.f === 2 ? RED : WHITE, k = SHAKE[d.f], x0 = .06 + R() * .05, x1 = W - .05 - R() * .06, y0 = 1.40 + R.range(-.05, .05), y1 = y0 + R.range(-.07, .11), f = [R() * 6, R() * 6, R() * 6];
    const deep = (x, y) => (x < .121 || x > W - .109 || y > .92 && y < 1.06 || y > DOOR - .12 || W > .82 && Math.abs(x - W / 2) < .045 ? .0211 : .0090) + .0008, n = Math.round((x1 - x0) / .0028);
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + .010 * Math.sin(t * 3 + f[0]) + k * (.55 * Math.sin(t * 31 + f[1]) + .45 * Math.sin(t * 73 + f[2]) * Math.sin(t * 9) + .25 * Math.sin(t * 140 + f[0])), z = deep(x, y);
      const soft = Math.abs(deep(x + .006, y) - deep(x - .006, y)) > .001 ? .2 : .9; for (let j = 0; j < 3; j++) { if (!R.chance(soft)) continue; const v = 1 - Math.abs(j - 1) * .22, c = Math.round(R.range(.72, 1) * 226 * v); b.mat('ink', c * T[0] << 16 | (c * T[1] | 0) << 8 | (c * T[2] | 0)); const w = R.range(.0012, .0030), h = R.range(.0012, .0034), u = x + R.range(-.002, .002), q = y + (j - 1) * .0040 + R.range(-.0016, .0016), e = R.range(-.001, .001); b.quad(...[[u - side * w, q - h + e], [u + side * w, q - h - e], [u + side * w, q + h + e], [u - side * w, q + h - e]].map(([x, y]) => [x, y, side * z]), null, [0, 0, side]); } }
    const g = this.put(m, b, d.wall); this.lines.push({ d, g, key: s.key, side }); g.visible = false;
  }
  reset(S) { const K = Object.values(deal(S.seed, this.H.g.bal.characters[S.id]?.torch.kind === 'crank').keys); for (const l of this.lines) l.g.visible = !K.includes(l.key); }
}
