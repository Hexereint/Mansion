// Plays the whole game with the keyboard in a headless browser: drive, path, mansion, key, gate, meadow, death, then back to the car.
// node tests/playtest.mjs [rationalist|stranger|coward ...]     (default: all three, side by side)
import { open } from './lib.mjs'; import fs from 'node:fs'; import { spawn } from 'node:child_process';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['rationalist', 'stranger', 'coward'];
if (ids.length > 1) { const r = await Promise.all(ids.map((id, i) => new Promise(res => { const c = spawn(process.execPath, [process.argv[1], id], { env: { ...process.env, PORT: 4180 + i }, stdio: 'inherit' }); c.on('exit', res); }))); process.exit(r.some(Boolean) ? 1 : 0); }
const id = ids[0], t = await open({ w: 640, h: 360, port: +(process.env.PORT || 4173) }), log = [], J = (f, a) => t.page.evaluate(f, a); let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; log.push(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${n}${info !== '' ? '  (' + info + ')' : ''}`); };
const leg = async (n, f, a) => { try { check(n, true, JSON.stringify(await J(f, a))); } catch (e) { check(n, false, e.message.split('\n')[0]); throw e; } };
try {
  await t.page.addScriptTag({ content: fs.readFileSync('tests/walker.js', 'utf8') });
  await J(id => { __game.begin(id); T.furnish(); T.wait(2); }, id); check('drive begins', await J(() => __game.mode === 'drive' && !__game.drive.stopped && __game.drive.shot === 0));
  await leg('the drive plays by itself and gets them out', () => { let s = 0; while (__game.mode !== 'foot' && s < 90) { T.wait(1); s++; } if (__game.mode !== 'foot') throw Error('still ' + __game.mode); return s; });
  await J(() => T.wait(2)); check('drizzle, no storm yet', await J(() => __game.wet > .2 && __game.wet < .6 && !__game.S.flags.storm)); if (process.env.SHOTS) await t.shot(`play-${id}-car`);
  await leg('walks the path to the house', () => T.walk(__game.trail.concat([[-3.6, 32], [-2, 25]])));
  await leg('front door to foyer', () => T.go(0, 15, 0)); await J(() => T.wait(6)); check('the storm has started', await J(() => __game.S.flags.storm === 1 && __game.wet > .8)); check('door blows shut', await J(() => { const d = __game.house.doors.find(d => d.double && d.outside); return !d.t && d.k === 0; }));
  await leg('tries the telephone', () => { T.use('Telephone'); T.wait(2); return __game.S.obj; });
  await leg('grand stairs', () => T.go(0, 3, 3.4)); await leg('stair C to floor 2', () => T.go(15.7, 15.4, 6.5));
  await leg('gate is locked', () => { T.use('Gate'); return __game.S.obj; });
  await leg('nursery key', () => { T.use('Take the key', 60); if (!__game.S.keys.length) throw Error('no key'); return __game.S.keys[0]; });
  await leg('unlocks the gate', () => { T.go(14.5, 16.6, 6.5); T.use('Unlock the gate'); if (!__game.S.flags.gate) throw Error('still locked'); T.wait(2); return 1; });
  await leg('floor 3', () => T.go(15.7, 15.4, 9.6)); await leg('stair B', () => T.go(-3.2, -12.1, 9.6)); await leg('up and through', () => { T.walk([[-3.4, -12.1], [-6.2, -12.1]]); T.hold('KeyW', .5); T.wait(3); if (__game.player.space < 257) throw Error('no fourth floor: ' + T.where()); return T.where(); });
  await leg('floor 4 maze', () => T.go(-15.7, 15.4, 12.7)); await leg('floor 5', () => T.go(-15.7, 14, 15.8)); await J(() => T.wait(1)); const charge = await J(() => __game.snap.charge);
  await leg('door of the broken chamber', () => T.go(14.9, 10.55, 15.8)); await leg('into the meadow', () => T.walk([[15.6, 10.55], [15.9, 10.55], [17, 10.55], [22, 10.5], [28, 10.5]])); if (process.env.SHOTS) await t.shot(`play-${id}-meadow`);
  check('meadow is safe near the room', await J(() => __game.mode) === 'foot'); await leg('and back', () => T.walk([[22, 10.5], [17.5, 10.55]])); check('can turn back', await J(() => __game.player.p.y > 15.7));
  await leg('too far', () => { T.walk([[22, 10.5], [33.6, 10.5]]); T.hold('KeyW', 4.2); if (__game.mode !== 'fall') throw Error('did not fall: ' + T.where()); return 1; }); await J(() => T.wait(8));
  check('wakes at the last autosave', await J(() => __game.mode === 'foot' && Math.abs(__game.player.p.y - 15.8) < .1 && __game.S.keys.length === 1 && Math.hypot(__game.player.p.x + 15.3, __game.player.p.z - 14.2) < 2), await J(() => T.where())); check('charge restored', await J(c => Math.abs(__game.S.charge - c) < .03, charge)); check('doors are shut again', await J(() => __game.house.doors.every(d => d.t === 0 || d.spaces.includes(__game.player.space))));
  // leaving is always allowed
  await J(() => { const s = __game.house.S(1 + 0 * 64 + 60); __game.player.put(0, 16, 0, 3.14); __game.house.crossing(__game.player); }); await leg('leaves the house', () => T.go(0, 24)); await leg('back to the car', () => T.walk([[-3.6, 27], [-4.6, 31], [-2, 37]].concat(__game.trail.slice().reverse())));
  await leg('restarts it', () => { const g = __game, P = g.player; const c = g.car.group.position; const go = () => { const L = T.path(c.x - 1.7, c.z + .3) || T.path(c.x + .3, c.z - 1.7) || T.path(c.x, c.z + 1.8); if (L) T.walk(L); }; go(); for (let i = 0; i < 9 && g.mode === 'foot'; i++) { T.aim(g.carDoor().p); T.wait(.05); T.aim(g.carDoor().p); T.hold('KeyE', .05); T.wait(3); } if (g.mode === 'foot') throw Error('car did not start from ' + T.where() + ' tries ' + g.S.tries); return g.S.tries; }); await J(() => T.wait(14)); check('ends at the title', await J(() => __game.mode) === 'title');
} catch (e) { if (!bad) check('ran to the end', false, e.message.slice(0, 200)); }
check('no page errors', !t.errors.length, t.errors.slice(0, 2).join(' | ').slice(0, 400)); console.log(log.join('\n')); await t.close(); process.exit(bad ? 1 : 0);
