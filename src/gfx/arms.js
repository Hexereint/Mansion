// The hands and arms in view, for all three: the arm of Hexen's own model (tools/bake/arms.py, from art/characters/*.glb), the same
// points, corners and colours as the figure in the mirrors. Each finger is bent at its own joints round whatever is held.
// The hand's own space: wrist at the origin, fingers along -y, thumb toward +z, palm toward +x. The left hand is the right one mirrored.
import { lerp, smooth, clamp } from '../core/util.js'; import { unpack } from '../core/pack.js';
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => a.map((v, e) => v + b[e] * k), sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, e) => lerp(v, b[e], t));
export const ARMS = { data: null, async load(base) {
  const j = await unpack(base + 'arms.bin'), get = (s, T) => new T(s.buffer); for (const k in j) { const A = j[k]; for (const q of Object.values(A.parts)) { q.p = get(q.p, Int16Array); q.u = get(q.u, Uint16Array); q.i = get(q.i, Uint16Array); }
    // the length of each bone from knuckle to tip, the last one ending in the tip; at the thumb as well
    A.L = A.digits.map(({ c }) => { const l = c.slice(1).map((p, i) => len(sub(p, c[i]))); return [l[0], l[1], l[2] + l[3]]; }); A.m = -(A.digits[1].c[0][1] + A.digits[2].c[0][1]) / 2 / .0862; } this.data = j;
} };
// one piece, every point moved by f; the light falls on the new faces the way it fell on the old. S = -1: mirrored
function piece(b, id, q, S, f) {
  b.mat(`body_${id}_matt`); const n = q.p.length / 3, P = [], N = new Float32Array(n * 3), I = q.i; for (let i = 0; i < n; i++) P.push(f([q.p[i * 3] / 5e4, q.p[i * 3 + 1] / 5e4, q.p[i * 3 + 2] / 5e4], i));
  for (let i = 0; i < I.length; i += 3) { const [a, c, d] = S > 0 ? [I[i], I[i + 1], I[i + 2]] : [I[i], I[i + 2], I[i + 1]], m = cross(sub(P[c], P[a]), sub(P[d], P[a])); for (const k of [a, c, d]) for (let e = 0; e < 3; e++) N[k * 3 + e] += m[e]; }
  const from = b.nv; for (let i = 0; i < n; i++) b.v(...P[i], ...norm([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]), q.u[i * 2] / 65535, q.u[i * 2 + 1] / 65535); for (let i = 0; i < I.length; i += 3) S > 0 ? b.i.push(from + I[i], from + I[i + 1], from + I[i + 2]) : b.i.push(from + I[i], from + I[i + 2], from + I[i + 1]);
}
// a digit through its four joints. i: 0 first finger .. 3 little finger, 4 thumb; dorsal: which way its back faces, or a function of the place
export function digit(b, id, i, [A, B, C, D], dorsal, S = 1) {
  const q = ARMS.data[id].parts['d' + i], l = ARMS.data[id].digits[i].c, t = len(sub(l[3], l[2])) / (len(sub(l[3], l[2])) + len(sub(l[4], l[3]))), R = [A, B, C, mix(C, D, t), D];
  const F = R.map((p, k) => { const v = k < 4 ? norm(sub(R[k + 1], p)) : null, u = k ? norm(sub(p, R[k - 1])) : null, d = norm(u && v ? add(u, v) : u ?? v), lat = norm(cross(typeof dorsal === 'function' ? dorsal(p) : dorsal, d)); return { p, d, lat, up: cross(d, lat), w: u && v ? Math.min(1.22, 1 / Math.sqrt(Math.max(.4, (1 + dot(u, v)) / 2))) : 1 }; });
  piece(b, id, q, S, ([s, a, u], n) => { const f = F[q.j[n]]; return f.p.map((v, e) => v + f.d[e] * s + f.lat[e] * a * S + f.up[e] * u * f.w); });
}
// the palm. bend, out: the wrist carries on into the forearm that way. Returns where the arm begins, and its direction
export function palm(b, id, S = 1, bend = 0, out = 0) {
  const m = ARMS.data[id].m, H = .034 * m, A = .062 * m, turn = (x, y, z) => { if (y <= -H) return { p: [x, y, z], d: [0, 1, 0] }; const n = 16, ds = (y + H) / n; let X = 0, Y = -H, Z = 0; for (let i = 0; i < n; i++) { const w = smooth(0, 1, clamp((i + .5) * ds / A)), g = bend * w, h = out * w; Y += Math.cos(g) * ds; Z -= Math.sin(g) * ds; X -= Math.sin(h) * ds; } const u = smooth(0, 1, clamp((y + H) / A)), a = bend * u, e = out * u; return { p: [x + X, Y + z * Math.sin(a), Z + z * Math.cos(a)], d: norm([-Math.sin(e), Math.cos(a), -Math.sin(a)]) }; };
  piece(b, id, ARMS.data[id].parts.palm, S, ([x, y, z]) => { const p = turn(x, y, z).p; return [p[0] * S, p[1], p[2]]; }); const e = turn(0, A, 0); return { p: sub(e.p, e.d.map(v => v * (A - .002))).map((v, i) => i ? v : v * S), d: [e.d[0] * S, e.d[1], e.d[2]] };
}
// cuff and sleeve from the wrist O up the arm along Y; Z: where the thumb is
export function sleeve(b, id, O, Y, Z, S = 1) { Y = norm(Y); Z = norm(add(Z, Y, -dot(Y, Z))); const X = cross(Y, Z); for (const k of ['cuff', 'sleeve']) piece(b, id, ARMS.data[id].parts[k], S, p => O.map((v, e) => v + X[e] * p[0] * S + Y[e] * p[1] + Z[e] * p[2])); }
// where the joint between two bones goes, bent toward `pole`
const joint = (A, C, l, m, pole) => { const v = sub(C, A), d = len(v), D = Math.min(d, (l + m) * .999), u = norm(v), x = clamp((l * l - m * m + D * D) / (2 * D), -l, l), h = Math.sqrt(Math.max(0, l * l - x * x)), n = norm(add(pole, u, -dot(pole, u))); return A.map((a, e) => a + u[e] * x * d / D + n[e] * h); };
// Fingers and thumb closed on a bar along +y through the origin of the current frame. W: from the hand's space to that frame; thumb: how
// far round its tip lies, reach: how far along; every bone touches the bar and the next goes on from where that leaves off
function wrap(b, id, W, r, at, { thumb, reach, dig = .0012, spread = [1, .97, .93], side = 0 }) {
  const A = ARMS.data[id], rad = p => norm([p[0], 0, p[2]]), mid = (A.digits[1].c[0][2] + A.digits[2].c[0][2]) / 2, my = W(add(A.digits[1].c[0], A.digits[2].c[0]).map(v => v / 2))[1];
  for (let i = 0; i < 4; i++) { const { c, low } = A.digits[i], pts = [W(c[0])]; let p = pts[0]; A.L[i].forEach((l, k) => { const R = r + [low[1], low[2], low[4] + .002][k] - dig, q = Math.hypot(p[0], p[2]), a = Math.atan2(p[2], p[0]), touch = Math.asin(Math.min(1, R / Math.max(q, R))), most = R + [.012, .004, .001][k], press = Math.acos(clamp((q * q + l * l - most * most) / (2 * q * l), -1, 1)), th = a + Math.PI + (q * q + l * l - 2 * q * l * Math.cos(touch) > most * most ? press : touch), dy = clamp((my + side + (c[0][2] - mid) * spread[k] - p[1]) / l, -.35, .35), f = Math.sqrt(1 - dy * dy); p = [p[0] + Math.cos(th) * l * f, p[1] + dy * l, p[2] + Math.sin(th) * l * f]; pts.push(p); }); digit(b, id, i, pts, rad); }
  const { c, low } = A.digits[4], L = A.L[4], polar = (a, k, y) => [Math.cos(a) * (r + k), y, Math.sin(a) * (r + k)], T0 = W(c[0]), tip = polar(thumb, low[4] + .003 - dig, at + reach * A.m), M = W(c[1]), T1 = add(T0, norm(sub(M, T0)), L[0]), T2 = joint(T1, tip, L[1], L[2], rad(tip)); digit(b, id, 4, [T0, T1, T2, tip], p => rad(p));
}
const place = (O, X, Y, Z) => ([x, y, z]) => O.map((v, e) => v + X[e] * x + Y[e] * y + Z[e] * z);
// Right hand closed round a bar from below, the way a torch is held out. The bar runs along +y, up is +z, right is +x. at: how far along
// it the middle of the palm lies; r: its radius. elbow: the way the forearm leaves
export function grip(b, at, r, id, { roll = .22, tilt = .34, seat = -.066, thumb = .85, reach = .060, elbow = [.50, -.80, -.34] } = {}) {
  const A = ARMS.data[id], X = norm([roll, 0, 1]), Z0 = [0, 1, 0], Y0 = cross(Z0, X), c = Math.cos(tilt), s = Math.sin(tilt), Y = add(Y0.map(v => v * c), Z0, -s), Z = add(Z0.map(v => v * c), Y0, s), O = [0, 1, 2].map(e => (e === 1 ? at : 0) - X[e] * (A.gap + r) - Y[e] * seat * A.m), W = place(O, X, Y, Z);
  b.frame(O, X, Y, Z); palm(b, id); b.pop(); wrap(b, id, W, r, at, { thumb, reach }); sleeve(b, id, O, elbow, Z);
}
// Right hand over the top of a carrying handle, the way a case or a lantern torch is held. The handle runs along +y through
// the origin, up is +z, right is +x. Knuckles on the right, fingers down that side and up underneath, thumb forward along the top,
// and the wrist bends so that the forearm carries on the line of the handle. at: where the palm lies; r: handle radius.
export function carry(b, at, r, id, { roll = .50, tilt = .50, bend = 1.40, out = .10, seat = -.0605, thumb = 1.95, reach = .062 } = {}) {
  const A = ARMS.data[id], X = [-Math.cos(roll), 0, -Math.sin(roll)], Z0 = [0, 1, 0], Y0 = cross(Z0, X), c = Math.cos(tilt), s = Math.sin(tilt), Y = add(Y0.map(v => v * c), Z0, -s), Z = add(Z0.map(v => v * c), Y0, s), O = [0, 1, 2].map(e => (e === 1 ? at : 0) - X[e] * (A.gap + r) - Y[e] * seat * A.m - Z[e] * .004), W = place(O, X, Y, Z), D = place([0, 0, 0], X, Y, Z);
  b.frame(O, X, Y, Z); const end = palm(b, id, 1, bend, out); b.pop(); wrap(b, id, W, r, at, { thumb, reach }); return { at: W(end.p), dir: D(end.d), z: D([0, Math.sin(bend), Math.cos(bend)]) };
}
// how the fingers lie when finger and thumb hold something small between them, and the point where they meet
const PINCH = [[.50, 1.02, .42], [.86, 1.12, .60], [1.04, 1.22, .66], [1.16, 1.30, .70]];
function pinched(id) {
  const A = ARMS.data[id], D = A.digits, F = PINCH.map((t, i) => { let p = D[i].c[0], a = 0; const pts = [p]; A.L[i].forEach((l, k) => { a += t[k]; p = [p[0] + Math.sin(a) * l, p[1] - Math.cos(a) * l, p[2] - (D[i].c[0][2] - .006) * .10]; pts.push(p); }); return { pts, up: [-Math.cos(a * .5), -Math.sin(a * .5), 0], a }; });
  const a = F[0].a, pad = [Math.cos(a), Math.sin(a), 0], q = add(F[0].pts[3], pad, D[0].low[4] + .001), tip = add(add(q, pad, D[4].low[4] + .003), [0, .004, .002]), T0 = D[4].c[0], T1 = D[4].c[1]; return { F, q, T: [T0, T1, joint(T1, tip, A.L[4][1], A.L[4][2], [.5, -.2, .8]), tip] };
}
// Left hand holding something small between finger and thumb at C, the forearm leaving along Y.
export function pinch(b, C, Y, id) {
  Y = norm(Y); const k = Y[1], Z = norm([-k * Y[0], 1 - k * Y[1], -k * Y[2]]), X = cross(Y, Z), { F, q, T } = pinched(id), O = [0, 1, 2].map(e => C[e] + X[e] * q[0] - Y[e] * q[1] - Z[e] * q[2]), flip = ([x, y, z]) => [-x, y, z];
  b.frame(O, X, Y, Z); palm(b, id, -1); F.forEach((f, i) => digit(b, id, i, f.pts.map(flip), flip(f.up), -1)); digit(b, id, 4, T.map(flip), [.55, -.1, .85], -1); b.pop(); sleeve(b, id, O, Y, Z, -1);
}
// Left hand behind something flat that faces +z, `w` to either side of the middle: fingers round the right edge, thumb up along the left
export function behind(b, id, [cx, cy, cz], w, Y, elbow) {
  const A = ARMS.data[id], D = A.digits; Y = norm(Y); const X = [0, 0, -1], Z = cross(X, Y), M = mix(D[1].c[0], D[2].c[0], .5), O = [cx - .010, cy, cz - A.gap].map((v, e) => v - Y[e] * M[1] - Z[e] * M[2]), W = ([x, y, z]) => O.map((v, e) => v - X[e] * x + Y[e] * y + Z[e] * z); b.frame(O, X, Y, Z); palm(b, id, -1); b.pop();
  for (let i = 0; i < 4; i++) { const c = D[i], L = A.L[i], P0 = W(c.c[0]), lx = cx + w + c.low[2] * .9, P2 = [lx, P0[1] + Math.max(.004, (lx - P0[0]) * -Y[1] * .55), cz + .001], P1 = joint(P0, P2, L[0], L[1], [.2, 0, -1]), tip = [cx + w - .006, P2[1] + .010, cz + .011 + c.low[4]]; const v = sub(tip, P2), l = Math.min(len(v), L[2]); digit(b, id, i, [P0, P1, P2, add(P2, norm(v), l)], p => p[0] > cx + w ? [1, 0, -.2] : [.35, 0, -1], -1); }
  const c = D[4], L = A.L[4], T0 = W(c.c[0]), T1 = W(c.c[1]), tip = [cx - w - .003, T1[1] + .052, cz + .009 + c.low[4]]; digit(b, id, 4, [T0, T1, joint(T1, tip, L[1], L[2], [-1, 0, .3]), tip], [-.75, 0, .66], -1); sleeve(b, id, O, elbow, Z, -1);
}
// Right hand on a steering wheel, in the wheel's own space: axis along y (away from the driver), up is +z, right is +x.
// ring: rim radius to the middle of the tube; r: tube radius; a: where on the rim, from the top. The hand is laid round a straight
// bar first and then bent with the rim, so palm, fingers and thumb all stay on it. Returns the wrist and the way the forearm leaves.
export function onWheel(b, ring, r, a, id, k = 1) {
  const from = b.nv, h = carry(b, 0, r / k, id, { roll: .02, tilt: .16, bend: .42, out: .34, seat: -.0600, thumb: 1.12, reach: .086 }), out = [Math.sin(a), 0, Math.cos(a)], up = [-Math.cos(a), 0, Math.sin(a)], near = [0, -1, 0];
  const bend = p => { const [x, y, z] = p.map(v => v * k), t = clamp(y / ring, -.55, .55), rest = y - t * ring, c = Math.cos(t), s = Math.sin(t), X = (ring + x) * c - rest * s, Y = (ring + x) * s + rest * c; return [0, 1, 2].map(e => out[e] * X + up[e] * Y + near[e] * z); }, turn = (p, n) => { const t = clamp(p[1] * k / ring, -.55, .55), c = Math.cos(t), s = Math.sin(t), X = n[0] * c - n[1] * s, Y = n[0] * s + n[1] * c; return [0, 1, 2].map(e => out[e] * X + up[e] * Y + near[e] * n[2]); };
  for (let i = from; i < b.nv; i++) { const p = b.p.slice(i * 3, i * 3 + 3), P = bend(p), N = turn(p, b.n.slice(i * 3, i * 3 + 3)); for (let e = 0; e < 3; e++) { b.p[i * 3 + e] = P[e]; b.n[i * 3 + e] = N[e]; } }
  return { at: bend(h.at), dir: norm(turn(h.at, h.dir)) };
}
