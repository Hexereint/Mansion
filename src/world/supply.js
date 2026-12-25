// The four keys to the supply rooms, and what the Lady's chamber holds. Each game puts each of them in another room (game/deal.js), on a small stool against a wall
// where somebody can walk up to it, or on the floor where there is no such place.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { rng } from '../core/util.js';
import { LV, T } from './plan.js';
import { PROP } from './props.js';
import { deal, CHAMBER } from '../game/deal.js';
import { LADY } from './antiques.js';
import { LOOT, lootGeo } from './drawers.js';
import { keyFlat, keyId } from './keys.js';
const ST = .12, W = .19, D = .37;
export const lower = n => n[0].toLowerCase() + n.slice(1);
export class Supply {
  constructor(H) { this.H = H; this.g = H.g; this.all = []; this.n = 0; }
  // a new game or a save: where they lie this time
  reset(S) {
    const D = deal(S.seed, this.g.bal.characters[S.id]?.torch.kind === 'crank'), at = D.keys; this.pairs = !D.lady; this.batteries(); if (!this.all.length) this.all = this.g.bal.pickups.supply.map(q => ({ q, name: q.name, key: null, s: null }));
    for (const e of this.all) { if (e.key !== at[e.name]) { if (e.G) { e.G.removeFromParent(); e.G.traverse(m => m.geometry?.dispose()); e.G = null; } e.key = at[e.name]; e.on = 0; e.s = [...this.H.sp.values()].find(s => s.key === e.key); if (e.T) this.H.T.splice(this.H.T.indexOf(e.T), 1); e.T = null; } if (!e.G && e.s.built && !e.s.job) this.place(e); this.show(e); }
  }
  built(s) { for (const e of this.all) if (e.s === s && !e.G) this.place(e); if (s.key === CHAMBER) this.batteries(s); }
  // the Lady's chamber without a key: two batteries on the little table on the far side of her bed, each of them for the taking
  batteries(s) {
    const H = this.H, r = LADY.reward, y = LV[5] + r.top, G = this.g; if (s && !this.two) this.two = [-.11, .11].map((o, i) => { const b = new Geo(s.id), id = 'battery:lady' + i, z = r.z - Math.sin(r.ry) * o, x = r.x + Math.sin(r.ry) * .24; b.push(x, y, z, r.ry + .3 - i * .7); lootGeo(b, 'battery'); b.pop(); const m = b.mesh(MAT.std); m.updateMatrixWorld(); s.g.add(m); const ok = () => this.pairs && !G.S.taken[id]; (s.picks ??= []).push({ m, ok });
      H.T.push({ sp: [s.id], p: new THREE.Vector3(x, y + .03, z), r: 2, a: .8, lady: 1, on: ok, label: LOOT.battery.label, act: () => { G.S.taken[id] = 1; G.audio.play('pick', null, .6); LOOT.battery.take(G); } }); m.visible = ok(); return m; });
  }
  show(e) { if (e.key3) e.key3.visible = !this.g.S.taken[keyId(e.name)]; }
  place(e) {
    const H = this.H, s = e.s, p = e.p = s.key === CHAMBER ? LADY.reward : this.spot(s, rng(e.name + this.g.S.seed)), G = e.G = new THREE.Group(), token = e.on = ++this.n, y = LV[s.f]; s.g.add(G); const mesh = f => { const b = new Geo(s.id); b.push(p.x, y, p.z, p.ry ?? 0); f(b); b.pop(); const m = b.mesh(MAT.std); m.updateMatrixWorld(); G.add(m); return m; };
    if (p.box) { mesh(b => PROP.pickspot[3](b, rng(1), { pick() { } })); H.solidBox(...p.box, y, y + .47, () => e.on === token).supply = 1; } e.key3 = mesh(b => { b.push(0, p.box ? .466 : p.top ?? .004, p.box ? .2 : p.top ? .24 : 0, .6); keyFlat(b, e.name); b.pop(); });
    const c = Math.cos(p.ry ?? 0), n = Math.sin(p.ry ?? 0), o = p.box ? .2 : p.top ? .24 : 0; e.T = { sp: [s.id], p: new THREE.Vector3(p.x + n * o, y + (p.box ? .5 : (p.top ?? 0) + .03), p.z + c * o), r: 2, a: .8, supply: e, on: () => !this.g.S.taken[keyId(e.name)], label: 'Take the ' + lower(e.name), act: () => H.takeKey(e.name) }; H.T.push(e.T); this.show(e); H.g.lamps.dirty();
  }
  // a place in a furnished room: {x, z, ry, box} for a stool with its back to a wall, {x, z} for the floor
  // It should be within reach with the doors standing open, whose leaves can shut off a corner; only if there is no such place, with them closed
  spot(s, R) { const L = s.doors.map(d => d.leaf ??= this.H.doors.find(e => e.wall === d.wall && Math.abs((e.a + e.b - d.a - d.b) / 2) < .05)).filter(Boolean), k = L.map(d => d.k); for (const d of L) d.k = 1; let q = this.find(s, R, true); for (const d of L) d.k = 0; q ??= this.find(s, R); L.forEach((d, i) => { d.k = k[i]; }); return q; }
  find(s, R, open) {
    const H = this.H, r = s.rect, y = LV[s.f], e = T / 2, x0 = r.x0 + e, z0 = r.z0 + e, x1 = r.x1 - e, z1 = r.z1 - e, nx = Math.floor((x1 - x0) / ST) + 1, nz = Math.floor((z1 - z0) / ST) + 1, near = [...H.hash.entries()].filter(([k]) => { const i = Math.round(k / 1000), j = k - i * 1000; return i >= Math.floor(x0 / 2) - 1 && i <= Math.floor(x1 / 2) + 1 && j >= Math.floor(z0 / 2) - 1 && j <= Math.floor(z1 / 2) + 1; }).flatMap(q => q[1]), B = [...new Set(near)].filter(o => !o.supply && o.y1 > y + .05 && o.y0 < y + 1.5 && o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1);
    const hit = (x, z, q, m) => { const dx = x - Math.max(q[0], Math.min(q[2], x)), dz = z - Math.max(q[1], Math.min(q[3], z)); return dx * dx + dz * dz < m * m; }, solid = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * ST, z = z0 + j * ST; if (x < x0 + .27 || x > x1 - .27 || z < z0 + .27 || z > z1 - .27 || B.some(o => hit(x, z, [o.x0, o.z0, o.x1, o.z1], .33)) || open && H.leafHits(x, z, y, .28)) solid[j * nx + i] = 1; }
    const doors = s.doors.map(d => { const X = d.wall.ax === 'x', m = (d.a + d.b) / 2, w = d.wall.at, k = X ? (w < (z0 + z1) / 2 ? 1 : -1) : (w < (x0 + x1) / 2 ? 1 : -1); return { x: X ? m : w + k * .45, z: X ? w + k * .45 : m, zone: X ? [d.a - .3, w - 1.25, d.b + .3, w + 1.25] : [w - 1.25, d.a - .3, w + 1.25, d.b + .3] }; });
    const flood = box => { const c = new Uint8Array(nx * nz), Q = [], put = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return; const k = j * nx + i; if (c[k] || solid[k] || box && hit(x0 + i * ST, z0 + j * ST, box, .33)) return; c[k] = 1; Q.push(k); }; const d = doors[0], a = Math.round((d.x - x0) / ST), b = Math.round((d.z - z0) / ST); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) put(a + i, b + j); let n = 0; while (Q.length) { const k = Q.pop(), i = k % nx, j = (k - i) / nx; n++; put(i + 1, j); put(i - 1, j); put(i, j + 1); put(i, j - 1); } return { c, n, at: (x, z) => { const i = Math.round((x - x0) / ST), j = Math.round((z - z0) / ST); return i >= 0 && j >= 0 && i < nx && j < nz && !!c[j * nx + i]; }, near: (x, z) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const u = Math.round((x - x0) / ST) + i, v = Math.round((z - z0) / ST) + j; if (u >= 0 && v >= 0 && u < nx && v < nz && c[v * nx + u]) return true; } return false; } }; };
    const base = flood(), all = doors.filter(d => base.near(d.x, d.z)).length, C = []; const things = H.loose.all.filter(o => o.s === s && o.p.y - o.h[1] < y + .5);
    for (const [ry, ax, at] of [[0, 'x', z0], [Math.PI, 'x', z1], [Math.PI / 2, 'z', x0], [-Math.PI / 2, 'z', x1]]) { const k = at === z0 || at === x0 ? 1 : -1, lo = (ax === 'x' ? x0 : z0) + W + .03, hi = (ax === 'x' ? x1 : z1) - W - .03; for (let u = lo; u <= hi; u += .1) { const box = ax === 'x' ? [u - W, Math.min(at, at + k * D), u + W, Math.max(at, at + k * D)] : [Math.min(at, at + k * D), u - W, Math.max(at, at + k * D), u + W], f = at + k * (D + .36), F = ax === 'x' ? [u, f] : [f, u];
      if (!base.at(...F) || doors.some(d => box[0] < d.zone[2] && box[2] > d.zone[0] && box[1] < d.zone[3] && box[3] > d.zone[1]) || B.some(o => box[0] < o.x1 + .02 && box[2] > o.x0 - .02 && box[1] < o.z1 + .02 && box[3] > o.z0 - .02) || things.some(o => hit(o.p.x, o.p.z, box, Math.max(o.h[0], o.h[2]) + .02))) continue; C.push({ x: ax === 'x' ? u : at + k * .01, z: ax === 'x' ? at + k * .01 : u, ry, box, F }); } }
    while (C.length) { const [c] = C.splice(R() * C.length | 0, 1), q = flood(c.box); if (q.at(...c.F) && q.n > base.n - 40 && doors.filter(d => q.near(d.x, d.z)).length === all) return c; }
    if (open) return null; const L = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (base.c[j * nx + i]) { const x = x0 + i * ST, z = z0 + j * ST; L.push([Math.min(...doors.map(d => Math.hypot(d.x - x, d.z - z))), x, z]); } L.sort((a, b) => b[0] - a[0]); const m = L[R() * Math.ceil(L.length / 4) | 0] ?? [0, doors[0].x, doors[0].z]; return { x: m[1], z: m[2], ry: R() * 6.28 };
  }
}
