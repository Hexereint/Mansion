// Every sound the game asks for exists, decodes, is neither silent nor clipped, and loops without a click.
// node tests/sound.mjs
import { open } from './lib.mjs'; import fs from 'node:fs';
const src = ['game', 'world', 'core'].flatMap(d => fs.readdirSync(`src/${d}`).filter(f => f.endsWith('.js') && f !== 'audio.js').map(f => fs.readFileSync(`src/${d}/${f}`, 'utf8'))).join('\n'), dlg = fs.readFileSync('data/dialogue.json', 'utf8');
const names = new Set([...src.matchAll(/(?:audio|\bA)\.play\(([^,)]+)/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1]).filter(x => x !== 'key')).concat([...dlg.matchAll(/"v":\s*"(\w+)"/g)].map(m => m[1])));
const g = await open({ port: +(process.env.PORT || 4410), w: 320, h: 180 });
const r = await g.page.evaluate(async names => {
  const A = __game.audio, out = [], bad = (n, w) => out.push(`${n}: ${w}`); const n = await A.loaded; A.start(); await new Promise(r => setTimeout(r, 50));
  for (const k of names) for (const w of ['m', 'f']) { A.who = w; const K = { tick: 'relay', flick: 'click' }[k] || k; if (!A['s_' + k] && !A.B[K] && !A.B[`${K}_m`] && !A.B[`${K}_f`]) bad(k, 'no sound'); try { A.play(k, null, 1); } catch (e) { bad(k, e.message); } }
  for (const s of ['wood', 'stone', 'carpet', 'gravel', 'asphalt', 'grass', 'dirt', 'leaves']) { A.step(s, 1); if (!A.B[{ dirt: 'forest', leaves: 'forest' }[s] || s]) bad(s, 'no footstep'); }
  A.thunder(1, false); A.thunder(.2, true);
  for (const [k, L] of Object.entries(A.B)) L.forEach((b, i) => { const x = b.getChannelData(0); let m = 0, e = 0; for (const v of x) { m = Math.max(m, Math.abs(v)); e += v * v; } e = Math.sqrt(e / x.length); if (!(m > .03)) bad(k + i, 'silent'); if (m > 1.12) bad(k + i, 'clipped ' + m.toFixed(2)); });
  for (const [k, L] of Object.entries(A.loops)) for (const [s] of L.src || []) { const x = s.buffer.getChannelData(0), d = Math.abs(x[0] - x[x.length - 1]); let q = 0; for (let i = 1; i < x.length; i++) q = Math.max(q, Math.abs(x[i] - x[i - 1])); if (d > q) bad(k, 'seam ' + d.toFixed(3)); }
  return { n, out, beds: Object.keys(A.loops).filter(k => A.loops[k].src?.length).length };
}, [...names]);
for (const o of r.out) console.log('FAIL', o); for (const e of g.errors) console.log('FAIL', e.slice(0, 200)); const ok = r.n > 100 && !r.out.length && !g.errors.length; console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.n} recordings, ${names.size} named sounds, ${r.beds} running beds`); await g.close(); process.exit(ok ? 0 : 1);
