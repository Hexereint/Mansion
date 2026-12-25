// The hands in view are those of the figure in the mirror: the arm of each lead's own model, whole, closed round their own torch. And
// the wall of pictures on floor 4 keeps clear of everything one uses there.
import { open } from './lib.mjs';
const T = await open({ w: 320, h: 180, port: 5601 }); let bad = 0; const check = (what, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + JSON.stringify(more))); if (!ok) bad = 1; };
const r = await T.page.evaluate(() => {
  const g = __game, out = {}; for (const id of ['rationalist', 'stranger', 'coward']) {
    g.gear.equip(id); g.car.dress({ id }); const o = out[id] = { own: {}, other: [], hold: 0, far: 0, car: 0 }; g.camera.updateMatrixWorld(true);
    const look = (root, f) => root.traverse(m => { if (m.isMesh && /^body_/.test(m.material.name)) f(m); }), add = m => { if (m.material.name !== `body_${id}_matt`) o.other.push(m.material.name); };
    const parts = g.gear.vm.children; look(g.gear.vm, m => { add(m); let p = m; while (p.parent !== g.gear.vm) p = p.parent; const k = parts.indexOf(p); o.own[k] = (o.own[k] ?? 0) + m.geometry.index.count / 3; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (![a.getX(i), a.getY(i), a.getZ(i)].every(v => Math.abs(v) < 1.3)) o.far++; });
    look(g.car.group, m => { add(m); o.car += m.geometry.index.count / 3; }); }
  return out; });
console.log('     ' + JSON.stringify(r)); for (const id in r) { const q = r[id]; check(`${id}: the hands and sleeves are those of their own model`, !q.other.length && Object.values(q.own).every(n => n > 800), q); check('  nothing torn or out of place', !q.far, q.far); check('  on the steering wheel as well, both of them', q.car > 1600, q.car); }
const w = await T.page.evaluate(() => { const g = __game, H = g.house, y = 9.6, s = H.S(253); g.begin('rationalist'); g.drive.parked(); g.mode = 'foot'; H.furnish(s); const p = s.gallery ?? [], o = { n: p.length, cross: 0, low: 9, high: 0, use: [] };
  p.forEach(([z, h, w, k], i) => { o.low = Math.min(o.low, h - k / 2); o.high = Math.max(o.high, h + k / 2); p.forEach((q, j) => { if (j > i && Math.abs(q[0] - z) < (q[2] + w) / 2 && Math.abs(q[1] - h) < (q[3] + k) / 2) o.cross++; }); for (const t of H.T ?? []) if (t.p && Math.abs(t.p.x - 16.15) < .3 && Math.abs(t.p.z - z) < w / 2 + .08 && Math.abs(t.p.y - y - h) < k / 2 + .08) o.use.push(t.label ?? t.k ?? 'thing'); });
  o.doors = H.doors.filter(d => d.wall?.ax === 'z' && d.wall.f === 3 && Math.abs(d.wall.at - 16.075) < .05).filter(d => p.some(q => q[0] + q[2] / 2 > d.a && q[0] - q[2] / 2 < d.b)).length; return o; });
console.log('     ' + JSON.stringify(w)); check('the long corridor of floor 4 has its wall full of pictures', w.n > 25, w); check('  none over another, over a door or over anything one uses', !w.cross && !w.doors && !w.use.length, w); check('  and all between the floor and the ceiling', w.low > .9 && w.high < 2.9, w);
check('no errors', !T.errors.length, T.errors.slice(0, 2)); await T.close(); process.exit(bad);
