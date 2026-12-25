// The arms of the three characters, made in Blender (tools/blender). One mesh and one set of poses serves the view from the eyes, the
// steering wheel and the figure in the mirrors, so an arm can never look different in a mirror from what the player sees.
// Everything is worked out for a right arm in the frame of the eyes: x right, y up, -z ahead. For a left one mirror the result in x.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// turns are kept as three columns
const cols = (x, y, z) => [x, y, z], app = (m, v) => [0, 1, 2].map(i => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]), mul = (a, b) => b.map(c => app(a, c)), tr = m => [0, 1, 2].map(i => [m[0][i], m[1][i], m[2][i]]);
const turn = (k, a) => { k = unit(k); const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k; return [[c + x * x * t, z * s + x * y * t, -y * s + x * z * t], [-z * s + x * y * t, c + y * y * t, x * s + y * z * t], [y * s + x * z * t, -x * s + y * z * t, c + z * z * t]]; };
const quat = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
export const rows = m => tr(m), columns = r => tr(r); // the poses hold their turns by rows
export function parse(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; const take = (T, c) => { const a = new T(buf, o, c); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const p = take(Int16Array, h.nv * 3), nr = take(Int8Array, h.nv * 4), uv = take(Uint16Array, h.nv * 2), j = take(Uint8Array, h.nv * 4), w = take(Uint8Array, h.nv * 4), f = take(Uint16Array, h.nf * 3); return { ...h, p, nr, uv, j, w, f };
}
/** where every bone goes. pose: a name or an entry of arm.poses. at/R move the wrist somewhere else (R by columns); shoulder likewise */
export function solve(arm, pose, { shoulder, wrist, R, swivel } = {}) {
  const P = typeof pose === 'string' ? arm.poses[pose] : pose, S = shoulder ?? P.shoulder ?? arm.shoulder, W = wrist ?? P.wrist, H = R ?? columns(P.R), sw = swivel ?? P.swivel, u = arm.up, f = arm.fore; const d = sub(W, S), far = len(d), n = unit(d), L = Math.min(far, (u + f) * .995), a = (u * u + L * L - f * f) / (2 * L), h = Math.sqrt(Math.max(0, u * u - a * a));
  const down = unit(add([0, -1, 0], n, n[1])); let side = cross(n, down); if (side[0] < 0) side = side.map(v => -v); const E = add(add(add(S, n, a), down, Math.cos(sw) * h), side, Math.sin(sw) * h), yu = unit(sub(E, S)), yf = unit(sub(W, E));
  const zf = unit(add(yu.map(v => -v), yf, dot(yu, yf))), F = cols(cross(yf, zf), yf, zf), zu = unit(add(yf, yu, -dot(yf, yu))), U = cols(cross(yu, zu), yu, zu);
  // the turn of the wrist is shared out along the forearm: its bend stays at the wrist, its twist goes to the cuff
  const B = mul(tr(F), H), y = B[1], ax = cross([0, 1, 0], y), s = len(ax), T = s < 1e-6 ? F : mul(F, mul(tr(turn(ax, Math.atan2(s, y[1]))), B)), m = {}, t = {}; for (const [k, r, o] of [['upper', U, S], ['cap', U, S], ['fore', F, E], ['twist', T, W], ['hand', H, W]]) { m[k] = r; t[k] = o; }
  arm.bones.forEach((b, i) => { if (m[b]) return; const k = +b.at(-1) > 1 ? b.slice(0, -1) + (+b.at(-1) - 1) : 'hand'; m[b] = mul(m[k], quat(P.q[b])); t[b] = add(t[k], app(m[k], sub(arm.heads[i], arm.heads[arm.bones.indexOf(k)]))); });
  return { m: arm.bones.map(b => m[b]), t: arm.bones.map(b => t[b]), elbow: E, reach: far / (u + f) };
}
/** the mesh in that pose. mirror: -1 gives a left arm. Returns plain arrays: points, normals, uv (0 to 1) and corners */
export function skin(arm, bones, mirror = 1) {
  const { nv, p, nr, j, w, heads, scale, f } = arm, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    const x = p[i * 3] * scale, y = p[i * 3 + 1] * scale, z = p[i * 3 + 2] * scale, a = nr[i * 4], b = nr[i * 4 + 1], c = nr[i * 4 + 2]; let X = 0, Y = 0, Z = 0, A = 0, B = 0, C = 0;
    for (let e = 0; e < 4; e++) { const k = w[i * 4 + e] / 255; if (!k) continue; const q = j[i * 4 + e], [u, v, n] = bones.m[q], t = bones.t[q], h = heads[q], dx = x - h[0], dy = y - h[1], dz = z - h[2]; X += k * (u[0] * dx + v[0] * dy + n[0] * dz + t[0]); Y += k * (u[1] * dx + v[1] * dy + n[1] * dz + t[1]); Z += k * (u[2] * dx + v[2] * dy + n[2] * dz + t[2]); A += k * (u[0] * a + v[0] * b + n[0] * c); B += k * (u[1] * a + v[1] * b + n[1] * c); C += k * (u[2] * a + v[2] * b + n[2] * c); }
    const l = Math.hypot(A, B, C) || 1; P[i * 3] = X * mirror; P[i * 3 + 1] = Y; P[i * 3 + 2] = Z; N[i * 3] = A / l * mirror; N[i * 3 + 1] = B / l; N[i * 3 + 2] = C / l; uv[i * 2] = arm.uv[i * 2] / 65535; uv[i * 2 + 1] = arm.uv[i * 2 + 1] / 65535;
  }
  let g = f; if (mirror < 0) { g = new Uint16Array(f.length); for (let i = 0; i < f.length; i += 3) { g[i] = f[i]; g[i + 1] = f[i + 2]; g[i + 2] = f[i + 1]; } } return { p: P, n: N, uv, f: g };
}
/** between two poses (a name, or what this gives back), k from 0 to 1: the wrist goes straight there, every joint turns the shortest way. swing: by how much the whole arm swings up about the shoulder */
export function between(arm, a, b, k, swing = 0) {
  const A = arm.poses[a] ?? a, B = arm.poses[b] ?? b, S = arm.shoulder, mix = (p, q) => p.map((v, i) => v + (q[i] - v) * k), q4 = (p, q) => { const s = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; return unit4(p.map((v, i) => v * (1 - k) + q[i] * s * k)); }, X = turn([1, 0, 0], swing), q = {}; for (const n in A.q) q[n] = q4(A.q[n], B.q[n]);
  return { q, swivel: A.swivel + (B.swivel - A.swivel) * k, wrist: add(S, app(X, sub(mix(A.wrist, B.wrist), S))), R: rows(mul(X, quat(q4(toQuat(columns(A.R)), toQuat(columns(B.R)))))) };
}
const unit4 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const toQuat = m => { const [[a, d, g], [b, e, h], [c, f, i]] = m, t = a + e + i; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; } if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; return [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; } if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; return [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; } const s = Math.sqrt(1 + i - a - e) * 2; return [(c + g) / s, (f + h) / s, s / 4, (d - b) / s]; };
export const IDS = ['rationalist', 'stranger', 'coward'];
export const RIG = { data: null, async load(base) { this.data = Object.fromEntries(await Promise.all(IDS.map(async id => { const r = await fetch(`${base}arm_${id}.bin`); if (!r.ok) throw Error('arm_' + id + ' ' + r.status); return [id, parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]; }))); } };
// into a batch of modelling, posed. side: 1 the right arm, -1 the left. move: added to every point
export function arm(b, id, pose, side = 1, move = [0, 0, 0]) {
  const A = RIG.data[id], m = skin(A, solve(A, pose), side), from = b.nv; b.mat(`arm_${id}`);
  for (let i = 0; i < A.nv; i++) b.v(m.p[i * 3] + move[0] * side, m.p[i * 3 + 1] + move[1], m.p[i * 3 + 2] + move[2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], m.uv[i * 2], 1 - m.uv[i * 2 + 1]); for (const k of m.f) b.i.push(from + k); return b;
}
