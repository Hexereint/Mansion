// A light switch in every room, on the wall beside a door: an old round one, a brass dome with a little lever. It can be flipped,
// it clicks, and nothing happens, because the house has no power. Once there is some, three rooms in ten have light (power.js).
// data/switches.json can name some that always work.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { damp } from '../core/util.js';
import { LV, T, FL } from './plan.js';
import LIST from '../../data/switches.json';
const HIGH = 1.22, REACH = .27, OFF = -.5;
export const switchId = s => s.key ?? `${FL[s.f].id}:${s.name}`;
export class Switches {
  constructor(H) { this.H = H; this.g = H.g; this.all = new Map(); this.moving = new Set(); this.works = new Set(LIST.working); }
  // called once a room has its furniture, before that is handed over: looks for a bare bit of wall and leaves the switch there
  *put(s) {
    const id = switchId(s), at = yield* this.find(s); if (this.all.has(id) || !at) return; const H = this.H, { x, z, ry } = at, y = LV[s.f] + HIGH, b = H.geo(s, x, z);
    b.push(x, y, z, ry); b.push(0, 0, 0, 0, Math.PI / 2); b.mat('wood_dark', 0xb0a498); b.lathe(0, 0, 0, [[.046, 0], [.046, .010], [.042, .014], [0, .014]], 28); b.mat('brass', 0xd8cdb0); b.lathe(0, .014, 0, [[.033, 0], [.033, .004], [.029, .012], [.020, .017], [.011, .019], [.0105, .024], [.0075, .025], [.007, .018]], 28); b.pop(); b.pop();
    const q = new Geo(s.id); q.mat('brass', 0xe4dac0); q.push(0, 0, 0, 0, Math.PI / 2, 0, 1.35); q.lathe(0, 0, 0, [[.0032, 0], [.0036, .012], [.0058, .019], [.0066, .024], [.0054, .029], [0, .031]], 14); q.pop(); const m = q.mesh(MAT.std, { dynamic: true, cast: false }); m.rotation.order = 'YXZ'; m.position.set(x + Math.sin(ry) * .030, y, z + Math.cos(ry) * .030); m.rotation.set(OFF, ry, 0); m.updateMatrixWorld(true); s.g.add(m);
    const e = { id, s, m, on: false, k: 0, p: new THREE.Vector3(x + Math.sin(ry) * .03, y, z + Math.cos(ry) * .03), ry, far: at.far }; this.all.set(id, e); s.sw = e;
    if (this.g.S?.lights?.[id]) { e.on = true; this.moving.add(e); } H.T.push({ sp: [s.id], p: e.p, r: 1.7, a: .93, sw: e, on: () => this.g.player.space === s.id, label: 'Light switch', act: () => this.flip(e) });
  }
  flip(e, v = !e.on) { e.on = v; this.moving.add(e); this.g.audio.play('click', e.p, .7); const L = this.g.S.lights ??= {}; if (v) L[e.id] = 1; else delete L[e.id]; for (const l of e.s.lamps) l.manual = v && this.works.has(e.id); this.H.power.apply(e.s); }
  update(dt) { for (const e of this.moving) { const t = e.on ? 1 : 0; e.k = damp(e.k, t, 38, dt); if (Math.abs(e.k - t) < .01) { e.k = t; this.moving.delete(e); } e.m.rotation.x = OFF * (1 - 2 * e.k); e.m.updateMatrixWorld(true); } }
  reset() { for (const e of this.all.values()) { const v = !!this.g.S.lights?.[e.id]; if (e.on !== v) { e.on = v; this.moving.add(e); } } }
  // beside a door, on the side of the handle if it can be, as near as the furniture and the pictures allow
  *find(s) {
    const H = this.H, C = []; for (const d of s.doors) { const w = d.wall, sg = w.p === s.id ? 1 : -1, other = H.S(sg > 0 ? w.n : w.p); for (const e of ['a', 'b']) { const hinge = !d.double && d.hinge === e, dir = e === 'a' ? -1 : 1; let cost = (hinge ? .5 : 0) + (hinge && d.into === sg ? .4 : 0) + (d.key ? .3 : 0); if (s.hall) cost += other?.stair ? -1 : d.outside ? (s.f ? 2 : -2) : 0; for (const o of [.21, .26, .32, .4, .5, .62, .75, .9, 1.1]) C.push([cost + o, w, sg, d[e] + dir * o]); } }
    C.sort((a, b) => a[0] - b[0]); const tri = yield* this.solid(s); for (const [, w, sg, u] of C) { const q = this.fits(s, w, sg, u, tri); if (q) return q; }
    for (const w of H.wallsBy[s.f]) for (const [sg, i] of [[-1, w.n], [1, w.p]]) if (i === s.id) for (let u = w.a + .2, n = 0; u < w.b - .2; u += .12) { if (++n % 12 === 0) yield; const q = this.fits(s, w, sg, u, tri); if (q) return { ...q, far: true }; }
    return null;
  }
  // the boxes round all the triangles in the room that come near switch height
  *solid(s, y0 = LV[s.f] + HIGH - .13, y1 = LV[s.f] + HIGH + .13) { const o = []; for (const q of s.geo.values()) { const p = q.p, I = q.i; for (let i = 0; i < I.length; i += 3) { if (i % 24000 === 23997) yield; const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; const l = Math.min(p[a + 1], p[b + 1], p[c + 1]), h = Math.max(p[a + 1], p[b + 1], p[c + 1]); if (h < y0 || l > y1) continue; o.push(Math.min(p[a], p[b], p[c]), Math.max(p[a], p[b], p[c]), Math.min(p[a + 2], p[b + 2], p[c + 2]), Math.max(p[a + 2], p[b + 2], p[c + 2])); } } return o; }
  fits(s, w, sg, u, tri) {
    const H = this.H, y = LV[s.f], X = w.ax === 'x', at = (u, v) => X ? [u, w.at + sg * v] : [w.at + sg * v, u], f = T / 2; if (u - .08 < w.a + f || u + .08 > w.b - f) return null; for (const d of w.doors) if (u > d.a - (d.scrawl ? 1.05 : .18) && u < d.b + .18) return null; for (const q of w.wins) if (u > q.a - .3 && u < q.b + .3) return null;
    for (const e of [-.1, 0, .1]) if (H.idAt(...at(u + e, f + .12), y) !== s.id) return null;
    const p = at(u - .075, f + .036), q = at(u + .075, f + .42), x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), z0 = Math.min(p[1], q[1]), z1 = Math.max(p[1], q[1]); for (let i = 0; i < tri.length; i += 4) if (tri[i] < x1 && tri[i + 1] > x0 && tri[i + 2] < z1 && tri[i + 3] > z0) return null;
    let ok = false; for (const v of [.5, .7, .9, 1.15]) for (const e of [0, .25, -.25, .5, -.5]) { const c = at(u + e, f + v); if (!ok && H.idAt(...c, y) === s.id && !H.hits(...c, y, REACH) && Math.abs((H.floorAt(...c, y) ?? 9) - y) < .05) ok = true; } if (!ok) return null;
    const [x, z] = at(u, f), ry = X ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2); return { x, z, ry };
  }
}
