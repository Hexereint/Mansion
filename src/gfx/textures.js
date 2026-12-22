// Every surface in the game is drawn here in code: one 256px texture array, so the
// whole world shares a single material. Alpha carries height (used for bump).
import * as THREE from 'three';
import { fbm, noise, rng, clamp, lerp } from '../core/util.js';
export const S = 256;
export const LAYERS = [];           // {name,tile,rough,grain}
export const L = {};                // name -> index
const defs = [];
const def = (name, tile, rough, draw, o = {}) => { L[name] = defs.length; defs.push({ name, tile, rough, draw, ...o }); };
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---- pixel painters: f(u,v,x,y) -> [r,g,b,height 0..1]
const px = f => d => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x / S, y / S, x, y), i = (y * S + x) * 4; d[i] = clamp(c[0], 0, 255); d[i + 1] = clamp(c[1], 0, 255); d[i + 2] = clamp(c[2], 0, 255); d[i + 3] = clamp((c[3] ?? .5) * 255, 0, 255); } };
const N = (u, v, f, o = 4) => fbm(u * f, v * f, o, f);
const grime = (c, u, v, k = .35, seed = 0) => { const g = N(u + seed * .13, v + seed * .29, 4, 5), s = clamp((g - .45) * 3) * k; const sp = noise(u * 128, v * 128, 128); const m = 1 - s - (sp > .93 ? k * .3 : 0) + (sp - .5) * .07; return [c[0] * m, c[1] * m * .985, c[2] * m * .95, c[3]]; };
const wood = (dark, light, rings = 10, knots = .4) => px((u, v) => {
  const w = N(u, v, 2, 3) * 1.6; const g = noise(u * 4 + w, v * rings * 4 + w * 6, 0) * .5 + noise(u * 16, v * 128, 128) * .3 + N(u, v, 8, 3) * .35;
  const k = Math.pow(clamp(N(u + .3, v + .7, 3, 2) - .55) * 3, 2) * knots; return grime([...mixc(hex(dark), hex(light), clamp(g * 1.15 - .1 - k)), .35 + g * .4], u, v, .28);
});
const planks = (dark, light, rows, gap = .02, stagger = 2) => px((u, v) => {
  const r = Math.floor(v * rows), fv = v * rows - r; const off = (r * .381) % 1; const su = (u * stagger + off * stagger) % stagger, bi = Math.floor(su), fu = su - bi;
  const id = noise(r * 7.3 + bi * 3.1, r * 1.7 + bi * 11.9); const g = noise(u * 5 + id * 40, v * rows * 5 + id * 90) * .45 + noise(u * 24, v * 200 + id * 9, 0) * .3 + id * .4;
  const edge = Math.min(fv, 1 - fv) < gap * rows / 2 ? 1 : Math.min(fu, 1 - fu) < .008 * stagger ? 1 : 0; const c = mixc(hex(dark), hex(light), clamp(g)); const e = edge ? .28 : 1;
  return grime([c[0] * e, c[1] * e, c[2] * e, edge ? .1 : .6 + g * .15], u, v, .3);
});
const tiles = (a, b, n, grout = 0x5a554a, gw = .035, gl = .1) => px((u, v) => {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; const g = Math.min(fx, 1 - fx, fy, 1 - fy) < gw; const id = noise(i * 5.1 + .5, j * 7.7 + .5);
  let c = (i + j) % 2 ? hex(a) : hex(b); c = mixc(c, [255, 255, 255], (id - .5) * gl); const m = N(u, v, 6, 5); c = c.map(q => q * (.86 + m * .24)); return grime(g ? [...hex(grout), .2] : [...c, .6], u, v, .4, 2);
});
const fabric = (c, k = .14, sz = 64) => px((u, v) => { const a = Math.sin(u * Math.PI * 2 * sz) * Math.sin(v * Math.PI * 2 * sz); const m = 1 + a * k + (N(u, v, 6, 4) - .5) * .3; const q = hex(c); return grime([q[0] * m, q[1] * m, q[2] * m, .5 + a * .25], u, v, .18); });
const rough = (a, b, f, o = 5, hk = 1) => px((u, v) => { const n = N(u, v, f, o), m = N(u + .5, v + .2, f * 4, 3); return [...mixc(hex(a), hex(b), clamp(n * 1.5 - .25 + (m - .5) * .5)), clamp(.5 + (n - .5) * hk + (m - .5) * .4)]; });
const speck = (base, cols, f, dens, k = .3) => px((u, v, x, y) => { const n = N(u, v, 8, 4); let c = hex(base).map(q => q * (.75 + n * .5)); const s = noise(u * f, v * f, f), t = noise(u * f + 31, v * f + 7, 0); let h = .4 + n * .2; if (s > 1 - dens) { const cc = hex(cols[Math.floor(t * 7.99) % cols.length]); c = cc.map(q => q * (.7 + s * .4)); h = .8; } return grime([...c, h], u, v, k); });
const brick = (cols, rows, mortar, wavy = .0, perRow = 0) => px((u, v) => {
  const uu = u + (N(u, v, 4, 2) - .5) * wavy, vv = v + (N(u + .4, v, 4, 2) - .5) * wavy; const r = Math.floor(vv * rows), fy = vv * rows - r; const pr = perRow || rows / 2; const x = ((uu * pr + (r % 2) * .5) % pr + pr) % pr, i = Math.floor(x), fx = x - i;
  const id = noise(i * 3.7 + .5, ((r % rows) + rows) % rows * 9.1 + .5); const e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy); const m = N(u, v, 12, 4); if (e < .075) return grime([...hex(mortar).map(q => q * (.7 + m * .5)), .1], u, v, .3);
  const c = hex(cols[Math.floor(id * cols.length * .999)]); return grime([...c.map(q => q * (.72 + m * .5)), .45 + clamp(e * 2) * .3 + m * .2], u, v, .35);
});
// ---- canvas painters
const cv = (f, o = {}) => (d, seed) => {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); f(g, rng(seed + 99)); const s = g.getImageData(0, 0, S, S).data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; const q = grime([s[i], s[i + 1], s[i + 2], 0], x / S, y / S, o.grime ?? .3, seed); d[i] = clamp(q[0], 0, 255); d[i + 1] = clamp(q[1], 0, 255); d[i + 2] = clamp(q[2], 0, 255); d[i + 3] = clamp(((s[i] + s[i + 1] + s[i + 2]) / 765) * (o.bump ?? .5) * 255 + 90, 0, 255); }
};
const css = h => '#' + h.toString(16).padStart(6, '0');
const fill = (g, h) => { g.fillStyle = css(h); g.fillRect(0, 0, S, S); };
const wrap = (g, x, y, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } };
function damask(g, s) { g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * .7, -s * .6, s * .8, s * .1, 0, s); g.bezierCurveTo(-s * .8, s * .1, -s * .7, -s * .6, 0, -s); g.stroke(); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, s * .7); g.bezierCurveTo(k * s * .9, s * .5, k * s * .9, -s * .1, k * s * .35, -s * .15); g.stroke(); g.beginPath(); g.ellipse(k * s * .42, -s * .42, s * .1, s * .2, k * .6, 0, 7); g.fill(); g.beginPath(); g.ellipse(k * s * .25, s * .3, s * .09, s * .2, -k * .8, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, -s * .1, s * .13, s * .3, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, s * .42, s * .1, 0, 7); g.fill(); }
const wpDamask = (bg, fg) => cv(g => { fill(g, bg); g.strokeStyle = g.fillStyle = css(fg); g.lineWidth = 2.5; wrap(g, 64, 64, () => damask(g, 50)); wrap(g, 192, 192, () => damask(g, 50)); });
const wpStripe = (a, b, c, n = 8) => cv(g => { fill(g, a); const w = S / n; for (let i = 0; i < n; i++) { g.fillStyle = css(b); g.fillRect(i * w, 0, w * .5, S); g.fillStyle = css(c); g.fillRect(i * w + w * .5, 0, 1.5, S); g.fillRect(i * w - 1, 0, 1.5, S); } });
const wpFloral = (bg, stem, petals, n = 14) => cv((g, r) => { fill(g, bg); for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, a = r() * 6.3, s = r.range(7, 13), p = css(r.pick(petals)); wrap(g, x, y, () => { g.rotate(a); g.strokeStyle = css(stem); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, 16, 4, 34); g.stroke(); g.fillStyle = css(stem); g.beginPath(); g.ellipse(10, 20, 3, 7, 1, 0, 7); g.fill(); g.beginPath(); g.ellipse(1, 26, 3, 7, -1, 0, 7); g.fill(); g.fillStyle = p; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(Math.cos(k * 1.257) * s * .5, Math.sin(k * 1.257) * s * .5, s * .5, s * .34, k * 1.257, 0, 7); g.fill(); } g.fillStyle = '#6b5530'; g.beginPath(); g.arc(0, 0, s * .2, 0, 7); g.fill(); }); } });
const rug = (a, b, c, d) => cv((g, r) => { fill(g, a); g.fillStyle = css(b); g.fillRect(10, 10, 236, 236); g.fillStyle = css(a); g.fillRect(16, 16, 224, 224); g.fillStyle = css(c); for (let i = 0; i < 18; i++) for (const [x, y] of [[16 + i * 12.4, 20], [16 + i * 12.4, 226], [20, 16 + i * 12.4], [226, 16 + i * 12.4]]) { g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + 10, y + 5); g.lineTo(x + 5, y + 10); g.lineTo(x, y + 5); g.fill(); } g.fillStyle = css(b); g.fillRect(36, 36, 184, 184); g.strokeStyle = css(c); g.lineWidth = 2; g.strokeRect(40, 40, 176, 176); g.save(); g.translate(128, 128); for (let k = 0; k < 3; k++) { g.fillStyle = css([a, d, c][k]); const s = 74 - k * 22; g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? s : s * .8, t = i / 16 * 6.283; g.lineTo(Math.cos(t) * q, Math.sin(t) * q); } g.fill(); } g.strokeStyle = css(d); g.lineWidth = 3; damask(g, 30); g.restore(); for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) { g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = css(d); g.lineWidth = 2; damask(g, 18); g.restore(); } }, { grime: .4 });
// original oil paintings
function skyGrad(g, a, b, h = S) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, css(a)); q.addColorStop(1, css(b)); g.fillStyle = q; g.fillRect(0, 0, S, S); }
const varnish = g => { const q = g.createRadialGradient(128, 118, 30, 128, 128, 190); q.addColorStop(0, 'rgba(40,24,6,.05)'); q.addColorStop(1, 'rgba(14,7,2,.78)'); g.fillStyle = q; g.fillRect(0, 0, S, S); };
const landscape = (sky, hor, l1, l2, ex) => cv((g, r) => { skyGrad(g, sky, hor, 140); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,240,210,${r() * .07})`; g.beginPath(); g.ellipse(r() * S, r() * 110, r.range(20, 60), r.range(4, 12), 0, 0, 7); g.fill(); } for (let k = 0; k < 4; k++) { g.fillStyle = css(k < 2 ? l1 : l2); g.globalAlpha = .55 + k * .15; g.beginPath(); g.moveTo(0, S); for (let x = 0; x <= S; x += 8) g.lineTo(x, 118 + k * 26 + noise(x / 50 + k * 9, k) * 34); g.lineTo(S, S); g.fill(); } g.globalAlpha = 1; ex?.(g, r); varnish(g); }, { grime: .2 });
const portrait = (coat, hair, skin, bg, o = {}) => cv((g, r) => { skyGrad(g, bg, 0x100c08); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${r() * .12})`; g.fillRect(r() * S, r() * S, r.range(10, 50), r.range(6, 40)); } g.fillStyle = css(coat); g.beginPath(); g.moveTo(24, S); g.bezierCurveTo(40, 176, 88, 172, 104, 160); g.lineTo(152, 160); g.bezierCurveTo(170, 172, 216, 176, 232, S); g.fill(); g.fillStyle = css(skin); g.fillRect(112, 138, 32, 34); g.fillStyle = css(o.collar ?? 0xcfc4a8); g.beginPath(); g.moveTo(104, 162); g.lineTo(128, 196); g.lineTo(152, 162); g.lineTo(144, 158); g.lineTo(128, 172); g.lineTo(112, 158); g.fill(); g.fillStyle = css(hair); g.beginPath(); g.ellipse(128, 94, 41, 48, 0, 0, 7); g.fill(); if (o.long) g.fillRect(88, 94, 80, 66); g.fillStyle = css(skin); g.beginPath(); g.ellipse(128, 106, 31, 41, 0, 0, 7); g.fill(); const sh = g.createLinearGradient(98, 0, 160, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,8,0,.72)'); g.fillStyle = sh; g.beginPath(); g.ellipse(128, 106, 31, 41, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(30,14,6,.75)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(128 + k * 12, 100, 6, 3.2, 0, 0, 7); g.fill(); g.fillRect(128 + k * 12 - 8, 90, 16, 2.4); } g.fillRect(126, 100, 3, 18); g.fillRect(119, 128, 18, 2.2); if (o.beard) { g.fillStyle = css(hair); g.beginPath(); g.ellipse(128, 137, 24, 20, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(60,20,14,.9)'; g.fillRect(119, 126, 18, 3); } varnish(g); }, { grime: .25 });
const still = cv((g, r) => { fill(g, 0x1d150d); g.fillStyle = '#3c2714'; g.fillRect(0, 170, S, 86); g.fillStyle = '#5b6a52'; g.beginPath(); g.ellipse(170, 120, 24, 52, 0, 0, 7); g.fill(); g.fillRect(162, 46, 16, 40); for (const [x, y, s, c] of [[80, 160, 24, 0x8c2f1c], [112, 168, 22, 0xa86a22], [58, 176, 20, 0x6f7a2a], [98, 142, 20, 0x9a4420]]) { const q = g.createRadialGradient(x - s * .3, y - s * .4, 2, x, y, s); q.addColorStop(0, '#f0c080'); q.addColorStop(.3, css(c)); q.addColorStop(1, '#120804'); g.fillStyle = q; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); } varnish(g); });
const pageLines = (g, r, x, y, w, h, c = 'rgba(40,30,20,.6)', st = 5) => { g.fillStyle = c; for (let j = y; j < y + h; j += st) { let i = x; while (i < x + w - 6) { const l = r.range(3, 14); g.fillRect(i, j, Math.min(l, x + w - i), 1.4); i += l + 3; } } };

def('plain', 1, .9, px((u, v) => { const n = N(u, v, 8, 5); return grime([228 + n * 20, 228 + n * 20, 226 + n * 20, .5 + (n - .5) * .3], u, v, .22); }));
def('wood_dark', 1, .72, wood(0x1d0f08, 0x54301a, 10), { grain: 1 });
def('wood_mid', 1, .74, wood(0x3f2412, 0x8a5930, 9), { grain: 1 });
def('wood_light', 1, .82, wood(0x7a5a34, 0xc09a66, 8), { grain: 1 });
def('wood_grey', 1, .95, wood(0x35302a, 0x7d7466, 12), { grain: 1 });
def('wood_paint', 1.9, .85, px((u, v) => { const n = N(u, v, 5, 5), c = N(u + .3, v + .1, 9, 4) > .68; return grime(c ? [120, 92, 60, .2] : [222 + n * 24, 218 + n * 22, 204 + n * 20, .6], u, v, .4); }), { grain: 1 });
def('floor_oak', 1.6, .7, planks(0x46290f, 0x8d6034, 10));
def('floor_dark', 1.6, .62, planks(0x1f1009, 0x54321c, 10));
def('floor_worn', 1.8, .92, planks(0x3b3024, 0x7f6c50, 9, .03));
def('parquet', 1.2, .66, px((u, v) => { const n = 4, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; if ((i + j) % 2) [fx, fy] = [fy, fx]; const s = Math.floor(fy * 5), e = fy * 5 - s; const id = noise(i * 5 + s * 1.3, j * 7 + s * 2.1); const g = noise(fx * 6 + id * 30, fy * 40 + id * 50) * .5 + id * .5; const ed = Math.min(e, 1 - e) < .06 || Math.min(fx, 1 - fx) < .015; return grime([...mixc([64, 36, 16], [142, 92, 48], g).map(q => ed ? q * .35 : q), ed ? .15 : .6], u, v, .3); }));
def('tile_check', 1.6, .5, tiles(0x1c1a19, 0xcfc8b6, 4));
def('tile_white', 1.2, .45, tiles(0xc9ccc4, 0xc4c8c1, 8, 0x4c4a42, .04));
def('tile_green', 1.2, .5, tiles(0x5f7f72, 0x6a8a7b, 8, 0x39382f, .04, .2));
def('tile_terra', 1.6, .85, tiles(0x8a4a2e, 0x9a5a3a, 5, 0x4a4034, .03, .2));
def('tile_mosaic', .8, .6, tiles(0xb9b19c, 0x3e5a5c, 16, 0x5a564c, .08, .3));
def('carpet_red', 1, .98, wpDamask(0x4a1512, 0x632320));
def('carpet_green', 1, .98, wpDamask(0x1f3327, 0x2d4836));
def('carpet_blue', 1, .98, wpDamask(0x1f2a3c, 0x2e3c54));
def('carpet_grey', 1, .98, fabric(0x5d564c, .2, 48));
def('rug_red', 1, .98, rug(0x5a1814, 0x20283a, 0xb08a50, 0xc7ab78));
def('rug_green', 1, .98, rug(0x24382c, 0x4e2a1a, 0xb79a60, 0xd0bd90));
def('rug_blue', 1, .98, rug(0x27324a, 0x6a5232, 0xa3946e, 0xcfc3a0));
def('wp_green', 1.1, .92, wpDamask(0x3d4c3c, 0x566750));
def('wp_red', 1.1, .92, wpDamask(0x4b211d, 0x67332a));
def('wp_gold', 1.1, .92, wpDamask(0x7a6338, 0x8f7848));
def('wp_blue', 1, .92, wpStripe(0x55656f, 0x64757c, 0x8d8a72));
def('wp_cream', 1, .92, wpStripe(0xa99c7c, 0xb4a88a, 0x7f6f50, 10));
def('wp_floral', 1.2, .92, wpFloral(0xa89e84, 0x5b6a4a, [0x8c4a44, 0xa9764e, 0x7c6a86]));
def('wp_rose', 1.2, .92, wpFloral(0x8f7a74, 0x4e5a44, [0x7e2f36, 0xa55c5a], 18));
def('wp_nursery', 1, .92, cv((g, r) => { fill(g, 0xa9b0a0); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = i * 32 + (j % 2) * 16 + 8, y = j * 32 + 16; g.fillStyle = css([0xc9b27a, 0x7d93a0, 0xb0766a][(i + j) % 3]); wrap(g, x, y, () => { g.beginPath(); if ((i + j) % 2) for (let k = 0; k < 10; k++) { const q = k % 2 ? 3 : 7; g.lineTo(Math.cos(k * .628) * q, Math.sin(k * .628) * q); } else g.arc(0, 0, 5, .6, 5.2); g.fill(); }); } }));
def('wp_ivy', 1.1, .92, wpFloral(0x6d705c, 0x37452f, [0x48593a, 0x55663f], 24));
def('plaster', 3.1, .95, px((u, v) => { const n = N(u, v, 4, 6), c = Math.abs(N(u + .2, v + .6, 5, 4) - .5) < .006; return grime([...mixc([138, 130, 112], [186, 178, 158], n).map(q => c ? q * .5 : q), c ? .1 : .5 + n * .3], u, v, .4); }));
def('ceiling', 2, .97, px((u, v) => { const n = N(u, v, 4, 5), st = clamp((N(u + .7, v + .2, 2, 3) - .58) * 5); return [...mixc([150, 145, 130], [176, 170, 154], n).map((q, i) => q * (1 - st * [.25, .36, .5][i])), .5 + n * .1]; }));
def('concrete', 2, .97, rough(0x4d4b46, 0x86837a, 5));
def('brick', 1.3, .95, brick([0x5e2f22, 0x6d3a2a, 0x4d2a21, 0x74452f], 12, 0x6d675a));
def('stone', 1.8, .95, brick([0x6a675e, 0x5a5850, 0x757166, 0x64625c], 6, 0x3c3a34, .05, 3));
def('stone_dark', 1.6, .95, brick([0x3c3c3a, 0x474744, 0x333332], 5, 0x1e1e1c, .08, 3));
def('slate', 1.4, .8, brick([0x2b2f35, 0x363b42, 0x23262b, 0x3b3d40], 10, 0x111214, .01));
def('marble', 1.5, .4, px((u, v) => { const w = N(u, v, 3, 5) * 4; const t = Math.abs(Math.sin((u * 2 + w) * Math.PI)); const q = Math.pow(1 - t, 6); return grime([...mixc([196, 190, 178], [104, 98, 92], q), .5], u, v, .3); }));
def('fabric', .5, .97, fabric(0xd0ccc0));
def('linen', .6, .97, px((u, v) => { const f = noise(u * 3, v * 9, 0) * .5 + N(u, v, 6, 3) * .5; return [200 + f * 40, 196 + f * 38, 182 + f * 36, f]; }));
def('leather', .6, .6, px((u, v) => { const n = N(u, v, 32, 3), m = N(u, v, 4, 4); const q = .55 + n * .4 + m * .35; return grime([200 * q, 196 * q, 190 * q, n], u, v, .3); }));
def('metal', .8, .5, px((u, v) => { const n = noise(u * 4, v * 180, 0), m = N(u, v, 5, 5); const q = 150 + n * 26 + m * 40; return grime([q, q, q * 1.01, .5 + n * .1], u, v, .35); }));
def('rust', .8, .95, px((u, v) => { const m = N(u, v, 6, 6); return [...mixc([72, 66, 60], [122, 62, 30], clamp((m - .4) * 4)), m]; }));
def('brass', .5, .45, px((u, v) => { const m = N(u, v, 6, 5); return grime([176 * (.7 + m * .5), 134 * (.7 + m * .5), 62 * (.7 + m * .5), .5], u, v, .45); }));
def('paper', .5, .97, cv((g, r) => { fill(g, 0xcfc4a6); pageLines(g, r, 14, 18, 228, 226); }, { grime: .3 }));
def('news', .6, .97, cv((g, r) => { fill(g, 0xb9b29c); for (let c = 0; c < 3; c++) pageLines(g, r, 10 + c * 82, 62, 74, 186, 'rgba(20,20,20,.7)', 4); g.fillStyle = '#1b1a18'; g.font = 'bold 30px serif'; g.fillText('THE HOLLOW POST', 6, 34, 244); g.fillRect(8, 42, 240, 2); g.fillStyle = '#5a564c'; g.fillRect(92, 74, 74, 56); }));
def('books', 1, .85, cv((g, r) => { fill(g, 0x0e0a07); let x = 0; while (x < S) { const w = r.range(9, 21), h = r.range(196, 250), c = r.pick([0x4c1d18, 0x24382a, 0x2a2f48, 0x5a4526, 0x3a2416, 0x6b5a3c, 0x1f1c1c, 0x583030, 0x786a50]); g.fillStyle = css(c); g.fillRect(x, S - h, w - 1, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 1, S - h, 2, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 4, S - h, 3, h); g.fillStyle = r.chance(.6) ? '#a88a4a' : '#c9bfa6'; g.fillRect(x + 2, S - h + 20, w - 5, 2); g.fillRect(x + 2, S - 32, w - 5, 2); if (r.chance(.6)) g.fillRect(x + 3, S - h + 40, w - 7, r.range(20, 50)); x += w; } }, { grime: .2, bump: 1 }));
def('cardboard', .8, .97, px((u, v) => { const n = N(u, v, 6, 4), l = Math.sin(v * 6.283 * 60) * .04; return grime([158 * (.8 + n * .3 + l), 122 * (.8 + n * .3 + l), 78 * (.8 + n * .3 + l), .5 + l], u, v, .4); }));
def('wicker', .4, .95, px((u, v) => { const a = Math.floor(u * 16), b = Math.floor(v * 16), h = (a + b) % 2 ? Math.sin((u * 16 % 1) * Math.PI) : Math.sin((v * 16 % 1) * Math.PI); return [150 * (.4 + h * .6), 112 * (.4 + h * .6), 66 * (.4 + h * .6), h]; }));
def('soil', 1.2, .98, rough(0x1d140d, 0x4a3524, 9));
def('asphalt', 3, .9, px((u, v) => { const n = N(u, v, 4, 4), s = noise(u * 128, v * 128, 128), c = Math.abs(N(u + .1, v + .8, 4, 5) - .5) < .008; const q = (44 + n * 26 + (s - .5) * 34) * (c ? .35 : 1); return [q, q, q * 1.04, c ? 0 : .4 + s * .3]; }));
def('gravel', 1.4, .97, speck(0x4b453a, [0x6e675a, 0x7f7768, 0x59534a, 0x8b8473], 64, .55));
def('dirt', 2.4, .98, speck(0x3c2e20, [0x5c4a36, 0x6b5a46, 0x4a3828, 0x2c2118], 64, .16));
def('forest', 2.6, .98, speck(0x2a2418, [0x4b3a20, 0x5a4422, 0x3b3f20, 0x33291a, 0x6b4a24, 0x26301a], 48, .5));
def('lawn', 2, .98, speck(0x27311b, [0x35431f, 0x3f4a26, 0x2a381c, 0x4c4c2a], 128, .5));
def('rock', 2.6, .95, px((u, v) => { const n = N(u, v, 4, 6), c = Math.pow(1 - Math.abs(N(u + .3, v + .3, 5, 4) - .5) * 2, 10); const m = N(u + .7, v + .1, 5, 4) > .6; const q = 46 + n * 62 - c * 34; return [m ? q * .82 : q, m ? q * .95 : q * .98, m ? q * .66 : q * .93, n - c * .5]; }));
def('bark', 1, .97, px((u, v) => { const w = N(u, v, 4, 3) * .5; const r = Math.abs(Math.sin((u * 12 + w * 6 + noise(u * 12, v * 5, 0)) * 3.14)); const n = N(u, v, 16, 3); const q = .25 + r * .5 + n * .35; const m = N(u + .4, v, 3, 4) > .62; return [(m ? 62 : 84) * q, (m ? 76 : 66) * q, (m ? 44 : 50) * q, r]; }));
def('ceramic', 1, .35, px((u, v) => { const n = N(u, v, 6, 4); return grime([222 + n * 14, 220 + n * 14, 210 + n * 12, .5], u, v, .25); }));
def('dustsheet', .9, .98, px((u, v) => { const f = Math.sin((u * 5 + N(u, v, 3, 3) * 1.6) * 6.283) * .5 + .5; const q = 132 + f * 58 + N(u, v, 8, 3) * 20; return [q, q * .97, q * .89, f]; }));
def('fur', .5, .98, px((u, v) => { const n = noise(u * 60 + N(u, v, 4, 2) * 9, v * 9, 0), m = N(u, v, 5, 3); const q = .5 + n * .5 + m * .3; return [150 * q, 124 * q, 92 * q, n]; }));
def('hedge', 1.1, .98, px((u, v) => { const n = noise(u * 32, v * 32, 32), m = N(u, v, 10, 4); const q = .22 + n * .55 + m * .35; return [58 * q * 1.2, 84 * q * 1.2, 44 * q * 1.2, n]; }));
def('tartan', .6, .97, cv(g => { fill(g, 0x4a2320); g.globalAlpha = .45; for (let i = 0; i < 4; i++) { g.fillStyle = '#1c2c24'; g.fillRect(i * 64, 0, 26, S); g.fillRect(0, i * 64, S, 26); g.fillStyle = '#c0a060'; g.fillRect(i * 64 + 44, 0, 3, S); g.fillRect(0, i * 64 + 44, S, 3); } }));
def('map', 1, .95, cv((g, r) => { fill(g, 0xb8a77c); g.strokeStyle = 'rgba(70,50,30,.55)'; for (let k = 0; k < 9; k++) { g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * 6.283, q = 14 + k * 11 + noise(Math.cos(t) * 2 + 5, Math.sin(t) * 2 + 5) * 40; g.lineTo(120 + Math.cos(t) * q * 1.2, 130 + Math.sin(t) * q * .9); } g.stroke(); } g.strokeStyle = '#4c6a72'; g.lineWidth = 3; g.beginPath(); g.moveTo(10, 200); g.bezierCurveTo(80, 120, 150, 230, 250, 60); g.stroke(); g.fillStyle = '#6a2018'; g.fillRect(118, 126, 6, 6); g.strokeStyle = '#5a452a'; g.lineWidth = 2; g.strokeRect(8, 8, 240, 240); }));
def('clock', 1, .8, cv(g => { fill(g, 0xc8bd9c); g.translate(128, 128); g.strokeStyle = '#2a2018'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 116, 0, 7); g.stroke(); g.fillStyle = '#1d1612'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'XII I II III IV V VI VII VIII IX X XI'.split(' ').forEach((t, i) => { const a = i / 12 * 6.283; g.fillText(t, Math.sin(a) * 92, -Math.cos(a) * 92); }); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(-38, -34); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(18, -78); g.stroke(); }));
def('calendar', 1, .95, cv(g => { fill(g, 0xd6cfba); g.fillStyle = '#6a241c'; g.fillRect(0, 0, S, 46); g.fillStyle = '#e4dcc6'; g.font = 'bold 28px serif'; g.textAlign = 'center'; g.fillText('OCTOBER', 128, 33); g.textAlign = 'left'; g.font = '17px serif'; for (let i = 0; i < 31; i++) { const x = 12 + (i + 2) % 7 * 34, y = 78 + Math.floor((i + 2) / 7) * 36; g.fillStyle = '#2a241c'; g.fillText(i + 1, x, y); if (i < 23) { g.strokeStyle = '#8a2a20'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y - 14); g.lineTo(x + 20, y + 4); g.moveTo(x + 20, y - 14); g.lineTo(x - 3, y + 4); g.stroke(); } } }));
def('labels', 1, .8, cv((g, r) => { const T = [['HOBB\'S', 'OATS'], ['MARLOW', 'TEA'], ['PIKE & CO', 'BEANS'], ['TALLOW', 'SOAP'], ['WREN', 'FLOUR'], ['OLD FEN', 'STOUT'], ['BRAMBLE', 'JAM'], ['QUILL', 'INK'], ['DR. MOSS', 'TONIC'], ['FARROW', 'SALT'], ['HEN\'S', 'BROTH'], ['LUNA', 'MATCH'], ['ASHBY', 'POLISH'], ['CORVID', 'COFFEE'], ['TIDY', 'STARCH'], ['PELL', 'SUGAR']]; T.forEach(([a, b], i) => { const x = i % 4 * 64, y = (i >> 2) * 64, c = r.pick([0x7c2a20, 0x2d4a38, 0x2c3a58, 0xa07a30, 0x5a3a24, 0x8a5a2c]); g.fillStyle = css(c); g.fillRect(x, y, 64, 64); g.fillStyle = '#d8cda8'; g.fillRect(x + 5, y + 16, 54, 34); g.fillStyle = css(c); g.textAlign = 'center'; g.font = 'bold 13px serif'; g.fillText(a, x + 32, y + 30, 50); g.font = 'bold 15px sans-serif'; g.fillText(b, x + 32, y + 45, 50); }); }, { grime: .35 }));
def('sheetmusic', .5, .97, cv((g, r) => { fill(g, 0xd2c8ac); for (let s = 0; s < 7; s++) { g.fillStyle = 'rgba(30,24,18,.7)'; for (let l = 0; l < 5; l++) g.fillRect(10, 14 + s * 35 + l * 4, 236, 1); for (let n = 0; n < 14; n++) { const x = 24 + n * 16, y = 14 + s * 35 + r.int(0, 8) * 2; g.beginPath(); g.ellipse(x, y, 3.4, 2.5, -.3, 0, 7); g.fill(); g.fillRect(x + 2.6, y - 13, 1.2, 13); } } }));
def('keys', 1, .5, cv(g => { fill(g, 0xd6cfba); for (let i = 0; i < 14; i++) { g.fillStyle = '#5a5246'; g.fillRect(i * S / 14, 0, 1.6, S); if (![2, 6, 9, 13].includes(i)) { g.fillStyle = '#12100e'; g.fillRect((i + .7) * S / 14, 0, 10, 160); } } }));
def('eyes', 1, .8, cv(g => { fill(g, 0x222222); }));
def('p_vale', 1, .8, landscape(0x4a5a62, 0xc9a66a, 0x3c4a3c, 0x231f14, g => { g.fillStyle = '#2a2014'; g.fillRect(150, 126, 34, 22); g.beginPath(); g.moveTo(146, 126); g.lineTo(167, 108); g.lineTo(188, 126); g.fill(); g.fillStyle = '#e0a040'; g.fillRect(158, 132, 5, 6); }));
def('p_sea', 1, .8, landscape(0x2e3a44, 0x8a8a76, 0x2a3a40, 0x18242a, g => { g.strokeStyle = 'rgba(200,205,190,.4)'; for (let i = 0; i < 18; i++) { g.beginPath(); const y = 150 + i * 5; g.moveTo(i * 13 % 90, y); g.quadraticCurveTo(100 + i * 6, y - 6, 230, y + 2); g.stroke(); } g.fillStyle = '#1a120c'; g.beginPath(); g.moveTo(96, 146); g.lineTo(156, 146); g.lineTo(146, 160); g.lineTo(104, 160); g.fill(); g.fillStyle = '#b0a488'; g.beginPath(); g.moveTo(124, 142); g.lineTo(124, 84); g.lineTo(152, 138); g.fill(); }));
def('p_wood', 1, .8, landscape(0x39443a, 0xa39a68, 0x2a3424, 0x141a10, (g, r) => { for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(14,16,8,${r.range(.5, .95)})`; const x = r() * S; g.fillRect(x, r.range(20, 90), r.range(3, 9), 200); } }));
def('p_tree', 1, .8, landscape(0x86a0a8, 0xe6d6a0, 0x7f9450, 0x5c7434, g => { g.fillStyle = '#2f2415'; g.fillRect(124, 112, 9, 54); g.fillStyle = '#3c5426'; for (const [x, y, s] of [[128, 92, 34], [106, 104, 22], [152, 104, 24], [128, 70, 22]]) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); } }));
def('p_house', 1, .8, landscape(0x252a36, 0x6a5a48, 0x22261e, 0x0e100c, g => { g.fillStyle = '#17130f'; g.fillRect(70, 84, 120, 84); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(66 + i * 42, 84); g.lineTo(88 + i * 42, 56); g.lineTo(110 + i * 42, 84); g.fill(); } g.fillStyle = '#d8a040'; g.fillRect(168, 92, 6, 9); }));
def('p_man', 1, .8, portrait(0x1c1a1c, 0x3a2c20, 0xb08a68, 0x3a3020, { beard: 1 }));
def('p_woman', 1, .8, portrait(0x4a1f22, 0x24160e, 0xc4a080, 0x2a2c26, { long: 1, collar: 0x9a8660 }));
def('p_boy', 1, .8, portrait(0x24324a, 0x6a4a26, 0xc8a684, 0x3c3426));
def('p_old', 1, .8, portrait(0x201c18, 0x9a948a, 0xb0907a, 0x1f1c18, { beard: 1 }));
def('p_lady', 1, .8, portrait(0x2c4038, 0x5a2e18, 0xc8a88c, 0x40322a, { long: 1, collar: 0xc7bda4 }));
def('p_still', 1, .8, still);
def('stain', 1, .8, cv((g, r) => { fill(g, 0x1c2430); const C = [0x6a2018, 0x2c4a6a, 0x8a6a20, 0x2f5a3a, 0x5a3a6a]; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = css(r.pick(C)); g.beginPath(); const x = i * 32, y = j * 32; g.moveTo(x + 16, y + 2); g.lineTo(x + 30, y + 16); g.lineTo(x + 16, y + 30); g.lineTo(x + 2, y + 16); g.fill(); } }));
defs.forEach((d, i) => LAYERS[i] = { name: d.name, tile: d.tile, rough: d.rough, grain: !!d.grain });

export const PAINT_LAND = ['p_vale', 'p_sea', 'p_wood', 'p_tree', 'p_house', 'p_still'], PAINT_FACE = ['p_man', 'p_woman', 'p_boy', 'p_old', 'p_lady'];
export async function buildTextureArray(progress = () => { }) {
  const n = defs.length, data = new Uint8Array(S * S * 4 * n); let t = performance.now();
  for (let i = 0; i < n; i++) { defs[i].draw(data.subarray(i * S * S * 4, (i + 1) * S * S * 4), i); if (performance.now() - t > 40) { progress(i / n); await new Promise(r => setTimeout(r)); t = performance.now(); } }
  const tex = new THREE.DataArrayTexture(data, S, S, n); tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
// ---- cut-out foliage cards (alpha tested)
export function foliageTextures() {
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, rng(w * 7 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t; };
  const spruce = mk(256, 256, (g, r) => { g.lineCap = 'round'; g.strokeStyle = '#2a1e12'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 10); g.stroke(); for (let i = 0; i < 30; i++) { const y = 250 - i * 8.2, len = (1 - i / 31) * 108 + 10; for (const k of [-1, 1]) { const ex = 128 + k * len, ey = y - len * .34 + r.range(-6, 6); g.strokeStyle = '#1f1a0e'; g.lineWidth = 2; g.beginPath(); g.moveTo(128, y); g.lineTo(ex, ey); g.stroke(); for (let q = 0; q < 1; q += .045) { const x = 128 + (ex - 128) * q, yy = y + (ey - y) * q, s = 13 * (1 - q * .45); g.strokeStyle = ['#1c2c18', '#24381d', '#2e4424', '#16240f'][r.int(0, 3)]; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + k * s * .8, yy - s * r.range(.4, .9)); g.moveTo(x, yy); g.lineTo(x + k * s * .8, yy + s * r.range(.5, .9)); g.stroke(); } } } });
  const leaf = mk(256, 256, (g, r) => { for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = ['#d8dcc4', '#c4ccac', '#aebb96', '#94a27c', '#e6e8d4'][r.int(0, 4)]; g.beginPath(); g.ellipse(0, 0, 4.5, r.range(8, 13), 0, 0, 7); g.fill(); g.restore(); } });
  const fern = mk(256, 256, (g, r) => { g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .3 + r.range(-.08, .08), len = r.range(170, 238) * (1 - Math.abs(i - 4) * .06); let x = 128, y = 254; for (let k = 0; k < 30; k++) { const t = k / 30, b = a + (i - 4) * .025 * k * .4, nx = x + Math.cos(b) * len / 30, ny = y + Math.sin(b) * len / 30 + t * 1.4; g.strokeStyle = '#3a4a26'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); const s = 17 * Math.sin((t * .9 + .1) * 3.14); g.strokeStyle = ['#34481f', '#43592a', '#2a3b18'][k % 3]; g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(b + q * 1.1) * s, ny + Math.sin(b + q * 1.1) * s); g.stroke(); } x = nx; y = ny; } } });
  const tuft = mk(128, 128, (g, r) => { for (let i = 0; i < 46; i++) { const x = 64 + r.range(-34, 34), l = r.range(46, 120), b = r.range(-26, 26); g.fillStyle = ['#c0c4a0', '#a4ab84', '#d4d2ae', '#8b9470'][r.int(0, 3)]; g.beginPath(); g.moveTo(x - 2, 128); g.quadraticCurveTo(x + b * .2, 128 - l * .6, x + b, 128 - l); g.quadraticCurveTo(x + b * .2 + 3, 128 - l * .5, x + 2.5, 128); g.fill(); } });
  const branch = mk(256, 256, (g, r) => { const go = (x, y, a, l, w) => { if (l < 6) return; const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; g.strokeStyle = '#2b241b'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); const n = r.int(2, 3); for (let i = 0; i < n; i++) go(nx, ny, a + r.range(-.75, .75), l * r.range(.62, .82), w * .66); }; go(128, 256, -Math.PI / 2, 62, 8); });
  const ivy = mk(256, 256, (g, r) => { for (let v = 0; v < 9; v++) { let x = r() * 256, y = 256; for (let k = 0; k < 40; k++) { const nx = x + r.range(-9, 9), ny = y - r.range(3, 8); g.strokeStyle = '#2c2416'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); for (let q = 0; q < 2; q++) { g.fillStyle = ['#2c3d1e', '#38502a', '#22301a', '#4a5a2c'][r.int(0, 3)]; const lx = nx + r.range(-13, 13), ly = ny + r.range(-9, 9), s = r.range(5, 9); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628, z = i % 2 ? s * .55 : s; g.lineTo(lx + Math.cos(a) * z, ly + Math.sin(a) * z); } g.fill(); } x = nx; y = ny; } } });
  return { spruce, leaf, fern, tuft, branch, ivy };
}
