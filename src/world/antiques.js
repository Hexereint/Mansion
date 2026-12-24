// Rooms furnished with the Poly Haven pieces: every piece as the game needs it (what opens, what is solid, what can be pushed), and
// where each stands. [width, depth, height, model, options], like PROP in props.js; the back of each stands at z = 0.
import { ph, partAt } from '../gfx/polyhaven.js';
import { ITEM } from './props.js';
const at = (b, x, y, z, ry, f, s = 1) => { b.push(x, y, z, ry, 0, 0, s); f(b); b.pop(); };
const loose = (b, kind, f) => { const v0 = b.nv; f(b); b.ctx?.().loose(b, kind, v0); };
const things = { // what stands about on top of things
  lamp: b => ph(b, 'lamp'), mantel: b => ph(b, 'mantel'), vase: b => ph(b, 'vase'), tv: b => ph(b, 'tv'), books: b => { let y = 0; [1, 2, 3].forEach((n, i) => { const z = [.16, .155, .15][i]; b.push([-.02, .015, -.005][i], y + .018, z / 2, [.05, -.12, .3][i], 0, Math.PI / 2); ph(b, 'books', new RegExp('book0' + n), true); b.pop(); y += [.036, .024, .022][i]; }); } };
export const OLD = {
  bed: [1.67, 2.32, 1.71, (b, R, c) => { at(b, -.04, 0, 1.19, 0, b => ph(b, 'bed'), 1.12); c.spot(b, .52, .004, 1.15, { low: 1, from: 'beds' }); }, { bed: 1 }],
  nightstand: [.60, .45, .70, (b, R, c, k = '') => { at(b, 0, 0, .22, 0, b => ph(b, 'nightstand')); if (k.includes('l')) at(b, .09, .70, .19, .4, things.lamp, .62); if (k.includes('b')) at(b, -.11, .70, .17, .25, things.books); if (k.includes('m')) { b.push(-.13, .70, .25); ITEM.medicine(b, R); b.pop(); } if (k.includes('u')) at(b, .02, .235, .20, -.2, things.books); }],
  commode: [1.22, .60, 1.21, (b, R, c, k) => { b.push(0, 0, .30); ph(b, 'commode', /^body/); for (const n of ['door03', 'door02', 'door01']) { const [x, y, z] = partAt('commode', n); c.drawer(b, x, y - .13, z, 1.0, .26, { key: 'commode', part: n, y0: -.112, dz: -.03 }); } b.pop(); if (k === 'clock') { at(b, -.02, 1.21, .26, .06, things.mantel); at(b, .42, 1.21, .27, 1, things.vase, .8); } else if (k === 'tv') at(b, 0, 1.21, .28, 0, things.tv); }],
  cabinet: [1.74, 1.04, 2.36, (b, R, c) => {
    b.push(0, 0, .48); ph(b, 'cabinet', /^cabinet/); const D = ['door1', 'door2', 'door3', 'door4'].map(n => { const p = partAt('cabinet', n); return { e: p[0] < 0 ? -1 : 1, at: p, f: q => ph(q, 'cabinet', new RegExp(n), true) }; });
    b.push(-.34, .345, -.05, .2); ITEM.linen(b, R); b.pop(); b.push(.36, 1.33, 0, -.3); ITEM.hatbox(b, R); b.pop(); b.push(-.32, 1.33, .02, .3); ITEM.linen(b, R); b.pop(); c.cupboard(b, { leaves: D, h: 1.9, y: .3, z: .45, at: [.05, .345, .16] }); b.pop();
  }, { front: .75 }],
  console: [1.56, .62, .95, (b, R, c) => { at(b, 0, 0, .35, 0, b => ph(b, 'console')); b.push(-.45, .95, .3, .3); ITEM.medicine(b, R); b.pop(); at(b, .48, .95, .28, .5, things.vase, .55); at(b, 0, 1.52, .012, 0, b => { ph(b, 'mirror'); c.mirror(b, 0, -.385, .012, .43, .70, .70); }, 1.35); }],
  clock: [.66, .46, 2.32, (b, R, c) => { at(b, 0, 0, .21, 0, b => ph(b, 'clock')); c.tick(b, 0, 1.7, .4); }],
  chair: [.70, .70, 1.06, b => at(b, 0, 0, .36, 0, b => loose(b, 'chair', b => ph(b, 'chair'))), { own: 1 }],
  armchair: [.86, .80, 1.06, b => at(b, 0, 0, .42, 0, b => ph(b, 'armchair'))],
  sofa: [1.60, .70, .80, b => at(b, 0, 0, .36, 0, b => ph(b, 'sofa'))],
  sidetable: [.40, .40, .76, b => { at(b, 0, 0, .2, 0, b => ph(b, 'sidetable')); at(b, -.02, .76, .13, .5, things.books); }],
  suitcases: [1.10, .42, .56, b => { at(b, -.26, 0, .17, .05, b => loose(b, 'box', b => { b.push(.459, 0, 0); ph(b, 'suitcase', /^02/); b.pop(); }), .82); at(b, .30, 0, .20, -.22, b => loose(b, 'box', b => { b.push(-.459, 0, 0); ph(b, 'suitcase', /^01/); b.pop(); }), .74); }, { own: 1 }],
};
const PICTURE = { frame1: 1.5, frame2: 1.45 };
// n s w e: which wall it stands against, and how far along it. x, z, turn: standing free
export const SETS = {
  master: { stands: [['bed', 'w', -10.95], ['nightstand:lm', 'w', -12.22], ['nightstand:bu', 'w', -9.68], ['commode:clock', 'n', -12.15], ['cabinet', 'n', -6.35], ['suitcases', 'n', -8.0], ['console', 'e', -10.35], ['commode:tv', 's', -12.0], ['clock', 's', -7.75], ['armchair', -5.62, -7.45, -2.45], ['sidetable', -6.45, -7.0, 3.1], ['sofa', -9.35, -10.55, 0], ['chair', -5.95, -10.5, 1.9]], hangs: [['frame1', 'n', -9.7, 1.72], ['frame2', 'w', -7.9, 1.72], ['frame1', 'e', -12.7, 1.72]] },
};
const SIDE = { n: 0, s: 1, w: 2, e: 3 }, RY = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
export function* arrange(Q, set) {
  const r = Q.r, R = Q.R, wall = (s, u, off) => s === 0 ? [u, r[1] + off] : s === 1 ? [u, r[3] - off] : s === 2 ? [r[0] + off, u] : [r[2] - off, u];
  for (const [spec, a, u, turn] of set.stands) {
    const [n, k] = spec.split(':'), [w, d, h, f, o = {}] = OLD[n]; let x, z, ry; if (typeof a === 'string') { const s = SIDE[a]; [x, z] = wall(s, u, .02); ry = RY[s]; Q.hung[s].push([u - w / 2, u + w / 2, 2]); } else { ry = turn; x = a - Math.sin(ry) * d / 2; z = u - Math.cos(ry) * d / 2; }
    const c = Math.cos(ry), s = Math.sin(ry), X = [-w / 2, w / 2].flatMap(p => [0, d].map(q => p * c + q * s)), Z = [-w / 2, w / 2].flatMap(p => [0, d].map(q => -p * s + q * c)), q = [x + Math.min(...X), z + Math.min(...Z), x + Math.max(...X), z + Math.max(...Z)]; if (typeof a !== 'string' && Math.abs(Math.sin(2 * ry)) > .3) { const e = .09; q[0] += e; q[1] += e; q[2] -= e; q[3] -= e; } // a turned piece does not fill its corners
    Q.items.push({ q, fr: q, n }); Q.collide(q, h, o.own); Q.at(x, z, ry, b => f(b, R, Q.c, k)); yield;
  }
  for (const [n, a, u, y] of set.hangs) { const s = SIDE[a], [x, z] = wall(s, u, .006); Q.hung[s].push([u - .5, u + .5, 2]); Q.at(x, z, RY[s], b => at(b, 0, 0, 0, 0, b => ph(b, n), PICTURE[n]), Q.y + y); yield; }
}
