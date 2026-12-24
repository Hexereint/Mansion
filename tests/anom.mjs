// Shared by the tests of the anomalies: a game already in the house, with the figures and sounds loaded.
import { open } from './lib.mjs'; import fs from 'node:fs';
export async function start(o = {}) {
  const g = await open({ port: 5000 + Math.random() * 900 | 0, w: 480, h: 270, ...o }); let bad = 0; await g.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') });
  await g.page.evaluate(async who => { const G = __game, A = G.anomalies; G.S = G.fresh(who); G.setChar(who); G.house.reset(G.S); G.drive.parked(); G.storm = () => { G.flash = 0; }; G.fade = G.fadeT = 0; G.mode = 'foot'; G.app.classList.add('play'); G.ui.menu.className = 'menu'; G.S.torchOn = true; G.S.flags.inside = 1; for (let i = 0; i < 6; i++) { G.S.flags['save:floor' + i] = G.S.flags['floor' + i] = 1; } A.reset(); A.asked = 1; A.go(0, 13, 0); G.save(true); A.by.frame?.load(); await A.kit.all(A.figures); await A.by.frame?.ready;
    // quick: the game runs, nothing is drawn
    window.Q = { run(s, keys = [], f) { const r = G.post.render; G.post.render = () => { }; for (const k of keys) { G.input.k.add(k); G.input.hit.add(k); } try { for (let i = 0; i < Math.round(s * 30); i++) { G.frame(1 / 30); if (f?.(i / 30)) break; } } finally { G.post.render = r; for (const k of keys) G.input.k.delete(k); } }, torch(on) { G.S.torchOn = on; }, look(p) { const c = G.camera.position; G.player.yaw = Math.atan2(c.x - p.x, c.z - p.z); G.player.pitch = Math.atan2(p.y - c.y, Math.hypot(p.x - c.x, p.z - c.z)); }, press(k) { Q.run(1 / 30, [k]); }, heard: (n, since = 0) => (A.kit.log || []).filter(q => q[0] === n && q[1] >= since).length }; }, o.who || 'rationalist');
  const check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x === '' ? '' : typeof x === 'string' ? x : JSON.stringify(x)); if (!ok) bad++; };
  const ev = (f, a) => g.page.evaluate(f, a); let n = 0;
  const pic = async name => { await g.page.evaluate(() => { const G = __game; document.querySelector('.load').style.display = 'none'; const P = G.player, k = [P.p.x, P.p.z]; for (let i = 0; i < 4; i++) G.frame(.0001); }); fs.mkdirSync('tests/shots', { recursive: true }); await g.page.screenshot({ path: `tests/shots/${name}.png` }); n++; };
  return { ...g, ev, check, pic, async end() { check('no errors', !g.errors.length, g.errors.slice(0, 3).join('\n')); await g.close(); process.exit(bad ? 1 : 0); } };
}
