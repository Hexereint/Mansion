// A sculpted hand. Wrist at the origin, fingers along -y, thumb toward +z, palm facing -side on x.
// side: 1 or -1. curl: 0 open .. 1 closed round something about 4 cm across.
import { lerp, smooth, clamp } from '../core/util.js';
const G = (x, c, w) => { const q = (x - c) / w; return Math.exp(-q * q); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
// skin over a list of rings, with a colour factor per vertex
function skinned(b, rings, tone, flip) { const from = b.nv, n = rings[0].length; b.loft(rings, { open: true, flip }); for (let j = 0; j < rings.length; j++) for (let k = 0; k <= n; k++) { const i = from + j * (n + 1) + k, c = tone(j / (rings.length - 1), k % n / n * 6.28319); for (let e = 0; e < 3; e++) b.c[i * 3 + e] *= c[e]; } }
const tone = (dark, red) => { const d = 1 - clamp(dark); return [d * (1 + red * .05), d * d ** .25 * (1 - red * .16), d * d ** .4 * (1 - red * .20)]; };
// digit: joints = [[x,y,z],...] smoothed to a curve; dorsal = direction the nail faces at the tip
export function digit(b, joints, r0, r1, dorsal, skin, nail = true) {
  const N = 26, M = 14, seg = []; for (let i = 1; i < joints.length; i++) seg.push(Math.hypot(...joints[i].map((v, e) => v - joints[i - 1][e]))); const tot = seg.reduce((a, c) => a + c, 0), kn = [0]; seg.forEach(s => kn.push(kn.at(-1) + s / tot));
  const line = t => { let i = 0; while (i < seg.length - 1 && t > kn[i + 1]) i++; return joints[i].map((v, e) => lerp(v, joints[i + 1][e], clamp((t - kn[i]) / (kn[i + 1] - kn[i])))); }; const P = t => { const w = .085; const a = [0, 0, 0]; let W = 0; for (let q = -3; q <= 3; q++) { const u = clamp(t + q * w / 3), k = 1 - Math.abs(q) * .22; line(u).forEach((v, e) => a[e] += v * k); W += k; } return a.map(v => v / W); };
  const F = t => { const p = P(t), d = norm(P(Math.min(1, t + .03)).map((v, e) => v - P(Math.max(0, t - .03))[e])), want = typeof dorsal === 'function' ? dorsal(p) : dorsal[0].map((v, e) => lerp(v, dorsal[1][e], t)), lat = norm(cross(want, d)); return { p, d, lat, up: cross(d, lat) }; };
  const at = (f, t, a, lift = 0, cap = true) => { const last = kn.at(-2), c = Math.cos(a), n = Math.sin(a); let r = lerp(r0, r1, t); for (let i = 1; i < joints.length - 1; i++) r += r0 * (.15 * G(t, kn[i], .055) - .12 * G(t, kn[i] + .14, .08)); if (cap && t > .9) r *= Math.sqrt(Math.max(.0004, 1 - ((t - .9) / .1) ** 2)); let q = r * (1 - .10 * Math.abs(n) + .03 * c * c); if (n < 0) q *= 1 + .10 * Math.sin(clamp((t - last) / (1 - last)) * 3.14); else if (t > last + .1) q *= 1 - .07 * n; for (let i = 1; i < joints.length - 1; i++) { if (n < 0) q -= r0 * .10 * G(t, kn[i], .018) * -n; else q += r0 * (.055 * Math.cos((t - kn[i]) * 210) * G(t, kn[i], .035)) * n; } q += lift; return f.p.map((v, e) => v + f.lat[e] * c * q * .98 + f.up[e] * n * q); };
  const rings = Array.from({ length: N }, (_, j) => { const t = 1 - Math.pow(1 - j / (N - 1), 1.5), f = F(t); return Array.from({ length: M }, (_, k) => at(f, t, k / M * 6.28319)); });
  b.mat('skin', skin); skinned(b, rings, (s, a) => { const t = 1 - Math.pow(1 - s, 1.5), n = Math.sin(a); let k = .26 * G(t, 0, .10) + .05 * Math.max(0, -n), red = .25 + .5 * smooth(.72, 1, t); for (let i = 1; i < joints.length - 1; i++) { k += (n < 0 ? .34 : .10) * G(t, kn[i], n < 0 ? .022 : .045); red += .9 * G(t, kn[i], .07) * Math.max(0, n); } k += .16 * Math.pow(Math.abs(Math.cos(a)), 6); return tone(k, red); });
  if (nail) { // a nail follows the fingertip and stands just clear of it, with a darker rim of skin round it
    const t1 = nail === true ? .975 : nail, t0 = Math.max(kn.at(-2) + .06, t1 - .005 - (nail === true ? 2.3 : 1.7) * r1 / tot), patch = (wide, a0, a1, lift, base, col) => { b.mat('ceramic', col); const id = [], R = 8, C = 8, c0 = b.rgb; for (let j = 0; j <= R; j++) { const v = j / R, t = lerp(a0, a1, v), f = F(t), round = Math.pow(1 - Math.pow(Math.abs(v * 2 - 1), 3.2), .42), w = wide * Math.max(.22, round); for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1, q = at(f, t, 1.5708 - u * w, lift * (1 - u * u * .55) + base, false), m = f.up.map((x, e) => x * Math.cos(u * w) + f.lat[e] * Math.sin(u * w)); if (col === NAIL) b.rgb = v > .84 ? [c0[0] * 1.16, c0[1] * 1.26, c0[2] * 1.26] : v < .22 ? [c0[0] * 1.08, c0[1] * 1.14, c0[2] * 1.14] : c0; id.push(b.v(...q, ...m, .3 + u * .02, .3 + v * .02)); } } b.rgb = c0; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = id[j * (C + 1) + i], c = id[j * (C + 1) + i + 1], d = id[(j + 1) * (C + 1) + i + 1], e = id[(j + 1) * (C + 1) + i]; b.i.push(a, d, c, a, e, d); } };
    patch(1.02, t0 - .02, t1 - .012, r1 * .012, r1 * .008, 0x9a6452); patch(.90, t0, t1, r1 * .07, r1 * .028, NAIL); }
}
const NAIL = 0xc99c8c;
const FZ = [.0295, .0102, -.0092, -.0275], FY = [-.0835, -.0875, -.0850, -.0785];
function palm(b, S, skin, bend = 0, out = 0) {
  // palm and wrist: knuckles, tendons and the pads at the base of thumb and little finger
  const K = 24, rows = []; const prof = t => { const y = lerp(.022, -.094, t); const w = lerp(.0265, .0405, smooth(.14, .62, t)) - .0045 * smooth(.86, 1, t), th = lerp(.0195, .0138, smooth(.2, .85, t)) * (1 - .34 * smooth(.88, 1, t)); return { y, w, th }; };
  const J = 26; for (let j = 0; j < J; j++) { const t = j / (J - 1), { y, w, th } = prof(t); rows.push(Array.from({ length: K }, (_, k) => { const a = k / K * 6.28319, ca = Math.cos(a), sa = Math.sin(a), e = 2.5, q = Math.pow(Math.abs(ca) ** e + Math.abs(sa) ** e, -1 / e); let z = sa * q * w + .001, x = ca * q * th; const back = x * -S > 0, m = Math.abs(ca * q);
      if (back) { let h = 0; FZ.forEach((f, i) => { h += .0042 * G(z, f, .0070) * G(y, FY[i] + .004, .011) + .0013 * G(z, f * lerp(.55, 1, smooth(0, -.08, y)), .0030) * smooth(-.012, -.035, y); }); h -= .0022 * (G(z, .0198, .0045) + G(z, .0004, .0045) + G(z, -.0184, .0045)) * smooth(-.062, -.086, y); h += .0035 * G(z, -.017, .008) * G(y, .010, .009); x += -S * h * m; }
      else { x += S * m * (.0085 * G(z, .021, .015) * G(y, -.034, .026) + .0052 * G(z, -.024, .013) * G(y, -.036, .030) - .0024 * G(z, .001, .012) * G(y, -.045, .022) + .003 * G(y, -.080, .010)); }
      return [x, y, z]; })); }
  let end = null; if (bend) { // carry the wrist on into the forearm, turning toward the little finger
    const N = 14, H = .030, A = .062, o = rows.length, first = rows[0].map(p => p.slice()), turn = (y, q) => { const u = clamp((y + H) / A), a = bend * smooth(0, 1, u), e = out * smooth(0, 1, u); let Y = -H, Z = 0, X = 0; if (y > -H) { const n = 16, ds = (y + H) / n; for (let i = 0; i < n; i++) { const w = clamp((i + .5) * ds / A), g = bend * smooth(0, 1, w), h = out * smooth(0, 1, w); Y += Math.cos(g) * ds; Z -= Math.sin(g) * ds; X -= S * Math.sin(h) * ds; } } else Y = y; const t = q ? q[2] : 0; return { p: [(q ? q[0] : 0) + X, Y + t * Math.sin(a), Z + t * Math.cos(a)], d: norm([-S * Math.sin(e), Math.cos(a), -Math.sin(a)]) }; };
    for (let i = 1; i <= N; i++) { const y = .022 + i / N * .060, g = 1 + .10 * smooth(.022, .08, y); rows.unshift(first.map(p => [p[0] * g * (1 + .10 * smooth(.022, .08, y)), y, p[2] * g])); }
    for (const R of rows) for (const p of R) if (p[1] < -.072) { const t = (-.072 - p[1]) / .022; p[0] += S * t * t * .013; p[1] = -.072 - t * .0125; } // knuckles roll over into the bent fingers
    for (const R of rows) for (let k = 0; k < R.length; k++) R[k] = turn(R[k][1], R[k]).p; end = turn(.060);
  }
  b.mat('skin', skin); skinned(b, rows.reverse().map(r => r.slice()), (t, a) => { const y = lerp(-.094, bend ? .082 : .022, t), z = Math.sin(a) * .036, back = Math.cos(a) * -S > .1; let d = .05, r = .25; if (back) { FZ.forEach((f, i) => { r += .8 * G(z, f, .008) * G(y, FY[i] + .004, .012); }); d += .20 * (G(z, .0198, .004) + G(z, .0004, .004) + G(z, -.0184, .004)) * smooth(-.06, -.088, y); } else { r += .35; d += .14 * G(y + z * .35, -.070, .003) + .12 * G(y - z * .3, -.046, .003); } return tone(d, r); }, false);
  return end;
}
export function hand(b, side, curl = .5, skin, pinch = false) {
  const S = -side, c = curl; // S: direction of the palm on x
  palm(b, S, skin);
  // fingers
  const L = [[.0400, .0245, .0215], [.0445, .0285, .0225], [.0410, .0265, .0220], [.0325, .0195, .0195]], RR = [.0091, .0094, .0089, .0078]; for (let i = 0; i < 4; i++) { const bend = [.62, .72, .76, .80][i], a1 = c * 1.55 * (bend + .3), a2 = a1 + c * 1.75, a3 = a2 + c * 1.05, sp = (1 - c) * (i - 1.5) * -.05; let p = [-S * .0005, FY[i] + .016, FZ[i]]; const pts = [p, p = [S * .0005, FY[i] - .002, FZ[i]]]; [[a1, L[i][0]], [a2, L[i][1]], [a3, L[i][2]]].forEach(([a, l]) => { p = [p[0] + S * Math.sin(a) * l, p[1] - Math.cos(a) * l, p[2] + sp * l - FZ[i] * c * .10]; pts.push(p); }); const J2 = [pts[0], pts[2], pts[3], pts[4]]; J2[0] = pts[1]; J2[0] = [pts[0][0] * .5 + pts[1][0] * .5, pts[0][1], pts[0][2]]; J2.splice(1, 0, pts[1]); const dor = a => [-S * Math.cos(a), -Math.sin(a), 0]; digit(b, J2, RR[i] * 1.03, RR[i] * .80, [dor(a1 * .4), dor(a3)], skin); }
  // thumb, set at an angle to the palm and closing across it
  const T = [[S * .004, -.012, .020], [S * (.010 + c * .004), -.036, .0395], [S * (.015 + c * .015), -.064, .0475 - c * .003], [S * (.020 + c * .026), -.0885 + c * .006, .0450 - c * .013]]; if (pinch) { T[2] = [S * .032, -.062, .0485]; T[3] = [S * .0575, -.0835, .0335]; } digit(b, T, .0128, .0092, [[-S * .55, -.1, .85], [-S * (.75 - c * .35), -.35 * c, .72 + c * .2]], skin);
}
// sleeve from the wrist up the forearm: soft folds and a stitched cuff
export function sleeve(b, w, len, tex, tint, seed = 1) {
  const n = 26, R = 22, rings = []; const f = (a, y) => .045 * Math.sin(y * 62 + Math.sin(a + seed) * 2.6) * smooth(.03, .09, y) * (.5 + .5 * Math.sin(a * 1.0 + y * 9 + seed)) + .028 * Math.sin(a * 3 + y * 21 + seed * 2) * smooth(.02, .1, y); for (let j = 0; j < R; j++) { const t = j / (R - 1), y = t * t * .25 * len + t * .75 * len, r = lerp(w * .90, w * 1.26, smooth(0, .55, t)); rings.push(Array.from({ length: n }, (_, i) => { const a = i / n * 6.28319, q = r * (1 + f(a, y)); return [Math.cos(a) * q, y, -Math.sin(a) * q]; })); }
  b.mat(tex, tint); const from = b.nv; b.loft(rings, { open: true }); for (let j = 0; j < R; j++) for (let k = 0; k <= n; k++) { const i = from + j * (n + 1) + k, y = b0(rings[j][k % n]), q = clamp(1 + f(k / n * 6.28319, y) * 5, .55, 1.25); for (let e = 0; e < 3; e++) b.c[i * 3 + e] *= q; }
  for (let i = from; i < b.nv; i++) { b.u[i * 2] *= 2.6; b.u[i * 2 + 1] *= 2.6; }
  b.lathe(0, -.003, 0, [[w * .74, .02], [w * .76, .004], [w * .86, 0], [w * .945, .004], [w * .955, .030], [w * .90, .033]], 26); const c0 = b.rgb; b.rgb = c0.map(v => v * .5); b.lathe(0, .0225, 0, [[w * .957, 0], [w * .966, .0012], [w * .957, .0024]], 26); b.rgb = c0;
}
const b0 = p => p[1];
// Right hand closed round a bar. The bar runs along +y through the origin of the current frame, up is +z, right is +x.
// at: how far along the bar; r: its radius. Returns the wrist and the way the forearm leaves it.
export function grip(b, at, r, curl, skin) {
  const X0 = norm([.22, 0, .98]), Z0 = [0, 1, 0], Y0 = cross(Z0, X0), c = Math.cos(.40), s = Math.sin(.40), Y = Y0.map((v, e) => v * c - Z0[e] * s), Z = Z0.map((v, e) => v * c + Y0[e] * s), dx = .0165 + r, dy = .064, O = [0, 1, 2].map(e => (e === 1 ? at : 0) - X0[e] * dx + Y[e] * dy - Z[e] * .002); b.frame(O, X0, Y, Z); hand(b, -1, curl, skin); b.pop(); return { O, Y, elbow: norm([.50, -.80, -.34]) };
}
// Left hand holding something small between finger and thumb at W, forearm leaving along Y.
export function pinch(b, W, Y, skin, clothe) { Y = norm(Y); const k = Y[1], Z = norm([-k * Y[0], 1 - k * Y[1], -k * Y[2]]), X = cross(Y, Z), M = [-.0625, -.0850, .0275], O = [0, 1, 2].map(e => W[e] - X[e] * M[0] - Y[e] * M[1] - Z[e] * M[2]); b.frame(O, X, Y, Z); hand(b, 1, .6, skin, true); b.pop(); b.frame(O.map((v, e) => v + Y[e] * .014), X, Y, Z); clothe(); b.pop(); }
// Right hand over the top of a carrying handle, the way a case or a lantern torch is held. The handle runs along +y through
// the origin, up is +z, right is +x. Knuckles on the right, fingers down that side and up underneath, thumb forward along the top,
// and the wrist bends so that the forearm carries on the line of the handle. at: where the middle finger crosses; r: handle radius.
export function carry(b, at, r, skin, { roll = .50, tilt = .50, bend = 1.40, out = .10, seat = -.0605, gap = .0125, dig = .0006, thumb = 2.05, reach = [.040, .064] } = {}) {
  const X = [-Math.cos(roll), 0, -Math.sin(roll)], Z0 = [0, 1, 0], Y0 = cross(Z0, X), c = Math.cos(tilt), s = Math.sin(tilt), Y = Y0.map((v, e) => v * c - Z0[e] * s), Z = Z0.map((v, e) => v * c + Y0[e] * s), dx = gap + r, cy = seat, cz = .004;
  const O = [0, 1, 2].map(e => (e === 1 ? at : 0) - X[e] * dx - Y[e] * cy - Z[e] * cz), W = (x, y, z) => [0, 1, 2].map(e => O[e] + X[e] * x + Y[e] * y + Z[e] * z);
  b.frame(O, X, Y, Z); const end = palm(b, 1, skin, bend, out); b.pop();
  // each finger is laid round the handle bone by bone: every bone touches it, and the next one starts from where that leaves off
  const rad = p => norm([p[0], 0, p[2]]), L = [[.0425, .0278, .0244], [.0435, .0280, .0236], [.0415, .0268, .0232], [.0352, .0236, .0222]], RR = [.0090, .0093, .0089, .0080], mid = W(.0005, (FY[1] + FY[2]) / 2, (FZ[1] + FZ[2]) / 2)[1], side = [.0268, .0087, -.0093, -.0260];
  for (let i = 0; i < 4; i++) { const R = r + RR[i] - dig, M = W(.0005, FY[i], FZ[i]), pts = [W(0, FY[i] + .017, FZ[i]), M]; let p = M; const near = [1, .95, .88]; L[i].forEach((l, k) => { const q = Math.hypot(p[0], p[2]), a = Math.atan2(p[2], p[0]), touch = Math.asin(Math.min(1, R / Math.max(q, R))), most = R + [.02, .0045, .0012][k], press = Math.acos(clamp((q * q + l * l - most * most) / (2 * q * l), -1, 1)), th = a + Math.PI + (q * q + l * l - 2 * q * l * Math.cos(touch) > most * most ? press : touch), dy = clamp((mid + side[i] * near[k] - p[1]) / l * [.7, .9, 1][k], -.5, .5), f = Math.sqrt(1 - dy * dy); p = [p[0] + Math.cos(th) * l * f, p[1] + dy * l, p[2] + Math.sin(th) * l * f]; pts.push(p); }); digit(b, pts, RR[i] * 1.05, RR[i] * .93, rad, skin, .938); }
  // thumb: out of the heel of the palm, knuckle raised, tip pressed down on the top of the handle
  const T = (a, k, y) => [Math.cos(a) * (r + k), y, Math.sin(a) * (r + k)]; digit(b, [W(.003, -.016, .018), W(.012, -.038, .035), T(thumb, .0135, at + reach[0]), T(thumb - .15, .0072, at + reach[1])], .0130, .0096, rad, skin, .955);
  return { at: W(...end.p), dir: [0, 1, 2].map(e => X[e] * end.d[0] + Y[e] * end.d[1] + Z[e] * end.d[2]) };
}
// Right hand on a steering wheel, in the wheel's own space: axis along y (away from the driver), up is +z, right is +x.
// ring: rim radius to the middle of the tube; r: tube radius; a: where on the rim, from the top. The hand is laid round a straight
// bar first and then bent with the rim, so palm, fingers and thumb all stay on it. Returns the wrist and the way the forearm leaves.
export function onWheel(b, ring, r, a, skin, k = 1) {
  const q = new Geo2(b), h = carry(q, 0, r / k, skin, { roll: .02, tilt: .16, bend: .42, out: .34, seat: -.0600, thumb: 1.12, reach: [.060, .088] }); const out = [Math.sin(a), 0, Math.cos(a)], up = [-Math.cos(a), 0, Math.sin(a)], near = [0, -1, 0];
  const bend = p => { const [x, y, z] = p.map(v => v * k), t = clamp(y / ring, -.55, .55), rest = y - t * ring, c = Math.cos(t), s = Math.sin(t), X = (ring + x) * c - rest * s, Y = (ring + x) * s + rest * c; return [0, 1, 2].map(e => out[e] * X + up[e] * Y + near[e] * z); }, turn = (p, n) => { const t = clamp(p[1] * k / ring, -.55, .55), c = Math.cos(t), s = Math.sin(t), X = n[0] * c - n[1] * s, Y = n[0] * s + n[1] * c; return [0, 1, 2].map(e => out[e] * X + up[e] * Y + near[e] * n[2]); };
  q.each((p, n) => [bend(p), turn(p, n)]); return { at: bend(h.at), dir: norm(turn(h.at, h.dir)) };
}
// gives a modeller the same calls but remembers where its points began, so they can be moved afterwards
class Geo2 { constructor(b) { const from = b.nv; return new Proxy(b, { get: (t, k) => k === 'each' ? f => { for (let i = from; i < t.nv; i++) { const [p, n] = f(t.p.slice(i * 3, i * 3 + 3), t.n.slice(i * 3, i * 3 + 3)); for (let e = 0; e < 3; e++) { t.p[i * 3 + e] = p[e]; t.n[i * 3 + e] = n[e]; } } } : typeof t[k] === 'function' ? t[k].bind(t) : t[k], set: (t, k, v) => { t[k] = v; return true; } }); } }
