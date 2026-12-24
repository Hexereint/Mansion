// The Poly Haven pieces all over the house: drawers and wardrobes open, nothing worth taking is lost, the parts that stay as they were do.
import { open } from './lib.mjs'; const t = await open({ w: 320, h: 180, port: 4192 }); let bad = 0; const check = (n, ok, v = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, v === '' ? '' : ' (' + JSON.stringify(v).slice(0, 700) + ')'); if (!ok) bad++; };
const r = await t.page.evaluate(() => {
  const g = __game, H = g.house, o = { floors: {}, spare: [], stuck: [], far: [], kinds: {} }; for (const s of H.sp.values()) H.furnish(s); g.begin('rationalist');
  for (const s of H.sp.values()) { const f = H.recOf(s).floor[0]; (o.floors[f] ??= []).push(s.name || 'Hall'); if (s.spare?.length) o.spare.push([s.id, s.name, s.spare.map(q => q[2])]); }
  const n = new Set(), D = H.T.filter(q => q.drawer), W = H.T.filter(q => q.robe); o.n = [D.length, W.length]; o.dup = D.filter(q => n.has(q.drawer.id) || !n.add(q.drawer.id)).length;
  const run = (L, k) => { for (const q of L) { const d = q[k]; d.p0 = d.mesh?.position.clone(); q.act(); } for (let i = 0; i < 90; i++) H.drawers.update(1 / 30); for (const q of L) { const d = q[k]; if (!(d.k > .98)) o.stuck.push([d.id, d.k]); if (k === 'drawer' && !(d.mesh.position.distanceTo(d.o) > .1)) o.stuck.push([d.id, 'still']); } }; run(D, 'drawer'); run(W, 'robe');
  const M = [...H.sp.values()].find(s => s.name === 'Broken chamber'); o.meadow = [...M.geo.values()].some(q => q.fine || q.swap); o.kit = [...H.sp.values()].filter(s => /kitchen/i.test(s.name || '')).map(s => H.recOf(s).floor[0]); return o;
});
check('every drawer and wardrobe opens', r.n[0] > 1000 && r.n[1] > 50 && !r.stuck.length, [r.n, r.stuck.slice(0, 5)]); check('no two drawers are taken for the same one', !r.dup, r.dup); check('whatever lay in a drawer the new piece has not got lies in another', !r.spare.length, r.spare); check('the meadow room has none of it', !r.meadow); check('the kitchens keep their floor', r.kit.length > 1 && r.kit.every(f => !f.startsWith('ph_')), r.kit); check('no errors', !t.errors.length, t.errors.slice(0, 2));
await t.close(); process.exit(bad ? 1 : 0);
