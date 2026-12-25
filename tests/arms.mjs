// The arms: node tests/arms.mjs [dir with ref_<id>_<pose>.bin from Blender]. Bones keep their length, the wrist gets where it should, nothing is torn
import fs from 'node:fs'; import { parse, solve, skin } from '../src/gfx/arms.js';
const ref = process.argv[2]; let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('NOT OK', t); } }, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const id of ['rationalist', 'stranger', 'coward']) {
  const b = fs.readFileSync(new URL(`../public/t/arm_${id}.bin`, import.meta.url)), arm = parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); ok(arm.f.every(i => i < arm.nv), id + ' corners');
  for (const [name, P] of Object.entries(arm.poses)) {
    const s = solve(arm, name), S = P.shoulder ?? arm.shoulder, t = Object.fromEntries(arm.bones.map((k, i) => [k, s.t[i]])), m = skin(arm, s), l = skin(arm, s, -1); let far = 0;
    ok(Math.abs(d(S, s.elbow) - arm.up) < 1e-4, `${id} ${name} upper arm ${d(S, s.elbow)}`); ok(Math.abs(d(s.elbow, t.hand) - arm.fore) < 2e-3, `${id} ${name} forearm ${d(s.elbow, t.hand)} for ${arm.fore}`); ok(s.reach < .98, `${id} ${name} reach ${s.reach}`); ok(m.p.every(Number.isFinite) && m.n.every(Number.isFinite), `${id} ${name} numbers`);
    let long = 0; const rest = i => [0, 1, 2].map(e => arm.p[i * 3 + e] * arm.scale); for (let i = 0; i < m.f.length; i += 3) for (let e = 0; e < 3; e++) { const a = m.f[i + e], c = m.f[i + (e + 1) % 3]; long = Math.max(long, d(m.p.subarray(a * 3, a * 3 + 3), m.p.subarray(c * 3, c * 3 + 3)) - d(rest(a), rest(c))); } ok(long < .025, `${id} ${name} an edge grew by ${long}`); for (let i = 0; i < m.p.length; i += 3) far = Math.max(far, Math.abs(m.p[i] + l.p[i]), Math.abs(m.p[i + 1] - l.p[i + 1])); ok(far === 0, `${id} ${name} left is not the right one mirrored`);
    let off = ''; if (ref) { const q = fs.readFileSync(`${ref}/ref_${id}_${name}.bin`), r = new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); let e = 0; for (let i = 0; i < m.p.length; i += 3) e = Math.max(e, d(m.p.subarray(i, i + 3), r.subarray(i, i + 3))); ok(e < 4e-4, `${id} ${name} off Blender by ${e}`); off = ` off Blender ${(e * 1000).toFixed(2)} mm`; } console.log(`${id} ${name}: reach ${s.reach.toFixed(2)}, most an edge grew ${(long * 1000).toFixed(0)} mm${off}`);
  }
}
console.log(bad ? bad + ' not ok' : 'ALL OK'); process.exit(bad ? 1 : 0);
