// Headless helper: serves dist/, opens the game, hands back a page with a manual clock.
import { createRequire } from 'node:module'; import { preview } from 'vite'; import fs from 'node:fs';
const require = createRequire('/'); let pw; try { pw = require('playwright'); } catch { pw = await import('playwright'); }
export async function open({ w = 960, h = 540, port = 4173, init } = {}) {
  const srv = await preview({ build: { outDir: process.env.DIST || 'dist' }, preview: { port, host: '127.0.0.1' }, logLevel: 'error' }); const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const page = await b.newPage({ viewport: { width: w, height: h } }); if (init) await page.addInitScript(init); const errors = []; page.on('pageerror', e => errors.push('PAGE ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'))); page.on('console', m => { if (m.type() === 'error' || /THREE|WebGL/.test(m.text())) { const t = m.text(); if (/GPU stall/.test(t)) return; const l = [...new Set(t.split('\n').filter(q => /ERROR|^>|THREE\.(?!WebGLProgram)/.test(q)))]; const e = m.type() + ' ' + (l.join('\n') || t).slice(0, 900); if (!errors.includes(e)) errors.push(e); } });
  const reload = async () => { await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.__game?.ready || /Could not/.test(document.querySelector('.load b')?.textContent), null, { timeout: 120000 }); fs.mkdirSync('tests/shots', { recursive: true });
  const bad = await page.evaluate(() => window.__err); if (bad) throw Error(bad);
  await page.evaluate(() => { const g = window.__game; g.manual = true; g.input.noLock = true; g.input.lock = async () => { }; }); };
  await reload();
  // advance the simulation without drawing every frame, then draw one
  const run = (s, keys = []) => page.evaluate(([s, keys]) => { const g = window.__game, r = g.post.render; for (const k of keys) { g.input.k.add(k); g.input.hit.add(k); } g.post.render = () => { }; const n = Math.max(1, Math.round(s * 30)); for (let i = 0; i < n; i++) g.frame(1 / 30); g.post.render = r; for (const k of keys) g.input.k.delete(k); }, [s, keys]);
  const shot = async (name) => { await page.evaluate(() => { const g = window.__game; document.querySelector('.load').style.display = 'none'; for (let i = 0; i < 7; i++) g.frame(1 / 30); }); await page.screenshot({ path: `tests/shots/${name}.png` }); };
  return { page, reload, errors, run, shot, close: async () => { await b.close(); await srv.close?.(); srv.httpServer.close(); } };
}
