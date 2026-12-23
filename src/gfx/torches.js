// The three torch models, turned by tools/bake/torches.py from art/torches/*.glb into lists of points, and put into a batch of
// modelling here so that they get the same surfaces, shading and mirrors as everything else in the hand.
export const TORCH = { data: null, async load(base) { const j = await (await fetch(base + 'torches.json')).json(), get = (s, T) => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(u.buffer); }; for (const k in j) for (const q of j[k]) { q.p = get(q.p, Int16Array); q.n = get(q.n, Int8Array); q.u = get(q.u, Uint16Array); q.i = get(q.i, Uint16Array); } this.data = j; } };
// kinds: numbers are how rough the plain parts are; beam, bulb and lantern can glow. out: how far to stand off the surface
export function torch(b, id, part, kinds, { glow = false, out = 0 } = {}) {
  for (const q of TORCH.data[id]) { if (q.part !== part || !kinds.includes(q.kind)) continue; b.mat(glow ? 'plain' : `torch_${id}_${{ beam: 3, bulb: 3, lantern: 5 }[q.kind] ?? q.kind}`); const from = b.nv, n = q.p.length / 3;
    for (let i = 0; i < n; i++) { const [x, y, z] = [q.n[i * 3], q.n[i * 3 + 1], q.n[i * 3 + 2]].map(v => v / 127); b.v(q.p[i * 3] / 1e5 + x * out, q.p[i * 3 + 1] / 1e5 + y * out, q.p[i * 3 + 2] / 1e5 + z * out, x, y, z, q.u[i * 2] / 65535, q.u[i * 2 + 1] / 65535); }
    for (const k of q.i) b.i.push(from + k); }
  return b;
}
