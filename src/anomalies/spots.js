// Remembers where the house has put certain things, without touching the code that puts them there.
// A room can also keep a thing out, so that an anomaly can stand its own in the same place.
import { PROP, HUNG } from '../world/props.js';
export const SPOTS = [];
const kept = [], PIC = /^(land|face|facebig|small|still|tree)$/;
const wrap = (T, n) => { const P = T[n]; if (!P) return; const i = P.length > 2 ? 3 : 1, f = P[i]; P[i] = (b, R, c, k) => { if (b.space > 0) { const m = b.m, s = { n, space: b.space, x: m[9], y: m[10], z: m[11], ry: Math.atan2(m[6], m[8]), k, w: P[0], d: P.length > 2 ? P[1] : 0, h: P.length > 2 ? P[2] : 0 }; SPOTS.push(s); const o = kept.find(q => q.n === n && q.space === b.space); if (o) { s.kept = 1; return o.f?.(b, R, c, k, s); } } const r = f(b, R, c, k); if (b.space > 0 && PIC.test(n)) SPOTS.at(-1).q = b.p.slice(b.nv * 3 - 12, b.nv * 3); /* the corners of the picture itself, as it hangs */ return r; }; };
for (const n of ['bed', 'bath', 'dining', 'desk', 'sewing', 'mannequin', 'coatrack', 'chair', 'armchair', 'sidetable', 'table']) wrap(PROP, n);
for (const n of ['land', 'face', 'facebig', 'small', 'still', 'tree', 'heads', 'antlers', 'cluster', 'map']) wrap(HUNG, n);
// instead: f(b, R, c, k, spot) draws something else there, or nothing
export const keep = (n, space, f) => kept.push({ n, space, f });
export const find = (n, space) => SPOTS.filter(s => (n instanceof RegExp ? n.test(s.n) : s.n === n) && (space === undefined || s.space === space));
// from a place in a thing's own measure to the house
export const inHouse = (s, x, y, z) => { const c = Math.cos(s.ry), n = Math.sin(s.ry); return { x: s.x + x * c + z * n, y: s.y + y, z: s.z - x * n + z * c }; };
