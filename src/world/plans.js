// An old floor plan at every way into a stairwell: printed, faded and stained, behind a thin iron frame that is bolted to the wall. It
// always shows the floor it hangs on, with ahead at the top, and a brass pin where one stands. It can be looked at from close by, and
// not taken. tools/bake/plans.py draws them out of data/layout.json; names of rooms that hold a key are worn away on all of them.
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { LV, T } from './plan.js';
import * as THREE from 'three';
// the paper, and how high its middle hangs: clear of the light switch
const W = .54, H0 = .59, MID = 1.655, RIM = .026;
// where a place in the house is on the paper, from its middle, as parts of its width and its height (plans.py: W, H, TOP, M, K)
export const onPlan = (x, z) => [-x * 25 / 1024, (104 + (19.6 - z) * 25) / 1120 - .5];
export class Plans {
  constructor(H) { this.H = H; this.all = []; }
  // called when a corridor has its furniture and its switch: as near to the way in as there is bare wall
  *put(s) {
    const H = this.H; for (const d of s.doors) { const o = d.spaces.map(i => H.S(i)).find(q => q?.stair && !q.lift); if (!o || this.all.some(p => p.d === d)) continue; yield; const w = d.wall, tri = yield* H.switches.solid(s, LV[s.f] + MID - H0 / 2 - RIM - .015, LV[s.f] + MID + H0 / 2 + RIM + .02), C = []; for (const [e, k] of [['a', -1], ['b', 1]]) for (let v = .14; v < 2.2; v += .04) C.push([v, d[e] + k * (v + W / 2 + RIM)]);
      C.sort((a, b) => a[0] - b[0]); const sg = w.p === s.id ? 1 : -1, q = C.find(([, u]) => this.fits(s, w, sg, u, tri)); if (q) this.hang(s, d, o, w, sg, q[1]); else console.warn('no wall for a floor plan', s.f, o.name); }
  }
  fits(s, w, sg, u, tri) {
    const H = this.H, y = LV[s.f], f = T / 2, h = W / 2 + RIM + .015, at = (u, v) => w.ax === 'x' ? [u, w.at + sg * v] : [w.at + sg * v, u]; if (u - h < w.a + f || u + h > w.b - f || [...w.doors, ...w.wins].some(d => u + h > d.a - .1 && u - h < d.b + .1)) return false; for (const e of [-h, 0, h]) if (H.idAt(...at(u + e, f + .12), y) !== s.id) return false;
    const p = at(u - h, f + .006), q = at(u + h, f + .30), x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), z0 = Math.min(p[1], q[1]), z1 = Math.max(p[1], q[1]); for (let i = 0; i < tri.length; i += 4) if (tri[i] < x1 && tri[i + 1] > x0 && tri[i + 2] < z1 && tri[i + 3] > z0) return false;
    return [.55, .75, .95, 1.2].some(v => [0, .2, -.2, .4, -.4].some(e => { const c = at(u + e, f + v); return H.idAt(...c, y) === s.id && !H.hits(...c, y, .29) && Math.abs((H.floorAt(...c, y) ?? 9) - y) < .05; }));
  }
  hang(s, d, stair, w, sg, u) {
    const X = w.ax === 'x', f = T / 2 + .001, x = X ? u : w.at + sg * f, z = X ? w.at + sg * f : u, y = LV[s.f] + MID, ry = X ? (sg > 0 ? 0 : Math.PI) : sg * Math.PI / 2, b = new Geo(s.id), a = W / 2, h = H0 / 2; b.push(x, y, z, ry);
    b.mat('castiron', 0x5a5650); b.box(0, -h - RIM, .003, W + RIM * 2, H0 + RIM * 2, .006, { b: .001 }); b.mat('pl_' + s.f); b.quad([-a, -h, .0072], [a, -h, .0072], [a, h, .0072], [-a, h, .0072], [[0, 1], [1, 1], [1, 0], [0, 0]]);
    b.mat('castiron', 0x6a655e); for (const e of [-1, 1]) { b.box(e * (a + RIM / 2 - .003), -h - RIM, .008, RIM + .006, H0 + RIM * 2, .009, { b: .002 }); b.box(0, e * (h + RIM / 2 - .003) - RIM / 2 - .003, .008, W, RIM + .006, .009, { b: .002 }); }
    for (const e of [-1, 1]) for (const g of [-1, 1]) { b.push(e * (a + RIM * .5), g * (h + RIM * .5), .012, 0, Math.PI / 2); b.mat('rust', 0xa08468); b.lathe(0, 0, 0, [[.0125, 0], [.0125, .002], [.0105, .003], [.0105, .009], [.0085, .011], [0, .011]], 6); b.pop(); }
    const m = onPlan(d.x, d.z - .7); b.push(m[0] * W, -m[1] * H0, .0074, 0, Math.PI / 2); b.mat('brass', 0xd8b060); b.lathe(0, 0, 0, [[.0058, 0], [.0054, .002], [.0030, .0038], [0, .0042]], 12); b.pop(); b.pop();
    const g = b.mesh(MAT.std, { cast: false }); g.updateMatrixWorld(); s.g.add(g); const p = new THREE.Vector3(x + Math.sin(ry) * .02, y, z + Math.cos(ry) * .02), e = { f: s.f, d, stair: stair.name, p, ry, at: m, mesh: g, u }; this.all.push(e);
    this.H.T.push({ sp: [s.id], p, r: 1.8, a: .86, plan: e, label: 'Look at the floor plan', act: () => this.H.notes.look(e) });
  }
}
