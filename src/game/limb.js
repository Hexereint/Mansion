// An arm that moves, for the figure in the mirrors and for the driver: the mesh from Blender on its own bones, worked out anew for
// every pose (gfx/rig.js). And where each thing lies in a hand, which first person and mirror share.
import * as THREE from 'three';
import { RIG, solve, between, columns } from '../gfx/rig.js';
import { SURF, depthB } from '../gfx/surface.js';
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), geos = {};
// which pose holds what
export const poseOf = k => ({ torch: 'torch', phone: 'phone', match: 'match', candle: 'candle', glow: 'glow' })[k] ?? 'show';
export const mat4 = (m, t, o = new THREE.Matrix4()) => o.set(m[0][0], m[1][0], m[2][0], t[0], m[0][1], m[1][1], m[2][1], t[1], m[0][2], m[1][2], m[2][2], t[2], 0, 0, 0, 1);
// what is modelled round the place where the fingers close (items.js) is moved so that the fingers really do touch it: along x and z, and turned
const LIE = { candle: [-.003, 0, .006], holder: [.007, .002, .004], dish: [.007, .002, .004], key: [0, 0, 0], letter: [.030, 0, .003], battery: [.016, 0, .020] };
const FACE = { key: .8, letter: .5 }; // and how far these are turned to be looked at
/** the thing k in the hand, before the eyes. side: 1 right, -1 left. moved: as first person has it, or as the figure stands */
export function lies(id, k, side, moved) {
  const P = RIG.data[id].poses[poseOf(k)], v = moved ? P.view : [0, 0, 0], at = P.at.map((c, i) => c + v[i]), M = mat4(columns(P.item), at); if (side < 0) M.premultiply(FLIP).multiply(FLIP); if (k === 'torch' || k === 'phone') return M;
  if (poseOf(k) !== 'show') { M.setPosition(at[0] * side, at[1], at[2]); const p = new THREE.Vector3().setFromMatrixPosition(M); M.makeTranslation(p.x, p.y, p.z); } else { M.multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)); const e = M.elements; M.multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e[8], e[10]) * (FACE[k] ?? 0))); } return M.multiply(new THREE.Matrix4().makeTranslation(...(LIE[k] ?? [0, 0, 0])));
}
function geo(id) {
  return geos[id] ??= (() => { const A = RIG.data[id], g = new THREE.BufferGeometry(), P = new Float32Array(A.nv * 3), tint = new Uint8Array(A.nv * 4).fill(255); for (let i = 0; i < P.length; i++) P[i] = A.p[i] * A.scale; for (let i = 3; i < tint.length; i += 4) tint[i] = 128;
    const at = (k, a, s, n) => g.setAttribute(k, new THREE.BufferAttribute(a, s, n)); at('position', P, 3); at('normal', A.nr, 4, true); at('uv', A.uv, 2, true); at('tint', tint, 4, true); at('skinIndex', A.j, 4); at('skinWeight', A.w, 4, true); g.setIndex(new THREE.BufferAttribute(A.f, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)); return g; })();
}
export class Limb {
  // root stands where the eyes are and looks along -z. sp: which light falls on it. deep: it throws shadows
  constructor(id, side, sp, { deep = false, dim } = {}) {
    this.id = id; this.side = side; this.arm = RIG.data[id]; const root = this.root = new THREE.Group(), g = this.geo = new THREE.BufferGeometry().copy(geo(id)), n = this.arm.nv; root.scale.x = side; g.setAttribute('aSp', new THREE.BufferAttribute(new Int8Array(n).fill(sp - 127), 1, true)); if (dim) { const t = g.attributes.tint.array; for (let i = 0; i < n; i++) for (let e = 0, v = Math.sqrt(dim(i)) * 255; e < 3; e++) t[i * 4 + e] = v; }
    this.bones = this.arm.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; root.add(b); return b; }); const sk = this.sk = new THREE.Skeleton(this.bones, this.arm.heads.map(h => new THREE.Matrix4().makeTranslation(-h[0], -h[1], -h[2])));
    for (const m of [new THREE.SkinnedMesh(g, SURF.mat(`arm_${id}`, {}, 0, true)), deep && new THREE.SkinnedMesh(g, depthB)]) { if (!m) continue; m.frustumCulled = false; if (m.material === depthB) { m.layers.set(1); m.layers.enable(3); m.userData.bare = 1; } root.add(m); m.bind(sk, new THREE.Matrix4()); }
  }
  set(pose, at) { const s = this.last = solve(this.arm, pose, at); this.bones.forEach((b, i) => mat4(s.m[i], s.t[i], b.matrix)); return s; }
  // the hand as it is now
  hand(o) { const i = this.arm.bones.indexOf('hand'); return mat4(this.last.m[i], this.last.t[i], o); }
  // from the hand at rest in its pose to the thing in it
  static grasp(id, k, side) { const A = RIG.data[id], P = A.poses[poseOf(k)], H = mat4(columns(P.R), P.wrist); if (side < 0) H.premultiply(FLIP).multiply(FLIP); return H.invert().multiply(lies(id, k, side)); }
  // where the thing k is, however the arm is held: in the frame of the eyes, not mirrored
  holds(k, o = new THREE.Matrix4()) { this.hand(o); if (this.side < 0) o.premultiply(FLIP).multiply(FLIP); return o.multiply((this.g_ ??= {})[k] ??= Limb.grasp(this.id, k, this.side)); }
  dispose() { this.geo.dispose(); this.sk.dispose(); }
}
export { between };
