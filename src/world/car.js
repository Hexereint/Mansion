// The Rationalist's / Stranger's / Coward's car: an anonymous 1980s estate, modelled inside and out.
// Local space: forward is -z, ground at y = 0, driver sits at x = -0.38.
import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { MAT } from '../gfx/material.js';
import { smooth, lerp } from '../core/util.js';
export const SEAT = new THREE.Vector3(-.38, 1.16, .16);
export function buildCar() {
  const car = new THREE.Group(); const b = new Geo(-1); const paint = 0x4a5a50;
  // lower body: ring of 12 points per station
  const st = [[-2.3, .30, .62, .68], [-2.26, .24, .72, .78], [-2.1, .22, .79, .83], [-1.55, .2, .87, .86], [-1.0, .2, .93, .87], [-.78, .2, .965, .875], [-.2, .2, .985, .88], [.6, .2, .99, .88], [1.2, .2, .985, .875], [1.75, .22, .96, .86], [2.12, .26, .92, .83], [2.24, .34, .86, .78]];
  const rings = st.map(([z, y0, y1, w]) => [[-w * .9, y0], [w * .9, y0], [w * .98, y0 + .1], [w, lerp(y0, y1, .5)], [w * .975, y1 - .10], [w * .9, y1 - .015], [w * .5, y1 + .012], [-w * .5, y1 + .012], [-w * .9, y1 - .015], [-w * .975, y1 - .10], [-w, lerp(y0, y1, .5)], [-w * .98, y0 + .1]].map(p => [p[0], p[1], z]));
  b.mat('plain', paint); b.loft(rings, { flip: true, skip: (j, k) => j >= 5 && j <= 8 && k >= 5 && k <= 7 });
  // trim, bumpers, grille, lamps
  b.mat('rust', 0x3a3a3a); b.box(0, .3, -2.36, 1.62, .17, .16, { b: .03 }); b.box(0, .32, 2.3, 1.6, .17, .16, { b: .03 }); b.mat('plain', 0x0b0c0c); b.box(0, .52, -2.315, .82, .15, .05); b.mat('metal', 0x777d78); for (let i = 0; i < 6; i++) b.box(0, .535 + i * .023, -2.345, .8, .007, .02, { b: 0 }); for (const s of [-1, 1]) { b.mat('metal', 0x9a9c96); b.box(s * .56, .5, -2.3, .29, .18, .06); b.mat('plain', 0xfff0cc, 0); b.mat('plain', 0x9c4a18); b.box(s * .745, .52, -2.27, .07, .14, .07); b.mat('plain', 0x60120c, .06); b.box(s * .68, .58, 2.27, .22, .17, .05); b.mat('plain', paint); b.mat('rust', 0x252525); b.box(s * .885, .52, .1, .025, .05, 3.1); }
  b.mat('wood_paint', 0xb0a888); b.box(0, .5, 2.31, .46, .11, .02);
  // wheel arches + wheels
  for (const s of [-1, 1]) for (const z of [-1.42, 1.42]) { b.mat('plain', 0x060606); b.push(s * .80, .3, z, 0, 0, Math.PI / 2 * -s); b.cyl(0, 0, 0, .385, .385, .085, 18); b.pop(); b.mat('rust', 0x181818); b.push(s * .70, .3, z, 0, 0, Math.PI / 2 * -s); b.lathe(0, 0, 0, [[.18, 0], [.31, .0], [.325, .04], [.325, .17], [.30, .2], [.2, .205]], 18); b.mat('metal', 0x8a8a84); b.lathe(0, 0, 0, [[.2, .2], [.17, .17], [.06, .175], [.055, .2], [0, .205]], 12); b.pop(); }
  // greenhouse: roof, pillars
  b.mat('plain', paint); const roof = [[-.02, 1.39, .54], [.12, 1.43, .60], [.9, 1.45, .62], [1.75, 1.42, .60], [2.02, 1.36, .56]].map(([z, y, w]) => [[-w, y - .05], [w, y - .05], [w * 1.02, y - .02], [w * .9, y + .012], [0, y + .03], [-w * .9, y + .012], [-w * 1.02, y - .02]].map(p => [p[0], p[1], z])); b.loft(roof, { flip: true });
  const pil = (a, c, w, d) => { for (const s of [-1, 1]) { b.mat('plain', paint); const A = [a[0] * s, a[1], a[2]], C = [c[0] * s, c[1], c[2]]; b.loft([[A, w[0]], [C, w[1]]].map(([p, q]) => [[p[0] - .022, p[1], p[2] - q], [p[0] + .022, p[1], p[2] - q], [p[0] + .022, p[1], p[2] + q], [p[0] - .022, p[1], p[2] + q]]), { open: true, flip: true }); } };
  pil([.80, .96, -.80], [.585, 1.40, -.02], [.05, .035]); pil([.835, .97, .47], [.62, 1.41, .52], [.05, .04]); pil([.835, .97, 1.28], [.62, 1.41, 1.24], [.045, .04]); pil([.80, .94, 2.12], [.58, 1.38, 1.98], [.07, .05]);
  b.mat('plain', 0x111211); b.box(0, 1.365, .0, 1.12, .03, .05);
  // hood detail + wipers
  b.mat('plain', 0x0c0d0d); b.box(0, .955, -.83, 1.3, .012, .10); b.box(0, .5, -.80, 1.74, .44, .02); for (const x of [-.45, .15]) b.tube([x, .975, -.82], [x + .42, 1.03, -.70], .007, .005, 4);
  // interior
  b.mat('carpet_grey', 0x6a6258); b.box(0, .3, .5, 1.5, .03, 2.6); b.mat('leather', 0x5d646c); for (const s of [-1, 1]) { b.box(s * .80, .34, .5, .05, .60, 2.5); b.mat('leather', 0x848a8c); b.box(s * .765, .60, .05, .05, .07, .5); b.mat('metal', 0x888888); b.box(s * .77, .72, -.12, .03, .02, .10); b.mat('leather', 0x5d646c); }
  b.mat('linen', 0x8f8874); b.box(0, 1.365, .95, 1.12, .01, 1.8);
  const seat = (x, z, w = .5) => { b.mat('tartan', 0xa89c8c); b.box(x, .42, z, w, .17, .5, { b: .04 }); b.push(x, .52, z + .22, 0, .2); b.box(0, 0, 0, w, .60, .13, { b: .04 }); b.mat('leather', 0x727b83); b.box(0, .62, 0, w * .5, .17, .09, { b: .03 }); b.pop(); }; seat(-.38, .34); seat(.38, .34); seat(0, 1.18, 1.2);
  // dash
  b.mat('leather', 0x48525d); const dash = [-.78, .78].map(x => [[x, .56, -.30], [x, .56, -.72], [x, .93, -.80], [x, .955, -.62], [x, .93, -.42], [x, .84, -.34]]); b.loft(dash.map(r => r), { flip: false });
  b.mat('leather', 0x333944); b.box(-.38, .90, -.42, .46, .10, .20, { b: .03 });
  b.mat('leather', 0x3e454e); b.box(.02, .42, -.28, .26, .42, .16, { b: .02 }); b.mat('plain', 0x0c0c0c); b.box(.02, .70, -.195, .21, .075, .02); b.mat('plain', 0x7fd8a0, 1.1); b.box(.035, .725, -.183, .085, .022, .004, { b: 0 }); b.mat('plain', 0x222222); for (const x of [-.06, .115]) { b.push(x, .737, -.185, 0, Math.PI / 2); b.cyl(0, 0, 0, .014, .012, .018, 8); b.pop(); } b.mat('plain', 0x0d0d0d); for (const x of [-.70, -.09, .12, .68]) { b.box(x, .84, -.345, .12, .055, .03); } b.mat('leather', 0x454c55); b.box(.42, .64, -.33, .46, .16, .05, { b: .015 }); b.mat('metal', 0x777777); b.box(.42, .765, -.30, .06, .015, .012);
  b.mat('plain', 0x1a1816); b.tube([.02, .44, .02], [.02, .62, -.04], .011, .011, 6); b.mat('leather', 0x3d3d3f); b.ball(.02, .64, -.045, .026, 8);
  // someone's drive home: road map, paper cup, tissues, parking tickets
  b.mat('map', 0xffffff); b.push(.40, .60, .32, .5, .02); b.quad([-.16, 0, .13], [.16, 0, .13], [.16, 0, -.13], [-.16, 0, -.13], [[0, 0], [1, 0], [1, 1], [0, 1]]); b.pop(); b.push(.30, .605, .24, -.4, -.02, .08); b.quad([-.15, 0, .13], [.15, 0, .13], [.15, 0, -.13], [-.15, 0, -.13], [[0, 0], [1, 0], [1, 1], [0, 1]]); b.pop(); b.mat('paper', 0xd8ccb0); b.cyl(.02, .45, .16, .032, .04, .11, 10, { caps: false }); b.mat('plain', 0x3a2414); b.disc(.02, .54, .16, .037, 10); b.mat('news', 0xffffff); b.push(.30, .958, -.60, .3); b.quad([-.1, 0, .06], [.1, 0, .06], [.1, 0, -.06], [-.1, 0, -.06]); b.pop(); b.mat('fabric', 0x6a4a3a); b.box(.1, .6, 1.12, .5, .10, .3, { b: .04 });
  const body = b.mesh(MAT.dbl, { dynamic: true }); car.add(body);
  // glass
  const g = new Geo(-1); g.mat('plain'); g.quad([-.77, .97, -.80], [.77, .97, -.80], [.56, 1.38, -.02], [-.56, 1.38, -.02]); g.quad([-.77, .95, 2.13], [.77, .95, 2.13], [.56, 1.36, 1.99], [-.56, 1.36, 1.99]); for (const s of [-1, 1]) for (const [a, c, e, f] of [[-.72, .44, .02, .49], [.5, 1.25, .55, 1.22], [1.31, 2.06, 1.27, 1.95]]) g.quad([s * .825, .98, a], [s * .825, .98, c], [s * .612, 1.39, f], [s * .612, 1.39, e]);
  const glass = new THREE.Mesh(g.build(), MAT.glass); glass.renderOrder = 4; car.add(glass);
  // gauges, on their own material so they can die with the engine
  const gm = MAT.gauge = MAT.glow(); gm.emissiveIntensity = 1; const q = new Geo(-1); q.push(-.38, .945, -.345, 0, .12); q.mat('plain', 0x050505); q.box(0, -.052, -.02, .40, .1, .02); for (const [x, r] of [[-.105, .044], [.0, .034], [.105, .044]]) { q.mat('plain', 0xc87a30, .55); for (let i = 0; i <= 8; i++) { const a = -2.3 + i * .575, c = Math.sin(a), s = Math.cos(a); q.quad([x + c * r * .8 - .0015, s * r * .8 - .002, .0012], [x + c * r * .8 + .0015, s * r * .8 - .002, .0012], [x + c * r + .0015, s * r + .002, .0012], [x + c * r - .0015, s * r + .002, .0012]); } } q.pop(); const gauges = new THREE.Mesh(q.build(), gm); car.add(gauges);
  const needle = new THREE.Group(); needle.position.set(-.485, .945, -.338); const nq = new Geo(-1); nq.mat('plain', 0xff5a20, 1.6); nq.quad([-.0018, 0, 0], [.0018, 0, 0], [.001, .036, 0], [-.001, .036, 0]); const nm = nq.mesh(MAT.dbl, { dynamic: true, cast: false }); needle.add(nm); car.add(needle);
  const warn = new Geo(-1); warn.mat('plain', 0xff2010, 2.2); warn.box(-.375, .905, -.336, .016, .009, .003, { b: 0 }); warn.mat('plain', 0xffa020, 1.8); warn.box(-.35, .905, -.336, .012, .009, .003, { b: 0 }); const warnM = warn.mesh(MAT.std, { cast: false, dynamic: true }); warnM.visible = false; car.add(warnM);
  // steering wheel
  const wheel = new THREE.Group(); wheel.position.set(-.38, .885, -.20); wheel.rotation.x = -1.12; const w = new Geo(-1); w.mat('leather', 0x32373f); const ringP = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832; ringP.push([Math.sin(a) * .185, 0, Math.cos(a) * .185]); } w.path(ringP, .0135, 7); for (const a of [0, 1.7, -1.7]) w.tube([0, -.03, 0], [Math.sin(a) * .18, 0, Math.cos(a) * .18], .014, .010, 5); w.lathe(0, -.05, 0, [[.045, 0], [.05, .03], [.035, .045], [0, .05]], 12); const wm = w.mesh(MAT.std, { dynamic: true }); wheel.add(wm); const col = new Geo(-1); col.mat('leather', 0x282e34); col.tube([-.38, .88, -.22], [-.38, .74, -.48], .035, .04, 8); col.tube([-.40, .86, -.26], [-.52, .885, -.25], .006, .006, 4); car.add(col.mesh(MAT.std, { dynamic: true })); car.add(wheel);
  // mirror
  const mi = new Geo(-1); mi.mat('plain', 0x0c0c0c); mi.push(0, 1.315, -.02, .2, .1); mi.box(0, -.03, 0, .24, .065, .02, { b: .008 }); mi.tube([0, .03, 0], [0, .06, -.02], .008, .008, 4); mi.mat('metal', 0x2c3440, .05); mi.quad([-.11, -.024, .0115], [.11, -.024, .0115], [.11, .028, .0115], [-.11, .028, .0115]); mi.pop(); mi.mat('wood_paint', 0x5a7a4a); mi.push(0, 1.19, -.01); mi.quad([-.02, 0, 0], [.02, 0, 0], [.0, .07, 0], [0, .07, 0]); mi.tube([0, .07, 0], [0, .11, -.01], .0012, .0012, 3); mi.pop(); for (const s of [-1, 1]) { mi.mat('plain', 0x101010); mi.box(s * .93, .97, -.56, .17, .11, .07, { b: .02 }); mi.mat('metal', 0x39434c, .04); mi.quad([s * .93 - .07, .985, -.523], [s * .93 + .07, .985, -.523], [s * .93 + .07, 1.065, -.523], [s * .93 - .07, 1.065, -.523]); } car.add(mi.mesh(MAT.std, { dynamic: true }));
  const lm = MAT.glow(); lm.emissiveIntensity = 0; const lq = new Geo(-1); lq.mat('plain', 0xfff0cf); for (const s of [-1, 1]) lq.box(s * .56, .52, -2.335, .24, .14, .02); car.add(new THREE.Mesh(lq.build(), lm));
  car.traverse(o => { if (o.isMesh) { o.receiveShadow = true; } });
  return { group: car, wheel, needle, warn: warnM, gauges: gm, lamps: lm, glass };
}
