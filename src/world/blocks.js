// What stands in the way on the route through the house: sliding grilles and glasshouse doors that open with a key, broken steps,
// and furniture piled up in corridors, doorways and on stairs. None of it can be climbed, squeezed past or jumped.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { rng, damp, lerp, clamp, smooth } from '../core/util.js';
import { LV, CH, FL, HALL, ARCH, sid, SH, back, FLIGHTS, stairY, OLDHOLE, LEFT, GH } from './plan.js';
import { PROP } from './props.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// ---------------------------------------------------------------- grilles and glass doors
// grille: in front of the lane up (1) or down (2) of a shaft on floor f. glass: at the end s of a glasshouse
const BARS = 11, FOLD = .85;
const GATES = [{ id: 'grille:C2', f: 1, sh: 'C', lane: 1 }, { id: 'grille:A3', f: 2, sh: 'A', lane: 1 }, { id: 'grille:A5', f: 4, sh: 'A2', lane: 1 }, { id: 'gate:B4', f: 3, sh: 'B', lane: 2 }, { id: 'gate:B5', f: 4, sh: 'B', lane: 1 }, ...GH.flatMap((g, i) => [-1, 1].map(e => ({ id: `glass:${'LR'[i]}${e < 0 ? 'back' : 'front'}`, glass: g, e })))];
export const GLASS = { a: 20.35, b: 21.45, h: 2.12 }; // the doorways in the ends of the glasshouses, by |x|
export class Locks {
  constructor(H) { this.H = H; this.g = H.g; this.all = []; }
  build(step) { for (const G of GATES) { const e = { ...G, key: this.H.keyOf(G.id), k: 0, t: 0 }; this.all.push(e); G.glass ? this.glass(e) : this.grille(e); e.solid.thin = true; } }
  by(id) { return this.all.find(e => e.id === id); }
  use(e) {
    const g = this.g; if (e.t) return; const p = e.p; if (!g.gear.hasKey(e.key.name)) { g.audio.play('locked', p, 1); return g.say('locked', { gap: 4 }); }
    g.S.flags['open:' + e.id] = 1; e.t = 1; e.wait = .55; g.audio.play('unlock', p, .9); g.after(.5, () => g.audio.play(e.glass ? 'drawerOpen' : 'grille', p, 1));
  }
  entry(e, sp) { this.H.T.push({ sp, p: e.p, r: 2, a: .82, gate: e, on: () => !e.t, label: 'Open', act: () => this.use(e) }); }
  grille(e) {
    const H = this.H, s = SH[e.sh], y = LV[e.f], lane = e.lane === 1 ? [s.z1[0], s.z1[1] + .05] : [s.z2[0] - .05, s.z2[1]], w0 = e.lane === 1 ? lane[0] + .02 : lane[1] - .02, d = e.lane === 1 ? 1 : -1, span = lane[1] - lane[0] - .06, u = s.xs - s.dir * .12, h = CH(e.f) - .02, id = H.idAt(...back(s, s.xs - s.dir * .5, (lane[0] + lane[1]) / 2), y), room = H.S(id);
    const G = new THREE.Group(); G.position.y = y; if (s.rot) G.rotation.y = Math.PI / 2; room.g.add(G); const mesh = q => { const m = q.mesh(MAT.std, { dynamic: true }); m.position.set(u, 0, w0); G.add(m); return m; }, geo = () => new Geo(id), iron = [0x34332f, 0x4a4038];
    { const b = geo(); b.mat('castiron', iron[0]); b.box(0, h - .07, d * span / 2, .075, .07, span + .04, { b: .004 }); b.box(0, .001, d * span / 2, .05, .012, span + .04, { b: .002 }); b.box(0, 0, 0, .05, h, .03, { b: .004 }); b.box(0, 0, d * (span + .015), .05, h, .03, { b: .004 }); mesh(b).matrixAutoUpdate = true; }
    const bar = (() => { const b = geo(); b.mat('rust', 0x5a5048); for (const x of [-.013, .013]) b.box(x, .03, 0, .007, h - .12, .022, { b: .0015 }); return b; })(); e.bars = []; for (let i = 0; i < BARS; i++) { const m = mesh(bar); e.bars.push(m); }
    { const b = geo(), c = span / (BARS - 1), n = 7, r = (h - .30) / n; b.mat('rust', 0x64594e); for (let i = 0; i < BARS - 1; i++) for (let j = 0; j < n; j++) for (const [x, q] of [[-.004, 1], [.004, -1]]) { const z0 = d * i * c, z1 = d * (i + 1) * c, ya = .12 + r * (j + (q > 0 ? 0 : 1)), yb = .12 + r * (j + (q > 0 ? 1 : 0)); for (const o of [0, 1]) { const p = [[x, ya - .008, z0], [x, yb - .008, z1], [x, yb + .008, z1], [x, ya + .008, z0]]; b.quad(...(o ? p : p.reverse()), null, [o ? 1 : -1, 0, 0]); } } e.net = mesh(b); }
    { const b = geo(); b.mat('castiron', iron[1]); b.box(0, .94, 0, .055, .20, .075, { b: .006 }); b.mat('brass', 0xb09868); for (const x of [-1, 1]) { b.box(x * .029, 1.0, 0, .003, .075, .045, { b: .001 }); b.box(x * .034, 1.12, 0, .012, .02, .05, { b: .004 }); } b.mat('plain', 0x050403); for (const x of [-1, 1]) b.box(x * .031, 1.02, 0, .001, .026, .008, { b: 0 }); e.lock = mesh(b); }
    e.span = span; e.d = d; e.w0 = w0; const P = (a, z) => back(s, a, z), [x0, z0] = P(u - .05, lane[0] - .05), [x1, z1] = P(u + .05, lane[1] + .05); e.solid = H.solidBox(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y, y + h, () => e.k < .8);
    // what is folded up at the side stays solid
    const [f0, g0] = P(u - .04, w0), [f1, g1] = P(u + .04, w0 + d * .24); H.solidBox(Math.min(f0, f1), Math.min(g0, g1), Math.max(f0, f1), Math.max(g0, g1), y, y + h, () => e.k >= .8).thin = true;
    const [px, pz] = P(u, w0 + d * (span - .08)); e.p = v3(px, y + 1.04, pz); this.entry(e, [id]); this.place(e);
  }
  // the end wall of a glasshouse has a doorway; its door runs on a rail inside
  glass(e) {
    const H = this.H, g = e.glass, s = Math.sign(g.x0 + g.x1), z = e.e * 19.1, w = GLASS.b - GLASS.a, h = GLASS.h, G = new THREE.Group(); H.grounds.g.add(G); const q = new Geo(0), gl = new Geo(0); q.mat('wood_paint', 0x7d8573); for (const x of [-w / 2 + .03, w / 2 - .03]) q.box(x, .02, 0, .075, h, .045, { b: .004 }); for (const [y, k] of [[.02, .16], [.95, .07], [h - .08, .09]]) q.box(0, y, 0, w, k, .042, { b: .004 }); q.box(0, 1.02, 0, .03, h - 1.05, .03, { b: .003 }); q.box(0, .16, 0, w - .1, .8, .022, { b: .002 }); q.mat('castiron', 0x3a3a36); for (const f of [-1, 1]) q.box(-w / 2 + .05, .98, f * .03, .06, .17, .02, { b: .004 }); q.mat('plain', 0x050403); for (const f of [-1, 1]) q.box(-w / 2 + .05, 1.02, f * .0405, .008, .026, .002, { b: 0 });
    gl.mat('plain', 0xffffff); gl.quad([-w / 2 + .05, 1.0, 0], [w / 2 - .05, 1.0, 0], [w / 2 - .05, h - .05, 0], [-w / 2 + .05, h - .05, 0]); for (const [b, m] of [[q, MAT.std], [gl, MAT.glass]]) G.add(b.mesh(m, { dynamic: true, cast: b === q })); G.position.set(s * (GLASS.a + w / 2), 0, z - e.e * .13); if (s < 0) G.rotation.y = Math.PI; e.G = G; e.x0 = G.position.x; e.s = s; e.w = w;
    const a = s * GLASS.a, c = s * GLASS.b; e.solid = H.solidBox(Math.min(a, c) - .05, z - .2, Math.max(a, c) + .05, z + .1, -1, 3, () => e.k < .8); e.p = v3(s * (GLASS.a + .05), 1.04, z - e.e * .1); this.entry(e, [0]); this.place(e);
  }
  place(e) {
    const k = smooth(0, 1, e.k); if (e.glass) { e.G.position.x = e.x0 + e.s * (e.w + .02) * k; e.G.updateMatrixWorld(true); return; }
    const l = e.span * (1 - FOLD * k); e.bars.forEach((m, i) => { m.position.z = e.w0 + e.d * l * i / (BARS - 1); }); e.net.scale.z = 1 - FOLD * k; e.lock.position.z = e.w0 + e.d * (l - .02); e.net.parent.updateMatrixWorld(true);
  }
  update(dt) { for (const e of this.all) { if (e.k === e.t) continue; if (e.wait > 0) { e.wait -= dt; continue; } e.k = Math.min(1, e.k + dt * (e.glass ? .7 : .75)); this.place(e); this.g.lamps.dirty(); } }
  reset(S) { for (const e of this.all) { e.k = e.t = S.flags['open:' + e.id] ? 1 : 0; e.wait = 0; this.place(e); } }
}
// ---------------------------------------------------------------- broken steps
// The first few steps are sound, the next has snapped, and after it there is nothing until the last ones under the floor above.
export function broken(H, { b, s, f, F, y, X, bar, solid, newel, flight, under, lo, hi, a1, a2, L, st, WD }) {
  const run = s.run, m = y + F.H / 2, top = LV[f + 1], R = rng('wreck' + s.k + f), edge = LEFT * st, A3 = s.k === 'A' && f === 3, W = ['floor_worn', 0xb8a898], raw = ['wood_mid', 0xd8c0a0];
  flight(s.z1, a1, lo, y, F.H / 2, 0, run, 0, LEFT); if (!under) newel(0, a1, y);
  const plank = (u, py, z, l, w, ry, rx, rz) => { b.push(X(u), py, z, ry, rx, rz); b.mat(...W); b.box(0, 0, 0, l, .034, w, { b: .004 }); b.mat(...raw); const e = R.range(.05, .16), t = R.range(-.3, .3); b.prism([[l / 2 - .01, .004], [l / 2 + e, .010], [l / 2 + e * .4, .018], [l / 2 + e * .8, .028], [l / 2 - .01, .032]], -w * .5, w * t * .5); b.pop(); };
  const g = s.dir > 0 ? 0 : Math.PI, at = u => y + F.H / 2 * u / run, w = a1 - lo; // the step that snapped: two ends of it, hanging
  plank(edge + st * .4, at(edge + st) - .06, lo + w * .17, .28, w * .32, g, 0, -.10); plank(edge + st * .5, at(edge + st) - .20, a1 - w * .16, .30, w * .26, g + .1, .1, -.75); b.mat(...WD); for (const z of [lo + .06, a1]) { b.push(X(edge), at(edge) - .06, z, g, 0, -.55 - R() * .3); b.box(.18, -.12, 0, .42, .20, .05, { b: .004 }); b.pop(); }
  b.push(X(edge - .1), at(edge) + .62, a1 - .02, g + .06, 0, -.95); b.box(.5, 0, 0, 1.25, .06, .08, { b: .01 }); b.pop(); b.push(X(edge + .02), at(edge) + .12, (lo + a1) / 2, Math.PI / 2 + .12, 0, .16); b.box(0, 0, 0, w * .98, .055, .075, { b: .01 }); b.pop(); // the hand rail has come down, one length of it across the edge
  // what is left up there: the landing's ends in the wall, the last steps
  for (let i = 0; i < 9; i++) { const z = lo + (hi - lo) * (i + .5) / 9, l = R.range(.12, .7); plank(L - l / 2, m - .04 - R() * .02, z, l, (hi - lo) / 9 - .02, g + Math.PI, 0, R.range(-.04, .10)); } b.mat(...WD); b.box(X(L - .05), m - .26, (lo + hi) / 2, .1, .2, hi - lo, { b: .006 });
  if (!A3) { flight(s.z2, a2, hi, m, F.H / 2, run, 0, 7, 9); b.push(X(2.05 * st), top - .52, a2, g, 0, .5); b.mat(...WD); b.box(.2, 0, 0, .5, .22, .05, { b: .004 }); b.pop(); }
  // the thickness of the floor above
  if (A3) { // the way up is closed for good: boards nailed over it from below, on two battens
    const h = y + CH(f), q = OLDHOLE, xm = (q.x0 + q.x1) / 2, l = q.x1 - q.x0 + .36, n = 8, wd = (q.z1 - q.z0) / n; for (let i = 0; i < n; i++) { const e = R.range(-.07, .07); b.push(xm + e, h - .026, q.z0 + wd * (i + .5), R.range(-.012, .012), R.range(-.012, .012)); b.mat('floor_worn', [0xb8a898, 0xa89884, 0xc4b4a0][i % 3]); b.box(0, 0, 0, l + R.range(-.1, .06), .026, wd - .012, { b: .004 }); b.pop(); }
    for (const k of [.22, .78]) { b.push(lerp(q.x0, q.x1, k), h - .062, (q.z0 + q.z1) / 2, R.range(-.02, .02)); b.mat('wood_mid', 0xb8a890); b.box(0, 0, 0, .11, .036, q.z1 - q.z0 - .06, { b: .005 }); b.mat('metal', 0x4a4640); for (let i = 0; i < n; i++) for (const e of [-.025, .025]) b.box(e, -.004, q.z0 - (q.z0 + q.z1) / 2 + wd * (i + .5) + e, .011, .005, .011, { b: .002 }); b.pop(); }
  } else { const h = y + CH(f) - .01, q = { x0: Math.min(s.xs, s.end), x1: Math.max(s.xs, s.end), z0: lo, z1: hi }; b.mat('plaster', 0xffffff); H.face(b, { ax: 'x', at: q.z0 }, 1, 0, q.x0, q.x1, h, top); H.face(b, { ax: 'x', at: q.z1 }, -1, 0, q.x0, q.x1, h, top); H.face(b, { ax: 'z', at: q.x0 }, 1, 0, q.z0, q.z1, h, top); H.face(b, { ax: 'z', at: q.x1 }, -1, 0, q.z0, q.z1, h, top); }
  solid(1.0, 1.22, lo - .05, a1 + .06, y, y + F.H); // nobody gets any further
  if (!under) { // on the ground all of it lies in a heap where the stairs used to turn
    for (let i = 0; i < 46; i++) { const u = lerp(.25, L - .3, Math.sqrt(R())), z = u < edge + .5 ? R.range(a1 + .35, hi - .25) : R.range(lo + .3, hi - .3), q = clamp((u - .1) / 1.2) * .75; plank(u, y + .03 + R() * q, z, R.range(.5, 1.5), R.range(.10, .26), R() * 6.28, R.range(-.35, .35), R.range(-.45, .45)); } b.mat(...WD); for (let i = 0; i < 9; i++) { b.push(X(R.range(.7, L - .5)), y + R.range(.1, .6), R.range(a1 + .3, hi - .3), R() * 6.28, R.range(-.3, .3), R.range(-.7, .7)); b.box(0, 0, 0, R.range(.8, 1.7), .07, .09, { b: .008 }); b.pop(); }
    solid(.12, L, a1 + .05, hi, y, y + 2.2); solid(1.0, L, lo, hi, y, y + 2.2); }
}
// ---------------------------------------------------------------- piles of furniture
const BIG = [['wardrobe'], ['bookcase'], ['shelf', 'boxes'], ['crates'], ['cartons'], ['stackchairs'], ['trunk'], ['cot'], ['barrel']], TOP = [['chair'], ['trunk'], ['stackchairs'], ['table', ''], ['chair'], ['suitcases'], ['crates'], ['cartons'], ['chair']];
const mute = c => new Proxy({}, { get: (_, k) => k === 'W' ? c.W : () => ({ dead: 1 }) }); // nothing in a heap can be opened or taken
// fills the box x0..x1, z0..z1 up to h. base: the height of what it stands on
export function jam(H, s, [x0, z0, x1, z1], h, { base = () => LV[s.f], seed = '', sb } = {}) {
  const R = rng('jam' + s.f + seed + x0), X = x1 - x0 >= z1 - z0, W = X ? x1 - x0 : z1 - z0, D = X ? z1 - z0 : x1 - x0, b = H.geo(s, (x0 + x1) / 2, (z0 + z1) / 2), c = mute(H.ctx(s)), ctx = b.ctx, fine = b.swap; b.ctx = () => c; b.swap = null;
  const P = (u, v) => X ? [x0 + u, z0 + v] : [x0 + v, z0 + u], put = (n, k, u, v, y, ry, rx = 0, rz = 0, sc = 1) => { const Q = PROP[n], [x, z] = P(u, v); b.push(x, y, z, ry + (X ? 0 : Math.PI / 2), rx, rz, sc); b.push(0, 0, -Q[1] / 2); Q[3](b, R, c, k ?? ''); b.pop(); b.pop(); };
  const rows = Math.max(1, Math.round(D / 1.0)), dv = D / rows; let last = ''; const pick = (L, w, hh) => { for (let i = 0; i < 24; i++) { const q = R.pick(L), p = PROP[q[0]]; if (q[0] !== last && p[0] <= w + .12 && p[2] <= hh + .25) { last = q[0]; return q; } } return ['chair']; };
  for (let r = 0; r < rows; r++) { const v = dv * (r + .5), out = r < rows / 2 ? Math.PI : 0; let u = 0; while (u < W - .25) { let q = pick(BIG, W - u, h), p = PROP[q[0]]; const w = Math.min(p[0], W - u), m = u + w / 2, y0 = base(...P(m, v)); let y = y0; put(q[0], q[1], m, v, y, (rows > 1 ? out : R.chance(.5) ? 0 : Math.PI) + R.range(-.10, .10), 0, R.range(-.03, .03)); y += p[2] * .97;
      while (y < y0 + h - .3) { q = pick(TOP, Math.max(.6, w), Math.max(.8, y0 + h - y)); p = PROP[q[0]]; if (w > .95 && p[0] < .75) { put(q[0], q[1], m - w * .28, v, y, R.range(-.6, .6), R.range(-.1, .1), R.range(-.15, .15)); put('chair', '', m + w * .28, v + R.range(-.1, .1), y + 1.0, R.range(0, 6), Math.PI + R.range(-.15, .15), R.range(-.2, .2)); y += Math.min(p[2], 1.0) * .8; continue; } const over = /chair|table/.test(q[0]) && R.chance(.6); put(q[0], q[1], m + R.range(-.06, .06), v + R.range(-.08, .08), over ? y + p[2] * .93 : y, R.range(-.5, .5) + (R.chance(.5) ? Math.PI : 0), over ? Math.PI + R.range(-.12, .12) : R.range(-.08, .08), R.range(-.14, .14)); y += p[2] * .86; } u += w * .97; } }
  // boards, a broken bed frame and table legs pushed in between, so there is nothing to get a hold on
  for (let i = 0; i < 4 + W * 3 * rows; i++) { const [x, z] = P(R.range(.15, W - .15), R.range(.1, D - .1)), l = R.range(.7, 1.7); b.push(x, base(x, z) + R.range(.3, h * .75), z, (X ? 0 : Math.PI / 2) + R.range(-.35, .35), R.range(-.2, .2), R.range(-1.2, 1.2)); b.mat(R.pick(['wood_grey', 'wood_mid', 'wood_dark']), R.pick([0xb0a898, 0xd0c4b4])); b.box(0, -.02, 0, Math.min(l, W * .8), R.range(.05, .15), .03, { b: .003 }); b.pop(); }
  b.ctx = ctx; b.swap = fine; if (sb) H.solidBox(...sb); else { const y = base((x0 + x1) / 2, (z0 + z1) / 2); H.solidBox(x0, z0, x1, z1, y - .1, y + CH(s.f)); }
}
// where they are. In corridors: [floor, box]; the rest stands in a doorway or on the stairs
export const PILES = [[0, [15.4, -8.42, 17.9, -7.32]], [2, [10.85, 9.57, 12.3, 14.62]], [3, [-15.75, 12.35, -14.1, 13.35]], [3, [-.9, 12.25, .95, 13.35]], [3, [11.14, 12.3, 12.5, 13.4]], [4, [-13.98, 12.95, -12.7, 14.55]]];
export function* jams(H, s) {
  const f = s.f, y = LV[f]; if (s.hall) { if (s.id !== sid(f, HALL)) return; for (const [q, r] of PILES) if (q === f) { yield; jam(H, s, r, 2.15); } return; }
  const on = (k, lane, u0, u1, up) => { const S = SH[k], z = lane === 1 ? S.z1 : S.z2, F = FLIGHTS.find(F => F.s === S && F.f === (up ? f : f - 1)), a = S.xs + S.dir * u0, c = S.xs + S.dir * u1, r = [Math.min(a, c), z[0] + .06, Math.max(a, c), z[1] - .08]; jam(H, s, r, up ? 1.9 : 2.0, { base: (x, q) => stairY(F, x, clamp(q, z[0], z[1])) ?? y, seed: k + lane, sb: [r[0], z[0] - .05, r[2], z[1] + .06, up ? y : y - 1.1, up ? y + 2.6 : y + 1.75] }); };
  if (s.name === 'Stair A' && f === 1) jam(H, s, [-14.4, 13.95, -12.4, 14.95].map((v, i) => i === 1 ? 14.7 : i === 3 ? 15.75 : v), 2.3, { sb: [-14.5, 14.5, -12.3, 15.75, y, y + 3] });
  if (s.name === 'Stair C' && f === 4) jam(H, s, [12.4, 14.7, 14.4, 15.75], 2.3, { sb: [12.3, 14.5, 14.5, 15.75, y, y + 3] });
  if (s.name === 'Stair A' && f === 2) on('A', 2, .08, 1.7, false); if (s.name === 'Stair C' && f === 2) on('C', 1, .08, 1.7, true); if (s.name === 'Stair C' && f === 3) on('C', 2, .08, 1.7, false);
}
