// Both side stairs, every floor, up and down: walked by hand rather than along a worked out route, starting off to one side and at an angle.
import { open } from './lib.mjs'; import fs from 'node:fs';
const t = await open({ w: 320, h: 180, port: 4186 }); await t.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') }); let bad = 0; const check = (n, ok, v = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, v === '' ? '' : ' (' + JSON.stringify(v).slice(0, 600) + ')'); if (!ok) bad++; };
const r = await t.page.evaluate(() => {
  const g = __game, H = g.house, P = g.player, LV = [0, 3.4, 6.5, 9.6, 12.7, 15.8], up = [], down = []; g.begin('stranger'); T.wait(3); g.drive.parked(); g.mode = 'foot'; T.furnish();
  const stand = (x, z, y) => { P.put(x, z, y, 0); P.space = H.idAt(x, z, y); }, W = (yaw, s) => { P.yaw = yaw; P.pitch = 0; T.hold('KeyW', s); }; let n = 0;
  for (const [d, top] of [[-1, 5], [1, 4]]) for (let f = 0; f < top; f++) for (const z of [15.1, 15.4, 15.8, 16.1]) for (const a of [-.35, 0, .35]) {
    const go = (from, to, first, out) => { n++; stand(d * 13.4, first, LV[from]); const f1 = d > 0 ? -Math.PI / 2 : Math.PI / 2; W(f1 + a, 3); W(first < 17 ? Math.PI : 0, 1.2); W(-f1, 3.4); if (Math.abs(P.p.y - LV[to]) > .1 || Math.abs(P.p.x) > 14.6) out.push([d > 0 ? 'C' : 'A', from, first, a, +P.p.x.toFixed(2), +P.p.y.toFixed(2), +P.p.z.toFixed(2)]); };
    go(f, f + 1, z, up); go(f + 1, f, 33.7 - z, down); }
  return { n, up, down };
});
check('both side stairs can be climbed from anywhere in front of them', r.n === 216 && !r.up.length, r.up.length ? r.up : r.n / 2); check('and walked down again', !r.down.length, r.down.length ? r.down : r.n / 2);
await t.close(); process.exit(bad ? 1 : 0);
