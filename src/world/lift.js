// The lift, in the shaft where Stair B used to be: an old open cage of black iron on every floor, with a gate that folds to one side, and
// one car of dark wood that really goes from floor to floor behind it. It has a supply of its own and asks nothing of the electrical
// room, but it takes what there is: as it sets off, every lamp in the house goes out (power.js, trip). A key in the plate beside a gate
// brings it to life: the Key room's key between the fourth and the fifth floor, the lyre key on all six.
// Whoever and whatever is in the car goes along with it, a little every frame. They count as being in the lift of the nearest floor
// (`near`); only where it stops have they been on that floor (house.enter). Everything one can see of car and shaft hangs in
// house.root and not in a room: it is drawn while one of the lifts it can be seen from is in sight.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { G, idx } from '../gfx/light.js';
import { split } from '../gfx/surface.js';
import { lerp, smooth, clamp, damp, noise } from '../core/util.js';
import { LV, CH, T, ARCH, SHAFT, BAYS, HALL, sid, spaceAt, floorOf } from './plan.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// the car, inside its shaft: the middle of it across, half its width, its front and its back; how high it is
const X = SHAFT.x, HW = .95, Z0 = SHAFT.z1 - T / 2, ZF = SHAFT.z1 - .105, Z1 = -10.42, H0 = 2.32, FRONT = -7.8;
// the gate: half its width, how wide it still is when it is folded, and how high; the shaft: half its width and its back wall
const GW = .62, FOLD = .17, GH = 2.0, SW = 1.28, ZB = -10.88;
// what each key gives life to: the floors, and the lock it goes by in balance.json. The better key is tried first
const RUNS = [['lift:all', [0, 1, 2, 3, 4, 5]], ['lift:4-5', [3, 4]]], FIRST = 4;
const DG = [[[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]], [[-.4, .7], [.2, 1], [.2, -1]], [[-1, .8], [0, 1], [1, .6], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, .15], [1, -.4], [0, -1], [-1, -.8]], [[.5, -1], [.5, 1], [-1, -.3], [1, -.3]], [[1, 1], [-.8, 1], [-.9, .1], [.6, .2], [1, -.4], [.4, -1], [-1, -.9]], [[.8, 1], [-.6, .5], [-1, -.5], [0, -1], [1, -.5], [.4, .1], [-.9, -.1]], [[-1, 1], [1, 1], [-.2, -1]], [[0, .1], [-.8, .6], [0, 1], [.8, .6], [0, .1], [-1, -.5], [0, -1], [1, -.5], [0, .1]], [[.9, .2], [-.4, .1], [-1, .6], [0, 1], [.9, .6], [.5, -1]]];
// a numeral in brass wire
export const digit = (b, n, x, y, z) => b.path(DG[n].map(([u, v]) => [x + u * .018, y + .055 + v * .034, z]), .0045, 4);
const small = (b, n, x, y, z, k) => { b.push(x, y, z, 0, 0, 0, k); digit(b, n, 0, -.055, 0); b.pop(); };
const turnOf = at => lerp(Math.PI - .22, .22, at / 5), DIAL = .15, BACK = .020, IRON = ['castiron', 0x1b1a19], BRASS = ['brass', 0xc0a870], PLATE = ['brass', 0x54473a];
// how far along it is after t seconds of a ride of `d` metres at `v` metres a second, that takes `a` seconds to get going and as long to stop
const along = (t, d, v, a) => { const n = d / v + a; t = clamp(t, 0, n); return t < a ? v * t * t / (2 * a) : t > n - a ? d - v * (n - t) ** 2 / (2 * a) : v * (t - a / 2); };
export class Lift {
  constructor(H) { this.H = H; this.g = H.g; this.D = []; this.id = []; this.needles = []; this.y = LV[FIRST]; this.near = FIRST; this.phase = null; this.seen = []; this.linger = 0; this.fault = null; }
  get v() { return this.g.bal.lift; }
  // where whoever stands before the gate can get through: what is folded stays at the right of it
  get way() { return [X - GW, X + GW - .2]; }
  // where it is, counted in floors: 0 to 5 and in between
  get at() { let n = 0; while (n < 4 && this.y > LV[n + 1]) n++; return n + clamp((this.y - LV[n]) / (LV[n + 1] - LV[n])); }
  // ---------------------------------------------------------------- what it looks like
  // Inside and outside of the cage: its inside belongs to the lift the car is at, as long as the lamp in it burns
  room(f) { return this.lamp?.on && Math.abs(this.near - f) < 2 ? this.id[this.near] : this.id[f]; }
  lit(m, f) { const w = f == null ? null : this.D[f].wall; for (const e of m.children) if (e.material.isShaderMaterial && !e.userData.bare) e.onBeforeRender = (r, s, c, g, mat) => { const q = idx(this.room(f ?? clamp(this.H.f, 0, 5))); w ? G.uDoor.value.set(1, w.at, q, idx(w.p)) : G.uDoor.value.set(1, 1e4, q, q); mat.uniformsNeedUpdate = true; }; return m; }
  part(b, o = {}) { return split(b, { door: 1, dynamic: true, lit: MAT.std, ...o }); }
  // A gate of flat bars that a lattice holds together. Every corner of it knows which part of its place along the gate folds up with the
  // rest (`at`) and which is only the thickness of the iron
  gate(n, h, tiers, x0 = -GW + .02, x1 = GW - .02) {
    const b = new Geo(-1), at = []; b.mat(...IRON); const c = (x1 - x0) / (n - 1), px = i => x0 + i * c, put = (x, f) => { const k = b.nv; f(); for (let i = k; i < b.nv; i++) at[i] = x(b.p[i * 3], b.p[i * 3 + 1]); };
    for (let i = 0; i < n; i++) { const x = px(i), long = i % 2 ? .05 : 0, end = !i || i === n - 1; put(() => x, () => { b.box0(x, .035, .0075, end ? .026 : .0125, h - .10 + long, .005, { b: .0012 }); b.box0(x, .035, -.0075, end ? .026 : .0125, h - .10 + long, .005, { b: .0012 }); if (!end) b.prism([[x - .0062, h - .065 + long], [x + .0062, h - .065 + long], [x, h - .035 + long]], -.010, .010); b.mat('castiron', 0x3a3836); b.ball(x, .022, 0, .014, 8); b.mat(...IRON); }); }
    // the lattice: flat strips from every other bar to the next, up and down (n is odd), riveted where they meet the bars
    const strip = (i, y0, j, y1, z) => { const a = px(i), e = px(j), l = Math.hypot(e - a, y1 - y0), ox = -(y1 - y0) / l * .0062, oy = (e - a) / l * .0062, q = (x, y, w) => [x + ox * w, y + oy * w]; put((x, y) => a + (e - a) * clamp((y - y0) / (y1 - y0)), () => { const [A, B, C, D] = [q(a, y0, -1), q(e, y1, -1), q(e, y1, 1), q(a, y0, 1)], P = [A, B, C, D], cc = ox * (e - a) < 0 ? P : P; for (const s of [1, -1]) { const L = cc.map(([x, y]) => [x, y, z + s * .0014]), up = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0; b.quad(...(up === s > 0 ? L : [...L].reverse()), null, [0, 0, s]); } }); };
    for (const [y0, y1] of tiers) for (let i = 0; i < n - 1; i += 2) { strip(i, y0, i + 2, y1, .0026); strip(i, y1, i + 2, y0, -.0026); }
    b.mat('castiron', 0x4a4744); for (const [y0, y1] of tiers) for (let i = 0; i < n; i++) for (const y of i % 2 ? [(y0 + y1) / 2] : [y0, y1]) put(() => px(i), () => { b.push(px(i), y, .0098, 0, Math.PI / 2); b.lathe(0, 0, 0, [[.0062, 0], [.0044, .0024], [0, .0032]], 6); b.pop(); });
    // the brass handle on the edge it opens at
    put(() => x0, () => { b.mat(...BRASS); for (const s of [-1, 1]) { b.box(x0 + .002, 1.00, s * .014, .034, .13, .006, { b: .002 }); b.tube([x0 + .004, 1.085, s * .017], [x0 + .004, 1.085, s * .052], .0065, .0065, 8); b.tube([x0 + .004, 1.045, s * .052], [x0 + .004, 1.125, s * .052], .0095, .0095, 10); b.ball(x0 + .004, 1.045, s * .052, .0105, 8); b.ball(x0 + .004, 1.125, s * .052, .0105, 8); } });
    return { m: this.part(b), at: Float32Array.from(at), x1, p: null, base: Float32Array.from(b.p) };
  }
  // each gate has its own copy of where its corners are
  copy(q) { const m = q.m.clone(), pos = new THREE.BufferAttribute(q.base.slice(), 3); for (const e of m.children) { const g = new THREE.BufferGeometry(); for (const k in e.geometry.attributes) g.setAttribute(k, k === 'position' ? pos : e.geometry.attributes[k]); g.setIndex(e.geometry.index); g.boundingBox = e.geometry.boundingBox; g.boundingSphere = e.geometry.boundingSphere; e.geometry = g; } return { ...q, m, pos, k: 0 }; }
  fold(q, k) { if (q.k === k) return; q.k = k; const s = lerp(1, FOLD, k), P = q.pos.array, B = q.base, x = q.x1; for (let i = 0; i < q.at.length; i++) P[i * 3] = B[i * 3] + (x - q.at[i]) * (1 - s); q.pos.needsUpdate = true; }
  // the cage around the gate: posts, bars, a row of rings, and scrolls between the two beams at the top. The same on all six floors
  cage() {
    if (this.cage0) return this.cage0; const b = new Geo(-1), W = 1.25, top = ARCH; b.mat(...IRON);
    const beam = (y, h, d) => b.box(0, y, .012, W * 2 - .004, h, d, { b: .004 });
    for (const x of [-W + .025, -GW - .025, GW + .025, W - .025]) { b.box(x, 0, .012, .046, top - .004, .070, { b: .005 }); b.box(x, 0, .012, .062, .10, .092, { b: .006 }); b.box(x, .10, .012, .054, .016, .082, { b: .004 }); for (const y of [.80, .93, 1.13]) b.box(x, y, .012, .054, .022, .080, { b: .004 }); }
    beam(GH + .012, .052, .100); beam(GH + .064, .018, .128); beam(GH + .082, .010, .150); beam(top - .040, .034, .110); // the two beams at the top
    b.mat(...BRASS); b.box(0, .001, -.018, GW * 2, .009, .13, { b: .002 }); b.mat(...IRON); b.box(0, GH - .022, .0, GW * 2, .034, .040, { b: .003 });
    for (const s of [-1, 1]) { const c = s * (GW + W) / 2, w = W - GW - .1; for (const [y, h] of [[.035, .022], [.80, .018], [.93, .018], [1.13, .022]]) b.box(c, y, .012, w + .01, h, .030, { b: .003 });
      for (let i = 0; i < 9; i++) { const x = c + ((i + .5) / 9 - .5) * w; b.box0(x, .05, .012, .0125, .752, .0125, { b: .0015 }); b.box0(x, .948, .012, .0125, GH - .936, .0125, { b: .0015 }); if (i < 8) { const m = x + w / 18; b.box0(m, 1.15, .012, .006, GH - 1.14, .006, { b: 0 }); b.ball(m, 1.155, .012, .009, 6); } }
      for (let i = 0; i < 4; i++) { const x = c + (i - 1.5) * w / 4, r = .046; b.path(Array.from({ length: 21 }, (_, k) => [x + Math.cos(k / 20 * 6.2832) * r, .874 + Math.sin(k / 20 * 6.2832) * r, .012]), .0068, 6); b.path(Array.from({ length: 13 }, (_, k) => [x + Math.cos(k / 12 * 6.2832) * .020, .874 + Math.sin(k / 12 * 6.2832) * .020, .012]), .0042, 6); if (i < 3) b.ball(x + w / 8, .874, .012, .008, 6); } }
    // the scrolls: pairs of spirals, back to back
    const y0 = GH + .092, y1 = top - .040, ym = (y0 + y1) / 2, r = (y1 - y0) / 4, n = 15, w = (W * 2 - .10) / n; for (let i = 0; i < n; i++) { const x = -W + .05 + (i + .5) * w; if (i) b.box0(x - w / 2, y0, .012, .010, y1 - y0, .010, { b: .001 });
      for (const s of [-1, 1]) for (const v of [-1, 1]) { const P = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * 7.6, q = r * .92 * (1 - .78 * k / 16); P.push([x + s * (w * .235 - Math.cos(a) * q * .82), ym + v * (r - Math.sin(a - .0) * q), .012]); } b.path(P, .0040, 6); } b.ball(x, ym, .012, .010, 8); }
    for (const x of [-W + .025, -GW - .025, GW + .025, W - .025]) { b.push(x, GH + .092, .075); b.lathe(0, 0, 0, [[.020, 0], [.012, .010], [.010, .018], [.020, .030], [.023, .042], [.016, .056], [0, .062]], 16); b.pop(); }
    return this.cage0 = this.part(b);
  }
  // called for the door of the shaft on each floor, in place of the leaves of an ordinary door
  door(d, A, Z) {
    const H = this.H, w = d.wall, car = A.lift ? A : Z, room = car === A ? Z : A, f = d.f, y = LV[f]; d.lift = 1; d.locked = true; d.wd = GW * 2; this.D[f] = d; this.id[f] = car.id; this.gate0 ??= this.gate(13, GH, [[.16, .62], [.72, 1.18], [1.28, 1.74]]);
    const c = this.lit(this.cage().clone(), f), q = d.gate = this.copy(this.gate0); this.lit(q.m, f); for (const m of [c, q.m]) { m.position.set(X, y, w.at + .018); m.visible = false; H.root.add(m); } d.leaves = [c, q.m];
    // on its left the plate with the button and the keyhole, above it the hand that shows where the car is
    const b = H.geo(room, X, w.at + .2), z = w.at + T / 2, px = X - (GW + 1.25) / 2, pz = w.at + .040; b.push(px, y + 1.32, pz); b.mat(...IRON); b.box(0, -.135, 0, .118, .27, .012, { b: .003 }); b.push(0, 0, .008); b.mat('brass', 0xd0b478); b.box(0, -.115, .002, .086, .23, .006, { b: .002 }); b.mat('castiron', 0x504c44); for (const v of [-.103, .103]) b.ball(0, v, .0055, .0042, 8, 1, .5);
    b.push(0, .046, .005, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.024, 0], [.024, .004], [.020, .006], [.019, .003]], 24); b.mat('plain', 0x1c1a18); b.lathe(0, 0, 0, [[.0185, .001], [.0180, .008], [.013, .0105], [0, .0115]], 20); b.pop(); this.hole(b, 0, -.046, .005); b.pop(); b.pop();
    this.dial(b, room, f, X, y + ARCH + .055, z, 0); H.T.push({ sp: [room.id], p: v3(px, y + 1.33, z + .01), r: 1.9, a: .72, call: f, on: () => this.g.player.p.z > SHAFT.z1, label: 'Call the lift', act: () => this.call(f) });
    H.scrawl.lift(d, room);
  }
  hole(b, x, y, z) { b.push(x, y, z, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.015, 0], [.014, .003], [.010, .0036], [.0095, .001]], 20); b.pop(); b.mat('plain', 0x040303); b.push(x, y, z + .0022); b.box(0, -.001, 0, .0052, .0052, .001, { b: .0004 }); b.box(0, -.0072, 0, .0026, .0066, .001, { b: 0 }); b.pop(); }
  // half a clock face with the six floors on it
  dial(b, s, f, x, y, z, ry, to = s.g, live = false) {
    const n = 18, arc = (r, k = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI) * r, Math.sin(i / n * Math.PI) * r * k]); b.push(x, y, z, ry); b.mat(...(live ? IRON : ['wood_dark', 0x8a7c70])); b.prism([...arc(DIAL + .030), [-DIAL - .030, -.030], [DIAL + .030, -.030]], 0, .012); b.mat('linen', 0xd0c4a4); b.prism([...arc(DIAL + .008), [-DIAL - .008, -.012], [DIAL + .008, -.012]], .012, .014); b.mat('brass', 0xc0a870); b.path([...arc(DIAL + .010), [-DIAL - .010, -.014], [DIAL + .010, -.014], [DIAL + .010, 0]].map(([u, v]) => [u, v, .014]), .0045, 6);
    b.mat('plain', 0x17120e); for (let i = 0; i < 6; i++) { const a = turnOf(i), c = Math.cos(a), q = Math.sin(a); small(b, i + 1, c * (DIAL - .026), q * (DIAL - .026) + .004, .0155, .52); } b.pop();
    const q = new Geo(live ? -1 : s.id); q.mat('castiron', 0x2c2824); q.prism([[-.018, -.0040], [DIAL * .58, -.0014], [DIAL * .66, 0], [DIAL * .58, .0014], [-.018, .0040]], .018, .0205); q.push(0, 0, .014, 0, Math.PI / 2); q.mat('brass', 0xc0a870); q.lathe(0, 0, 0, [[.011, 0], [.010, .007], [.005, .0095], [0, .010]], 16); q.pop();
    const g = new THREE.Group(), m = live ? this.lit(this.part(q, { cast: false })) : q.mesh(MAT.std, { dynamic: true, cast: false }); g.position.set(x, y, z); g.rotation.y = ry; g.add(m); to.add(g); this.needles.push({ f, g, m, at: -1 });
  }
  // what belongs to the lift on this floor: the buttons in the car can be pressed while it is there
  *build(s) { yield; void s; }
  // The car, the shaft and what the car hangs on. Once, when the house stands
  make() {
    const H = this.H, zm = (ZF + Z1) / 2, D = ZF - Z1, WD = ['wood_dark', 0xf0c8a8], IN = ['wood_dark', 0xc49478], iron = ['castiron', 0x35322e], b = new Geo(-1), px = X + HW - .012 - BACK, pz = ZF - D / 6;
    // its walls go up through the whole house, and so does the front of the shaft while somebody rides
    for (const q of [[X - SW, ZB, X - HW, SHAFT.z1 - .06], [X + HW, ZB, X + SW, SHAFT.z1 - .06], [X - HW, ZB, X + HW, Z1]]) H.solidBox(...q, -3, 25); H.solidBox(X - SW, ZF + .02, X + SW, SHAFT.z1 + .1, -3, 25, () => !!this.ride); for (const k of [-1, 1]) H.solidBox(k < 0 ? X - HW : X + GW - .2, ZF - .02, k < 0 ? X - GW : X + HW, SHAFT.z1, -3, 25);
    b.push(X, 0, 0);
    // a wall of the car: a sheet of dark wood in a frame, raised panels below, and above them more wood or a window of clouded glass. u runs along it, 0 in its middle
    const wall = (x, z, ry, w, n, rail, glass) => { b.push(x, 0, z, ry); b.mat(...IN); b.box(0, -.02, -.026, w + .06, H0 + .04, .042, { b: 0 }); b.mat(...WD); for (const [v, k] of [[.10, .08], [.98, .10], [H0 - .12, .12]]) b.box(0, v, .002, w, k, .022, { b: .004 }); const c = w / n; for (let i = 0; i <= n; i++) b.box(clamp(-w / 2 + i * c, -w / 2 + .035, w / 2 - .035), .18, .001, .07, H0 - .28, .020, { b: .004 });
      for (let i = 0; i < n; i++) { const u = -w / 2 + (i + .5) * c, a = c - .15; b.mat(...WD); b.box(u, .24, -.004, a, .68, .018, { b: .009 }); if (!glass) { b.box(u, 1.14, -.004, a, H0 - 1.32, .018, { b: .009 }); continue; } b.mat('glaze', 0x857e6c); b.box(u, 1.09, -.006, a + .06, H0 - 1.22, .006, { b: 0 }); b.mat(...WD); b.box0(u, 1.09, .002, .018, H0 - 1.22, .012, { b: .003 }); for (const k of [1, 2]) b.box0(u, 1.09 + (H0 - 1.22) * k / 3 - .009, .002, a + .07, .018, .012, { b: .003 }); }
      b.mat(...iron); b.box(0, 0, .004, w, .11, .012, { b: .003 }); if (rail) { b.mat('brass', 0xa89468); b.tube([-w / 2 + .12, .90, .058], [w / 2 - .12, .90, .058], .011, .011, 10); for (const u of [-w / 2 + .16, w / 2 - .16]) b.tube([u, .90, 0], [u, .90, .058], .007, .007, 8); } b.pop(); };
    wall(0, Z1, 0, HW * 2, 3, 1, 1); wall(-HW, zm, Math.PI / 2, D, 3, 1); wall(HW, zm, -Math.PI / 2, D, 3, 0);
    // its front: beside the gate wood below and bars above, so that one sees the floors go by
    for (const k of [-1, 1]) { const w = HW - GW, x = k * (HW + GW) / 2; b.mat(...WD); for (const u of [k * (GW + .022), k * (HW - .022)]) b.box(u, 0, ZF, .044, H0, .050, { b: .004 }); b.box(x, .0, ZF, w - .08, .92, .026, { b: 0 }); for (const s of [-1, 1]) b.box(x, .20, ZF + s * .013, w - .16, .60, .014, { b: .007 }); b.box(x, .92, ZF, w - .06, .05, .046, { b: .004 }); b.mat(...IRON); for (let i = 0; i < 3; i++) b.box0(x + (i - 1) * (w - .09) / 3, .97, ZF, .0125, 1.16, .0125, { b: .0015 }); }
    b.mat(...WD); b.box(0, 2.10, ZF, HW * 2, H0 - 2.10, .050, { b: .004 }); b.mat(...IRON); b.box(0, 2.055, ZF - .024, GW * 2, .036, .038, { b: .003 }); b.mat(...BRASS); b.box(0, .001, ZF - .010, GW * 2, .009, .085, { b: .002 });
    // floor with its carpet, ceiling, and the round lamp under it
    b.mat('wood_dark', 0x9a8a7c); b.box(0, -.09, zm, HW * 2 + .06, .088, D + .06, { b: 0 }); b.mat('carpet_red'); H.flat(b, -HW + .012, Z1 + .012, HW - .012, ZF - .055, .008, 1); b.mat('wood_paint', 0xb8b09a); b.box(0, H0, zm, HW * 2 + .06, .02, D + .06, { b: 0 }); b.mat(...WD); for (const [x, z, a, c] of [[0, ZF - .055, HW * 2, .06], [0, Z1 + .03, HW * 2, .06], [-HW + .03, zm, .06, D], [HW - .03, zm, .06, D]]) b.box(x, H0 - .045, z, a, .045, c, { b: .008 });
    b.mat('brass', 0xa89468); b.push(0, H0, zm, 0, Math.PI); b.lathe(0, 0, 0, [[.205, 0], [.205, .016], [.186, .030], [.172, .022]], 36); b.pop();
    // on its roof the beam it hangs from
    b.mat(...iron); b.box(0, H0 + .02, zm, HW * 2 + .2, .07, .12, { b: .004 }); b.box(0, H0 + .09, zm, .34, .05, .16, { b: .004 }); for (const k of [-1, 1]) { b.box(k * (HW + .085), -.09, zm, .03, H0 + .18, .10, { b: .003 }); b.box(k * (HW + .115), H0 - .05, zm, .07, .14, .07, { b: .004 }); b.box(k * (HW + .115), -.05, zm, .07, .14, .07, { b: .004 }); }
    // the plate with its buttons, on the right of whoever comes in
    // Both the buttons and the dial over them sit on one thick plate of bronze, screwed to the panel over its mouldings, with a round head for the dial
    b.push(HW, 0, pz, -Math.PI / 2); { const w = .212, y0 = .795, yc = 1.625, c = .018, k = BACK + .012, n = 28, out = d => [[-w + d + c, y0 + d], [w - d - c, y0 + d], [w - d, y0 + d + c], ...Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI) * (w - d), yc + Math.sin(i / n * Math.PI) * (w - d)]), [-w + d, y0 + d + c]];
      b.mat(...PLATE); b.prism(out(0), -.012, k - .003); b.prism(out(.003), k - .004, k); b.mat(...BRASS); const e = out(.012); b.path([...e, e[0]].map(([u, v]) => [u, v, k]), .0042, 6);
      for (const [u, v] of [[-1, y0 + .034], [1, y0 + .034], [-1, 1.21], [1, 1.21], [-1, 1.56], [1, 1.56]]) { const x = u * (w - .034); b.mat('castiron', 0x8a8274); b.ball(x, v, k, .0085, 12, 1, .5); b.mat('plain', 0x0e0c0a); b.box(x, v - .0008, k + .0040, .012, .0016, .0012, { b: 0 }); } } b.pop();
    b.push(HW - .012 - BACK, 0, pz, -Math.PI / 2); b.mat('brass', 0xb8a070); b.box(0, .86, 0, .150, .66, .008, { b: .003 }); b.mat('castiron', 0x504c44); for (const u of [-.064, .064]) for (const v of [.874, 1.506]) b.ball(u, v, .0045, .0045, 8, 1, .5);
    for (let i = 0; i < 6; i++) { const v = .925 + i * .088; b.push(.026, v, .004, 0, Math.PI / 2); b.mat('brass', 0xe0cc98); b.lathe(0, 0, 0, [[.023, 0], [.023, .004], [.019, .006], [.018, .003]], 24); b.mat('plain', 0x1c1a18); b.lathe(0, 0, 0, [[.0175, .001], [.017, .008], [.012, .0105], [0, .0115]], 20); b.pop(); b.mat('plain', 0x120e0a); small(b, i + 1, -.034, v, .006, .55); for (let f = 0; f < 6; f++) H.T.push({ sp: [this.id[f]], p: v3(px - .01, LV[f] + v, pz + .026), r: 1.7, a: .88, press: i, on: () => this.g.player.space === this.id[f] && this.near === f && !this.phase, label: 'Floor ' + (i + 1), act: () => this.press(f, i) }); }
    this.hole(b, 0, 1.468, .004); b.pop();
    const car = this.car = new THREE.Group(); car.matrixAutoUpdate = false; car.position.set(X, this.y, 0); this.dial(b, null, null, HW - .012 - BACK, 1.62, pz, -Math.PI / 2, car, true); const body = this.lit(this.part(b)); for (const m of body.children) m.position.x = 0; b.pop(); body.position.set(-X, 0, 0); car.add(body);
    const q = this.gate2 = this.copy(this.gate(9, GH + .02, [[.30, .86], [1.12, 1.68]])); this.lit(q.m); q.m.position.set(0, 0, ZF - .024); car.add(q.m);
    const l = new Geo(-1), glow = MAT.glow(); l.mat('ceramic', 0xe8dcc0); l.push(0, H0, zm, 0, Math.PI); l.lathe(0, 0, 0, [[.172, .018], [.150, .046], [.095, .066], [0, .074]], 32); l.pop(); const bowl = this.lit(l.mesh(glow, { dynamic: true, door: 1 })); car.add(bowl);
    // the shaft: brick, from a pit under the ground floor to the wheel under the roof. Nothing on it says which floor it is: the dial in the car does
    const s = new Geo(-1), y0 = -1.1, y1 = LV[5] + CH(5) + .1, z1 = Z0 - .006, zr = (Z1 + ZF) / 2, L = X - SW, R = X + SW; s.mat('brick', 0x8a8078); s.quad([L, y0, ZB], [R, y0, ZB], [R, y1, ZB], [L, y1, ZB]); s.quad([L, y0, z1 + .08], [L, y0, ZB], [L, y1, ZB], [L, y1, z1 + .08]); s.quad([R, y0, ZB], [R, y0, z1 + .08], [R, y1, z1 + .08], [R, y1, ZB]);
    for (let f = -1; f < 6; f++) { const a = f < 0 ? y0 : LV[f] + ARCH, c = f < 5 ? LV[f + 1] - .15 : y1; s.mat('brick', 0x8a8078); s.quad([R, a, z1], [L, a, z1], [L, c, z1], [R, c, z1]); if (f > 4) continue; s.mat(...iron); s.box(X, c, Z0 + .006, SW * 2, .149, .05, { b: .004 }); }
    s.mat('stone_dark'); s.quad([L, y0, z1], [R, y0, z1], [R, y0, ZB], [L, y0, ZB]); s.quad([L, y1, ZB], [R, y1, ZB], [R, y1, z1], [L, y1, z1]); s.mat(...iron); for (const k of [-1, 1]) { s.box0(X + k * (SW - .02), y0, zr, .02, y1 - y0, .10, { b: 0 }); s.box0(X + k * (SW - .055), y0, zr, .05, y1 - y0, .02, { b: 0 }); s.box0(X + k * .40, y0, ZB + .02, .03, y1 - y0, .03, { b: 0 }); for (let y = .6; y < y1; y += 1.9) s.box0(X + k * (SW - .008), y, zr, .02, .10, .24, { b: 0 }); }
    s.box(X, y1 - .32, zr, SW * 2, .10, .10, { b: 0 }); this.shaft = this.lit(this.part(s)); this.shaft.matrixAutoUpdate = false;
    const wh = new Geo(-1); wh.mat(...iron); wh.push(0, 0, 0, 0, 0, Math.PI / 2); wh.lathe(0, -.03, 0, [[.03, 0], [.15, 0], [.17, .006], [.155, .03], [.17, .054], [.15, .06], [.03, .06]], 32); wh.pop(); this.wheel = this.lit(this.part(wh)); this.wheel.position.set(X, y1 - .18, zr);
    const c = new Geo(-1); c.mat('castiron', 0x6a665e); for (const u of [-.05, 0, .05]) c.tube([u, 0, 0], [u, 1, 0], .0065, .0065, 6); const rope = () => this.lit(this.part(c, { cast: false })); this.rope = rope(); this.rope.position.set(X, 0, zr); this.rope2 = rope(); this.rope2.position.set(X, 0, ZB + .13);
    const wt = new Geo(-1); wt.mat('castiron', 0x4a4844); for (let i = 0; i < 7; i++) wt.box(0, i * .152, 0, .74, .148, .13, { b: .006 }); wt.mat(...iron); for (const k of [-1, 1]) wt.box(k * .39, -.04, 0, .04, 1.2, .09, { b: .004 }); wt.box(0, 1.10, 0, .82, .06, .10, { b: .004 }); this.weight = this.lit(this.part(wt)); this.weight.position.set(X, 0, ZB + .13); this.top = y1 - .2;
    this.all = [car, this.shaft, this.wheel, this.rope, this.rope2, this.weight]; for (const m of this.all) { m.visible = false; H.root.add(m); }
    this.lamp = this.g.lamps.add({ x: X, y: 0, z: zm, space: this.id[FIRST], color: 0xffc78a, power: this.v.lamp, range: 7.5, on: false, prio: 3, glow: [glow], glowPower: 1.5, car: 1, portals: [] }); this.set0();
  }
  // everything where the car is now
  set0() {
    const n = LV.slice(0, 6).reduce((a, l, i) => Math.abs(l - this.y) < Math.abs(LV[a] - this.y) ? i : a, 0), y = this.y, was = this.near, seen = [0, 1, 2, 3, 4, 5].filter(f => y < LV[f] + ARCH + .25 && y + H0 + .1 > LV[f] - .1); this.near = n; this.at0 = y; if (!this.car) return;
    this.car.position.y = y; this.car.updateMatrix(); this.car.matrixWorldNeedsUpdate = true; this.rope.position.y = y + H0 + .13; this.rope.scale.y = Math.max(.01, this.top - y - H0 - .13); const w = 16.35 - y; this.weight.position.y = w; this.rope2.position.y = w + 1.15; this.rope2.scale.y = Math.max(.01, this.top - w - 1.15); this.wheel.rotation.x = -y / .16;
    const l = this.lamp; l.y = y + H0 - .16; l.space = this.id[n]; if (this.seen.join() !== seen.join() || !l.portals.length || was !== n) { this.seen = seen; l.portals = seen.map(f => this.D[f]).map(d => ({ min: d.min, max: d.max, open: () => this.v.spill, space: d.spaces.find(q => q !== this.id[d.f]) })); this.H.stale = 1; }
  }
  // what of it is to be seen from here: the shaft through the gate of a floor, and the car if it is there or not far from it
  show(v) { if (!this.all) return; const F = [0, 1, 2, 3, 4, 5].filter(f => v.has(this.id[f])), on = this.H.active && F.length > 0, car = on && F.some(f => this.y < LV[f] + 4.5 && this.y > LV[f] - 4.5); for (const m of this.all) m.visible = on; this.car.visible = car;
    // out of the car one sees the next few metres of a corridor and no more: the rest of it need not be drawn, two floors at a time
    const within = !!this.H.S(this.g.player.space)?.lift; if (within) { for (const id of v) { const s = this.H.S(id); if (!s?.hall || !s.parts) continue; this.cut ??= new Set(); if (this.cut.has(s)) continue; this.cut.add(s); for (const p of s.parts) for (const m of p.children) { const b = m.geometry.boundingBox; if (b && (b.min.x > X + 8 || b.max.x < X - 8 || b.min.z > SHAFT.z1 + 8)) { m.visible = false; (this.hid ??= []).push(m); } } } }
    else if (this.cut) { for (const m of this.hid ?? []) m.visible = true; this.cut = this.hid = null; } }
  sees(v) { return this.seen.some(f => v.has(this.id[f])); }
  // the floor of the car, for whoever stands in it
  deck(x, z, y) { return this.car && Math.abs(x - X) < HW + .1 && z < SHAFT.z1 && z > Z1 - .1 && Math.abs(y - this.y) < .7 ? this.y : null; }
  // ---------------------------------------------------------------- what it does
  runs(f) { const F = this.g.S.flags; return RUNS.some(([k, l]) => F['open:' + k] && l.includes(f)); }
  // a key turned in the plate. What it has woken stays awake
  turn(f) { const g = this.g; for (const [k, l] of RUNS) if (l.includes(f) && g.gear.hasKey(this.H.keyOf(k).name)) { g.S.flags['open:' + k] = 1; return true; } return false; }
  // may it go there? Tries the key where it is not awake yet. returns how long to wait before it answers, or null
  wakes(f, p) { const g = this.g; g.audio.play('click', p, .7); if (this.runs(f)) return .15; if (this.turn(f)) { g.audio.play('unlock', p, .9); g.after(.7, () => g.audio.play('relay', p, .8)); return 1.0; } g.audio.play('locked', p, .8); g.say('locked', { gap: 4 }); return null; }
  call(f) { const d = this.D[f], p = v3(X - (GW + 1.25) / 2, LV[f] + 1.32, d.z), w = this.wakes(f, p); if (w == null) return false; if (this.phase) this.want = f; else this.set(f, w); return true; }
  press(f, to) { const w = this.wakes(to, v3(X + HW, LV[f] + 1.1, Z0 - .46)); if (w == null || this.phase) return false; this.set(to, w); return true; }
  set(to, wait) { this.phase = 'wait'; this.to = to; this.t = wait; }
  get here() { return this.g.S.lift ?? FIRST; }
  // who stands in the doorway, and who is in the car
  between(P, f) { const p = P.p; return Math.abs(p.y - LV[f]) < 1 && Math.abs(p.z - SHAFT.z1) < .38 && Math.abs(p.x - X) < .95; }
  inside(x, z, y, f) { return Math.abs(x - X) < HW + .1 && z < SHAFT.z1 && z > Z1 - .1 && Math.abs(y - LV[f]) < 1.4; }
  holds(P, f) { return P.space === this.id[f] && this.inside(P.p.x, P.p.z, P.p.y, f); }
  swing(d) { const k = smooth(0, 1, d.k); this.fold(d.gate, k); if (this.gate2 && d.f === this.here) this.fold(this.gate2, k); }
  open(f) { const d = this.D[f], H = this.H; for (const q of d.spaces) H.furnish(H.S(q)); if (!d.t) this.g.audio.play('grille', v3(d.x, d.y + 1, d.z), .55); d.t = 1; H.stale = 1; }
  // the lamp burns while the lift is wanted, moves or has just stopped, and while somebody stands in it. With a fault in it (Elevator
  // Presence) it does what it likes
  light(dt, P) { const l = this.lamp, used = this.phase === 'wait' ? this.t < .3 : !!this.phase; this.linger = used || this.holds(P, this.near) && this.runs(this.near) ? this.v.linger : Math.max(0, this.linger - dt); l.on = this.linger > 0; l.power = this.v.lamp * Math.max(.0005, this.fault?.k ?? 1); l.glowPower = 1.5 * (this.fault?.k ?? 1); }
  // before the torch and the player, or the torch would for one picture light the floor they have just left
  first(dt, P) { if (this.H.active) { this.update(dt, P); this.moved = 1; } }
  update(dt, P) { if (this.moved) { this.moved = 0; return; }
    const g = this.g, S = g.S, A = g.audio; this.light(dt, P); if (!this.phase) return this.hum(0, P); const from = this.here, d = this.D[from], p = v3(d.x, d.y + 1.2, d.z - 1);
    if (this.phase === 'wait') { if ((this.t -= dt) > 0) return; if (this.to === from) { this.phase = null; return this.open(from); } this.phase = 'shut'; this.t = 0; if (d.t) { d.t = 0; A.play('grille', p, .55); } return; }
    if (this.phase === 'shut') { // it does not shut on anybody
      if ((d.k || d.t) && this.between(P, from)) { if (!d.t) { d.t = 1; A.play('relay', p, .6); } this.t = this.v.patience; return; } if (this.t > 0) { if ((this.t -= dt) <= 0) { d.t = 0; A.play('grille', p, .55); } return; } if (d.k) return;
      this.phase = 'go'; this.t = 0; this.from = from; this.y = LV[from]; S.lift = this.to; this.way1 = Math.abs(LV[this.to] - LV[from]); this.pace = (LV[5] - LV[0]) / 5 / this.v.floor; this.long = this.way1 / this.pace + this.v.start; this.ride = this.holds(P, from) ? 1 : 0; this.cargo = [...new Set([...this.H.loose.drops, ...this.H.loose.moved])].filter(d => this.id.includes(d.space) && this.inside(d.p.x, d.p.z, d.p.y, from)); this.ahead(from); A.play('relay', p, .8); if (this.ride) g.shake(.14); this.H.power.trip(this.ride ? null : p); return;
    }
    const dir = Math.sign(this.to - this.from), y0 = this.y; this.t += dt; const end = this.t >= this.long, n = Math.round(this.at); this.y = end ? LV[this.to] : LV[this.from] + dir * along(this.t, this.way1, this.pace, this.v.start); if (Math.round(this.at) !== n) A.play('relay', this.ride ? null : v3(X, this.y + 1, Z1), .35);
    const was = this.near; this.set0(); this.carry(P, this.y - y0, was); this.pose(end); this.hum(Math.sin(Math.PI * clamp(this.t / this.long, .06, .94)) ** .4, P); if (!end) { if (this.ride) g.shake(this.v.shake); return; }
    const rode = this.ride; this.phase = null; this.ride = 0; for (const d of this.cargo) this.H.loose.write(d); this.cargo = []; this.hum(0, P); if (rode) this.H.enter(P, this.id[this.from]); A.play('thud', v3(d.x, LV[this.to] + 1, d.z - 1), .35); g.shake(rode ? .12 : 0); this.open(this.to);
    if (this.want != null) { const w = this.want; this.want = null; if (w !== this.to) this.set(w, 1.2); }
  }
  // the bounced light of the floors it is about to pass
  ahead(f) { const b = this.g.pipe.bounce, dir = Math.sign(this.to - this.from); if (this.ride) for (let k = 1; k < 3; k++) { const n = f + dir * k; if ((this.to - n) * dir >= 0) b.load(n); } }
  // everything in the car goes along with it
  carry(P, dy, was) {
    const H = this.H, L = H.loose, n = this.near, z = this.id[n]; if (was !== n) { H.furnish(H.S(z)); this.ahead(n); H.stale = 1; }
    for (const d of this.cargo) { d.p.y += dy; if (d.space !== z) { d.space = z; L.skin(d); } L.pose(d); }
    if (!this.ride) return; if (Math.abs(P.p.y - (this.y - dy)) > .9 || Math.abs(P.p.x - X) > SW || P.p.z > SHAFT.z1 || P.p.z < ZB) { this.ride = 0; return; } /* something else has taken them away */ P.p.y = this.y; P.eyeY += dy; if (H.notes.at) H.notes.at.y += dy; P.space = z; H.f = n; P.camera(0);
  }
  hum(v, P) { const y = this.y, d = this.ride ? 0 : Math.hypot(P.p.x - X, (P.p.y - y) * .7, P.p.z - Z1); this.g.audio.bed('lift', this.g.house.active ? v * .55 / (1 + d * d * .03) : 0, .3); }
  pose(all) { const at = this.at; for (const n of this.needles) if (n.at !== at && (all || n.f == null || this.H.vis.has(this.D[n.f].spaces[0]) || this.H.vis.has(this.D[n.f].spaces[1]))) { n.at = at; n.m.rotation.z = turnOf(at); n.g.updateMatrixWorld(true); } }
  // Whoever wakes up or comes back in the car finds it on the floor they are nearest to, with its gate open
  reset(S) {
    this.phase = null; this.want = null; this.ride = 0; this.cargo = []; this.fault = null; this.linger = 0; const p = S.pos, f = p && Math.abs(p.x - X) < HW + .1 && p.z < SHAFT.z1 && p.z > Z1 - .1 ? LV.slice(0, 6).reduce((a, l, i) => Math.abs(l - p.y) < Math.abs(LV[a] - p.y) ? i : a, 0) : -1;
    if (f >= 0) { S.lift = f; p.y = LV[f]; p.space = this.id[f]; } this.y = LV[S.lift ?? FIRST]; if (f >= 0) this.D[f].k = this.D[f].t = 1; this.swing(this.D[this.here]); this.set0(); this.pose(true);
  }
  // Older saves. From when there was a staircase here: whoever stood on it, and what lay on it, is in front of the lift on that floor.
  // From when there was a room with a door before the lift on three floors: that is a part of the corridor now
  static older(S) {
    for (const e of [S.pos, ...(S.out || []).map(e => e.p && { x: e.p[0], y: e.p[1], z: e.p[2], e })]) if (e) { const f = floorOf(e.y), b = BAYS[f]; if (b && e.x > b.x0 && e.x < b.x1 && e.z > b.z0 && e.z < b.z1 + .05) { const o = e.e; if (o) o.sp = sid(f, HALL); else { e.space = sid(f, HALL); if (e.z < SHAFT.z1 + .5) e.z = SHAFT.z1 + .5; } } }
    const F = S.flags, was = k => F['open:' + k], at = (x, z) => x > SHAFT.x0 && x < SHAFT.x1 && z > SHAFT.z0 && z < SHAFT.z1; if (was('B:3')) F['open:lift:4-5'] = 1; if (['gate:B4', 'gate:B5', 'B:2', 'B:1.5', 'B:1'].some(was)) F['open:lift:all'] = 1; for (const k in F) if (/^open:(gate:)?B/.test(k)) delete F[k]; if (S.lift !== undefined) return S;
    const p = S.pos; if (p && at(p.x, p.z)) { const f = floorOf(p.y); S.pos = { x: X, y: LV[f], z: FRONT, yaw: 0, space: spaceAt(X, FRONT, f) }; } for (const e of S.out || []) if (e.p && at(e.p[0], e.p[2])) { const f = floorOf(e.p[1]); e.p = [X + .3, LV[f] + .05, FRONT + .1]; e.sp = spaceAt(X, FRONT, f); e.air = 1; } return S;
  }
}
