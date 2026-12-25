// What a hand can hold besides a torch or a phone: a match, a candle with or without a holder, a glow stick. All of it is modelled
// upright round the place where the fingers close. `body` is the part that burns down, `base` and `top` are its two ends.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { keyModel, lookOf } from '../world/keys.js';
let GLOW;
export const ITEMS = ['match', 'candle', 'holder', 'glow', 'dish', 'battery', 'letter', 'key'];
// e: a group to fill. mesh(q, material) makes what is modelled visible, in the hand or in a mirror
export function itemGeo(e, k, mesh) {
  const q = new Geo(-1), U = e.userData, burns = (base, top, x, z, f) => { const w = new Geo(-1), g = U.body = new THREE.Group(); f(w); g.add(mesh(w)); g.position.set(x, base, z); e.add(g); U.base = base; U.top = new THREE.Vector3(x, top, z); };
  if (k === 'match') { q.mat('wood_light', 0x8a7050); q.tube([0, -.004, 0], [.0015, .018, 0], .0016, .0015, 5); e.add(mesh(q)); burns(.014, .058, .0015, 0, w => { w.mat('wood_light', 0xe0c090); w.tube([0, 0, 0], [.0045, .036, -.002], .0016, .0014, 5); w.mat('plain', 0x120c0a); w.tube([.0045, .036, -.002], [.0055, .044, -.003], .0015, .0008, 5); }); U.top.x += .0055; }
  else if (k === 'candle') burns(-.034, .120, .003, -.006, wax);
  else if (k === 'holder' || k === 'dish') { // a saucer with a cup in the middle and a ring for the fingers
    const X = .066; q.mat('brass', 0xffffff); q.lathe(X, -.026, -.006, [[0, 0], [.030, 0], [.044, .004], [.052, .013], [.054, .015], [.052, .016], [.043, .007], [.029, .0035], [.0145, .0035], [.0125, .008], [.0125, .024], [.0150, .027], [.0130, .028], [.0098, .026], [.0098, .008], [0, .008]], 32); q.push(.004, -.004, -.004, 0, 0, 0); const n = 14; q.path(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 6.28319; return [Math.cos(a) * .014, Math.sin(a) * .014, 0]; }), .0024, 7); q.pop(); q.box(.0165, -.0145, -.004, .010, .003, .010, { b: .001 }); e.add(mesh(q)); if (k === 'holder') burns(-.018, .136, X, -.006, wax); }
  else if (k === 'glow') { q.mat('plain', 0x16351c); q.cyl(0, .046, 0, .0092, .0088, .012, 16); q.path([[-.004, .058, 0], [-.004, .068, 0], [0, .072, 0], [.004, .068, 0], [.004, .058, 0]], .0017, 6); e.add(mesh(q)); const w = new Geo(-1); w.mat('plain', 0x22ff44); w.lathe(0, -.096, 0, [[0, 0], [.005, .002], [.0078, .008], [.0082, .02], [.0082, .142]], 16); if (!GLOW) { GLOW = MAT.glow(); GLOW.emissiveIntensity = .9; } e.add(mesh(w, GLOW)); }
  else if (k === 'battery') { for (const [x, z] of [[.012, -.020], [.062, -.028]]) { q.mat('plain', 0xa83022); q.cyl(x, -.012, z, .024, .024, .1, 20); q.mat('plain', 0x17181a); q.cyl(x, -.008, z, .0245, .0245, .030, 20, { caps: false }); q.mat('metal', 0xc8c4b8); q.cyl(x, .088, z, .009, .009, .007, 12); q.cyl(x, -.013, z, .0215, .0215, .002, 16); } e.add(mesh(q)); }
  else if (k === 'letter') { q.push(.032, .035, -.003, -.02, -.10, .06); q.mat('paper', 0xe8dcc0); q.box(0, -.05, 0, .15, .1, .0025, { b: 0 }); q.mat('linen', 0xd8caa8); for (const s of [-1, 1]) q.quad([-.075, .05 * s, .0016], [.075, .05 * s, .0016], [.004, .002, .003], [-.004, .002, .003]); q.mat('plain', 0x6a1414); q.push(0, .003, .002, 0, Math.PI / 2); q.ball(0, 0, 0, .009, 14, .35); q.pop(); q.pop(); e.add(mesh(q)); }
  else if (k === 'key') U.make = mesh; // which one: see showKey
  else if (k === 'phone') { q.mat('plain', 0x101113); q.box(0, -.0775, 0, .076, .155, .009, { b: .004 }); e.add(mesh(q)); }
}
function wax(w) { const H = .154; w.mat('plain', 0xe2d8ba); w.lathe(0, 0, 0, [[0, 0], [.0088, 0], [.0088, H - .022], [.0083, H - .010], [.0062, H - .008], [0, H - .010]], 20); w.lathe(.0062, H * .74, .005, [[0, -.016], [.0022, -.012], [.0026, 0], [.0014, .014], [0, .016]], 8); w.lathe(-.0066, H * .56, .004, [[0, -.012], [.0019, -.008], [.0022, 0], [.0012, .010], [0, .013]], 8); w.mat('plain', 0x1a1612); w.tube([0, H - .011, 0], [.001, H, 0], .0009, .0007, 5); }
// The keys all look different. Each is modelled the first time it is taken in hand: bow between the fingers, bit up
export function showKey(e, name) { const L = lookOf(name), U = e.userData, K = e.keys ??= {}; if (!K[L]) { const q = new Geo(-1); q.push(0, L === 'tag' ? .026 : .044, 0, .5, 0, Math.PI); keyModel(q, name, true); q.pop(); e.add(K[L] = U.make(q)); } for (const k in K) K[k].visible = k === L; }
