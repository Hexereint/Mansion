// The lift, in the shaft where Stair B used to be: one double door on every floor and one small car. It has a supply of its own and
// asks nothing of the electrical room. A key in the plate beside a door brings it to life: the Key room's key between the fourth and
// the fifth floor, the lyre key on all six.
// Every floor has its own copy of the car's inside behind its doors. While the doors are shut nobody can see out, and halfway through a
// ride whoever and whatever is in the car is moved to the copy it is going to. So nobody is ever between two floors.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { split } from '../gfx/surface.js';
import { lerp, smooth, clamp } from '../core/util.js';
import { LV, CH, T, DOOR, SHAFT, spaceAt, floorOf } from './plan.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// the car, inside its shaft: the middle of it across, half its width, its front and its back; how high it is
const X = SHAFT.x, HW = .95, Z0 = SHAFT.z1 - T / 2, Z1 = -10.42, H0 = 2.32, FRONT = -7.8;
// what each key gives life to: the floors, and the lock it goes by in balance.json. The better key is tried first
const RUNS = [['lift:all', [0, 1, 2, 3, 4, 5]], ['lift:4-5', [3, 4]]], FIRST = 4;
const DG = [[[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]], [[-.4, .7], [.2, 1], [.2, -1]], [[-1, .8], [0, 1], [1, .6], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, .15], [1, -.4], [0, -1], [-1, -.8]], [[.5, -1], [.5, 1], [-1, -.3], [1, -.3]], [[1, 1], [-.8, 1], [-.9, .1], [.6, .2], [1, -.4], [.4, -1], [-1, -.9]], [[.8, 1], [-.6, .5], [-1, -.5], [0, -1], [1, -.5], [.4, .1], [-.9, -.1]], [[-1, 1], [1, 1], [-.2, -1]], [[0, .1], [-.8, .6], [0, 1], [.8, .6], [0, .1], [-1, -.5], [0, -1], [1, -.5], [0, .1]], [[.9, .2], [-.4, .1], [-1, .6], [0, 1], [.9, .6], [.5, -1]]];
// a numeral in brass wire
export const digit = (b, n, x, y, z) => b.path(DG[n].map(([u, v]) => [x + u * .018, y + .055 + v * .034, z]), .0045, 4);
const small = (b, n, x, y, z, k) => { b.push(x, y, z, 0, 0, 0, k); digit(b, n, 0, -.055, 0); b.pop(); };
const turnOf = at => lerp(Math.PI - .22, .22, at / 5), DIAL = .15;
export class Lift {
  constructor(H) { this.H = H; this.g = H.g; this.D = []; this.id = []; this.needles = []; this.at = FIRST; this.phase = null; }
  get v() { return this.g.bal.lift; }
  // ---------------------------------------------------------------- what it looks like
  // one leaf of a door: painted sheet iron on a frame, with a strip of rubber where the two meet. It slides into the wall
  leaf(w) {
    if (this.leaf0) return this.leaf0; const b = new Geo(-1), h = DOOR - .016, t = .034; b.mat('wood_paint', 0x5c6b5e); b.box(w / 2 + .004, .012, 0, w - .010, h, t, { b: .003 }); b.mat('wood_paint', 0x536155); for (const z of [-1, 1]) { for (const [y, k] of [[.012, .15], [DOOR - .114, .11]]) b.box(w / 2 + .004, y, z * (t / 2 + .002), w - .014, k, .005, { b: .002 }); for (const x of [.034, w - .030]) b.box(x, .16, z * (t / 2 + .002), .050, DOOR - .27, .005, { b: .002 }); }
    b.mat('castiron', 0x6a6a62); for (const z of [-1, 1]) for (const x of [.034, w - .030]) for (let i = 0; i < 10; i++) { b.push(x, .09 + i * .211, z * (t / 2 + .0040), 0, z * Math.PI / 2); b.lathe(0, 0, 0, [[.0075, 0], [.006, .003], [0, .0042]], 8); b.pop(); } b.mat('plain', 0x0c0b0a); b.box(w + .0005, .012, 0, .009, h, t * .8, { b: .002 });
    return this.leaf0 = split(b, { door: 1, dynamic: true, lit: MAT.std });
  }
  // called for the door of the shaft on each floor, in place of the leaves of an ordinary door
  door(d, A, Z) {
    const H = this.H, w = d.wall, car = A.lift ? A : Z, room = car === A ? Z : A, f = d.f, y = LV[f]; d.lift = 1; d.locked = true; d.wd = d.b - d.a; this.D[f] = d; this.id[f] = car.id; const len = d.wd / 2;
    d.leaves = [['a', 1], ['b', -1]].map(([e, dir]) => { const m = this.leaf(len).clone(); H.sided(m, w); m.position.set(d[e], y, w.at); m.rotation.y = dir > 0 ? 0 : Math.PI; m.userData = { x: d[e], dir, len }; m.visible = false; H.root.add(m); return m; }); H.scrawl.lift(d);
    // beside it the plate with the button and the keyhole, above it the hand that shows where the car is
    const b = H.geo(room, d.x, w.at + .2), z = w.at + T / 2, px = d.b + .145; b.push(px, y + 1.05, z); b.mat('brass', 0xb8a070); b.box(0, -.085, .002, .074, .17, .006, { b: .002 }); b.mat('castiron', 0x504c44); for (const v of [-.074, .074]) b.ball(0, v, .0055, .0042, 8, 1, .5);
    b.push(0, .034, .005, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.021, 0], [.021, .004], [.017, .006], [.016, .003]], 24); b.mat('plain', 0x1c1a18); b.lathe(0, 0, 0, [[.0155, .001], [.0150, .008], [.011, .0105], [0, .0115]], 20); b.pop(); this.hole(b, 0, -.036, .005); b.pop();
    this.dial(b, room, f, X, y + 2.225, z, 0); H.T.push({ sp: [room.id], p: v3(px, y + 1.05, z + .01), r: 1.9, a: .72, call: f, label: 'Call the lift', act: () => this.call(f) });
  }
  hole(b, x, y, z) { b.push(x, y, z, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.015, 0], [.014, .003], [.010, .0036], [.0095, .001]], 20); b.pop(); b.mat('plain', 0x040303); b.push(x, y, z + .0022); b.box(0, -.001, 0, .0052, .0052, .001, { b: .0004 }); b.box(0, -.0072, 0, .0026, .0066, .001, { b: 0 }); b.pop(); }
  // half a clock face with the six floors on it
  dial(b, s, f, x, y, z, ry) {
    const n = 18, arc = (r, k = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI) * r, Math.sin(i / n * Math.PI) * r * k]); b.push(x, y, z, ry); b.mat('wood_dark', 0x8a7c70); b.prism([...arc(DIAL + .030), [-DIAL - .030, -.030], [DIAL + .030, -.030]], 0, .012); b.mat('linen', 0xd0c4a4); b.prism([...arc(DIAL + .008), [-DIAL - .008, -.012], [DIAL + .008, -.012]], .012, .014); b.mat('brass', 0xc0a870); b.path([...arc(DIAL + .010), [-DIAL - .010, -.014], [DIAL + .010, -.014], [DIAL + .010, 0]].map(([u, v]) => [u, v, .014]), .0045, 6);
    b.mat('plain', 0x17120e); for (let i = 0; i < 6; i++) { const a = turnOf(i), c = Math.cos(a), q = Math.sin(a); small(b, i + 1, c * (DIAL - .026), q * (DIAL - .026) + .004, .0155, .52); } b.pop();
    const q = new Geo(s.id); q.mat('castiron', 0x2c2824); q.prism([[-.018, -.0040], [DIAL * .58, -.0014], [DIAL * .66, 0], [DIAL * .58, .0014], [-.018, .0040]], .018, .0205); q.push(0, 0, .014, 0, Math.PI / 2); q.mat('brass', 0xc0a870); q.lathe(0, 0, 0, [[.011, 0], [.010, .007], [.005, .0095], [0, .010]], 16); q.pop();
    const g = new THREE.Group(), m = q.mesh(MAT.std, { dynamic: true, cast: false }); g.position.set(x, y, z); g.rotation.y = ry; g.add(m); s.g.add(g); this.needles.push({ f, g, m, at: -1 });
  }
  // the inside of the car on this floor, and what is solid of it
  *build(s, b) {
    const H = this.H, f = s.f, y = LV[f], r = s.rect, top = y + CH(f), zm = (Z0 + Z1) / 2, D = Z0 - Z1, WD = ['wood_dark', 0xd8ccc0], IN = ['wood_dark', 0xa89c92], iron = ['castiron', 0x55524a];
    for (const q of [[r.x0, r.z0, X - HW, Z0], [X + HW, r.z0, r.x1, Z0], [X - HW, r.z0, X + HW, Z1]]) H.solidBox(...q, y - .1, top);
    // a wall of the car: a sheet of dark wood in a frame, two panels one above the other, and a rail to hold on to. u runs along it, 0 in its middle
    const wall = (x, z, ry, w, n, rail) => { b.push(x, y, z, ry); b.mat(...IN); b.box(0, 0, -.02, w, H0, .03, { b: 0 }); b.mat(...WD); for (const [v, k] of [[.10, .08], [.98, .10], [H0 - .10, .10]]) b.box(0, v, .002, w, k, .022, { b: .004 }); const c = w / n; for (let i = 0; i <= n; i++) b.box(clamp(-w / 2 + i * c, -w / 2 + .035, w / 2 - .035), .18, .001, .07, H0 - .26, .020, { b: .004 }); b.mat(...iron); b.box(0, 0, .004, w, .11, .012, { b: .003 }); if (rail) { b.mat('brass', 0xa89468); b.tube([-w / 2 + .12, .90, .058], [w / 2 - .12, .90, .058], .011, .011, 10); for (const u of [-w / 2 + .16, w / 2 - .16]) b.tube([u, .90, 0], [u, .90, .058], .007, .007, 8); } b.pop(); };
    wall(X, Z1, 0, HW * 2, 3, 1); yield; wall(X - HW, zm, Math.PI / 2, D, 3, 1); yield; wall(X + HW, zm, -Math.PI / 2, D, 3, 0); yield; const e = this.D[f], cw = .11, w = X + HW - e.b - cw; for (const k of [-1, 1]) wall(X + k * (HW - w / 2), Z0, Math.PI, w, 1, 0); b.mat(...IN); b.box(X, y + DOOR + .10, Z0 - .008, HW * 2, H0 - DOOR - .10, .03, { b: 0 });
    b.mat('wood_paint', 0x8c8674); b.box(X, y + H0, zm, HW * 2 + .04, .02, D + .04, { b: 0 }); b.mat(...WD); for (const [x, z, a, c] of [[X, Z0 - .03, HW * 2, .06], [X, Z1 + .03, HW * 2, .06], [X - HW + .03, zm, .06, D], [X + HW - .03, zm, .06, D]]) b.box(x, y + H0 - .045, z, a, .045, c, { b: .008 }); // the lamp in its ceiling has been dead for as long as anybody knows
    b.mat('brass', 0x80745c); b.push(X, y + H0, zm, 0, Math.PI); b.lathe(0, 0, 0, [[.13, 0], [.13, .012], [.112, .020], [.100, .014]], 28); b.mat('ceramic', 0x6a6458); b.lathe(0, 0, 0, [[.100, .010], [.088, .042], [.052, .066], [0, .074]], 24); b.pop(); b.mat('brass', 0x988868); b.box(X, y + .001, SHAFT.z1, e.b - e.a, .006, T + .02, { b: .002 }); yield;
    // the plate with its buttons, on the right of whoever comes in
    const px = X + HW - .012, pz = Z0 - .46; b.push(px, y, pz, -Math.PI / 2); b.mat('brass', 0xb8a070); b.box(0, .86, 0, .150, .66, .008, { b: .003 }); b.mat('castiron', 0x504c44); for (const u of [-.064, .064]) for (const v of [.874, 1.506]) b.ball(u, v, .0045, .0045, 8, 1, .5);
    for (let i = 0; i < 6; i++) { const v = .925 + i * .088; b.push(.026, v, .004, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.023, 0], [.023, .004], [.019, .006], [.018, .003]], 24); b.mat('plain', 0x1c1a18); b.lathe(0, 0, 0, [[.0175, .001], [.017, .008], [.012, .0105], [0, .0115]], 20); b.pop(); b.mat('plain', 0x120e0a); small(b, i + 1, -.034, v, .006, .55); const p = s.ctx.W(b, .026, v, .01); H.T.push({ sp: [s.id], p: v3(...p), r: 1.7, a: .88, press: i, on: () => this.g.player.space === s.id && !this.phase, label: 'Floor ' + (i + 1), act: () => this.press(f, i) }); }
    this.hole(b, 0, 1.468, .004); b.pop(); this.dial(b, s, f, px, y + 1.62, pz, -Math.PI / 2); this.pose(true);
  }
  // ---------------------------------------------------------------- what it does
  runs(f) { const F = this.g.S.flags; return RUNS.some(([k, l]) => F['open:' + k] && l.includes(f)); }
  // a key turned in the plate. What it has woken stays awake
  turn(f) { const g = this.g; for (const [k, l] of RUNS) if (l.includes(f) && g.gear.hasKey(this.H.keyOf(k).name)) { g.S.flags['open:' + k] = 1; return true; } return false; }
  // may it go there? Tries the key where it is not awake yet. returns how long to wait before it answers, or null
  wakes(f, p) { const g = this.g; g.audio.play('click', p, .7); if (this.runs(f)) return .15; if (this.turn(f)) { g.audio.play('unlock', p, .9); g.after(.7, () => g.audio.play('relay', p, .8)); return 1.0; } g.audio.play('locked', p, .8); g.say('locked', { gap: 4 }); return null; }
  call(f) { const d = this.D[f], p = v3(d.b + .145, LV[f] + 1.05, d.z), w = this.wakes(f, p); if (w == null) return false; if (this.phase) this.want = f; else this.set(f, w); return true; }
  press(f, to) { const w = this.wakes(to, v3(X + HW, LV[f] + 1.1, Z0 - .46)); if (w == null || this.phase) return false; this.set(to, w); return true; }
  set(to, wait) { this.phase = 'wait'; this.to = to; this.t = wait; }
  get here() { return this.g.S.lift ?? FIRST; }
  // who stands in the doorway, and who is in the car
  between(P, f) { const p = P.p; return Math.abs(p.y - LV[f]) < 1 && Math.abs(p.z - SHAFT.z1) < .38 && Math.abs(p.x - X) < .95; }
  inside(x, z, y, f) { return Math.abs(x - X) < HW + .1 && z < SHAFT.z1 && z > Z1 - .1 && Math.abs(y - LV[f]) < 1.4; }
  holds(P, f) { return P.space === this.id[f] && this.inside(P.p.x, P.p.z, P.p.y, f); }
  swing(d) { const k = smooth(0, 1, d.k); for (const m of d.leaves) m.position.x = m.userData.x - m.userData.dir * (m.userData.len - .016) * k; }
  open(f) { const d = this.D[f], H = this.H; for (const q of d.spaces) H.furnish(H.S(q)); if (!d.t) this.g.audio.play('grille', v3(d.x, d.y + 1, d.z), .55); d.t = 1; H.stale = 1; }
  update(dt, P) {
    const g = this.g, S = g.S, A = g.audio; if (!this.phase) return this.hum(0, P); const from = this.here, d = this.D[from], p = v3(d.x, d.y + 1.2, d.z - 1);
    if (this.phase === 'wait') { if ((this.t -= dt) > 0) return; if (this.to === from) { this.phase = null; return this.open(from); } this.phase = 'shut'; this.t = 0; if (d.t) { d.t = 0; A.play('grille', p, .55); } return; }
    if (this.phase === 'shut') { // it does not shut on anybody
      if ((d.k || d.t) && this.between(P, from)) { if (!d.t) { d.t = 1; A.play('relay', p, .6); } this.t = this.v.patience; return; } if (this.t > 0) { if ((this.t -= dt) <= 0) { d.t = 0; A.play('grille', p, .55); } return; } if (d.k) return;
      this.phase = 'go'; this.t = 0; this.from = from; this.moved = 0; S.lift = this.to; this.long = this.v.start + Math.abs(this.to - from) * this.v.floor; this.ride = this.holds(P, from); g.pipe.bounce.load(this.to); A.play('relay', p, .8); if (this.ride) g.shake(.14); return;
    }
    const n = Math.round(this.at); this.t += dt; const k = clamp(this.t / this.long); this.at = lerp(this.from, this.to, smooth(0, 1, k)); if (Math.round(this.at) !== n) A.play('relay', this.ride ? null : v3(X, lerp(LV[this.from], LV[this.to], k) + 1, Z1), .35); if (k > .5 && !this.moved) this.carry(P); this.pose(); this.hum(Math.sin(Math.PI * clamp(k, .06, .94)) ** .4, P); if (this.ride && k < 1) g.shake(this.v.shake);
    const b = g.pipe.bounce; if (k < 1 || this.ride && !b.sets.get(this.to)?.ready && b.on && this.t < this.long + 4) return; this.at = this.to; this.pose(true); this.phase = null; this.ride = 0; this.hum(0, P); A.play('thud', v3(d.x, d.y + 1, d.z - 1), .35); g.shake(this.holds(P, this.to) ? .12 : 0); this.open(this.to);
    if (this.want != null) { const w = this.want; this.want = null; if (w !== this.to) this.set(w, 1.2); }
  }
  // everything in the car goes from one floor's copy of it to the other's
  carry(P) {
    this.moved = 1; const H = this.H, L = H.loose, a = this.id[this.from], z = this.id[this.to], dy = LV[this.to] - LV[this.from]; H.furnish(H.S(z)); for (const d of new Set([...L.drops, ...L.moved])) if (d.space === a) { d.p.y += dy; d.space = z; L.skin(d); L.pose(d); L.write(d); }
    if (this.holds(P, this.from)) { P.p.y += dy; P.eyeY += dy; if (H.notes.at) H.notes.at.y += dy; P.space = z; H.enter(P, a); P.camera(0); this.g.cut = 1; } H.stale = 1; this.g.lamps.dirty();
  }
  hum(v, P) { const n = Math.floor(this.at), y = lerp(LV[n], LV[n + 1], this.at - n), d = this.ride ? 0 : Math.hypot(P.p.x - X, (P.p.y - y) * .7, P.p.z - Z1); this.g.audio.bed('lift', this.g.house.active ? v * .55 / (1 + d * d * .03) : 0, .3); }
  pose(all) { for (const n of this.needles) if (n.at !== this.at && (all || this.H.vis.has(this.D[n.f].spaces[0]) || this.H.vis.has(this.D[n.f].spaces[1]))) { n.at = this.at; n.m.rotation.z = turnOf(this.at); n.g.updateMatrixWorld(true); this.g.lamps.dirty(); } }
  // Whoever wakes up or comes back in the car finds it where they are, with its doors open
  reset(S) { this.phase = null; this.want = null; this.ride = 0; const p = S.pos, f = p ? this.D.findIndex((d, f) => this.inside(p.x, p.z, p.y, f)) : -1; if (f >= 0) { S.lift = f; const d = this.D[f]; d.k = d.t = 1; this.swing(d); } this.at = S.lift ?? FIRST; this.pose(true); }
  // A save from when there was a staircase here: whoever stood on it, and what lay on it, is in front of the lift on that floor
  static older(S) {
    const F = S.flags, was = k => F['open:' + k], at = (x, z) => x > SHAFT.x0 && x < SHAFT.x1 && z > SHAFT.z0 && z < SHAFT.z1; if (was('B:3')) F['open:lift:4-5'] = 1; if (['gate:B4', 'gate:B5', 'B:2', 'B:1.5', 'B:1'].some(was)) F['open:lift:all'] = 1; for (const k in F) if (/^open:(gate:)?B/.test(k)) delete F[k]; if (S.lift !== undefined) return S;
    const p = S.pos; if (p && at(p.x, p.z)) { const f = floorOf(p.y); S.pos = { x: X, y: LV[f], z: FRONT, yaw: 0, space: spaceAt(X, FRONT, f) }; } for (const e of S.out || []) if (e.p && at(e.p[0], e.p[2])) { const f = floorOf(e.p[1]); e.p = [X + .3, LV[f] + .05, FRONT + .1]; e.sp = spaceAt(X, FRONT, f); e.air = 1; } return S;
  }
}
