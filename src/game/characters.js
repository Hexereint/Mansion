// The three leads: sculpted, dressed and posed by tools/sculpt, here given bones. Facing +z, feet at y = 0.
import * as THREE from 'three';
import CAST from './cast.json';
import { L } from '../gfx/textures.js';
import { MAT, lit } from '../gfx/material.js';
// what the hands in view need to match
export const SPECS = {
  rationalist: { skin: 0xcaa38a, coat: 0x8d7f5a, coatT: 'fabric', cuff: 0x7c6f4d },
  stranger: { skin: 0x9a7a66, coat: 0x47525a, coatT: 'fabric', cuff: 0x3b454c },
  coward: { skin: 0xd9b9a6, coat: 0x61383e, coatT: 'fabric', cuff: 0x48292e }
};
// A shadow lies on the Stranger's face whatever the light does; only in a strong beam is there a hint of what is under it.
const INK = { pars: 'varying vec3 vObj;', vert: 'vObj=position;', fpars: 'varying vec3 vObj;', out: `{ float f=smoothstep(-.050,.012,vObj.z); float h=1.-smoothstep(.076,.104,vObj.y+.004*sin(vObj.x*90.)); h*=smoothstep(-.150,-.098,vObj.y); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.97,.95)*min(dot(gl_FragColor.rgb,vec3(.4,.4,.2))*.13,.017)+vec3(.0015,.0015,.0016),f*h); }` };
const BONES = ['hips', 'spine', 'neck', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'], UP = { spine: 'hips', neck: 'spine', head: 'neck', armR: 'spine', foreR: 'armR', handR: 'foreR', armL: 'spine', foreL: 'armL', handL: 'foreL', legR: 'hips', shinR: 'legR', footR: 'shinR', legL: 'hips', shinL: 'legL', footL: 'shinL' };
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
let CLOTH, FACE, EYE, LENS;
export function buildCharacter(id) {
  const D = CAST[id], P = raw(D.P, Int16Array), I = raw(D.I, Uint16Array), C = raw(D.C, Uint8Array), W = raw(D.W, Uint8Array), K = raw(D.K, Uint8Array), S = raw(D.S, Uint8Array), nT = K.length;
  const at = i => [P[i * 3] / 16000, P[i * 3 + 1] / 16000, P[i * 3 + 2] / 16000]; const smooth = new Float32Array(P.length), flat = new Float32Array(nT * 3);
  for (let t = 0; t < nT; t++) { const a = at(I[t * 3]), b = at(I[t * 3 + 1]), c = at(I[t * 3 + 2]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) { flat[t * 3 + k] = n[k] / l; for (let e = 0; e < 3; e++) smooth[I[t * 3 + e] * 3 + k] += n[k]; } }
  for (let i = 0; i < smooth.length; i += 3) { const l = Math.hypot(smooth[i], smooth[i + 1], smooth[i + 2]) || 1; smooth[i] /= l; smooth[i + 1] /= l; smooth[i + 2] /= l; }
  // a piece of the figure as flat facets, optionally moved into the space of a frame m
  const piece = (kinds, m, glow = 0) => { const T = []; for (let t = 0; t < nT; t++) if (kinds.includes(K[t])) T.push(t); if (!T.length) return null; const n = T.length * 3, p = new Float32Array(n * 3), nr = new Float32Array(n * 3), c = new Float32Array(n * 3), x = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); let o = 0; const v = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3();
    for (const t of T) { const s = S[t] / 255; f.fromArray(flat, t * 3); for (let e = 0; e < 3; e++, o++) { const i = I[t * 3 + e]; v.set(...at(i)); q.fromArray(smooth, i * 3); if (q.dot(f) < .2 && s < 1) q.copy(f); q.lerp(f, 1 - s).normalize(); if (m) { v.applyMatrix4(m); q.transformDirection(m); } v.toArray(p, o * 3); q.toArray(nr, o * 3); for (let k = 0; k < 3; k++) c[o * 3 + k] = (C[t * 9 + e * 3 + k] / 255) ** 2; x.set([L.plain, -1, 0, glow], o * 4); for (let k = 0; k < 3; k++) { si[o * 4 + k] = W[i * 6 + k * 2]; sw[o * 4 + k] = W[i * 6 + k * 2 + 1] / 255; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aTex', new THREE.BufferAttribute(x, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.computeBoundingSphere(); return g; };
  const root = new THREE.Group(), J = {}, B = D.bones; for (const n of BONES) { const b = J[n] = new THREE.Bone(), u = UP[n], o = u ? B[u] : [0, 0, 0]; b.position.set(B[n][0] - o[0], B[n][1] - o[1], B[n][2] - o[2]); (u ? J[u] : root).add(b); } root.updateMatrixWorld(true);
  CLOTH ??= lit({}, { array: true }); FACE ??= lit({}, { array: true, ...INK }); EYE ??= lit({ roughness: .3 }, { array: true }); LENS ??= {};
  const body = new THREE.SkinnedMesh(piece([0]), CLOTH); body.frustumCulled = false; root.add(body); body.bind(new THREE.Skeleton(BONES.map(n => J[n])), new THREE.Matrix4());
  const hang = (bone, g, mat, m, cast = true) => { if (!g) return null; const e = new THREE.Mesh(g, mat), b = new THREE.Matrix4().makeTranslation(...B[bone]).invert(); if (m) b.multiply(m.clone().invert()); b.decompose(e.position, e.quaternion, e.scale); e.castShadow = cast; e.receiveShadow = true; J[bone].add(e); return e; };
  const [fo, fy, fz, fk] = D.face, Y = new THREE.Vector3(...fy), Z = new THREE.Vector3(...fz), F = new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z).setPosition(...fo).scale(new THREE.Vector3(fk, fk, fk)).invert(), ink = id === 'stranger';
  hang('head', piece([6], F), ink ? FACE : CLOTH, F); const eyes = [4, 5].map(k => { const e = D.eyes.find(q => q.s === (k === 5 ? 1 : -1)), m = new THREE.Matrix4().makeTranslation(-e.c[0], -e.c[1], -e.c[2]); return hang('head', piece([k], m), EYE, m, false); }); if (ink) eyes.forEach(e => { e.visible = false; });
  const gl = piece([3]); if (gl) { const g = hang('head', gl, MAT.glass, null, false); g.receiveShadow = false; g.renderOrder = 5; }
  const lens = id === 'rationalist' ? lit({ emissive: 0xffffff, emissiveIntensity: 0 }, { array: true }) : lit({ emissive: 0xffe2ae, emissiveIntensity: 0 }, { array: true }), lamp = hang('handR', piece([2]), lens, null, false); void lamp;
  body.castShadow = body.receiveShadow = true;
  let ph = 0, gz = [0, 0], gt = 0; const turn = ink ? [0, 0] : [Math.asin(-fz[1]) * .85, Math.atan2(fz[0], fz[2]) * .95], fem = id === 'coward', hy = B.hips[1];
  return { id, root, J, spec: SPECS[id], lens, animate(dt, speed, t, glass = 0) {
    ph += speed * dt * 3.3; const a = Math.min(1, speed / 1.8), s = Math.sin(ph), sw = fem ? .30 : .42;
    for (const [n, k] of [['L', 1], ['R', -1]]) { J['leg' + n].rotation.x = -s * k * sw * a; J['shin' + n].rotation.x = Math.max(0, Math.sin(ph + (k > 0 ? 0 : Math.PI) + 2)) * .8 * a; } if (ink) J.armL.rotation.x = s * .30 * a;
    J.spine.rotation.x = Math.sin(t * 1.5) * .007; J.head.rotation.y = Math.sin(t * .37 + hy * 9) * .05 - glass * turn[1]; J.head.rotation.x = -glass * turn[0]; J.hips.position.y = hy - Math.abs(s) * .018 * a; if (fem) { J.spine.rotation.z = Math.sin(t * 23) * .0012; J.head.rotation.z = Math.sin(t * 19) * .004; }
    if ((gt -= dt) < 0) { gt = fem ? .35 + Math.random() * 1.1 : 1 + Math.random() * 2.6; const m = fem ? .20 : .09; gz = [(Math.random() - .5) * m * 2, (Math.random() - .5) * m]; } for (const e of eyes) { e.rotation.y += (gz[0] - e.rotation.y) * Math.min(1, dt * 26); e.rotation.x += (gz[1] - e.rotation.x) * Math.min(1, dt * 26); }
  } };
}
