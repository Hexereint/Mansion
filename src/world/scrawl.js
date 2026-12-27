// What Kev's friend wrote in thick marker on the wall right beside the lift (data/notes.json, the strokes are in data/scrawls.json). It
// cannot be taken, rubbed out or used, and nothing on the screen speaks of it.
import * as THREE from 'three';
import data from '../../data/scrawls.json';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { split } from '../gfx/surface.js';
import { LV, T } from './plan.js';
export class Scrawl {
  constructor(H) { this.H = H; }
  // on the wall to the left of the lift, on the side of the corridor. x runs along it as whoever stands before it sees it
  lift(d, hall) {
    const N = data.find(n => n.floor === d.f); if (!N) return; const pen = N.pen / 2, z = d.wall.at + T / 2 + .0016, y0 = LV[d.f], b = new Geo(hall.id); b.mat('ink', 0x07070c); const q4 = (...q) => b.quad(...q.map(([x, y]) => [N.at + x, y0 + y, z]), null, [0, 0, 1]);
    for (const l of N.lines) { const P = []; for (let i = 0; i < l.length; i += 2) P.push([l[i] / 1e4, l[i + 1] / 1e4]);
      const at = i => { const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], q = Math.hypot(dx, dy) || 1; return [p, [-dy / q * pen, dx / q * pen]]; };
      const round = ([x, y]) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, c = Math.cos(a), e = Math.sin(a), o = Math.PI / 4, c2 = Math.cos(a + o), e2 = Math.sin(a + o); q4([x - c * pen, y - e * pen], [x - c2 * pen, y - e2 * pen], [x + c * pen, y + e * pen], [x + c2 * pen, y + e2 * pen]); } };
      round(P[0]); if (P.length > 1) round(P[P.length - 1]); for (let i = 0; i < P.length - 1; i++) { const [p, n] = at(i), [r, m] = at(i + 1); q4([p[0] - n[0], p[1] - n[1]], [r[0] - m[0], r[1] - m[1]], [r[0] + m[0], r[1] + m[1]], [p[0] + n[0], p[1] + n[1]]); } }
    const m = split(b, { cast: false, lit: MAT.std }); m.updateMatrixWorld(); hall.g.add(m); d.scrawl = N.text; d.words = m;
  }
}
