// The drive hides the loading: is the house ready by the time the car stops, in small slices, and does nothing pop into view on the way?
import { open } from './lib.mjs';
const g = await open({ port: 4600 + Math.random() * 90 | 0, w: 320, h: 180 }); let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad++; };
const boot = await g.page.evaluate(() => ({ rooms: [...__game.house.sp.values()].filter(s => s.built).length, all: __game.house.sp.size }));
check('most rooms are left for the drive', boot.rooms < 12, `${boot.rooms} of ${boot.all} built at the title`);
const d = await g.page.evaluate(async () => {
  const G = __game, H = G.house, O = G.out, R = G.r, eye = G.camera.position; G.post.render = () => { }; const cost = [], P = H.prepare; H.prepare = function (ms) { const t = performance.now(); P.call(this, ms); cost.push(performance.now() - t - ms); };
  const programs = R.info.programs.length; G.begin('rationalist'); const vis = new Map(); let n = 0, pop = 0, full = 0, ready = 0, all = 0, stop = 0;
  while (G.mode !== 'foot' && n++ < 3000) {
    G.frame(1 / 30); if (n % 30 === 0) await new Promise(r => setTimeout(r, 0)); if (!ready && H.floorDone >= 1) ready = n / 30; if (!all && H.done) all = n / 30; if (!stop && n > 60 && G.drive.stopped) stop = n / 30; O.crowd.nearby(eye); for (const k of O.crowd.kinds) if (k.near) full = Math.max(full, k.hit.length / k.cap);
    if (n > 60 && G.mode === 'drive') for (const c of O.cells) { const v = c.m.visible, was = vis.get(c); vis.set(c, v); if (v && was === false && c.m.isInstancedMesh) { const M = c.m.instanceMatrix.array; let e = 1e9; for (let i = 0; i < c.m.count; i++) e = Math.min(e, Math.hypot(M[i * 16 + 12] - eye.x, M[i * 16 + 14] - eye.z)); if (e < c.r * .985) pop++; } }
  }
  cost.sort((a, b) => b - a); const foot = n / 30, end = [G.mode, n, G.drive.x | 0, G.drive.stopped]; let k = 0; while (!H.done && k++ < 4000) { G.frame(1 / 30); if (k % 30 === 0) await new Promise(r => setTimeout(r, 0)); }
  return { end, ready, all: all || foot + k / 30, stop, foot, pop, full, over: cost.slice(0, 5).map(Math.round), late: cost.filter(c => c > 16).length, frames: cost.length, programs: R.info.programs.length - programs, built: [...H.sp.values()].every(s => s.built && !s.job), done: H.done, heap: performance.memory.usedJSHeapSize / 1e6 | 0 };
});
console.log('     drive ended:', d.end.join(' '), 'after', d.foot.toFixed(1), 's');
check('ground floor is ready before the car stops', d.ready && d.ready < d.stop, `${d.ready.toFixed(1)} s, stop at ${d.stop.toFixed(1)} s`);
check('every room gets built and uploaded', d.done && d.built, `after ${d.all.toFixed(1)} s of play, heap ${d.heap} MB`);
check('no new kinds of material on the way', d.programs === 0, d.programs);
check('no plant is already showing when its block switches on', d.pop === 0, d.pop);
check('the close-up lists never overflow', d.full < 1, d.full.toFixed(2));
check('hardly any frame runs over its slice', d.late <= d.frames * .02, `${d.late} of ${d.frames} by more than 16 ms, worst ${d.over.join(' ')} ms (software drawing)`);
check('no errors', !g.errors.length, g.errors.slice(0, 2).join('\n')); await g.close(); process.exit(bad ? 1 : 0);
