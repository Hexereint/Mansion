// Furniture from Poly Haven (CC0, listed in docs/POLYHAVEN.md), turned by tools/bake/polyhaven.mjs into lists of points and put into
// a batch of modelling here, so that it gets the same light, dust, shadows and physics as everything the game models itself.
import { L, LAYERS } from './textures.js';
// how old and dull each piece has become: k darkens and stains its colours, rk above 1 takes the polish off
const AGE = { bed: { k: [.60, .55, .47], rk: 1.3 }, cabinet: { k: [.72, .68, .62], rk: 1.3 }, commode: { k: [.55, .52, .48], rk: 1.35 }, nightstand: { k: [.8, .76, .7], rk: 1.3 }, console: { k: [.9, .86, .8], rk: 1.3 }, chair: { k: [.6, .58, .48], rk: 1.25 }, armchair: { k: [.44, .37, .27], rk: 1.25 }, sofa: { k: [.44, .37, .27], rk: 1.25 }, clock: { k: [.6, .56, .5], rk: 1.3 }, suitcase: { k: [.62, .58, .5], rk: 1.2 }, vase: { k: [.55, .53, .47] }, frame1: { k: [.62, .56, .46], rk: 1.2 }, frame2: { k: [.62, .56, .46], rk: 1.2 }, books: { k: [.62, .56, .46], rk: 1.2 }, tv: { k: [.34, .32, .28], rk: 1.7 }, sidetable: { k: [.75, .7, .64], rk: 1.3 }, lamp: { k: [.7, .64, .54] }, mantel: { k: [.75, .7, .62], rk: 1.25 }, mirror: { k: [.7, .62, .5], rk: 1.2 } };
export const PH = { data: null, async load(base, DEF) {
  const j = await (await fetch(base + 'ph.json')).json(), get = (s, T) => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(u.buffer); };
  for (const k in j.pieces) for (const q of j.pieces[k]) { q.p = get(q.p, Int16Array); q.n = get(q.n, Int8Array); q.u = get(q.u, Uint16Array); q.i = get(q.i, Uint16Array); } this.data = j.pieces;
  const add = (n, d, grain) => { if (L[n] === undefined) { const i = L[n] = 2000 + Object.keys(DEF).length; LAYERS[i] = { name: n, tile: 1, rough: .5, grain }; } DEF[n] = d; };
  for (const n of j.mats) add(n, { tex: '!' + n, n, M: ['M_UV', 'WHOLE', ...(j.metal.includes(n) ? ['MASKMETAL'] : [])], f0: .034, dust: .34, ...AGE[n.split('_')[1]], ...(n.endsWith('canvas') ? { rk: 1.7, f0: .02 } : {}) });
  const room = { M: ['M_WORLD', 'FREEV', 'TINT'], still: 1 }; add('ph_wall', { ...room, tex: 'ph_wall', f0: .022 }); add('ph_floor', { ...room, tex: 'ph_floor', f0: .018, dust: .3, rk: 1.8, k: [.8, .8, .8] }); add('ph_ceiling', { tex: 'ph_ceiling', M: ['M_FLAT'], still: 1, f0: .02, k: [.9, .82, .68] }); add('ph_wood', { tex: 'ph_wood', M: ['M_UV', 'TINT'], dust: .4, f0: .028, tk: .5, rk: 1.35, k: [.27, .285, .28] }, true);
} };
// one piece, standing where it was modelled: its front toward +z, the middle of its base at the origin. want: which parts;
// bare: a moving part, with its hinge or its front at the origin
export function ph(b, key, want, bare) {
  for (const q of PH.data[key]) { if (want && !want.test(q.part)) continue; b.mat(q.mat, q.mat === 'glass' ? 0xd8d4c4 : 0xffffff); const from = b.nv, [x, y, z] = bare ? [0, 0, 0] : q.at, n = q.p.length / 3;
    for (let i = 0; i < n; i++) b.v(q.p[i * 3] / 1e4 + x, q.p[i * 3 + 1] / 1e4 + y, q.p[i * 3 + 2] / 1e4 + z, q.n[i * 3] / 127, q.n[i * 3 + 1] / 127, q.n[i * 3 + 2] / 127, q.u[i * 2] / 65535 * 3 - 1, q.u[i * 2 + 1] / 65535 * 3 - 1); for (const k of q.i) b.i.push(from + k); }
  return b;
}
export const partAt = (key, part) => PH.data[key].find(q => q.part === part).at;
