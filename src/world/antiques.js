// Rooms furnished with the Poly Haven pieces: every piece as the game needs it (what opens, what is solid, what can be pushed), and
// where each stands. [width, depth, height, model, options], like PROP in props.js; the back of each stands at z = 0.
import { ph, partAt, phFit, fitTo, size } from '../gfx/polyhaven.js';
import { ITEM, NEW, KIND, fill, tableLamp, phone, vase, place, chair } from './props.js';
const at = (b, x, y, z, ry, f, s = 1) => { b.push(x, y, z, ry, 0, 0, s); f(b); b.pop(); };
const loose = (b, kind, f) => { const v0 = b.nv; f(b); b.ctx?.().loose(b, kind, v0); };
const things = { // what stands about on top of things
  lamp: b => ph(b, 'lamp'), mantel: b => ph(b, 'mantel'), vase: b => ph(b, 'vase'), tv: b => ph(b, 'tv'), books: b => { let y = 0; [1, 2, 3].forEach((n, i) => { const z = [.16, .155, .15][i]; b.push([-.02, .015, -.005][i], y + .018, z / 2, [.05, -.12, .3][i], 0, Math.PI / 2); ph(b, 'books', new RegExp('book0' + n), true); b.pop(); y += [.036, .024, .022][i]; }); } };
export const OLD = {
  bed: [1.67, 2.32, 1.71, (b, R, c) => { at(b, -.04, 0, 1.19, 0, b => ph(b, 'bed'), 1.12); c.spot(b, .52, .004, 1.15, { low: 1, from: 'beds' }); }, { bed: 1 }],
  ladybed: [1.5, 2.12, 1.22, (b, R, c) => { phFit(b, 'ironbed', 1.5, 1.22, 2.12); b.mat('linen', 0xd8cfba); b.box(0, .40, 1.06, 1.34, .166, 1.98, { b: .045 }); c.spot(b, .45, .004, 1.15, { low: 1, from: 'beds' }); }, { bed: 1 }], // her pillow and her blanket come with her (tools/bake/beauty.py)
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
// the bed of the Lady's chamber stands free, so that one can walk all round it. Its head is at the left; she looks away from the door.
// `reward`: the top of the little table on the far side, where something always lies
export const LADY = { x: 10.16, z: -10.40, ry: Math.PI / 2, w: 1.5, d: 2.12, bed: .57, reward: { x: 9.36, z: -11.52, ry: Math.PI / 2, top: .702 } };
export const SETS = {
  lady: { stands: [['ladybed', LADY.x, LADY.z, LADY.ry], ['nightstand:u', LADY.reward.x, LADY.reward.z, LADY.ry], ['nightstand:lm', 9.36, -9.28, LADY.ry]], hangs: [] },
  master: { stands: [['bed', 'w', -10.95], ['nightstand:lm', 'w', -12.22], ['nightstand:bu', 'w', -9.68], ['commode:clock', 'n', -12.15], ['cabinet', 'n', -6.35], ['suitcases', 'n', -8.0], ['console', 'e', -10.35], ['commode:tv', 's', -12.0], ['clock', 's', -7.75], ['armchair', -5.62, -7.45, -2.45], ['sidetable', -6.45, -7.0, 3.1], ['sofa', -9.35, -10.55, 0], ['chair', -5.95, -10.5, 1.9]], hangs: [['frame1', 'n', -9.7, 1.72], ['frame2', 'w', -7.9, 1.72], ['frame1', 'e', -12.7, 1.72]] },
};
// ---- the same pieces in every other room, each within the space the piece it replaces took up, so nothing else has to move
const own = b => (b.space * 7919) >>> 0; // rooms keep to one kind of chair and one finish
const levels = (b, R, k, w, z, L, c, dens = .9, d) => { for (const [y, H] of L) { b.push(0, y, z, 0, 0, 0, d ? [1, 1, d] : 1); if (k === 'books' && R.chance(.75)) row(b, R, w, H); else fill(b, R, k, w, H, dens, c); b.pop(); } };
const row = (b, R, w, H) => { const u = R.int(0, 7) / 8, h = Math.min(.29, H - .02), x0 = -w / 2, x1 = R.chance(.3) ? w * R.range(.05, .3) : w / 2, z = .09, q = (x1 - x0) * 1.02; b.mat('books'); b.quad([x0, 0, z], [x1, 0, z], [x1, h, z], [x0, h, z], [[u, 1], [u + q, 1], [u + q, .02], [u, .02]]); b.mat('books', 0x888888); b.quad([x0, h - .02, z], [x1, h - .02, z], [x1, h - .02, -.09], [x0, h - .02, -.09]); if (x1 < w / 2 - .25) { b.push((x1 + w / 2) / 2, 0, 0); ITEM[R.pick(['books', 'curio', 'frame', 'clock'])](b, R, H - .03); b.pop(); } };
const slide = (b, c, key, part, fit, w, h, o = {}) => { const [x, y, z] = partAt(key, part).map((v, i) => v * fit[i]); c.drawer(b, x, y - h / 2, z, w, h, { key, part, fit, ...o }); };
Object.assign(NEW, {
  shelf(b, R, c, k) {
    if (own(b) % 3) { const f = phFit(b, 'shelf', 1.15, 1.95, .4, { skin: R.chance(.6) || k === 'books' ? 'dark' : undefined }); levels(b, R, k, .92, .215, [.14, .38, .66, .94, 1.22, 1.51, 1.79].slice(0, 6).map((y, i, a) => [y * f[1], ((a[i + 1] ?? 1.79) - y) * f[1] - .03]), c, .7); }
    else { const f = phFit(b, 'bookcase', 1.15, 1.95, .4); levels(b, R, k, .98, .2, [[.11, .26], [.39, .26], [.67, .27], [.96, .3], [1.28, .36], [1.66, .36]].map(([y, h]) => [y * f[1], h * f[1] - .03]), c, .75); }
    b.push(0, 1.95, .2); fill(b, R, R.pick(['boxes', 'mixed', k]), 1.0, .35, .5, c); b.pop();
  },
  bookcase(b, R, c) { const f = phFit(b, 'bookcase', 1.5, 2.3, .38, { skin: 'dark' }); levels(b, R, 'books', 1.3, .2, [[.11, .26], [.39, .26], [.67, .27], [.96, .3], [1.28, .36], [1.66, .36]].map(([y, h]) => [y * f[1], h * f[1] - .03]), c); },
  rack(b, R, c, k) { const f = phFit(b, 'rack', 1.5, 1.8, .45); levels(b, R, k, 1.36, .225, [0, .43, .92, 1.41, 1.9].map((y, i) => [y * f[1] + .002, i ? .42 : .34]), c, .8); },
  case(b, R, c, k) { const f = fitTo('dresser', 1.05, 1.9, .42, /^(body|door)/), dark = k !== 'food' && k !== 'china' ? 'dark' : undefined; phFit(b, 'dresser', 1.05, 1.9, .42, { skin: dark, want: /^(body|door)/, all: 0 }); b.push(0, 0, -size('dresser', /^(body|door)/).lo[2] * f[2]); c.drawer(b, 0, 0, 0, 0, 0, { skip: 1 }); slide(b, c, 'dresser', 'drawer', f, .9 * f[0], .22 * f[1], { y0: -.1 * f[1], dz: .22 * f[2], pull: .22, skin: dark }); b.pop(); levels(b, R, k, .78, .13, [[1.17, .38], [1.58, .29], [1.89, .28], [2.19, .24]].map(([y, h]) => [y * f[1], h * f[1] - .02]), c, .85, .62); },
  chest(b, R, c, k) { const f = fitTo('commode', .97, .92, .5), skin = own(b) % 4 === 1 ? 'pale' : undefined; b.push(0, 0, -size('commode').lo[2] * f[2]); ph(b, 'commode', /^body/, false, { fit: f, skin }); c.drawer(b, 0, 0, 0, 0, 0, { skip: 1 }); for (const n of ['door03', 'door02', 'door01']) slide(b, c, 'commode', n, f, 1.0 * f[0], .26 * f[1], { y0: -.112 * f[1], dz: -.03, pull: .28, skin }); b.pop(); b.push(0, .922, .22); fill(b, R, k || 'vanity', .8, .5, .7, c); b.pop(); },
  night(b, R, c, k) { bedside(b, c, .46, .62, .4, own(b) % 2 ? 'dark' : undefined, 1); if (k === 'lamp' || k === 'dead') tableLamp(b, R, c, 0, .62, .15, { on: k === 'lamp', dead: k === 'dead' }); b.push(.14, .622, .28); ITEM[R.pick(['cup', 'medicine', 'medicine', 'book'])](b, R, .3); b.pop(); b.push(-.13, .622, .28); ITEM.medicine(b, R); b.pop(); },
  sidetable(b, R, c, k) { bedside(b, c, .52, .72, .4, own(b) % 5 ? 'dark' : undefined, 0); b.push(0, .722, .2); if (k === 'phone') phone(b); else if (k === 'vase') vase(b, R); else if (k === 'lamp' || k === 'dead') tableLamp(b, R, c, 0, 0, 0, { on: k === 'lamp', dead: k === 'dead' }); else if (k !== 'bare') fill(b, R, k || 'curios', .42, .4, 1, c); b.pop(); },
  sideboard(b, R, c, k) { const f = fitTo('drawers', 1.6, .92, .5); b.push(0, 0, -size('drawers', /body/).lo[2] * f[2]); ph(b, 'drawers', /^body/, false, { fit: f }); for (let i = 1; i < 7; i++) slide(b, c, 'drawers', 'drawer0' + i, f, .51 * f[0], .43 * f[1], { y0: -.2 * f[1], dz: -.08 * f[2], pull: .3, extra: i > 3 }); b.pop(); b.push(0, .922, .24); fill(b, R, k || 'china', 1.5, .4, .85, c); b.pop(); },
  wardrobe(b, R, c) {
    const f = [.70, .868, .60], [sx, sy, sz] = f; b.push(0, 0, .46 * sz + .01); ph(b, 'cabinet', /^cabinet/, false, { fit: f }); const D = ['door1', 'door2', 'door3', 'door4'].map(n => { const p = partAt('cabinet', n); return { e: p[0] < 0 ? -1 : 1, at: p.map((v, i) => v * f[i]), f: q => ph(q, 'cabinet', new RegExp(n), true, { fit: f }) }; });
    for (const [x, y, l] of [[-.28, .345, ['linen', 'shoes', 'boots']], [.26, 1.33, ['hatbox', 'linen', 'hat']], [-.24, 1.33, ['linen', 'box', 'hatbox']]]) if (R.chance(.8)) { b.push(x, y * sy, -.03, R.range(-.3, .3), 0, 0, .82); ITEM[R.pick(l)](b, R, .3, c); b.pop(); } c.cupboard(b, { leaves: D, h: 1.9 * sy, y: .3 * sy, z: .45 * sz, at: [.08, .345 * sy, .10] }); b.pop();
  },
  bed(b, R, c, k) { const w = 1.0; phFit(b, 'ironbed', w + .04, 1.18, 2.03); bedding(b, R, w - .06, k, .40); b.ctx?.().spot(b, .30, .004, 1.15, { low: 1, from: 'beds' }); },
  bed2(b, R, c) { phFit(b, 'bed', 1.7, 1.5, 2.13); b.ctx?.().spot(b, .55, .004, 1.15, { low: 1, from: 'beds' }); },
  sofa(b, R, c, k) { if (k === 'leather' || own(b) % 3 === 0) phFit(b, 'sofa2', 1.88, .84, .86, {}); else phFit(b, 'sofa', 1.86, .92, .84, { skin: [undefined, 'red', 'green'][own(b) % 5 % 3] }); if (k === 'throw') { b.mat('tartan'); b.push(.45, .50, .42, .15); b.box(0, 0, 0, .5, .022, .52, { b: .01 }); b.pop(); } },
  armchair(b, R) { phFit(b, 'armchair', .84, 1.0, .82, { skin: [undefined, 'red', 'green'][own(b) % 5 % 3] }); },
  chaise(b) { phFit(b, 'daybed', 1.68, .92, .74); },
  table(b, R, c, k) { b.push(0, 0, .575); phC(b, 'round', 1.06, .746, 1.06); b.push(0, .748, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(), r = R.range(.1, .4); b.push(Math.sin(a) * r, 0, Math.cos(a) * r, R() * 6); ITEM[R.pick(KIND[k] || KIND.tea)](b, R, .3, c); b.pop(); } b.pop(); b.pop(); },
  dining(b, R, c, k) { b.ctx?.().solid(b, -.8, .37, .8, 1.23, .76); b.push(0, 0, .8); phC(b, 'trestle', 1.62, .76, .86); for (const [x, z, a] of [[-.4, -.55, 0], [.4, -.55, 0], [-.4, .58, Math.PI], [.42, .62, Math.PI + .3]]) { b.push(x, 0, z, a); chair(b, R); b.pop(); } b.push(0, .762, 0); for (const [x, z] of [[-.4, -.25], [.4, -.25], [-.4, .25], [.4, .25]]) { b.push(x, 0, z); place(b, R); b.pop(); } fill(b, R, k || 'tea', .7, .4, .8, c); b.pop(); b.pop(); },
  clock(b, R, c) { phFit(b, 'clock', .56, 2.15, .38); c.tick(b, 0, 1.6, .3); },
  crates(b, R) { const one = (x, y, z, w, h, d, a) => { b.push(x, y, z, a); phC(b, 'crate1', w, h, d); b.pop(); }; one(-.17, 0, .33, .66, .40, .46, .05); one(.36, 0, .30, .40, .26, .34, -1.45); one(-.15, .40, .32, .52, .33, .38, .35); b.push(.36, .26, .3, .4); ITEM.tool(b, R); b.pop(); },
  trunk(b) { b.push(0, 0, .27, Math.PI / 2); phC(b, 'crate2', .5, .5, .98); b.pop(); },
  suitcases(b, R) { b.push(0, 0, .27, R.range(-.1, .1), -Math.PI / 2); b.push(-.459, -.24, 0); ph(b, 'suitcase', /^01/); b.pop(); b.pop(); b.push(.03, .20, .26, R.range(.1, .3), -Math.PI / 2, 0, .88); b.push(.459, -.24, 0); ph(b, 'suitcase', /^02/); b.pop(); b.pop(); },
  barrel(b, R) { b.push(0, 0, .35, R() * 6); phC(b, 'barrel', .64, .9, .64); b.pop(); },
  // ---- parts of other things
  seat(b, R, o) {
    const v0 = b.nv, q = o.seat === 'leather' ? 3 : own(b) % 5; if (q === 3) phC(b, 'chair3', .45, .97, .56); else if (q === 2) phC(b, 'chair', .56, 1.0, .58); else if (q === 1) phC(b, 'chair1', .43, .97, .52); else phC(b, 'chair2', .48, 1.0, .5, { skin: q ? 'dark' : undefined });
    if (!o.fixed) b.ctx?.().loose(b, 'chair', v0);
  },
  stool(b, h, r) { phC(b, 'stool', r * 2.45, h, r * 2.45); },
  frame(b, w, h) { const c = size('frame1', /canvas/), f = [w / c.s[0], h / c.s[1], Math.min(1.5, Math.max(.7, w))]; b.push(-(c.lo[0] + c.hi[0]) / 2 * f[0], -(c.lo[1] + c.hi[1]) / 2 * f[1], -size('frame1').lo[2] * f[2]); ph(b, 'frame1', /^body/, false, { fit: f, skin: own(b) % 3 ? undefined : 'dark' }); b.pop(); },
  vase(b) { phC(b, 'vase', 0, .29); },
  pot(b, r, h) { phC(b, 'pot', r * 2.2, h * 1.12, r * 2.2); },
  mirror(b, c) { at(b, 0, .03, .012, 0, b => { ph(b, 'mirror'); c.mirror(b, 0, -.385, .012, .43, .70, .70); }, 1.28); },
});
// stretched like phFit, but standing with its middle at the origin
function phC(b, key, w, h, d = w, o = {}) { const { lo, hi, s } = size(key), f = w ? fitTo(key, w, h, d) : [h / s[1], h / s[1], h / s[1]]; b.push(-(lo[0] + hi[0]) / 2 * f[0], -lo[1] * f[1], -(lo[2] + hi[2]) / 2 * f[2]); ph(b, key, undefined, false, { fit: f, ...o }); b.pop(); }
function bedside(b, c, w, h, d, skin, skip) { const f = fitTo('night', w, h, d, /body/); b.push(0, 0, -size('night', /body/).lo[2] * f[2]); ph(b, 'night', /^body/, false, { fit: f, skin }); if (skip) c.drawer(b, 0, 0, 0, 0, 0, { skip: 1 }); slide(b, c, 'night', 'drawer', f, .34 * f[0], .1 * f[1], { y0: -.038 * f[1], dz: -.02, pull: .2, skin }); b.pop(); }
// mattress, pillow and blankets left as somebody got up
function bedding(b, R, w, k, y) {
  b.mat('linen', 0xd0c6b0); b.box(0, y, 1.02, w, .15, 1.88, { b: .04 }); b.push(0, y + .15, .30, R.range(-.12, .12), .12); b.mat('linen', 0xdcd4c0); b.box(0, 0, 0, .56, .12, .36, { b: .055 }); b.pop(); b.mat(R.pick(['tartan', 'fabric', 'linen']), R.pick([0xc8b8a8, 0xa89080, 0x98a090]));
  if (k === 'made') b.box(0, y + .09, 1.28, w + .06, .085, 1.38, { b: .04 }); else { b.push(.04, y + .12, 1.42, .08); b.box(0, 0, 0, w, .08, 1.0, { b: .038 }); b.pop(); b.push(-w * .1, y + .18, .98, -.3, 0, .05); b.box(0, 0, 0, w * .8, .1, .32, { b: .048 }); b.pop(); }
}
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
