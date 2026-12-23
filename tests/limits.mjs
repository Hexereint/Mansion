// Every material must fit what WebGL2 promises on any graphics card. This machine's software renderer allows far more, so a
// material that is too big still draws here and is simply missing on a player's screen.
// node tests/limits.mjs
import { open } from './lib.mjs';
const MAX = { frag: 224, vert: 256, samplers: 16, varyings: 15 };
const g = await open({ port: +(process.env.PORT || 4400), w: 320, h: 180 }), all = []; await g.page.evaluate(() => { window.T = s => { const g = __game, r = g.post.render; g.post.render = () => { }; for (let i = 0; i < s * 30; i++) g.frame(1 / 30); g.post.render = r; for (let i = 0; i < 2; i++) g.frame(1 / 30); }; window.S = id => { const g = __game; g.S = g.fresh(id); g.setChar(id); g.house.reset(g.S); g.drive.parked(); g.ui.menu.className = 'menu'; g.fade = g.fadeT = 0; g.mode = 'foot'; }; });
const run = async (name, go) => {
  await g.page.evaluate(go);
  const r = await g.page.evaluate(() => {
    const R = __game.r, gl = R.getContext(), tex = new Set([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D]), size = { [gl.FLOAT_MAT4]: 4, [gl.FLOAT_MAT3]: 3, [gl.FLOAT_MAT2]: 2 };
    return R.info.programs.map(p => {
      const P = p.program, sh = gl.getAttachedShaders(P), src = t => gl.getShaderSource(sh.find(s => gl.getShaderParameter(s, gl.SHADER_TYPE) === t)), F = src(gl.FRAGMENT_SHADER), V = src(gl.VERTEX_SHADER), has = (s, n) => new RegExp(`\\b${n.replace(/\[.*|\..*/, '')}\\b`).test(s); let frag = 0, vert = 0, samplers = 0;
      for (let i = 0, N = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < N; i++) { const a = gl.getActiveUniform(P, i); if (tex.has(a.type)) { samplers += a.size; continue; } const n = a.size * (size[a.type] || 1); if (has(F, a.name)) frag += n; if (has(V, a.name)) vert += n; }
      // what is really passed between the two shaders: work through the preprocessor lines, then count
      const def = {}, st = [], live = () => st.every(x => x[0]), val = e => { e = e.replace(/\/\/.*/, '').replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (_, n) => n in def ? '1' : '0'); for (let k = 0; k < 4; k++) e = e.replace(/\b[A-Za-z_]\w*\b/g, n => def[n] || '0'); return !!Function(`return (${e})`)(); }; let varyings = 0;
      for (const l of F.split('\n')) { const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(l); if (m) { const [, d, a] = m, n = a.trim().split(/\s+/)[0]; if (d === 'ifdef' || d === 'ifndef') { const v = (n in def) === (d === 'ifdef'); st.push([v, v]); } else if (d === 'if') { const v = live() && val(a); st.push([v, v]); } else if (d === 'elif') { const q = st.at(-1), v = !q[1] && val(a); q[0] = v; q[1] ||= v; } else if (d === 'else') { const q = st.at(-1); q[0] = !q[1]; } else if (d === 'endif') st.pop(); else if (d === 'define' && live() && !/^\w+\(/.test(a)) def[n] = a.trim().slice(n.length).trim() || '1'; continue; }
        if (live()) for (const v of l.matchAll(/(?:^|;)\s*(?:flat\s+)?(?:in|varying)\s+(?:(?:high|medium|low)p\s+)?(float|vec[234]|mat[34])\s+([^;(]+);/g)) for (const e of v[2].split(',')) { const q = /(\w+)(?:\s*\[\s*(\w+)\s*\])?/.exec(e); varyings += (q[2] ? +(def[q[2]] || q[2]) : 1) * ({ mat4: 4, mat3: 3 }[v[1]] || 1); } }
      return { name: p.name || 'material', ok: gl.getProgramParameter(P, gl.LINK_STATUS), frag, vert, samplers, varyings };
    });
  });
  all.push({ name, r, err: g.errors.splice(0) });
};
let bad = 0;
await run('the drive', () => { __game.begin('rationalist'); T(10); });
await run('the path and the grounds', () => { S('coward'); __game.player.put(13, 101, null, 0); T(1); __game.player.put(0, 27, null, 0); T(1); });
await run('the house and the meadow', () => { S('stranger'); const H = __game.house, at = n => [...H.sp.values()].find(s => s.name.startsWith(n)), Y = [0, 3.4, 6.5, 9.6, 12.7, 15.8]; for (const n of ['Dining', 'Broken']) { const s = at(n), q = s.rect; __game.player.put((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, Y[s.f], 0, s.id); T(1); } }); await g.close();
for (const { name, r, err } of all) { if (!Math.max(...r.map(p => p.varyings))) { bad++; console.log('FAIL', name, 'could not count what is passed between the shaders'); } const over = r.filter(p => !p.ok || Object.keys(MAX).some(k => p[k] > MAX[k])), top = k => Math.max(...r.map(p => p[k])); if (over.length || err.length) bad++; console.log(`${over.length || err.length ? 'FAIL' : 'ok  '} ${name}: ${r.length} materials; most used ${Object.keys(MAX).map(k => `${k} ${top(k)}/${MAX[k]}`).join(', ')}`); for (const o of over) console.log('     ', JSON.stringify(o)); for (const e of err.slice(0, 3)) console.log('     ', e.slice(0, 200)); }
process.exit(bad ? 1 : 0);
