// Drawers that open and close, and the small things worth taking that lie in some of them.
// The furniture is one still model; a drawer that has been pulled is a copy of its front with a box behind it, sliding out of the
// piece. Its back board hides the still front it came from.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { rng, smooth } from '../core/util.js';
import { ITEM } from './props.js';
import { ph } from '../gfx/polyhaven.js';
import { chance } from '../game/deal.js';
// what can be picked up: who can use it, what it adds
export const LOOT = {
  battery: { label: 'Take the batteries', use: g => g.C.torch.kind === 'battery', take: g => { g.S.spares++; g.ui.help('Spare batteries: ' + g.S.spares, 3); } },
  matches: { label: 'Take the box of matches', use: () => true, take: g => { g.S.matches += g.bal.match.perBox; g.ui.help(`A box of ${g.bal.match.perBox} matches · Tab: take one in hand`, 3); } },
  candle: { label: 'Take the candle', use: () => true, take: g => { g.S.candles = (g.S.candles || 0) + 1; g.ui.help('A candle · Tab: take it in hand', 3); } },
  holder: { label: 'Take the candle holder', use: () => true, take: g => { g.S.holders++; g.gear.fit(); g.ui.help('A candle holder · a candle in it burns to the very end', 4); } },
  letter: { label: 'Take the letter', use: () => true, take: g => { g.S.letters++; g.ui.help(`Letters: ${g.S.letters}`, 3); } },
};
// the thing itself, lying or standing with the middle of its base at the origin
export function lootGeo(q, k) {
  if (k === 'battery') for (const z of [-.03, .03]) { q.push(-.05, .024, z, 0, 0, -Math.PI / 2); q.mat('plain', 0xa83022); q.cyl(0, 0, 0, .024, .024, .1, 14); q.mat('plain', 0x17181a); q.cyl(0, .004, 0, .0245, .0245, .030, 14, { caps: false }); q.mat('metal', 0xc8c4b8); q.cyl(0, .1, 0, .009, .009, .007, 9); q.cyl(0, -.001, 0, .0215, .0215, .002, 12); q.pop(); }
  else if (k === 'matches') { q.push(0, 0, 0, .3); q.mat('labels'); q.box(0, 0, 0, .11, .035, .07, { b: .001 }); q.mat('plain', 0x4a2a20); for (const z of [-.0353, .0353]) q.box(0, .006, z, .104, .023, .0006, { b: 0 }); q.pop(); q.mat('wood_light', 0xe0c090); q.tube([.075, .003, .02], [.118, .003, .035], .0015, .0015, 4); q.mat('plain', 0x6a1c14); q.ball(.118, .003, .035, .0025, 5); }
  else if (k === 'holder') { q.mat('brass', 0xffffff); q.lathe(0, 0, 0, [[0, 0], [.030, 0], [.044, .004], [.052, .013], [.054, .015], [.052, .016], [.043, .007], [.029, .0035], [.0145, .0035], [.0125, .008], [.0125, .024], [.0150, .027], [.0130, .028], [.0098, .026], [.0098, .008], [0, .008]], 32); q.path(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 6.28319; return [-.064 + Math.cos(a) * .014, .022 + Math.sin(a) * .014, 0]; }), .0024, 7); }
  else if (k === 'letter') { q.push(0, 0, 0, .35); q.mat('paper', 0xe8dcc0); q.box(0, 0, 0, .15, .0025, .1, { b: 0 }); q.mat('linen', 0xd8caa8); for (const s of [-1, 1]) q.quad([-.075, .0027, .05 * s], [.075, .0027, .05 * s], [.004, .0042, .002], [-.004, .0042, .002]); q.mat('plain', 0x6a1414); q.ball(0, .003, .003, .009, 10, .35); q.pop(); }
  else if (k === 'candle') { q.push(-.09, .013, 0, .15, 0, -Math.PI / 2); q.mat('plain', 0xe2d8ba); q.cyl(0, 0, 0, .0125, .0120, .17, 12); q.cyl(0, .17, 0, .0120, .006, .006, 12); q.mat('plain', 0x1a1612); q.tube([0, .175, 0], [.002, .19, 0], .0013, .001, 4); q.pop(); }
}
export class Drawers {
  constructor(H) { this.H = H; this.g = H.g; this.moving = new Set(); this.open = new Set(); this.n = 0; }
  // Which small thing, if any, lies in a place: the odds are in balance.json. Batteries, matches and letters are always in the same
  // places. Candles and holders are drawn anew for every game: `deal` puts them into places that have nothing else
  roll(R, P) { let r = R(); for (const q of Object.keys(P)) { if (r < P[q]) return q === 'candle' || q === 'holder' ? null : q; r -= P[q]; } return null; }
  chancy(d, P) { d.odds = P; this.deal(d); (this.dealt ??= []).push(d); }
  deal(d) { const k = chance(this.g.S.seed, d.id, d.odds.candle, d.odds.holder); if (k === d.loot) return; d.loot = k; if (d.lootM) { d.lootM.removeFromParent(); d.lootM.traverse(m => m.geometry?.dispose()); d.lootM = null; } if (k) d.put?.(); }
  lie(b, s, k, x, y, z, ry) { const l = new Geo(s.id); l.st = [b.m]; l.m = b.m; l.push(x, y, z, ry); lootGeo(l, k); l.pop(); const m = l.mesh(MAT.std, { dynamic: true }); m.updateMatrixWorld(); s.g.add(m); return m; }
  collect(d) { const g = this.g; g.S.taken[d.id] = 1; g.audio.play('pick', null, .8); LOOT[d.loot].take(g); if (d.lootM) d.lootM.visible = false; }
  // a place where something may lie: under a bed, where it takes crouching to see it, or on a table. o.loot: always there
  spot(b, s, x, y, z, o = {}) {
    const n = s.spots = (s.spots || 0) + 1, id = o.id ?? `b${s.id}.${n}`, R = rng(id), P = this.g.bal.pickups[o.from], k = o.loot ?? this.roll(R, P); if (o.low) x = -x; /* the side the blanket does not hang down on */ const d = { id, loot: k, s }, at = { m: b.m.slice() }, ry = R.range(-.6, .6); d.put = () => { d.lootM = this.lie(at, s, d.loot, x, y, z, ry); }; if (k) d.put(); else this.chancy(d, P); const w = s.ctx.W(b, x, y + .03, z);
    d.show = () => { if (d.lootM) d.lootM.visible = !!this.has(d); }; (this.spots ??= []).push(d); d.show(); this.H.T.push({ sp: [s.id], p: new THREE.Vector3(...w), r: o.low ? 1.9 : 2, a: o.low ? .8 : .86, spot: d, on: () => this.has(d) && (!o.low || this.g.player.crouch), label: () => LOOT[d.loot].label, act: () => this.collect(d) });
  }
  // two doors on hinges in front of a carcass that is modelled with its things in it
  cupboard(b, s, o) {
    const n = s.robes = (s.robes || 0) + 1, id = `w${s.id}.${n}`, R = rng(id), m = b.m.slice(), H = this.H, W = (o.w || 0) / 2 - .004, d = { id, s, k: 0, t: 0, loot: this.roll(R, this.g.bal.pickups.wardrobes), doors: [], cup: 1 }, basis = new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
    const hinge = (q, e, x, y, z) => { const g = new THREE.Group(); g.add(q.mesh(MAT.std, { dynamic: true })); basis.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).decompose(g.position, g.quaternion, g.scale); g.userData = { q0: g.quaternion.clone(), e }; s.g.add(g); d.doors.push(g); };
    if (o.leaves) for (const l of o.leaves) { const q = new Geo(s.id); l.f(q); hinge(q, l.e, ...l.at); }
    else for (const e of [-1, 1]) { const q = new Geo(s.id), c = -e * W / 2; q.mat(o.wood); q.box(c, 0, .010, W - .004, o.h, .020, { b: .003 }); q.mat('wood_mid', 0xb09a88); for (const [y, h] of [[.09, .62], [.81, .92]]) { q.box(c, y, .0215, W - .17, h, .006, { b: .004 }); for (const [x, yy, w, hh] of [[0, y - .02, W - .13, .02], [0, y + h, W - .13, .02], [-(W - .15) / 2, y - .02, .02, h + .04], [(W - .15) / 2, y - .02, .02, h + .04]]) q.box(c + x, yy, .023, w, hh, .012, { b: .004 }); } q.mat('brass', 0xffffff); q.push(-e * (W - .045), .84, .016, 0, Math.PI / 2); q.lathe(0, 0, 0, [[.008, 0], [.006, .012], [.015, .018], [.017, .026], [.011, .033], [0, .034]], 12); q.pop(); if (e > 0) { q.box(-e * (W - .045), .74, .0215, .022, .05, .003, { b: .001 }); }
      hinge(q, e, e * o.w / 2, o.y, o.z); }
    const at = { m }, ry = R.range(-.5, .5); d.put = () => { d.lootM = this.lie(at, s, d.loot, ...o.at, ry); }; if (d.loot) d.put(); else this.chancy(d, this.g.bal.pickups.wardrobes); const w = s.ctx.W, mid = new THREE.Vector3(...w(b, 0, 1.12, o.z)), it = new THREE.Vector3(...w(b, ...o.at)); d.p = mid.clone();
    H.T.push({ sp: [s.id], p: d.p, r: 2.1, a: .82, robe: d, label: () => this.ripe(d) ? LOOT[d.loot].label : d.t ? 'Close the wardrobe' : 'Open the wardrobe', act: () => { if (this.ripe(d)) return this.collect(d); d.t = d.t ? 0 : 1; this.moving.add(d); this.g.audio.play(d.t ? 'cupboard' : 'cupShut', mid, .5); } }); d.show = () => { if (d.lootM) d.lootM.visible = !!this.has(d); d.p.copy(this.ripe(d) ? it : mid); }; d.show(); (this.robes ??= []).push(d);
  }
  ripe(d) { return d.t && d.k > .55 && this.has(d); }
  // called while a piece of furniture is built: b stands where its front is modelled, x,y,z the middle of the front's lower edge
  // o: a piece whose drawer is a part of its own, there from the start: { key, part, y0: height of its floor, dz: where its front begins }
  add(b, s, x, y, z, w, h, o) {
    const m = b.m.slice(), H = this.H, n = o?.extra ? 0 : s.drawers = (s.drawers || 0) + 1, P = this.g.bal.pickups.drawers; let id = n ? `d${s.id}.${n}` : `e${s.id}.${s.extra = (s.extra || 0) + 1}`, R = rng(id), k = n ? this.roll(R, P) : null; if (n) this.n++;
    // a drawer the old piece had and the new one has not: what lay in it goes into the next that is empty
    if (o?.skip) { if (k) (s.spare ??= []).push([id, R, k]); return; } if (!k && n && s.spare?.length) [id, R, k] = s.spare.shift();
    const at = (a, c, e) => new THREE.Vector3(m[0] * a + m[3] * c + m[6] * e + m[9], m[1] * a + m[4] * c + m[7] * e + m[10], m[2] * a + m[5] * c + m[8] * e + m[11]);
    const d = { id, s, m, x, y, z, w, h, k: 0, t: 0, loot: k, R, mat: [b.layer, b.rgb, b.tile, b.grain], pull: Math.min(.30, z * .72), out: new THREE.Vector3(m[6], m[7], m[8]).normalize(), mesh: null, front: at(x, y + h / 2, z), p: at(x, y + h / 2, z) }; d.o = at(x, y, z); if (o) { d.part = o; d.pull = o.pull || .34; this.build(d); }
    H.T.push({ sp: [s.id], p: d.p, r: 1.55, a: .93, drawer: d, low: () => d.front.y - this.g.player.p.y < .44, label: () => d.t ? this.has(d) && d.k > .6 ? LOOT[d.loot].label : 'Close drawer' : 'Open drawer', act: () => this.use(d) }); (this.all ??= []).push(d); if (n) d.put = () => d.at && this.lay(d, ...d.at); /* the odds: once the room is furnished */
  }
  // the room is furnished: what still has no drawer goes into one that stayed empty
  settle(s) { for (const d of s.spare?.length ? this.all : []) if (d.s === s && !d.loot && s.spare.length) [d.id, d.R, d.loot] = s.spare.shift(); for (const d of this.all || []) if (d.s === s && d.put && !d.loot && !d.odds) this.chancy(d, this.g.bal.pickups.drawers); }
  has(d) { return d.loot && !this.g.S.taken[d.id] && LOOT[d.loot].use(this.g); }
  use(d) {
    const g = this.g; if (d.t && d.k > .6 && this.has(d)) return this.collect(d);
    d.t = d.t ? 0 : 1; if (!d.mesh) this.build(d); if (d.part && !d.full) this.inside(d); d.mesh.visible = true; if (d.lootM) d.lootM.visible = !!this.has(d); this.moving.add(d); g.audio.play(d.t ? 'drawerOpen' : 'drawerShut', d.front, .7);
  }
  // hangs a drawer in its place, facing out
  hang(d) { const m = d.m, g = d.mesh; g.matrixAutoUpdate = true; g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(m[0], m[1], m[2]).normalize(), new THREE.Vector3(m[3], m[4], m[5]).normalize(), d.out)); this.place(d); d.s.g.add(g); }
  // what was left in it
  left(q, d, W, Hh, D, y, mid) { const { R } = d, room = this.has(d) ? .5 : 1; if (R.chance(.62)) { const a = Math.min(1, (W - .06) / .32, (D - .03) / .32); q.push((room < 1 ? -.24 : 0) * (W - .06), y, mid, R.range(-.3, .3), 0, 0, a * (room < 1 ? .7 : 1)); const c = R.int(0, 6); if (c < 3) ITEM.paper(q, R); else if (c === 3) ITEM.cigs(q, R); else if (c === 4) ITEM.coins(q, R); else if (c === 5 && Hh > .13) ITEM.thread(q, R); else { q.mat('linen', R.pick([0xffffff, 0xe6dcc8, 0xc8d0cc])); q.box(0, 0, 0, .24, .028, .2, { b: .01 }); q.box(.01, .028, .005, .22, .022, .19, { b: .01 }); } q.pop(); } }
  inside(d) { d.full = 1; const q = new Geo(d.s.id), { y0, dz } = d.part, y = d.h / 2 + y0, mid = dz - d.pull / 2; this.left(q, d, d.w - .1, d.h - .03, d.pull, y, mid); if (q.nv) d.mesh.add(q.mesh(MAT.std, { dynamic: true })); this.lay(d, d.w - .1, y, mid); }
  lay(d, W, y, mid) { d.at = [W, y, mid]; if (!d.loot) return; const l = new Geo(d.s.id); l.push(W > .3 ? W * .16 : 0, y + (W > .3 ? 0 : .002), mid + .01, d.ry ??= d.R.range(-.5, .5)); lootGeo(l, d.loot); l.pop(); d.mesh.add(d.lootM = l.mesh(MAT.std, { dynamic: true })); }
  build(d) {
    if (d.part) { const q = new Geo(d.s.id); q.push(0, d.h / 2, 0); ph(q, d.part.key, new RegExp('^' + d.part.part), true, d.part); q.pop(); d.mesh = new THREE.Group(); d.mesh.add(q.mesh(MAT.std, { dynamic: true })); return this.hang(d); }
    const { w, h, R } = d, q = new Geo(d.s.id), W = w - .012, Hh = h - .012, D = d.pull - .03, t = .011, side = Hh * .78; [q.layer, q.rgb, q.tile, q.grain] = d.mat;
    q.box(0, 0, .0005, W, Hh, .016, { b: .004 }); q.mat('brass', 0xffffff); for (const s of w > .5 ? [-.28, .28] : [0]) { q.push(s * w, h / 2 - .006, .018 - .010, 0, Math.PI / 2); q.lathe(0, 0, 0, [[.006, 0], [.005, .012], [.014, .018], [.016, .026], [.010, .033], [0, .034]], 10); q.pop(); }
    q.mat('wood_light', 0xb89c74); const z0 = -.008 - D; for (const s of [-1, 1]) q.box(s * (W / 2 - .012), .006, -.008 - D / 2, t, side, D, { b: .001 }); q.box(0, .006, z0 + t / 2, W - .03, Hh - .008, t, { b: .001 }); q.box(0, .008, -.008 - D / 2, W - .03, .006, D, { b: 0 }); q.mat('wood_light', 0xa08864); q.box(0, .016, -.012, W - .035, side - .012, .006, { b: 0 });
    const y = .0145, mid = -.008 - D / 2; this.left(q, d, W, Hh, D, y, mid);
    d.mesh = new THREE.Group(); d.mesh.add(q.mesh(MAT.std, { dynamic: true })); this.lay(d, W, y, mid); this.hang(d);
  }
  place(d) { if (d.cup) { const a = smooth(0, 1, d.k) * 1.85; for (const g of d.doors) g.quaternion.copy(g.userData.q0).multiply(QT.setFromAxisAngle(UP, g.userData.e * a)); d.show(); return; } const q = d.pull * smooth(0, 1, d.k); d.mesh.position.copy(d.o).addScaledVector(d.out, q + .0006); d.p.copy(d.front).addScaledVector(d.out, q * .55); }
  update(dt) { for (const d of this.moving) { d.k = d.t > d.k ? Math.min(1, d.k + dt * (d.cup ? 1.3 : 2.6)) : Math.max(0, d.k - dt * (d.cup ? 1.6 : 3.2)); this.place(d); this.H.g.lamps.dirty(); if (d.k === d.t) { this.moving.delete(d); if (!d.k && d.mesh && !d.part) d.mesh.visible = false; } } }
  reset() { this.moving.clear(); for (const d of this.dealt || []) this.deal(d); for (const d of this.all || []) if (d.mesh) { d.k = d.t = 0; this.place(d); d.mesh.visible = !!d.part; } for (const d of this.robes || []) { d.k = d.t = 0; this.place(d); } for (const d of this.spots || []) d.show(); }
}
const UP = new THREE.Vector3(0, 1, 0), QT = new THREE.Quaternion();
