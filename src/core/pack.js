// Reads a data file written by tools/bake/pack.py: the same description it was given, with every list of numbers as bytes of its own.
const back = (d, base, [o, n, s, lag, w]) => {
  const c = d.subarray(base + o, base + o + n); if (s === 1 && !lag && !w) return c.slice(); const m = n / s; let a = s === 2 ? new Uint16Array(m) : c.slice(); if (s === 2) for (let i = 0; i < m; i++) a[i] = c[i] | c[m + i] << 8;
  if (lag) for (let i = lag; i < m; i++) a[i] += a[i - lag]; if (w) { const t = new a.constructor(m), h = m / w; for (let r = 0; r < h; r++) for (let e = 0; e < w; e++) t[r * w + e] = a[e * h + r]; a = t; } return new Uint8Array(a.buffer);
};
export async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const d = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(d.buffer).getUint32(0, true); return JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + n)), (_, v) => v?.['@'] ? back(d, 4 + n, v['@']) : v);
}
