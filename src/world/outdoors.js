import * as THREE from 'three';
import { Geo } from '../gfx/geo.js';
import { L } from '../gfx/textures.js';
import { floraTextures, floraKit, REACH, TREE, CROWN } from './flora.js';
import { MAT, lit, U } from '../gfx/material.js';
import { rng, clamp, lerp, smooth, noise, fbm } from '../core/util.js';
import { heightAt, roadZ, roadY, roadDir, roadD, pathAt, PATHLINE, PATHLEN, GAP, YARD, driveD } from './ground.js';

const add3 = (g, m, o = {}) => { const e = new THREE.Mesh(g, m); e.receiveShadow = true; e.castShadow = !!o.cast; e.matrixAutoUpdate = false; return e; };
function surface(cols, rows, pos, tex) { // generic grid surface; tex -> [layerA, layerB, mix, tint]
  const nc = cols.length, nr = rows.length, p = new Float32Array(nc * nr * 3), n = new Float32Array(nc * nr * 3), u = new Float32Array(nc * nr * 2), c = new Float32Array(nc * nr * 3), t = new Float32Array(nc * nr * 4), idx = [];
  const e = .6; let i = 0; for (const r of rows) for (const cc of cols) { const [x, y, z] = pos(cc, r); p.set([x, y, z], i * 3); const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e), l = Math.hypot(hx, 2 * e, hz); n.set([-hx / l, 2 * e / l, -hz / l], i * 3); const slope = 1 - 2 * e / l; const q = tex(x, z, slope); const k = q[3] ?? 1; c.set([k, k, k], i * 3); t.set([q[0], q[1], Math.max(.001, q[2]), 0], i * 4); u.set([x / 2.5, -z / 2.5], i * 2); i++; }
  for (let j = 0; j < nr - 1; j++) for (let k = 0; k < nc - 1; k++) { const a = j * nc + k, b = a + 1, d = a + nc, f = d + 1; idx.push(a, d, b, b, d, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aTex', new THREE.BufferAttribute(t, 4)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
const span = (a, b, s) => { const n = Math.max(1, Math.round((b - a) / s)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

export class Outdoors {
  constructor(scene) { this.g = new THREE.Group(); this.g.name = 'outdoors'; scene.add(this.g); this.cells = []; this.colliders = []; this.lampDefs = []; this.anim = []; }
  async build(step) {
    await step('Laying the road', () => this.terrain()); await step('Raising barriers', () => this.road()); await step('Growing the forest', () => this.forest()); await step('Hanging the sky', () => this.sky());
  }
  terrain() {
    const gt = (x, z, s) => { const d = Math.abs(roadD(x, z)), rock = clamp((s - .16) * 5); const v = .78 + fbm(x * .05, z * .05, 2) * .5; if (d < 8) return [L.forest, L.gravel, clamp((7.2 - d) / 2.2), v]; return [L.forest, L.rock, rock * .95, v]; };
    const dn = [-70, -56, -44, -34, -26, -20, -15.5, -12, -9.5, -7.6, -6.2, -5.3, -3.75], up = [3.75, 5.3, 6.2, 7.2, 8.4, 10, 12, 15, 19, 24, 31, 40, 52, 66];
    const at = (x, d) => { const z = roadZ(x) + d / Math.max(.75, roadDir(x).c); return [x, heightAt(x, z), z]; };
    for (let x = -430; x < 1500; x += 90) { const cols = span(x, x + 90, 4.5); for (const rows of (x + 90 > -150 && x < 150) ? [up] : [dn, up]) this.cell(add3(surface(cols, rows, at, gt), MAT.std), x + 45, 330); }
    // the hollow between the road and the house
    const mt = (x, z, s) => { const p = pathAt(x, z), y = Math.max(Math.abs(x) - YARD.x, z - YARD.z1, YARD.z0 - z); const v = .74 + fbm(x * .06, z * .06, 2) * .5; if (y < 1.5) { const e = driveD(x, z) + (fbm(x * .7, z * .7, 2) - .5) * .5; return e > -2 ? [L.lawn, L.gravel, smooth(-.55, .35, e), v] : [L.lawn, L.dirt, clamp(fbm(x * .2, z * .2 + 5, 3) * 2.4 - 1.15) * smooth(-2, -3.4, e), v]; } if (p.d < 5) return [L.forest, L.dirt, clamp((1.75 - p.d + (fbm(x * .5, z * .5, 2) - .5) * 1.1) / .9), v]; return [L.forest, L.rock, clamp((s - .2) * 5), v]; };
    for (let x = -162; x < 162; x += 54) for (let j = 0; j < 5; j++) { const fine = j > 2 && Math.abs(x + 27) < 40; const cols = span(x, x + 54, fine ? 1 : 2); const rows = span(j / 5, (j + 1) / 5, fine ? 1 / 270 : 1 / 135); this.cell(add3(surface(cols, rows, (cx, r) => { const z0 = -108, z1 = roadZ(cx) - 3.75 / Math.max(.75, roadDir(cx).c), z = lerp(z0, z1, r); if (fine && r === .6 && (cx - x) % 2 > .5) return [cx, (heightAt(cx - 1, z) + heightAt(cx + 1, z)) / 2, z]; return [cx, heightAt(cx, z), z]; }, mt), MAT.std), x + 27, 300, -80 + j * 58); }
  }
  cell(m, x, r, z = null) { this.g.add(m); this.cells.push({ m, x, z: z ?? roadZ(x), r }); return m; }
  road() {
    const R = rng(4); const at = (x, d, y = 0) => { const q = roadDir(x); return [x - q.s * d, roadY(x) - Math.abs(d) * .02 + y, roadZ(x) + q.c * d]; };
    for (let X = -430; X < 1500; X += 60) {
      const b = new Geo(), b2 = new Geo(); const st = 3; b.mat('asphalt', 0xb8b6b4);
      for (let x = X; x < X + 60 - .01; x += st) {
        const w = 3.7, D = [-w - .35 - noise(x * .3, 1) * .3, -w + .2, 0, w - .2, w + .35 + noise(x * .3, 9) * .3]; for (let k = 0; k < 4; k++) { const e0 = k === 0 ? -.05 : .02, e1 = k === 3 ? -.05 : .02; b.quad(at(x, D[k + 1], e1), at(x + st, D[k + 1], e1), at(x + st, D[k], e0), at(x, D[k], e0), [[x / 3, D[k + 1] / 3], [(x + st) / 3, D[k + 1] / 3], [(x + st) / 3, D[k] / 3], [x / 3, D[k] / 3]]); }
        b.mat('plaster', 0x9a9a90); for (const s of [-1, 1]) if (noise(x * .4, s) > .22) b.quad(at(x, s * 3.35 + .06, .032), at(x + st, s * 3.35 + .06, .032), at(x + st, s * 3.35 - .06, .032), at(x, s * 3.35 - .06, .032));
        if (Math.floor(x / 3) % 3 === 0) { b.mat('plaster', 0xb08a30); b.quad(at(x, .06, .032), at(x + st, .06, .032), at(x + st, -.06, .032), at(x, -.06, .032)); } b.mat('asphalt', 0xb8b6b4);
      }
      for (let i = 0; i < 5; i++) { const x = X + R() * 58, d = R.range(-3, 3), w = R.range(.5, 1.6); b.mat('asphalt', 0x5a5a5e); b.quad(at(x, d + w * .5, .028), at(x + w * 2, d + w * .4, .028), at(x + w * 2.1, d - w * .5, .028), at(x, d - w * .4, .028)); }
      // guard rail on the valley side
      const pd = -4.95, rail = (x0, x1, y0 = .62, y1 = .62, o = 0) => { const p = [[.0, -.15], [.05, -.1], [.05, -.05], [0, 0], [.05, .05], [.05, .1], [0, .15]]; for (let k = 0; k < 6; k++) { const A = p[k], B = p[k + 1]; b2.mat('metal', 0x8d8f8c); const q = [at(x0, pd + A[0] + .08, y0 + A[1]), at(x1, pd + A[0] + .08 + o, y1 + A[1]), at(x1, pd + B[0] + .08 + o, y1 + B[1]), at(x0, pd + B[0] + .08, y0 + B[1])]; b2.quad(q[1], q[0], q[3], q[2]); b2.quad(q[0], q[1], q[2], q[3]); } };
      for (let x = X; x < X + 60 - .01; x += 3) {
        const gap = Math.abs(x + 1.5 - GAP.x) < GAP.w; const near = Math.abs(x - GAP.x) < GAP.w - .5; const q = roadDir(x), a = Math.atan2(-q.s, q.c);
        if (!gap) rail(x, x + 3); if (!near) { const c = at(x, pd - .06); b2.mat('wood_grey', 0xb0a698); b2.at(c[0], c[1] - .3, c[2], a, g => g.box(0, 0, 0, .16, 1.18, .2)); }
        if (x % 12 < 3 && !gap) { const c = at(x + 1.5, pd + .14, .6); b2.mat('plain', 0xffb040, .03); b2.at(c[0], c[1], c[2], a, g => g.box(0, 0, 0, .09, .05, .012, { b: 0 })); }
      }
      if (X <= GAP.x && X + 60 > GAP.x) this.barrier(b2, at, rail, pd);
      // utility poles on the uphill side
      for (let x = Math.ceil(X / 45) * 45; x < X + 60; x += 45) { const p = at(x, 7.4), y = heightAt(p[0], p[2]); b2.mat('wood_grey', 0x6d6458); b2.cyl(p[0], y - .4, p[2], .15, .11, 8.6, 8); const q = roadDir(x), a = Math.atan2(-q.s, q.c); b2.at(p[0], y + 7.4, p[2], a, g => { g.box(0, 0, 0, .1, .12, 1.9); g.mat('ceramic', 0x7a8a88); for (const k of [-.8, -.3, .3, .8]) g.cyl(0, .12, k, .04, .03, .13, 6); }); const p2 = at(x + 45, 7.4), y2 = heightAt(p2[0], p2[2]); b2.mat('plain', 0x0c0c0c); for (const k of [-.8, .8]) for (let s = 0; s < 7; s++) { const f = t => [lerp(p[0], p2[0], t), lerp(y + 7.65, y2 + 7.65, t) - 4 * t * (1 - t) * 1.3, lerp(p[2], p2[2], t) + k]; b2.tube(f(s / 7), f((s + 1) / 7), .014, .014, 3); } }
      this.cell(add3(b.build(), MAT.std), X + 30, 330); this.cell(add3(b2.build(), MAT.std, { cast: true }), X + 30, 300);
    }
    // signs
    const b = new Geo(); const sign = (x, d, f, ry = 0) => { const p = at(x, d), q = roadDir(x); b.push(p[0], heightAt(p[0], p[2]), p[2], Math.atan2(-q.s, q.c) + Math.PI / 2 + ry); b.mat('metal', 0x777777); b.cyl(0, -.3, 0, .035, .035, 2.5, 6); f(); b.pop(); };
    for (const x of [1290, 1160, 1020, 900, 770, 650, 520, 420]) for (let k = 0; k < 3; k++) sign(x - k * 9, -5.7, () => { b.mat('plain', 0xb89a30, .12); b.box(0, 1.1, .05, .62, .72, .02); b.mat('plain', 0x141414); for (const s of [-.1, .14]) { b.quad([s - .16, 1.2, .065], [s - .04, 1.2, .065], [s + .12, 1.46, .065], [s, 1.46, .065]); b.quad([s, 1.46, .065], [s + .12, 1.46, .065], [s - .04, 1.72, .065], [s - .16, 1.72, .065]); } });
    sign(206, -5.8, () => { b.mat('wood_paint', 0x5d6a5a); b.box(0, 1.25, .05, 1.7, .62, .05); b.mat('plaster', 0xd8d2be); b.box(0, 1.46, .078, 1.3, .06, .004); b.box(-.2, 1.62, .078, .9, .06, .004); b.box(.1, 1.34, .078, .7, .04, .004); });
    this.cell(add3(b.build(), MAT.std, { cast: true }), 700, 1200);
  }
  barrier(b, at, rail, pd) { // torn rail, snapped posts, a leaning warning board
    const c = GAP.x, w = GAP.w; const g0 = at(c, pd); rail(c - w - .6, c - w + 1.9, .62, .24, -1.0); rail(c + w - 2, c + w + 1.2, .16, .62, -.6);
    const post = (x, d, rz, rx, l) => { const p = at(x, d); b.mat('wood_grey', 0xa0968a); b.at(p[0], heightAt(p[0], p[2]) - .12, p[2], 0, g => { g.box(0, 0, 0, .16, l, .2); g.mat('wood_light', 0xd0b080); g.box(.02, l - .02, .02, .11, .13, .13); g.box(-.04, l, -.04, .05, .22, .06); }, rx, rz); };
    post(c - 2.9, pd, .5, -.5, .62); post(c + 2.7, pd - .1, -.9, -.35, .5); post(c + .9, pd - 1.2, 1.5, .2, .8);
    b.at(g0[0] - 1.9, heightAt(g0[0] - 1.9, g0[2] - 2.4) + .06, g0[2] - 2.4, .6, g => { g.mat('metal', 0x7d7f7c); g.box(0, 0, 0, 2.2, .03, .3); g.box(.5, .02, .05, 1.1, .03, .28); }, .05, .08);
    b.at(g0[0] + 3.1, heightAt(g0[0] + 3.1, g0[2] - .5), g0[2] - .5, .35, g => { g.mat('wood_grey', 0x9a9084); g.box(-.5, 0, 0, .07, 1.0, .07); g.box(.5, 0, 0, .07, .9, .07); g.mat('wood_paint', 0xb8ae96); g.box(0, .52, .05, 1.4, .24, .03); g.mat('plain', 0x7a2018); for (let k = 0; k < 5; k++) g.quad([-.62 + k * .28, .53, .068], [-.5 + k * .28, .53, .068], [-.4 + k * .28, .75, .068], [-.52 + k * .28, .75, .068]); }, 0, -.16);
    const R = rng(8); b.mat('wood_light', 0xc0a070); for (let i = 0; i < 26; i++) { const x = g0[0] + R.range(-3, 3), z = g0[2] + R.range(-2.6, 1.2); b.at(x, heightAt(x, z) + .01, z, R() * 6, g => g.box(0, 0, 0, R.range(.05, .3), .015, R.range(.01, .04)), 0, R.range(-.1, .2)); }
  }
  forest() {
    const T = this.tex = floraTextures(), sway = k => ({ fern: 'position.y*.05', tuft: 'position.y*.12', dock: 'position.y*.05' })[k] || 'max(0.,position.y-1.)*.011'; const made = new Map();
    const fol = (k, lod, reach = 0) => { const id = k + lod + ',' + reach; if (!made.has(id)) { const m = lit({ map: T[k], alphaTest: .42, side: THREE.DoubleSide, vertexColors: true }, { lambert: true, leafy: true, sway: sway(k), inst: true, lod, reach, frag: 'reflectedLight.directDiffuse*=vec3(.92,.80,.72);' }); m.alphaToCoverage = true; made.set(id, m); } return made.get(id); };
    const solid = (lod, reach = 0) => { const id = 'solid' + lod + ',' + reach; if (!made.has(id)) made.set(id, lit({}, { array: true, inst: true, sway: 'max(0.,position.y-1.)*.011', lod, reach })); return made.get(id); };
    this.fol = { leaf: fol('leaf', 0) }; const KIT = floraKit();
    const cells = new Map(); const C = 40, R = rng(77); const put = (k, x, z, s, ry, tint = 1) => { const id = Math.floor(x / C) + ',' + Math.floor(z / C); let c = cells.get(id); if (!c) cells.set(id, c = { x: (Math.floor(x / C) + .5) * C, z: (Math.floor(z / C) + .5) * C, k: {} }); (c.k[k] ??= []).push([x, heightAt(x, z), z, s, ry, tint]); };
    // The hollow is oak and elm, whose crowns hide the house. The lit window shows only from a few places on the path: PEEK, as shares of its length.
    const PEEK = [.22, .47, .49, .84].map(t => { let l = t * PATHLEN; for (let i = 0; i < PATHLINE.length - 1; i++) { const [a, b] = PATHLINE[i], [c, d] = PATHLINE[i + 1], m = Math.hypot(c - a, d - b); if (l <= m) return [a + (c - a) * l / m, b + (d - b) * l / m]; l -= m; } }), WIN = [16.4, 17.35, 19.2];
    const under = (k, s, x, z) => { for (const [px, pz] of PEEK) { const dx = WIN[0] - px, dz = WIN[2] - pz, L2 = dx * dx + dz * dz, t = ((x - px) * dx + (z - pz) * dz) / L2; if (t < 0 || t > 1) continue; const off = Math.hypot(px + dx * t - x, pz + dz * t - z), [H, W] = CROWN[k]; if (off > W * s + .15) continue; s = Math.min(s, (lerp(heightAt(px, pz) + 1.6, WIN[1], t) - .7 - heightAt(x, z)) / H); } return s; };
    // how far a plant's leaves and twigs reach sideways below head height, so that nothing brushes the face of whoever keeps to the path
    const wide = (k, s) => { let r = 0; const h = 2.3 / s; for (const g of [KIT[k].near.t, KIT[k].near.f]) if (g) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < h) r = Math.max(r, Math.hypot(p[i], p[i + 2])); } return r * s; }, wides = new Map(), clear = (k, s, d) => { for (; s >= .3; s -= .1) { const n = Math.round(s * 10) / 10, id = k + n; if (!wides.has(id)) wides.set(id, wide(k, n)); if (wides.get(id) < d - .35) return n; } return 0; };
    const tree = (x, z, thick, front) => {
      let q = R(), s = R.range(.75, 1.25), k; const low = roadD(x, z) < -7 && Math.abs(x) < 165; if (!low) { if (x < 330 && R() < .3) k = q < .5 ? 'b3' : q < .8 ? 'b4' : 'b5'; else k = q < .36 ? 's1' : q < .62 ? 's2' : q < .8 ? 's3' : q < .92 ? 'b1' : 'b2'; put(k, x, z, s, R() * 6.28, R.range(.75, 1.15)); return; }
      k = front && q < .5 ? 'b6' : q < .62 ? 'b3' : q < .8 ? 'b4' : q < .95 ? 'b5' : 'b1'; const d = pathAt(x, z).d, fit = k => { let n = under(k, s, x, z); if (d < 9) n = Math.min(n, clear(k, s, d)); return n; }; let n = fit(k); if (n < .55 && k !== 'b6') n = fit(k = 'b6'); if (n < .35) return; put(k, x, z, n, R() * 6.28, R.range(.75, 1.15)); if (thick) this.colliders.push({ x, z, r: (k === 'b6' ? .14 : .38) * n });
    };
    // drive corridor
    for (let x = -300; x < 1490; x += 4.6) for (let d = -58; d < 62; d += 4.6) { const X = x + R.range(-2, 2), D = d + R.range(-2, 2); if (Math.abs(D) < 8.6) continue; if (R() < (Math.abs(D) > 34 ? .5 : .22)) continue; const q = roadDir(X), xx = X - q.s * D, zz = roadZ(X) + q.c * D; if (Math.abs(xx) < 165 && D < 0) continue; if (Math.abs(roadD(xx, zz)) < 8) continue; tree(xx, zz); }
    for (let x = -300; x < 1490; x += 1.5) for (const s of [-1, 1]) { const D = s * R.range(5.6, 11), q = roadDir(x), xx = x - q.s * D, zz = roadZ(x) + q.c * D; if (s < 0 && Math.abs(x - GAP.x) < 3.4) continue; if (Math.abs(roadD(xx, zz)) > 5.5) put(R() < .55 ? 'tuft' : R() < .7 ? 'fern' : 'bush', xx, zz, R.range(.7, 1.5), R() * 6.28, R.range(.6, 1)); }
    // the hollow: dense near the path so the trail feels walled in
    for (let x = -160; x < 160; x += 3.1) for (let z = -106; z < 122; z += 3.1) { const X = x + R.range(-1.4, 1.4), Z = z + R.range(-1.4, 1.4); const iy = Math.max(Math.abs(X) - YARD.x, Z - YARD.z1, YARD.z0 - Z); if (iy < 2.2 || roadD(X, Z) > -8) continue; const p = pathAt(X, Z); if (p.d < 6) continue; const dn = p.d < 16 ? .34 : iy < 14 ? .5 : .2; if (R() < dn) tree(X, Z, p.d < 9); }
    // two rows of trunks and a hedge of brush on both sides shut the path in
    const beside = (i, u, d) => { const [ax, az] = PATHLINE[i], [bx, bz] = PATHLINE[i + 1], l = Math.hypot(bx - ax, bz - az); return [ax + (bx - ax) * u - (bz - az) / l * d, az + (bz - az) * u + (bx - ax) / l * d]; };
    for (let i = 1; i < PATHLINE.length - 1; i++) for (const s of [-1, 1]) {
      for (const [lo, hi, n] of [[2.7, 3.5, 1], [4.1, 5.8, 2]]) for (let k = 0; k < n; k++) { const [x, z] = beside(i, (k + R()) / n, s * R.range(lo, hi)); if (z < 50 || pathAt(x, z).d < lo * .95 || roadD(x, z) > -7.5) continue; tree(x, z, true, lo < 3); }
      for (let k = 0; k < 9; k++) { const d = R.range(1.75, 4.6), [x, z] = beside(i, R(), s * d); const e = pathAt(x, z).d; if (z < 49 || e < 1.7 || roadD(x, z) > -5.8) continue; const w = e > 2.2 && R() < .66, kind = w ? 'bush' : R() < .6 ? 'fern' : 'tuft', size = Math.min(w ? R.range(.9, 1.5) : R.range(.7, 1.25), clear(kind, 1.5, e + .5)); if (size < .3) continue; put(kind, x, z, size, R() * 6.28, R.range(.55, 1)); }
    }
    for (let i = 0; i < 6600; i++) { const x = R.range(-46, 72), z = R.range(47, 124); const p = pathAt(x, z); if (p.d < 2 || p.d > 20 || roadD(x, z) > -5.6) continue; if (R() < p.d / 26) continue; const k = R(); put(k < .42 ? 'fern' : k < .86 ? 'tuft' : 'bush', x, z, R.range(.6, 1.45), R() * 6.28, R.range(.6, 1.05)); }
    for (let i = 0; i < 4200; i++) { const x = R.range(-40, 40), z = R.range(-51, 47); if (Math.abs(x) < 23.6 && z < 19.6 && z > -48.5) continue; if (Math.abs(x) < 4 && z > 18) continue; if (Math.abs(Math.hypot(x, z - 31) - 7) < 3 && R() < .93) continue; put('tuft', x, z, R.range(.35, .95), R() * 6.28, R.range(.6, 1)); }
    this.yard(put, under);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();
    // forest floor along the trail
    const place = (off, p, f) => { for (let i = 3; i < PATHLINE.length - 4; i++) { if (R() > p) continue; const [ax, az] = PATHLINE[i], [bx, bz] = PATHLINE[i + 1], l = Math.hypot(bx - ax, bz - az), s = R() < .5 ? -1 : 1, d = R.range(...off) * s, x = ax - (bz - az) / l * d, z = az + (bx - ax) / l * d; if (pathAt(x, z).d < off[0] * .97) continue; f(x, z); } };
    for (let k = 0; k < 5; k++) place([1.55, 5], .5, (x, z) => { const s = R() < .75 || pathAt(x, z).d < 2.4 ? R.range(.10, .26) : R.range(.3, .62); put('r' + R.int(1, 4), x, z, s, R() * 6.28, R.range(.75, 1.1)); if (s > .4) this.colliders.push({ x, z, r: s * .85 }); });
    for (let k = 0; k < 3; k++) place([1.2, 4], .5, (x, z) => put('peb', x, z, R.range(.7, 1.3), R() * 6.28, R.range(.7, 1)));
    for (let k = 0; k < 3; k++) place([1.8, 4], .5, (x, z) => put('dock', x, z, R.range(.7, 1.3), R() * 6.28, R.range(.7, 1)));
    place([3.2, 5.5], .55, (x, z) => { put(R() < .5 ? 'log1' : 'log2', x, z, R.range(.85, 1.15), R() * 6.28, R.range(.75, 1)); this.colliders.push({ x, z, r: .4 }); });
    place([2.5, 5], .55, (x, z) => { put(R() < .5 ? 'stump' : 'stump2', x, z, R.range(.85, 1.3), R() * 6.28, R.range(.75, 1)); this.colliders.push({ x, z, r: .34 }); });
    this.near = new Map(); const alt = { fern: 'fern2', tuft: 'tuft2', bush: 'bush2' };
    for (const c of cells.values()) for (const [k0, l0] of Object.entries(c.k)) for (const [k, l] of alt[k0] ? [[k0, l0.filter((_, i) => i % 2)], [alt[k0], l0.filter((_, i) => !(i % 2))]] : [[k0, l0]]) {
      if (!l.length) continue; const kit = KIT[k], tree = TREE(k), R1 = REACH(k), mats = l.map(e => { q.setFromAxisAngle(up, e[4]); return m4.clone().compose(new THREE.Vector3(e[0], e[1], e[2]), q, new THREE.Vector3(e[3], e[3], e[3])); }); let shared = null, tint = null;
      // light models: one batch per map cell. close-up models: one shared batch per kind, refilled with whatever is near the camera
      const N = this.near.get(k) || this.near.set(k, { R: R1, list: [], ms: [] }).get(k); if (kit.far) l.forEach((e, i) => N.list.push([e[0], e[2], mats[i], e[5]]));
      const g = kit.far || kit.near, reach = tree ? 150 : kit.far ? 64 : 36; for (const [geo, mat] of [[g.t, solid(kit.far ? -R1 : 0, reach)], [g.f, kit.m && fol(kit.m, kit.far ? -R1 : 0, reach)]]) { if (!geo) continue; const im = new THREE.InstancedMesh(geo, mat, l.length); if (shared) { im.instanceMatrix = shared; im.instanceColor = tint; } else { l.forEach((e, i) => { im.setMatrixAt(i, mats[i]); im.setColorAt(i, cc.setScalar(e[5])); }); shared = im.instanceMatrix; tint = im.instanceColor; } im.computeBoundingSphere(); im.castShadow = tree; im.receiveShadow = true; im.matrixAutoUpdate = false; im.visible = false; this.g.add(im); this.cells.push({ m: im, x: c.x, z: c.z, r: reach }); }
    }
    for (const [k, N] of this.near) { if (!N.list.length) continue; N.list.sort((a, b) => a[0] - b[0]); const cap = TREE(k) ? 220 : /tuft/.test(k) ? 1000 : 420, kit = KIT[k]; let shared = null, tint = null; for (const [geo, mat] of [[kit.near.t, solid(N.R)], [kit.near.f, kit.m && fol(kit.m, N.R)]]) { if (!geo) continue; const im = new THREE.InstancedMesh(geo, mat, cap); if (shared) { im.instanceMatrix = shared; im.instanceColor = tint; } else { im.setColorAt(0, cc.setScalar(1)); shared = im.instanceMatrix; tint = im.instanceColor; shared.setUsage(THREE.DynamicDrawUsage); tint.setUsage(THREE.DynamicDrawUsage); } im.count = 0; im.frustumCulled = false; im.castShadow = !TREE(k) && !/tuft/.test(k); im.receiveShadow = true; im.matrixAutoUpdate = false; this.g.add(im); N.ms.push(im); } N.cap = cap; }
  }
  // the grounds, gone wild: long grass in drifts, brush against every wall, a few young trees. Its own dice, so the path stays as it was
  yard(put, under) {
    const R = rng(4242), turn = () => R() * 6.283, keep = (x, z, m = 0) => Math.abs(x) < 23.4 + m && z < 19.5 + m && z > -48.7, free = (x, z, r = .3) => driveD(x, z) < -r && !keep(x, z) && !(Math.abs(x) < 3.2 && z < 23);
    for (let i = 0; i < 15500; i++) { const x = R.range(-39.6, 39.6), z = R.range(-51, 46.8); if (!free(x, z, .15)) continue; const w = fbm(x * .13 + 7, z * .13, 3), edge = Math.min(39.8 - Math.abs(x), 47 - z), tall = smooth(.42, .66, w) + smooth(4, .5, edge) * .7 + smooth(1.6, .2, -driveD(x, z)) * .35; if (R() > .44 + tall) continue; put('tuft', x, z, R.range(.5, .8) + tall * R.range(.2, .75), turn(), R.range(.55, .95)); }
    // weeds in the gravel, thick at its edges and round the foot of the fountain
    for (let i = 0; i < 900; i++) { const a = turn(), f = R() < .35, r = f ? R.range(2.85, 3.5) : R.range(3, 9.6), x = Math.cos(a) * r, z = 31 + Math.sin(a) * r; if (!f && R() > smooth(1.8, .1, driveD(x, z)) * .7 + .02) continue; put(R() < .8 ? 'tuft' : 'dock', x, z, R.range(.3, f ? .85 : .55), turn(), R.range(.6, .95)); }
    // brush: along the garden wall, the foot of the house, and in islands on the lawns
    const kinds = r => r < .36 ? 'bush' : r < .72 ? 'fern' : 'dock', shrub = (x, z, s = 1) => { if (!free(x, z, .9)) return; const k = kinds(R()), v = s * (k === 'bush' ? R.range(.8, 1.45) : R.range(.8, 1.4)); put(k, x, z, v, turn(), R.range(.55, 1)); };
    for (let i = 0; i < 620; i++) { const s = R() < .5 ? -1 : 1; if (i % 3) shrub(s * (39.2 - R() * R() * 5), R.range(-50, 46)); else { const x = R.range(-38, 38); if (Math.abs(x) > 3.6) shrub(x, 46.2 - R() * R() * 4.5); } }
    for (let i = 0; i < 190; i++) { const s = R() < .5 ? -1 : 1, x = s * R.range(3.4, 22.4), k = R(); put(k < .55 ? 'fern' : k < .85 ? 'dock' : 'tuft', x, R.range(20.4, 22.1), R.range(.6, 1.15), turn(), R.range(.6, 1)); }
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, cx = s * R.range(13, 37), cz = R.range(23, 44), n = R.int(5, 13); for (let k = 0; k < n; k++) shrub(cx + R.range(-1.8, 1.8), cz + R.range(-1.8, 1.8), .95); }
    for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, cx = s * R.range(25.5, 38), cz = R.range(-46, 17), n = R.int(4, 10); for (let k = 0; k < n; k++) shrub(cx + R.range(-1.6, 1.6), cz + R.range(-1.6, 1.6)); }
    // young trees nobody planted, kept out from between the path and the lit window
    for (const [k, x, z, s] of [['b6', -20, 41, 1.05], ['b6', 22.5, 42.5, .95], ['b6', -34.5, 30, 1.2], ['b6', 34, 24, 1.1], ['b4', -35.5, 40.5, .8], ['b4', 36, 36, .8], ['b6', -33, -6, 1.15], ['b6', 32.5, -14, 1.1], ['b4', -34.5, -30, .85], ['b4', 35, -34, .85], ['b6', 28.5, 8, .8], ['b6', -15.5, 37.5, .7]]) { const v = Math.min(s, under(k, s, x, z)); if (v < .4) continue; put(k, x, z, v, turn(), R.range(.7, 1)); this.colliders.push({ x, z, r: (k === 'b6' ? .16 : .36) * v }); }
    for (const [x, z, k] of [[-18, 32.5, 'log1'], [25, 35, 'log2'], [-29, 33, 'stump'], [30, 40, 'stump2'], [-27.5, -12, 'log2']]) { put(k, x, z, 1, turn(), .85); this.colliders.push({ x, z, r: .45 }); }
    for (let i = 0; i < 46; i++) { const x = R.range(-38, 38), z = R.range(22, 46); if (free(x, z, .4)) put('r' + R.int(1, 4), x, z, R.range(.08, .24), turn(), R.range(.75, 1.05)); }
  }
  // choose which close-up models exist this moment
  nearby(cam) {
    const dir = cam; for (const N of this.near.values()) { if (!N.ms.length) continue; const L = N.list, R = N.R * U.uLod.value + 1.5, M = N.ms[0].instanceMatrix, C = N.ms[0].instanceColor; let lo = 0, hi = L.length; while (lo < hi) { const m = (lo + hi) >> 1; L[m][0] < dir.x - R ? lo = m + 1 : hi = m; } const hit = []; for (let i = lo; i < L.length && L[i][0] < dir.x + R; i++) { const d = (L[i][0] - dir.x) ** 2 + (L[i][1] - dir.z) ** 2; if (d < R * R) hit.push([d, L[i]]); } if (hit.length > N.cap) { hit.sort((a, b) => a[0] - b[0]); hit.length = N.cap; } hit.forEach(([, e], i) => { M.array.set(e[2].elements, i * 16); C.array[i * 3] = C.array[i * 3 + 1] = C.array[i * 3 + 2] = e[3]; }); M.needsUpdate = C.needsUpdate = true; for (const m of N.ms) { m.count = hit.length; m.visible = hit.length > 0; } }
  }
  sky() {
    this.skyU = { night: { value: 0 }, sunDir: { value: new THREE.Vector3(-.9, .02, .35).normalize() }, moon: { value: new THREE.Vector3(.62, .52, .42).normalize() }, uTime: U.uTime, flash: { value: 0 }, fogc: { value: new THREE.Color() }, cover: { value: 0 }, fdir: { value: new THREE.Vector3(1, .3, 0) } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 d; uniform float night,uTime; uniform vec3 sunDir,moon,fdir; uniform float flash,cover; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ns(p); p=p*2.1+3.; a*=.5; } return s; }
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); float s=max(dot(normalize(vec3(n.x,0.,n.z)),normalize(vec3(sunDir.x,0.,sunDir.z))),0.);
        vec3 hz=mix(vec3(.13,.115,.15),vec3(.95,.36,.12),pow(s,2.2)); vec3 c=mix(hz,vec3(.075,.095,.17),smoothstep(0.,.26,y)); c=mix(c,vec3(.022,.035,.085),smoothstep(.16,.8,y)); c+=vec3(.5,.18,.05)*pow(s,14.)*exp(-y*13.);
        vec3 nt=mix(vec3(.012,.017,.026),vec3(.0035,.006,.013),smoothstep(0.,.5,y)); vec2 q=n.xz/(n.y+.18); float cl=smoothstep(.42,.82,fb(q*1.3+uTime*.006)); vec3 cc=mix(mix(vec3(.10,.085,.12),vec3(.8,.3,.14),pow(s,2.)*exp(-y*3.)),vec3(.010,.013,.019),night);
        c=mix(c,nt,night); cl=mix(cl,.55+.45*smoothstep(.2,.8,fb(q*2.1-uTime*.01)),cover); vec3 g=floor(n*190.),gf=fract(n*190.)-.5; float st=step(.9975,h(g))*smoothstep(.05,.3,n.y)*smoothstep(.30,.0,length(gf))*2.; c+=st*vec3(.35,.38,.45)*(.25+.75*night)*(1.-cl)*(.6+.4*sin(uTime*2.+h(g+1.)*40.)); c=mix(c,cc,cl*.72*smoothstep(-.02,.2,n.y));
        float md=dot(n,moon); float disc=smoothstep(.99955,.9997,md); c+=(disc*vec3(1.5,1.55,1.5)*(.75+.25*fb(n.xy*60.))+vec3(.16,.19,.24)*pow(max(md,0.),260.)+vec3(.022,.028,.04)*pow(max(md,0.),16.))*(1.-cl*.8)*mix(.35,1.,night); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,mix(1.,.38,smoothstep(.35,.9,night))); if(flash>0.){ float w=max(dot(n,normalize(fdir)),0.); c+=flash*vec3(.62,.72,1.)*(.10+.9*pow(w,3.))*(.25+1.1*cl)*smoothstep(-.08,.12,n.y); } gl_FragColor=vec4(c,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.g.add(this.dome);
    // far ridgelines that travel with the camera
    this.mist = { value: this.g.parent.fog.color }; this.ridges = new THREE.Group(); [[320, 46, 0x1b1e2c, 1.7], [250, 30, 0x12151e, 2.6], [200, 17, 0x0b0d12, 4]].forEach(([r, h, c, f], k) => { const p = [], id = []; const n = 160; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, t = noise(Math.cos(a) * f + 9 * k + 4, Math.sin(a) * f + 7) * .7 + noise(Math.cos(a) * f * 5 + 20, Math.sin(a) * f * 5 + 9 * k) * .2 + (k > 0 ? noise(i * 3.7, k) * .14 : 0); p.push(Math.cos(a) * r, -60, Math.sin(a) * r, Math.cos(a) * r, h * t * 1.4 - 4, Math.sin(a) * r); if (i < n) { const q = i * 2; id.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); const mm = new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide, depthWrite: false }); const e = new THREE.Mesh(g, mm); e.frustumCulled = false; e.renderOrder = -9 + k; mm.userData.base = new THREE.Color(c); /* mist lies at the foot of the hills, so whatever is far away melts into it */ mm.onBeforeCompile = s => { s.uniforms.uMist = this.mist; s.vertexShader = 'varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=position.y;'); s.fragmentShader = 'uniform vec3 uMist; varying float vH;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(uMist,outgoingLight,smoothstep(6.,30.,vH));\n#include <opaque_fragment>'); }; this.ridges.add(e); }); this.g.add(this.ridges);
  }
  update(cam, dt, far = 1) {
    U.uEye.value.copy(cam); const nl = this.nl; if (!nl || nl.k !== U.uLod.value || (nl.x - cam.x) ** 2 + (nl.z - cam.z) ** 2 > .6) { this.nearby(cam); this.nl = { x: cam.x, z: cam.z, k: U.uLod.value }; }
    this.dome.position.copy(cam); this.dome.updateMatrixWorld(); this.ridges.position.set(cam.x, cam.y - 6, cam.z); const n = this.skyU.night.value; for (const e of this.ridges.children) e.material.color.copy(e.material.userData.base).multiplyScalar(1 - n * .82 + this.skyU.flash.value * 1.5).lerp(this.g_fog ??= this.skyU.fogc.value, e.userData.far ?? .45);
    if ((this.tk = (this.tk || 0) - dt) > 0) return; this.tk = .25; for (const c of this.cells) c.m.visible = Math.hypot(c.x - cam.x, c.z - cam.z) < c.r * far * (c.r === 150 ? U.uFar.value : 1) + 29;
  }
}
