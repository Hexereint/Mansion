// Checks the shared rules and each character's equipment against data/balance.json.   node tests/rules.mjs
import { open } from './lib.mjs'; import fs from 'node:fs';
const bal = JSON.parse(fs.readFileSync('data/balance.json')), t = await open({ w: 480, h: 270, port: +(process.env.PORT || 4190) }), J = (f, a) => t.page.evaluate(f, a); let bad = 0;
const check = (n, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${info !== undefined ? '  (' + JSON.stringify(info) + ')' : ''}`); };
await t.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') });
const start = id => J(id => { __game.begin(id); T.wait(3); T.stand = (x, z, y = 0) => { const g = __game; g.drive.parked(); g.mode = 'foot'; g.player.put(x, z, y, 0); g.player.space = g.house.idAt(x, z, y); g.house.enter(g.player); T.wait(.2); }; T.press = k => { T.hold(k, .05); }; T.stand(0, 16); }, id);
const near = (a, b, e) => Math.abs(a - b) <= e;
// the Stranger: crank
await start('stranger'); const C = bal.characters.stranger.torch;
let r = await J(() => { const S = __game.S; S.torchOn = true; S.charge = 1; T.wait(15); return S.charge; }); check(`Stranger's charge lasts about ${C.charge} s`, near((1 - r) * C.charge, 15, .5), +(15 / (1 - r)).toFixed(0));
r = await J(() => { const g = __game, S = g.S; S.charge = 0; let n = 0, lit = 0; g.input.k.add('KeyR'); while (S.charge < 1 && n < 900) { T.wait(1 / 30); n++; if (n > 10 && g.gear.k > .05) lit++; } g.input.k.delete('KeyR'); return [n / 30, lit]; }); check(`crank refills in about ${C.refill} s with the light off`, near(r[0], C.refill, .6) && !r[1], r);
r = await J(() => { const g = __game, P = g.player; const go = () => { T.stand(0, 17); P.yaw = 0; const z = P.p.z; g.S.charge = .1; T.hold('KeyW', 1.5); return z - P.p.z; }; const a = go(); g.input.k.add('KeyR'); const b = go(); g.input.k.delete('KeyR'); return [a, b]; }); check('slower while cranking', r[1] > .1 && r[1] < r[0] * .7, r);
check('no phone, no matches', await J(() => { T.press('KeyT'); T.press('KeyQ'); return !__game.gear.phoneUp && !__game.gear.match; }));
// the Rationalist: lantern, phone
await start('rationalist'); r = await J(() => { const g = __game; g.S.torchOn = true; T.wait(.8); const a = g.gear.spot.angle, d = g.gear.spot.distance; T.press('KeyQ'); T.wait(1.2); return [a, g.gear.spot.angle, d, g.gear.spot.distance]; }); check('lantern is wider and shorter than the beam', r[1] > r[0] * 1.5 && r[3] < r[2] * .7, r.map(v => +v.toFixed(2)));
check('beam reach order is 25, 12, 5 m', ['rationalist', 'stranger', 'coward'].map(k => bal.characters[k].torch.reach).join() === '25,12,5');
check('music plays offline', await J(() => { T.press('KeyM'); T.wait(.3); return __game.gear.track === 0; }));
// the Coward: batteries, matches, wind
await start('coward'); r = await J(() => { const g = __game, S = g.S, H = g.house; T.furnish(); const P = H.T.filter(t => /Take the (batteries|matches)/.test(t.label)); const a = [S.spares, S.matches]; for (const t of P) t.act(); return [P.length, a, [S.spares, S.matches], P.filter(t => t.on()).length]; }); check('batteries and matches can be found, once each', r[0] > 5 && r[2][0] > r[1][0] && r[2][1] > r[1][1] && r[3] === 0, r);
r = await J(() => { const g = __game, S = g.S; S.charge = .1; const n = S.spares; T.press('KeyR'); T.wait(2.5); return [S.charge, n - S.spares]; }); check('R swaps in a fresh battery', r[0] > .95 && r[1] === 1, r);
r = await J(() => { const g = __game, go = (x, z) => { let s = 0; for (let i = 0; i < 6; i++) { g.S.matches = 9; g.gear.out(); T.stand(x, z); T.press('KeyQ'); let n = 0; while (g.gear.match && n < 200) { T.wait(.1); n++; } s += n / 10; } return s / 6; }; return [go(0, 16), go(0, 40)]; }); check('wind puts matches out sooner than a room does', r[1] < r[0] * .7, r.map(v => +v.toFixed(1)));
// death restores the autosave
r = await J(() => { const g = __game, S = g.S; T.stand(0, 15); Object.assign(S, { charge: .6, matches: 5, spares: 2, keys: ['Key to Stair C'] }); g.save(); Object.assign(S, { charge: .2, matches: 1, spares: 0, keys: [], taken: { later: 1 } }); g.player.put(4, 10, 0, 0); g.restore(true); T.wait(1.5); const q = g.S; return [q.charge, q.matches, q.spares, q.keys.length, q.taken.later ?? 0, g.player.p.z, g.mode]; }); check('death gives back place, battery, matches, inventory and progress', near(r[0], .6, .02) && r[1] === 5 && r[2] === 2 && r[3] === 1 && !r[4] && near(r[5], 15, .1) && r[6] === 'foot', r);
r = await J(() => { const g = __game; T.stand(0, 15); g.tremble = 1; g.dark = 60; g.S.torchOn = false; g.player.yaw = 0; const z = g.player.p.z; T.hold('KeyW', 1); return z - g.player.p.z; }); check('fear never takes away control', r > 1, +r.toFixed(2));
check('no page errors', !t.errors.length, t.errors.slice(0, 2)); await t.close(); process.exit(bad ? 1 : 0);
