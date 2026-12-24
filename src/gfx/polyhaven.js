// Furniture from Poly Haven (CC0, listed in docs/POLYHAVEN.md), turned by tools/bake/polyhaven.mjs into lists of points and put into
// a batch of modelling here, so that it gets the same light, dust, shadows and physics as everything the game models itself.
import { L, LAYERS } from './textures.js';
// how old and dull each piece has become: k darkens and stains its colours, rk above 1 takes the polish off
const AGE = { bed: { k: [.60, .55, .47], rk: 1.3 }, cabinet: { k: [.72, .68, .62], rk: 1.3 }, commode: { k: [.55, .52, .48], rk: 1.35 }, nightstand: { k: [.8, .76, .7], rk: 1.3 }, console: { k: [.9, .86, .8], rk: 1.3 }, chair: { k: [.6, .58, .48], rk: 1.25 }, armchair: { k: [.44, .37, .27], rk: 1.25 }, sofa: { k: [.44, .37, .27], rk: 1.25 }, clock: { k: [.45, .41, .36], rk: 1.3 }, suitcase: { k: [.62, .58, .5], rk: 1.2 }, vase: { k: [.55, .53, .47] }, frame1: { k: [.62, .56, .46], rk: 1.2 }, frame2: { k: [.62, .56, .46], rk: 1.2 }, books: { k: [.62, .56, .46], rk: 1.2 }, tv: { k: [.34, .32, .28], rk: 1.7 }, sidetable: { k: [.75, .7, .64], rk: 1.3 }, lamp: { k: [.7, .64, .54] }, mantel: { k: [.75, .7, .62], rk: 1.25 }, mirror: { k: [.7, .62, .5], rk: 1.2 },
  shelf: { k: [.27, .21, .155], rk: 1.3 }, bookcase: { k: [.50, .38, .29], rk: 1.3 }, rack: { k: [.5, .47, .42], rk: 1.3 }, dresser: { k: [.62, .60, .52], rk: 1.3 }, drawers: { k: [.33, .265, .21], rk: 1.35 }, night: { k: [.62, .60, .52], rk: 1.3 }, round: { k: [.75, .7, .62], rk: 1.5 }, trestle: { k: [.55, .44, .34], rk: 1.4 }, stool: { k: [.5, .40, .31], rk: 1.3 },
  chair1: { k: [.30, .24, .18], rk: 1.35 }, chair2: { k: [.46, .36, .25], rk: 1.35 }, chair3: { k: [.7, .62, .52], rk: 1.35 }, sofa2: { k: [.8, .74, .64], rk: 1.35 }, daybed: { k: [.44, .38, .28], rk: 1.25 }, ironbed: { k: [.5, .46, .40], rk: 1.3 }, crate1: { k: [.55, .5, .42], rk: 1.35 }, crate2: { k: [.5, .44, .38], rk: 1.35 }, barrel: { k: [.6, .54, .47], rk: 1.35 }, pot: { k: [.7, .64, .56], rk: 1.3 } };
// the same piece in another finish
const SKIN = { night: { dark: [.62, .36, .22] }, dresser: { dark: [.52, .30, .19] }, bookcase: { dark: [.16, .115, .085] }, shelf: { dark: [.17, .125, .09] }, chair2: { dark: [.25, .16, .10] }, frame1: { dark: [.24, .17, .12] }, armchair: { red: [.42, .17, .14], green: [.22, .28, .19] }, sofa: { red: [.42, .17, .14], green: [.22, .28, .19] }, commode: { pale: [.8, .7, .58] } };
export const PH = { data: null, async load(base, DEF) {
  const j = await (await fetch(base + 'ph.json')).json(), get = (s, T) => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(u.buffer); };
  for (const k in j.pieces) for (const q of j.pieces[k]) { q.p = get(q.p, Int16Array); q.n = get(q.n, Int8Array); q.u = get(q.u, Uint16Array); q.i = get(q.i, Uint16Array); } this.data = j.pieces;
  const add = (n, d, grain) => { if (L[n] === undefined) { const i = L[n] = 2000 + Object.keys(DEF).length; LAYERS[i] = { name: n, tile: 1, rough: .5, grain }; } DEF[n] = d; };
  for (const n of j.mats) for (const [e, k] of Object.entries(SKIN[n.split('_')[1]] || {})) add(n + '__' + e, { tex: '!' + n, n, M: ['M_UV', 'WHOLE', ...(j.metal.includes(n) ? ['MASKMETAL'] : [])], f0: .034, dust: .34, ...AGE[n.split('_')[1]], k });
  for (const n of j.mats) add(n, { tex: '!' + n, n, M: ['M_UV', 'WHOLE', ...(j.metal.includes(n) ? ['MASKMETAL'] : [])], f0: .034, dust: .34, ...AGE[n.split('_')[1]], ...(n.endsWith('canvas') ? { rk: 1.7, f0: .02 } : {}) });
  const room = { M: ['M_WORLD', 'FREEV', 'TINT'], still: 1 }; add('ph_floor', { ...room, tex: 'ph_floor', f0: .018, dust: .3, rk: 1.8, k: [.8, .8, .8] }); for (const [n, d] of Object.entries({ boards: { k: [.72, .70, .66] }, oak: { k: [1.25, 1.0, .78], rk: 1.5 }, parquet: { k: [.46, .38, .30], rk: 1.6 }, check: { k: [.8, .8, .78], rk: 1.7 }, terra: { k: [.95, .9, .85], rk: 1.7 }, mosaic: { k: [.55, .53, .49], rk: 1.7 }, stone: { k: [.7, .69, .67], rk: 1.5 } })) add('ph_' + n, { ...room, tex: 'ph_' + n, f0: .018, dust: .3, ...d }); add('ph_wood', { tex: 'ph_wood', M: ['M_UV', 'TINT'], dust: .4, f0: .028, tk: .5, rk: 1.35, k: [.235, .27, .275] }, true);
} };
// one piece, standing where it was modelled: its front toward +z, the middle of its base at the origin. want: which parts;
// bare: a moving part, with its hinge or its front at the origin
// o: fit: how much wider, higher and deeper; skin: another finish
export function ph(b, key, want, bare, { fit = [1, 1, 1], skin } = {}) {
  const [fx, fy, fz] = fit; for (const q of PH.data[key]) { if (want && !want.test(q.part)) continue; b.mat(skin && q.mat !== 'glass' ? q.mat + '__' + skin : q.mat, q.mat === 'glass' ? 0xd8d4c4 : 0xffffff); const from = b.nv, [x, y, z] = bare ? [0, 0, 0] : q.at, n = q.p.length / 3;
    for (let i = 0; i < n; i++) b.v((q.p[i * 3] / 1e4 + x) * fx, (q.p[i * 3 + 1] / 1e4 + y) * fy, (q.p[i * 3 + 2] / 1e4 + z) * fz, q.n[i * 3] / 127 / fx, q.n[i * 3 + 1] / 127 / fy, q.n[i * 3 + 2] / 127 / fz, q.u[i * 2] / 65535 * 3 - 1, q.u[i * 2 + 1] / 65535 * 3 - 1); for (const k of q.i) b.i.push(from + k); }
  return b;
}
// the room a piece takes up, and how much to stretch it to fill w by h by d
const boxes = {}; export function size(key, want) { const id = key + (want || ''); if (boxes[id]) return boxes[id]; const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const q of PH.data[key]) if (!want || want.test(q.part)) for (let i = 0; i < q.p.length; i++) { const v = q.p[i] / 1e4 + q.at[i % 3]; lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); } return boxes[id] = { lo, hi, s: hi.map((v, i) => v - lo[i]) }; }
export const fitTo = (key, w, h, d, want) => { const { s } = size(key, want); return [w / s[0], h ? h / s[1] : w / s[0], d ? d / s[2] : w / s[0]]; };
// the piece stretched to w by h by d, its back at z = 0 and the middle of its base at the origin
export function phFit(b, key, w, h, d, { want, skin, all } = {}) { const { lo, hi } = size(key, want), f = fitTo(key, w, h, d, want); b.push(-(lo[0] + hi[0]) / 2 * f[0], -lo[1] * f[1], -lo[2] * f[2]); ph(b, key, all ? undefined : want, false, { fit: f, skin }); b.pop(); return f; }
export const partAt = (key, part) => PH.data[key].find(q => q.part === part).at;
